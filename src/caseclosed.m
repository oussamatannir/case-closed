% Project module M4: executable entry point, terminal, and JSON-lines relay.
:- module caseclosed.
:- interface.
:- import_module io.
:- pred main(io::di, io::uo) is det.

:- implementation.
:- import_module bool, int, list, maybe, string.
:- import_module case_code, cast_campus, game, generator, scenario_loader, skit_player, visual_data, world.

:- type options ---> options(difficulty, maybe(string), maybe(string), bool, bool, bool).
:- type library ---> library(list(person), list(place), list(scenario)).

main(!IO) :-
    io.command_line_arguments(RawArgs, !IO),
    Visual = (if list.member("--visual-protocol", RawArgs) then yes else no),
    Catalog = (if list.member("--visual-catalog", RawArgs) then yes else no),
    CliArgs = list.delete_all(list.delete_all(RawArgs, "--visual-protocol"), "--visual-catalog"),
    Args = (if Visual = yes then ["--protocol" | CliArgs] else CliArgs),
    ( if list.member("--help", Args) then io.write_string(usage, !IO)
      else if options(Args, options(medium, no, no, no, no, no), Options) then
        cast_campus.load(People, Places, DataErrors, !IO),
        scenario_loader.load(People, Places, Scenarios, ScenarioErrors, !IO),
        Options = options(_, _, _, Protocol, Check, Sweep),
        Library = library(People, Places, Scenarios),
        ( if DataErrors \= [] then
            report_errors(DataErrors, !IO), io.set_exit_status(1, !IO)
          else if Catalog = yes then
            ( if ScenarioErrors = [] then
                emit(yes, [game_event("catalog", visual_data.catalog(Scenarios))], !IO)
              else report_errors(ScenarioErrors, !IO), io.set_exit_status(1, !IO) )
          else if Check = yes then
            list.foldl(check_scenario(Library), Scenarios, !IO),
            report_errors(ScenarioErrors, !IO),
            ( if ScenarioErrors = [] then true else io.set_exit_status(1, !IO) )
          else if Sweep = yes then acceptance(Library, !IO)
          else
            ( if Protocol = no then report_errors(ScenarioErrors, !IO) else true ),
            launch(Library, Options, Visual, !IO)
        )
      else
        report_errors(["Invalid options.", usage], !IO), io.set_exit_status(2, !IO)
    ).

:- func usage = string.
usage = "caseclosed [--level easy|medium|hard] [--code CC-M-000001] [--scenario ID]\n"
    ++ "           [--check-scenarios] [--protocol] [--self-test] [--help]\n".

:- pred options(list(string)::in, options::in, options::out) is semidet.
options([], !Options).
options([Flag | Args], Before, After) :-
    Before = options(Level, Code, Scenario, Protocol, Check, Sweep),
    ( if Flag = "--level", Args = [Value | Rest], level(Value, Changed) then
        options(Rest, options(Changed, Code, Scenario, Protocol, Check, Sweep), After)
      else if Flag = "--code", Args = [Value | Rest] then
        options(Rest, options(Level, yes(Value), Scenario, Protocol, Check, Sweep), After)
      else if Flag = "--scenario", Args = [Value | Rest] then
        options(Rest, options(Level, Code, yes(Value), Protocol, Check, Sweep), After)
      else if Flag = "--protocol" then
        options(Args, options(Level, Code, Scenario, yes, Check, Sweep), After)
      else if Flag = "--check-scenarios" then
        options(Args, options(Level, Code, Scenario, Protocol, yes, Sweep), After)
      else if Flag = "--self-test" then
        options(Args, options(Level, Code, Scenario, Protocol, Check, yes), After)
      else fail ).

:- pred launch(library::in, options::in, bool::in, io::di, io::uo) is det.
launch(Library, options(Default, Code, Scenario, Protocol, _, _), Visual, !IO) :-
    ( Code = yes(Input),
        ( if decode(Input, Parsed, Seed) then Selection = yes({Parsed, Seed})
          else Selection = no )
    ; Code = no,
        fresh_seed(Seed, !IO),

        Selection = yes({Default, Seed})
    ),
    ( if Selection = yes({Level, SeedValue}),
        new_case(Library, Level, SeedValue, Scenario, State)
      then
        ( Protocol = yes, emit(yes, intro(State), !IO)
        ; Protocol = no, skit_player.play(intro(State), !IO)
        ),
        emit(Protocol, board(State), !IO),
        emit_snapshot(Visual, State, !IO),
        loop(Library, Protocol, Visual, State, !IO)
      else
        emit(Protocol, [game_event("error",
            "Cannot open this case. Check the case code, scenario, and difficulty.")], !IO),
        io.set_exit_status(2, !IO)
    ).

:- pred new_case(library::in, difficulty::in, int::in, maybe(string)::in,
    game_state::out) is semidet.
new_case(library(People, Places, Scenarios), Level, Seed, Scenario, State) :-
    route_seed(Scenarios, Level, Seed, Scenario, Routed),
    generate(People, Places, Scenarios, Level, Routed, no, Case),
    State = start(Case, Places, encode(Level, Routed)).

:- pred loop(library::in, bool::in, bool::in, game_state::in, io::di, io::uo) is det.
loop(Library, Protocol, Visual, Before, !IO) :-
    ( if Protocol = no then io.write_string("\nDetective> ", !IO) else true ),
    io.flush_output(!IO),
    io.read_line_as_string(Read, !IO),
    ( Read = ok(Raw),
        Command = string.strip(Raw),
        ( if Command = "quit" then emit(Protocol, [game_event("bye", "Investigation ended.")], !IO)
          else
            ( if Command = "save" then
                save_state(Before, Protocol, !IO), After = Before
              else if Command = "load" then
                load_state(Library, Before, After, Protocol, !IO)
              else
                step(Command, Before, After, Events), emit(Protocol, Events, !IO)
            ),
            emit_snapshot(Visual, After, !IO),
            ( if After ^ status = investigating then loop(Library, Protocol, Visual, After, !IO)
              else true )
        )
    ; Read = eof
    ; Read = error(Error),
        emit(Protocol, [game_event("error", io.error_message(Error))], !IO),
        io.set_exit_status(1, !IO)
    ).

:- pred save_state(game_state::in, bool::in, io::di, io::uo) is det.
save_state(State, Protocol, !IO) :-
    io.make_temp_file(".", "ccsav", ".tmp", TempFile, !IO),
    ( TempFile = ok(Path),
        save_to(State, Path, Event, !IO)
    ; TempFile = error(Error),
        Event = game_event("error", io.error_message(Error))
    ),
    emit(Protocol, [Event], !IO).

:- pred save_to(game_state::in, string::in, game_event::out, io::di, io::uo) is det.
save_to(State, Path, Event, !IO) :-
    io.open_output(Path, Open, !IO),
    ( Open = ok(Stream),
        io.write_string(Stream, string.join_list("\n", ["CASE-CLOSED 3",
            State ^ code | list.reverse(State ^ history)]) ++ "\n", !IO),
        io.close_output(Stream, !IO),
        replace_save(Path, Result, !IO),
        ( if Result = 0 then Event = game_event("save", "Case saved.")
          else
            io.remove_file(Path, _, !IO),
            Event = game_event("error", string.format(
                "Unable to replace the saved case (system error %d).", [i(Result)]))
        )
    ; Open = error(Error),
        io.remove_file(Path, _, !IO),
        Event = game_event("error", io.error_message(Error))
    ).

:- pred load_state(library::in, game_state::in, game_state::out, bool::in,
    io::di, io::uo) is det.
load_state(Library, Before, After, Protocol, !IO) :-
    rows("caseclosed.save", Lines, Errors, !IO),
    ( if Errors = [], Lines = ["CASE-CLOSED 3", Code | Commands],
        decode(Code, Level, Seed),
        new_case(Library, Level, Seed, no, Fresh),
        replay(Commands, Fresh, Loaded), Loaded ^ status = investigating
      then
        After = Loaded, emit(Protocol, [game_event("load", "Saved case restored.") | board(After)], !IO)
      else
        After = Before, emit(Protocol, [game_event("error", "No valid saved case could be loaded.")], !IO)
    ).

:- pred replay(list(string)::in, game_state::in, game_state::out) is semidet.
replay([], State, State) :-
    State ^ pending = no.
replay([Command | Commands], Before, After) :-
    step(Command, Before, Changed, Events),
    list.find_first_match((pred(game_event(Kind, _)::in) is semidet :-
    ( Kind = "confirm" ; Kind = "clue" ; Kind = "hint" ; Kind = "wrong"
    ; Kind = "status" )), Events, _),
    replay(Commands, Changed, After).

:- pred emit(bool::in, list(game_event)::in, io::di, io::uo) is det.
emit(Protocol, Events, !IO) :-
    list.foldl(emit_one(Protocol), Events, !IO),
    io.flush_output(!IO).

:- pred emit_one(bool::in, game_event::in, io::di, io::uo) is det.
emit_one(no, game_event(_, Message), !IO) :- io.write_string(Message ++ "\n", !IO).
emit_one(yes, game_event(Kind, Message), !IO) :-
    io.write_string("{\"type\":" ++ quote(Kind) ++ ",\"message\":" ++ quote(Message) ++ "}\n", !IO).

:- pred emit_snapshot(bool::in, game_state::in, io::di, io::uo) is det.
emit_snapshot(no, _, !IO).
emit_snapshot(yes, State, !IO) :-
    emit(yes, [game_event("snapshot", snapshot(State))], !IO).

:- pred report_errors(list(string)::in, io::di, io::uo) is det.
report_errors(Errors, !IO) :-
    io.stderr_stream(Stderr, !IO),
    list.foldl((pred(Line::in, !.IO::di, !:IO::uo) is det :-
        io.write_string(Stderr, Line ++ "\n", !IO)), Errors, !IO).

:- pred check_scenario(library::in, scenario::in, io::di, io::uo) is det.
check_scenario(Library, Sc, !IO) :-
    ( if list.all_true((pred(Level::in) is semidet :-
            new_case(Library, Level, 1, yes(Sc ^ sc_id), _)), Sc ^ sc_levels)
      then io.write_string(Sc ^ sc_id ++ ": OK\n", !IO)
      else report_errors([Sc ^ sc_id ++ ": could not generate a solvable case"], !IO),
        io.set_exit_status(1, !IO)
    ).

:- pred acceptance(library::in, io::di, io::uo) is det.
acceptance(library(People, Places, Scenarios), !IO) :-
    ( if verification.sweep(People, Places, Scenarios, Error) then
        report_errors([Error], !IO), io.set_exit_status(1, !IO)
      else
        io.write_string("PASS: 3,000 generated cases and 50 replay codes.\n", !IO)
    ).

:- import_module verification.
:- pred replace_save(string::in, int::out, io::di, io::uo) is det.
:- pred fresh_seed(int::out, io::di, io::uo) is det.
:- pragma foreign_decl("C", "
#if defined(_WIN32)
    #include <windows.h>
#else
    #include <sys/time.h>
    #include <errno.h>
    #include <stdio.h>
#endif
").
:- pragma foreign_proc("C",
    fresh_seed(Seed::out, _IO0::di, _IO::uo),
    [will_not_call_mercury, promise_pure, thread_safe],
"
#if defined(_WIN32)
    LARGE_INTEGER ticks;
    QueryPerformanceCounter(&ticks);
    Seed = (MR_Unsigned)ticks.QuadPart & 0x3fffffffu;
#else
    struct timeval now = {0, 0};
    gettimeofday(&now, NULL);
    Seed = ((MR_Unsigned)now.tv_sec * 1664525u + (MR_Unsigned)now.tv_usec) & 0x3fffffffu;
#endif
").
:- pragma foreign_proc("C",
    replace_save(Path::in, Result::out, _IO0::di, _IO::uo),
    [will_not_call_mercury, promise_pure, thread_safe],
"
#if defined(_WIN32)
    Result = MoveFileExA(Path, ""caseclosed.save"", MOVEFILE_REPLACE_EXISTING)
        ? 0 : GetLastError();
#else
    Result = rename(Path, ""caseclosed.save"") == 0 ? 0 : errno;
#endif
").
:- end_module caseclosed.



