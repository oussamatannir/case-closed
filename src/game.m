% Project module M4: investigation commands and state transitions.
:- module game.
:- interface.
:- import_module list, maybe.
:- import_module score, world.

:- type game_state ---> game_state(
    mystery :: the_case,
    campus :: list(place),
    code :: string,
    known :: list(held_clue),
    visited :: list(source),
    stats :: tally,
    pending :: maybe(person_id),
    status :: phase,
    history :: list(string)
).
:- type phase ---> investigating ; solved ; failed.
:- type game_event ---> game_event(string, string).
:- func start(the_case, list(place), string) = game_state.
:- func intro(game_state) = list(game_event).
:- func board(game_state) = list(game_event).
:- func meter(game_state) = game_event.
:- pred step(string::in, game_state::in, game_state::out, list(game_event)::out) is det.
:- func describe(game_state, held_clue) = string.

:- implementation.
:- import_module cast_campus, deduce, int, string.

start(Case, Places, Code) =
    game_state(Case, Places, Code, [list.det_head(Case ^ case_clues)],
        [], tally(0, 0, 0), no, investigating, []).

intro(State) = [
    game_event("scene", "CASE CLOSED | " ++ Sc ^ sc_title),
    game_event("scene", slot_to_time(crime_slot(Case)) ++ " | " ++ place_label(State ^ campus, Sc ^ sc_place)),
    game_event("scene", "An unidentified figure passes through the room."),
    game_event("scene", Case ^ case_client ^ pname ++ ": " ++ Sc ^ sc_story),
    game_event("scene", "Please check the records and find out who was there.")
] :-
    Case = State ^ mystery,
    Sc = Case ^ case_scenario.

board(State) = [game_event("case", State ^ code ++ " | " ++ Sc ^ sc_id),
    game_event("brief", Sc ^ sc_story),
    game_event("trace", describe(State, list.det_head(Case ^ case_clues))),
    game_event("people", "Suspects:"),
    game_event("people", string.join_list("\n", list.map(person_row,
        list.map(suspect_person, Case ^ case_suspects)))),
    game_event("people", "Witnesses:"),
    game_event("people", string.join_list("\n", list.map(person_row, Case ^ case_witnesses))),
    game_event("help", "Use map for places and help for commands."), meter(State)] :-
    Case = State ^ mystery, Sc = Case ^ case_scenario.

meter(State) = game_event("status", string.format(
    "Actions %d | Hints %d | Tries %d | %d pts | %s",
    [i(actions_for(State ^ mystery ^ case_level) - T ^ t_actions),
     i(int.min(max_hints, list.length(State ^ mystery ^ case_suspects) - 1) - T ^ t_hints), i(max_wrong - T ^ t_wrong),
     i(points(T)), s(rank_name(rank_of(points(T))))])) :-
    T = State ^ stats.

:- func person_row(person) = string.
person_row(P) = "  " ++ P ^ pid ++ "  " ++ P ^ pname.

:- func people(game_state) = list(person).
people(State) = list.map(suspect_person, Case ^ case_suspects) ++ Case ^ case_witnesses :-
    Case = State ^ mystery.

step(Raw, Before, After, Events) :-
    Text = string.strip(Raw),
    ( if Before ^ pending = yes(Id), string.to_lower(Text) = "yes" then
        accuse(Id, Before ^ pending := no, After, Events)
      else if Before ^ pending = yes(_), string.to_lower(Text) = "no" then
        After = Before ^ pending := no, Events = [game_event("message", "Accusation cancelled.")]
      else if Before ^ pending = yes(_) then
        After = Before, Events = [game_event("message", "Type yes or no to finish the accusation.")]
      else
        dispatch(Text, Before, After, Events)
    ).

:- pred dispatch(string::in, game_state::in, game_state::out, list(game_event)::out) is det.
dispatch(Text, State, Next, Events) :-
    Case = State ^ mystery,
    Sc = Case ^ case_scenario,
    ( if State ^ status \= investigating then
        Next = State, Events = [game_event("message", "This case has ended.")]
      else if Text = "" then Next = State, Events = []
      else if Text = "look" then Next = State, Events = board(State)
      else if Text = "code" then Next = State,
        Events = [game_event("case", State ^ code ++ " | " ++ Sc ^ sc_id)]
      else if Text = "help" then Next = State,
        Events = [game_event("help", "look, map, go <place ID>, ask <person ID>, notebook, timeline, hint, accuse <suspect ID>, code, save, load, quit")]
      else if Text = "map" then Next = State,
        Events = [game_event("map", string.join_list("\n",
            list.map((func(Id) = Id ++ "  " ++ place_label(State ^ campus, Id)
                ++ (if list.member(at_place(Id), State ^ visited)
                    then " [checked]" else " [1 action]")), Sc ^ sc_places)))]
      else if Text = "notebook" then Next = State,
        Events = list.map((func(H) = game_event("clue", describe(State, H))), State ^ known)
      else if Text = "timeline" then Next = State,
        Events = timeline_events(State)
      else if Text = "hint" then hint(State, Next, Events)
      else if command_arg("go ", Text, Place), list.member(Place, Sc ^ sc_places) then
        visit(at_place(Place), Text, State, Next, Events)
      else if command_arg("ask ", Text, Person),
            list.member(Person, list.map((func(P) = P ^ pid), people(State))) then
        visit(from_person(Person), Text, State, Next, Events)
      else if command_arg("accuse ", Text, Person),
            list.member(Person, list.map(suspect_id, Case ^ case_suspects)) then
        Next = State ^ pending := yes(Person),
        Events = [game_event("confirm", "Accuse " ++ person_label(people(State), Person)
            ++ "? Type yes or no.")]
      else Next = State,
        Events = [game_event("error", "Unknown command or ID. Use help, map, or look.")]
    ).

:- pred command_arg(string::in, string::in, string::out) is semidet.
command_arg(Prefix, Text, Argument) :-
    string.remove_prefix(Prefix, Text, Rest),
    Argument = string.strip(Rest),
    Argument \= "".

:- pred visit(source::in, string::in, game_state::in, game_state::out,
    list(game_event)::out) is det.
visit(Source, Command, State, Next, Events) :-
    T = State ^ stats, Case = State ^ mystery,
    ( if list.member(Source, State ^ visited) then
        Next = State, Events = [game_event("message", "Already checked. Nothing new.")]
      else if T ^ t_actions >= actions_for(Case ^ case_level) then
        Next = State, Events = [game_event("message", "No actions left. Try the notebook, a hint, or an accusation.")]
      else
        Clues = list.filter((pred(H::in) is semidet :-
            H ^ hc_source = Source, not list.member(H, State ^ known)), Case ^ case_clues),
        Next = (((State ^ known := State ^ known ++ Clues)
            ^ visited := [Source | State ^ visited])
            ^ stats := (T ^ t_actions := T ^ t_actions + 1))
            ^ history := [Command | State ^ history],
        ( if Clues = [] then
            Findings = [game_event("message", "No useful records or testimony here.")]
          else Findings = list.map((func(H) = game_event("clue", describe(Next, H))), Clues) ),
        Events = Findings ++ [meter(Next)]
    ).

:- pred hint(game_state::in, game_state::out, list(game_event)::out) is det.
hint(State, Next, Events) :-
    T = State ^ stats, Case = State ^ mystery,
    ( if T ^ t_hints < max_hints,
        list.index0(proof(Case, State ^ campus), T ^ t_hints, Step)
      then
        Step = cleared(_, Clue),
        ( if list.member(Clue, State ^ known) then Notes = State ^ known
          else Notes = State ^ known ++ [Clue] ),
        Next = ((State ^ stats := (T ^ t_hints := T ^ t_hints + 1))
            ^ known := Notes) ^ history := ["hint" | State ^ history],
        Events = [game_event("hint", explain(Next, Step)), meter(Next)]
      else Next = State, Events = [game_event("message", "No more proof steps are available as hints.")]
    ).

:- pred accuse(person_id::in, game_state::in, game_state::out, list(game_event)::out) is det.
accuse(Id, State, Next, Events) :-
    Case = State ^ mystery,
    ( if Id = suspect_id(Case ^ case_culprit) then
        Next = State ^ status := solved,
        Events = [game_event("verdict", "CASE CLOSED") | recap(Next)]
      else
        T = State ^ stats,
        Wrong = T ^ t_wrong + 1,
        ( if list.find_first_match((pred(cleared(S, _)::in) is semidet :-
            suspect_id(S) = Id), proof(Case, State ^ campus), Step)
          then
            Step = cleared(_, Clue),
            Why = " " ++ explain(State, Step),
            ( if list.member(Clue, State ^ known) then Notes = State ^ known
              else Notes = State ^ known ++ [Clue] )
          else Why = "", Notes = State ^ known ),
        Changed = ((State ^ stats := (T ^ t_wrong := Wrong)) ^ known := Notes)
            ^ history := ["yes", "accuse " ++ Id | State ^ history],
        ( if Wrong >= max_wrong then
            Next = Changed ^ status := failed,
            Events = [game_event("wrong", "Wrong accusation." ++ Why),
                game_event("verdict", "CASE COLD") | recap(Next)]
          else Next = Changed,
            Events = [game_event("wrong", "Wrong accusation." ++ Why), meter(Next)] )
    ).

:- func recap(game_state) = list(game_event).
recap(State) = [game_event("culprit", "Culprit: " ++ suspect_person(Case ^ case_culprit) ^ pname),
    meter(State), game_event("timeline", "True timeline:")] ++
    list.map((func(P) = game_event("timeline", truth_row(State, suspect_id(P)))),
        Case ^ case_suspects) ++
    [game_event("proof", "Deduction proof:")] ++
    list.map((func(Step) = game_event("proof", explain(State, Step))), proof(Case, State ^ campus)) :-
    Case = State ^ mystery.

:- func truth_row(game_state, person_id) = string.
truth_row(State, Id) = person_label(people(State), Id) ++ " | " ++
    string.join_list(" | ", list.filter_map(
        (func(whereabouts(Person, When, Where)::in) = (Text::out) is semidet :-
            Person = Id,
            Text = slot_to_time(When) ++ " " ++ place_label(State ^ campus, Where)),
        State ^ mystery ^ case_truth)).

:- func timeline_events(game_state) = list(game_event).
timeline_events(State) = list.map((func(H) = game_event("timeline", describe(State, H))),
    list.sort((func(A, B) = Order :- compare(Order, clue_time(A ^ hc_clue), clue_time(B ^ hc_clue))),
        State ^ known)).

:- func clue_time(clue) = int.
clue_time(placed(_, _, _, Time)) = Time.
clue_time(trace(_, _, Time, _)) = Time.
clue_time(witness_saw(_, _, _, Time)) = Time.
clue_time(sound_heard(_, _, Time)) = Time.

describe(State, Held) = Description :-
    Places = State ^ campus, People = people(State),
    ( Held ^ hc_clue = placed(Kind, Person, Where, When),
      Description = evidence_label(Kind) ++ ": " ++ person_label(People, Person)
        ++ " at " ++ place_label(Places, Where) ++ ", " ++ slot_to_time(When)
    ; Held ^ hc_clue = witness_saw(Witness, Person, Where, When),
      Description = person_label(People, Witness) ++ " saw " ++ person_label(People, Person)
        ++ " at " ++ place_label(Places, Where) ++ ", " ++ slot_to_time(When)
    ; Held ^ hc_clue = trace(Kind, Where, When, Detail),
      Description = "Trace | " ++ evidence_label(Kind) ++ " | " ++ Detail ++ " "
        ++ place_label(Places, Where) ++ ", " ++ slot_to_time(When)
    ; Held ^ hc_clue = sound_heard(Detail, Where, When),
      Description = Detail ++ " at " ++ place_label(Places, Where) ++ ", " ++ slot_to_time(When)
    ).

:- func explain(game_state, proof_step) = string.
explain(State, cleared(_, H)) = describe(State, H) ++ string.format(
    ". The gap is %d slot(s); walking there takes %d. Alibi confirmed.", [i(Gap), i(Travel)]) :-
    ( if ( H ^ hc_clue = placed(_, _, Location, At)
         ; H ^ hc_clue = witness_saw(_, _, Location, At) )
      then
        Case = State ^ mystery,
        Gap = int.abs(At - crime_slot(Case)),
        Travel = travel_slots(State ^ campus, Location, Case ^ case_scenario ^ sc_place)
      else Gap = 0, Travel = 0 ).
:- end_module game.



