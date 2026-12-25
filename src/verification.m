% Case acceptance checks run through the production Mercury generator.
:- module verification.
:- interface.
:- import_module list, world.
:- pred sweep(list(person)::in, list(place)::in, list(scenario)::in, string::out)
    is semidet.

:- implementation.
:- import_module bool, int, maybe, string.
:- import_module case_code, cast_campus, deduce, generator, score.

sweep(People, Places, Scenarios, Error) :-
    ( if list.find_first_match((pred({TestLevel, TestSeed}::in) is semidet :-
        not valid(People, Places, Scenarios, TestLevel, TestSeed)),
        list.condense(list.map((func(L) = list.map((func(N) = {L, N}),
            1 .. 1000)), [easy, medium, hard])), {Level, Seed})
      then Error = "Invariant failed for " ++ encode(Level, Seed)
      else if list.find_first_match((pred(N::in) is semidet :-
        not reproducible(People, Places, Scenarios, N)), 1 .. 50, Failed)
      then Error = "Replay failed at seed " ++ string.int_to_string(Failed)
      else fail ).

:- pred reproducible(list(person)::in, list(place)::in, list(scenario)::in, int::in)
    is semidet.
reproducible(People, Places, Scenarios, Seed) :-
    ( if Seed mod 3 = 0 then Level = easy
      else if Seed mod 3 = 1 then Level = medium else Level = hard ),
    decode(encode(Level, Seed), DecodedLevel, DecodedSeed),
    Level = DecodedLevel, Seed = DecodedSeed,
    generate(People, Places, Scenarios, Level, Seed, no, A),
    generate(People, Places, Scenarios, DecodedLevel, DecodedSeed, no, B),
    A = B.

:- pred valid(list(person)::in, list(place)::in, list(scenario)::in,
    difficulty::in, int::in) is semidet.
valid(People, Places, Scenarios, Level, Seed) :-
    generate(People, Places, Scenarios, Level, Seed, no, Case),
    unique(Case, Places, Culprit),
    Culprit = Case ^ case_culprit,
    make_suspect(suspect_person(Culprit), Culprit),
    list.length(Case ^ case_suspects) = suspect_count(Level),
    list.length(proof(Case, Places)) = suspect_count(Level) - 1,
    Visits = fewest_visits(Case, Places),
    Visits >= minimum_visits(Level), Visits =< actions_for(Level),
    [_Trace | Rest] = Case ^ case_clues,
    Core = list.filter((pred(H::in) is semidet :- H ^ hc_noise = no), Rest),
    list.all_true((pred(H::in) is semidet :-
        Trim = Case ^ case_clues := list.delete_all(Case ^ case_clues, H),
        list.length(candidates(Trim, Places)) >= 2), Core),
    list.all_true((pred(H::in) is semidet :-
        consistent(Places, Case ^ case_truth, H ^ hc_clue)), Case ^ case_clues),
    list.all_true((pred(S::in) is semidet :-
        Id = suspect_id(S),
        Time = crime_slot(Case),
        list.all_true((pred(T::in) is semidet :-
            locate(Case ^ case_truth, Id, T, A),
            locate(Case ^ case_truth, Id, T + 1, B),
            travel_slots(Places, A, B) =< 1), (Time - 2) .. (Time + 1))),
        Case ^ case_suspects).

:- pred locate(truth::in, person_id::in, int::in, place_id::out) is semidet.
locate(Truth, Person, Time, Place) :-
    list.find_first_match((pred(whereabouts(P, T, _)::in) is semidet :-
        P = Person, T = Time), Truth, whereabouts(_, _, Place)).

:- pred consistent(list(place)::in, truth::in, clue::in) is semidet.
consistent(Places, Truth, placed(Kind, Who, Where, When)) :-
    location(Places, Where, Place),
    allows(Kind, Place ^ kind),
    list.member(whereabouts(Who, When, Where), Truth).
consistent(_, Truth, witness_saw(Witness, Who, Where, When)) :-
    list.member(whereabouts(Witness, When, Where), Truth),
    list.member(whereabouts(Who, When, Where), Truth).
consistent(_, _, trace(_, _, _, _)).
consistent(_, _, sound_heard(_, _, _)).
:- end_module verification.
