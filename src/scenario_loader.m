% Project module M3: editable scenario templates and validation.
:- module scenario_loader.
:- interface.
:- import_module io, list.
:- import_module world.
:- pred load(list(person)::in, list(place)::in, list(scenario)::out,
    list(string)::out, io::di, io::uo) is det.
:- pred level(string::in, difficulty::out) is semidet.

:- implementation.
:- import_module cast_campus, int, maybe, string.

load(People, Places, Scenarios, Errors, !IO) :-
    rows("scenarios/templates.txt", Rows, ReadErrors, !IO),
    parse_rows(People, Places, Rows, [], Scenarios, ParseErrors),
    ( if Rows = [] then Empty = ["scenarios/templates.txt: no templates"]
      else Empty = [] ),
    Errors = ReadErrors ++ ParseErrors ++ Empty.

:- pred parse_rows(list(person)::in, list(place)::in, list(string)::in,
    list(string)::in, list(scenario)::out, list(string)::out) is det.
parse_rows(_, _, [], _, [], []).
parse_rows(People, Places, [Line | Lines], Seen, Scenarios, Errors) :-
    Fields = string.split_at_char('|', Line),
    Id = list.det_head(Fields),
    ( if list.member(Id, Seen) then
        Result = no, This = [Id ++ ": duplicate scenario ID"]
      else if parse(Fields, Places, People, Scenario) then
        Result = yes(Scenario), This = []
      else
        Result = no,
        This = [Id ++ ": invalid template (check fields, window, roles, records and stops)"]
    ),
    parse_rows(People, Places, Lines, [Id | Seen], Rest, Later),
    ( Result = yes(Valid), Scenarios = [Valid | Rest]
    ; Result = no, Scenarios = Rest
    ),
    Errors = This ++ Later.

:- pred parse(list(string)::in, list(place)::in, list(person)::in,
    scenario::out) is semidet.
parse([Id, Title, Story, Trace, Scene, FromText, ToText, PoolText, ClientText,
    LevelsText, TraceKind, EvidenceText, StopsText], Places, People, Scenario) :-
    Id \= "", Title \= "", Story \= "", Trace \= "",
    time_to_slot(FromText, From),
    time_to_slot(ToText, To),
    To - From >= 4,
    parse_role(PoolText, Pool),
    Pool \= doctor,
    parse_role(ClientText, Client),
    Eligible = list.filter((pred(P::in) is semidet :-
        P ^ prole = Pool, make_suspect(P, _)), People),
    list.length(Eligible) >= 6,
    list.find_first_match((pred(ClientPerson::in) is semidet :- ClientPerson ^ prole = Client,
        ( if Client = Pool then not make_suspect(ClientPerson, _) else true )), People, _),
    LevelNames = string.split_at_char(',', LevelsText),
    list.filter_map(level, LevelNames, Levels),
    list.same_length(LevelNames, Levels),
    EvidenceNames = string.split_at_char(',', EvidenceText),
    list.filter_map(evidence, EvidenceNames, Evidence),
    list.same_length(EvidenceNames, Evidence),
    evidence(TraceKind, TraceEvidence),
    location(Places, Scene, CrimePlace),
    allows(TraceEvidence, CrimePlace ^ kind),
    Stops = string.split_at_char(',', StopsText),
    list.same_length(list.sort_and_remove_dups(Stops), Stops),
    list.member(Scene, Stops),
    list.all_true((pred(Stop::in) is semidet :- location(Places, Stop, _)), Stops),
    Usable = list.filter((pred(Stop::in) is semidet :-
        Stop \= Scene, location(Places, Stop, Place),
        some [Kind] (list.member(Kind, Evidence), allows(Kind, Place ^ kind))), Stops),
    list.length(Usable) >= 3,
    Scenario = scenario(Id, Title, Story, Trace, Scene, Stops, From, To,
        [TraceEvidence | Evidence], Client, Pool, [], Levels, no).

level("easy", easy).
level("medium", medium).
level("hard", hard).
:- end_module scenario_loader.

