% Project module M2.
:- module deduce.
:- interface.
:- import_module list, world.

:- pred fits(the_case, list(place), suspect).
:- mode fits(in, in, in) is semidet.
:- mode fits(in, in, out) is nondet.
:- func candidates(the_case, list(place)) = list(suspect).
:- pred unique(the_case::in, list(place)::in, suspect::out) is semidet.
:- func crime_slot(the_case) = slot.
:- type proof_step ---> cleared(suspect, held_clue).
:- func proof(the_case, list(place)) = list(proof_step).
:- func fewest_visits(the_case, list(place)) = int.
:- pred clue_clears(the_case::in, list(place)::in, held_clue::in,
    person_id::in) is semidet.

:- implementation.
:- import_module cast_campus, int, solutions.

fits(Case, Places, Suspect) :-
    list.member(Suspect, Case ^ case_suspects),
    not clearing_clue(Case, Places, suspect_id(Suspect), _).

:- pred clearing_clue(the_case::in, list(place)::in, person_id::in,
    held_clue::out) is semidet.
clearing_clue(Case, Places, Id, Held) :-
    list.find_first_match((pred(H::in) is semidet :-
        clue_clears(Case, Places, H, Id)), Case ^ case_clues, Held).

clue_clears(Case, Places, Held, Person) :-
    ( Held ^ hc_clue = placed(_, Person, At, When)
    ; Held ^ hc_clue = witness_saw(_, Person, At, When)
    ),
    Travel = travel_slots(Places, At, Case ^ case_scenario ^ sc_place),
    int.abs(When - crime_slot(Case)) < Travel.

candidates(Case, Places) = Suspects :-
    solutions((pred(S::out) is nondet :- fits(Case, Places, S)), Suspects).

unique(Case, Places, Suspect) :-
    [Suspect] = candidates(Case, Places).

crime_slot(Case) = Time :-
    ( if list.find_first_match((pred(H::in) is semidet :-
        H ^ hc_clue = trace(_, _, _, _)), Case ^ case_clues, Held),
        Held ^ hc_clue = trace(_, _, Found, _)
      then Time = Found
      else Time = Case ^ case_scenario ^ sc_from ).

proof(Case, Places) = Steps :-
    list.filter_map((pred(S::in, cleared(S, H)::out) is semidet :-
        S \= Case ^ case_culprit,
        clearing_clue(Case, Places, suspect_id(S), H)), Case ^ case_suspects, Steps).

fewest_visits(Case, Places) = Min :-
    Innocents = list.delete_all(Case ^ case_suspects, Case ^ case_culprit),
    Useful = list.filter((pred(H::in) is semidet :-
        some [S] (list.member(S, Innocents), clue_clears(Case, Places, H, suspect_id(S)))),
        Case ^ case_clues),
    Sources = list.sort_and_remove_dups(list.map((func(H) = H ^ hc_source), Useful)),
    solutions((pred(N::out) is nondet :-
        subset(Sources, Chosen),
        list.all_true((pred(S::in) is semidet :-
            some [H] (list.member(H, Useful), list.member(H ^ hc_source, Chosen),
                clue_clears(Case, Places, H, suspect_id(S)))), Innocents),
        N = list.length(Chosen)), Sizes),
    ( if Sizes = [First | _] then Min = First else Min = 999 ).

:- pred subset(list(T)::in, list(T)::out) is multi.
subset([], []).
subset([X | Xs], Picked) :-
    subset(Xs, Tail),
    ( Picked = Tail
    ; Picked = [X | Tail]
    ).
:- end_module deduce.
