% Project module M3: seeded truth, evidence selection and difficulty grading.
:- module generator.
:- interface.
:- import_module list, maybe.
:- import_module case_code, world.
:- pred generate(list(person)::in, list(place)::in, list(scenario)::in,
    difficulty::in, seed::in, maybe(string)::in, the_case::out) is semidet.
:- pred route_seed(list(scenario)::in, difficulty::in, seed::in, maybe(string)::in, seed::out) is semidet.
:- func suspect_count(difficulty) = int.
:- func minimum_visits(difficulty) = int.

:- implementation.
:- import_module bool, cast_campus, deduce, int, score.

suspect_count(easy) = 3.
suspect_count(medium) = 5.
suspect_count(hard) = 6.
minimum_visits(easy) = 1.
minimum_visits(medium) = 2.
minimum_visits(hard) = 3.

generate(People, Places, Scenarios, Level, Seed, Wanted, Case) :-
    route_seed(Scenarios, Level, Seed, Wanted, Routed),
    Choices = available(Scenarios, Level),
    Count = list.length(Choices),
    list.index0(Choices, Routed mod Count, Scenario),
    attempt(People, Places, Scenario, Level, Routed, 0, Case).

route_seed(Scenarios, Level, Seed, Wanted, Routed) :-
    Choices = available(Scenarios, Level),
    Choices = [_ | _],
    Count = list.length(Choices),
    ( Wanted = no, Routed = Seed
    ; Wanted = yes(Id),
        scenario_index(Choices, Id, 0, Index),
        Candidate = Seed - Seed mod Count + Index,
        Routed = (if Candidate > 0x3FFFFFFF then Candidate - Count else Candidate)
    ).

:- func available(list(scenario), difficulty) = list(scenario).
available(Scenarios, Level) = list.filter((pred(S::in) is semidet :-
    list.member(Level, S ^ sc_levels)), Scenarios).

:- pred scenario_index(list(scenario)::in, string::in, int::in, int::out) is semidet.
scenario_index([Sc | Rest], Id, Index, Found) :-
    ( if Sc ^ sc_id = Id then Found = Index
      else scenario_index(Rest, Id, Index + 1, Found) ).

:- pred attempt(list(person)::in, list(place)::in, scenario::in,
    difficulty::in, seed::in, int::in, the_case::out) is semidet.
attempt(People, Places, Scenario, Level, Seed, Number, Case) :-
    Number < 200,
    Next = derive_seed(Seed, Number),
    ( if build(People, Places, Scenario, Level, Next, Proposed),
         unique(Proposed, Places, Found), Found = Proposed ^ case_culprit,
         Min = fewest_visits(Proposed, Places),
         Min >= minimum_visits(Level), Min =< actions_for(Level)
      then Case = Proposed
      else attempt(People, Places, Scenario, Level, Seed, Number + 1, Case)
    ).

:- pred build(list(person)::in, list(place)::in, scenario::in,
    difficulty::in, int::in, the_case::out) is semidet.
build(People, Places, Sc, Level, R0, Case) :-
    list.filter_map((pred(P::in, S::out) is semidet :-
        P ^ prole = Sc ^ sc_pool, make_suspect(P, S)), People, Candidates),
    sample(suspect_count(Level), Candidates, Suspects, R0, R1),
    draw(Suspects, Culprit, R1, R2),
    SuspectIds = list.map(suspect_id, Suspects),
    Others = list.filter((pred(P::in) is semidet :-
        not list.member(P ^ pid, SuspectIds)), People),
    Clients = list.filter((pred(P::in) is semidet :-
        P ^ prole = Sc ^ sc_client), Others),
    draw(Clients, Client, R2, R3),
    ( if Level = easy then WitnessCount = 2 else WitnessCount = 3 ),
    sample(WitnessCount, list.delete_all(Others, Client), Extra, R3, R4),
    Witnesses = [Client | Extra],
    rand(Sc ^ sc_to - Sc ^ sc_from - 3, Offset, R4, R5),
    Time = Sc ^ sc_from + 2 + Offset,
    Scene = Sc ^ sc_place,
    [TraceKind | Evidence] = Sc ^ sc_evidence,
    Stops = list.filter((pred(Id::in) is semidet :-
        location(Places, Id, Place),
        kinds(Evidence, Place ^ kind) = [_ | _]), Sc ^ sc_places),
    Alibis = list.delete_all(Stops, Scene),
    Trace = held_clue(at_place(Scene), trace(TraceKind, Scene, Time, Sc ^ sc_object), no),
    schedules(Suspects, Culprit, Stops, Alibis, Places, Scene, Time,
        Truth, R5, R6),
    records(Truth, Places, Evidence, suspect_id(Culprit), Scene, Time,
        Records, R6, R7),
    statements(Witnesses, Truth, suspect_id(Culprit), Scene, Time,
        Testimony, WitnessTruth, R7, R8),
    Pool = Records ++ Testimony,
    Draft = the_case(Sc, Level, Client, Suspects, Culprit, Witnesses,
        [Trace], Truth ++ WitnessTruth),
    select_core(Draft, Places, Pool, [], Core, R8, R9),
    NoisePool = list.filter((pred(H::in) is semidet :-
        not list.member(H, Core),
        not clears_any(Draft, Places, H)), Pool),
    ( Level = easy, NoiseCount = 1
    ; Level = medium, NoiseCount = 2
    ; Level = hard, NoiseCount = 4
    ),
    sample(int.min(NoiseCount, list.length(NoisePool)), NoisePool, Noise, R9, _),
    Case = Draft ^ case_clues := [Trace | Core ++
        list.map((func(H) = H ^ hc_noise := yes), Noise)].

:- func kinds(list(evidence_kind), place_kind) = list(evidence_kind).
kinds(Evidence, PlaceKind) =
    list.filter((pred(K::in) is semidet :- allows(K, PlaceKind)), Evidence).

:- pred schedules(list(suspect)::in, suspect::in, list(place_id)::in,
    list(place_id)::in, list(place)::in, place_id::in, int::in,
    truth::out, int::in, int::out) is semidet.
schedules([], _, _, _, _, _, _, [], !R).
schedules([Suspect | Suspects], Culprit, Stops, Alibis, Places, Scene,
        Time, Truth, !R) :-
    ( if Suspect = Culprit then Center = Scene
      else draw(Alibis, Center, !R) ),
    draw(adjacent(Places, Center, Stops), Before, !R),
    draw(adjacent(Places, Before, Stops), Start, !R),
    draw(adjacent(Places, Center, Stops), After, !R),
    draw(adjacent(Places, After, Stops), End, !R),
    Id = suspect_id(Suspect),
    schedules(Suspects, Culprit, Stops, Alibis, Places, Scene, Time, Rest, !R),
    Truth = [whereabouts(Id, Time - 2, Start), whereabouts(Id, Time - 1, Before),
        whereabouts(Id, Time, Center), whereabouts(Id, Time + 1, After),
        whereabouts(Id, Time + 2, End) | Rest].

:- func adjacent(list(place), place_id, list(place_id)) = list(place_id).
adjacent(Places, Center, Stops) = list.filter((pred(Id::in) is semidet :-
    travel_slots(Places, Center, Id) =< 1), [Center | list.delete_all(Stops, Center)]).

:- pred records(truth::in, list(place)::in, list(evidence_kind)::in,
    person_id::in, place_id::in, int::in, list(held_clue)::out,
    int::in, int::out) is semidet.
records([], _, _, _, _, _, [], !R).
records([whereabouts(Id, When, Where) | Rest], Places, Evidence, Culprit,
        Scene, Time, Records, !R) :-
    ( if Id = Culprit, Where = Scene, When = Time then Here = []
      else if location(Places, Where, Place),
           draw(kinds(Evidence, Place ^ kind), Kind, !.R, New) then
        !:R = New,
        Here = [held_clue(at_place(Where), placed(Kind, Id, Where, When), no)]
      else Here = []
    ),
    records(Rest, Places, Evidence, Culprit, Scene, Time, Later, !R),
    Records = Here ++ Later.

:- pred statements(list(person)::in, truth::in, person_id::in,
    place_id::in, int::in, list(held_clue)::out, truth::out, int::in, int::out)
    is semidet.
statements([], _, _, _, _, [], [], !R).
statements([Witness | Witnesses], Truth, Culprit, Scene, Time, Clues, Times, !R) :-
    WitnessId = Witness ^ pid,
    Choices = list.filter((pred(whereabouts(Id, When, Where)::in) is semidet :-
        not (Id = Culprit, When = Time, Where = Scene)), Truth),
    draw(Choices, whereabouts(Seen, At, Place), !R),
    statements(Witnesses, Truth, Culprit, Scene, Time, Later, LaterTimes, !R),
    Clues = [held_clue(from_person(WitnessId),
        witness_saw(WitnessId, Seen, Place, At), no) | Later],
    Times = [whereabouts(WitnessId, At, Place) | LaterTimes].

:- pred select_core(the_case::in, list(place)::in, list(held_clue)::in,
    list(held_clue)::in, list(held_clue)::out, int::in, int::out) is semidet.
select_core(Draft, Places, Pool, Acc, Core, !R) :-
    Visible = Draft ^ case_clues := Draft ^ case_clues ++ Acc,
    Remaining = list.delete_all(candidates(Visible, Places), Draft ^ case_culprit),
    ( if Remaining = [] then Core = list.reverse(Acc)
      else
        % A record names one person. Adding one alibi per remaining suspect
        % makes the result minimal without a separate trimming pass.
        Helpful = list.filter((pred(H::in) is semidet :-
            some [S] (list.member(S, Remaining),
                clue_clears(Draft, Places, H, suspect_id(S)))), Pool),
        Used = list.map((func(H) = H ^ hc_source), Acc),
        ( if Draft ^ case_level = easy then
            Preferred = list.filter((pred(H::in) is semidet :-
                list.member(H ^ hc_source, Used)), Helpful)
          else Preferred = Helpful ),
        ( if Preferred = [] then Choices = Helpful else Choices = Preferred ),
        draw(Choices, Chosen, !R),
        select_core(Draft, Places, list.delete_all(Pool, Chosen),
            [Chosen | Acc], Core, !R)
    ).

:- pred clears_any(the_case::in, list(place)::in, held_clue::in) is semidet.
clears_any(Case, Places, Clue) :-
    some [S] (list.member(S, Case ^ case_suspects),
        clue_clears(Case, Places, Clue, suspect_id(S))).

:- pred sample(int::in, list(T)::in, list(T)::out, int::in, int::out) is semidet.
sample(N, Values, Picks, !R) :-
    ( if N =< 0 then Picks = []
      else draw(Values, Pick, !R),
        sample(N - 1, list.delete_all(Values, Pick), Rest, !R),
        Picks = [Pick | Rest]
    ).

:- pred draw(list(T)::in, T::out, int::in, int::out) is semidet.
draw(Values, Pick, !R) :-
    Values = [_ | _],
    rand(list.length(Values), Index, !R),
    list.index0(Values, Index, Pick).

:- pred rand(int::in, int::out, int::in, int::out) is det.
rand(Max, Value, !R) :-
    !:R = (1664525 * !.R + 1013904223) /\ 0x3FFFFFFF,
    Value = (!.R // 1024) mod Max.
:- end_module generator.
