% Read-only view of the Mercury game for the 2D desktop interface.
:- module visual_data.
:- interface.
:- import_module list, game, world.
:- func snapshot(game_state) = string.
:- func catalog(list(scenario)) = string.
:- func quote(string) = string.

:- implementation.
:- import_module cast_campus, char, deduce, int, score, string.

catalog(Scenarios) = array(list.map((func(S) = object([
    field("id", quote(S ^ sc_id)), field("title", quote(S ^ sc_title)),
    field("story", quote(S ^ sc_story)),
    field("levels", array(list.map((func(L) = quote(level_name(L))), S ^ sc_levels)))
])), Scenarios)).

snapshot(State) = object([
    field("code", quote(State ^ code)), field("scenario", quote(Sc ^ sc_id)),
    field("title", quote(Sc ^ sc_title)), field("story", quote(Sc ^ sc_story)),
    field("location", quote(Sc ^ sc_place)), field("slot", number(crime_slot(Case))),
    field("level", quote(level_name(Case ^ case_level))),
    field("actions", number(actions_for(Case ^ case_level) - Stats ^ t_actions)),
    field("actionLimit", number(actions_for(Case ^ case_level))),
    field("hints", number(int.min(max_hints, list.length(Case ^ case_suspects) - 1)
        - Stats ^ t_hints)),
    field("tries", number(max_wrong - Stats ^ t_wrong)),
    field("points", number(points(Stats))), field("rank", quote(rank_name(rank_of(points(Stats))))),
    field("phase", quote(phase_name(State ^ status))),
    field("client", quote(Case ^ case_client ^ pname)),
    field("places", array(list.map(place_item(State), list.filter(
        (pred(P::in) is semidet :- list.member(P ^ place_key, Sc ^ sc_places)), State ^ campus)))),
    field("people", array(list.map(person_item(State),
        list.sort_and_remove_dups(list.map(suspect_person, Case ^ case_suspects) ++ Case ^ case_witnesses)))),
    field("clues", array(list.map(clue_item(State), State ^ known)))
] ++ End) :-
    Case = State ^ mystery,
    Sc = Case ^ case_scenario,
    Stats = State ^ stats,
    ( if State ^ status = investigating then End = []
      else End = [
        field("culprit", quote(suspect_id(Case ^ case_culprit))),
        field("truth", array(list.filter_map(
            (func(whereabouts(Id, Slot, Place)::in) = (Row::out) is semidet :-
                list.member(Id, list.map(suspect_id, Case ^ case_suspects)),
                Row = object([field("person", quote(Id)), field("place", quote(Place)),
                    field("slot", number(Slot))])), Case ^ case_truth)))
      ] ).

:- func phase_name(phase) = string.
phase_name(investigating) = "investigating".
phase_name(solved) = "solved".
phase_name(failed) = "failed".

:- func level_name(difficulty) = string.
level_name(easy) = "easy".
level_name(medium) = "medium".
level_name(hard) = "hard".

:- func place_item(game_state, place) = string.
place_item(State, Place) = object([
    field("id", quote(Id)), field("name", quote(Place ^ place_name)),
    field("building", quote((if Place ^ bldg = blackwood then "Blackwood" else "Main"))),
    field("floor", number(Place ^ floor)),
    field("travel", number(travel_slots(State ^ campus, Id, State ^ mystery ^ case_scenario ^ sc_place))),
    field("visited", (if list.member(at_place(Id), State ^ visited) then "true" else "false"))
]) :- Id = Place ^ place_key.

:- func person_item(game_state, person) = string.
person_item(State, Person) = object([
    field("id", quote(Id)), field("name", quote(Person ^ pname)),
    field("role", quote(role_name(Person ^ prole))),
    field("suspect", (if list.member(Id, list.map(suspect_id, State ^ mystery ^ case_suspects)) then "true" else "false")),
    field("visited", (if list.member(from_person(Id), State ^ visited) then "true" else "false"))
]) :- Id = Person ^ pid.

:- func role_name(role) = string.
role_name(doctor) = "Faculty".
role_name(ga) = "Graduate assistant".
role_name(student) = "Student".

:- func clue_item(game_state, held_clue) = string.
clue_item(State, Held) = object([
    field("text", quote(describe(State, Held))), field("type", quote(Kind)),
    field("source", quote(Source)), field("person", quote(Person)),
    field("place", quote(Place)), field("slot", number(Slot))
]) :-
    ( Held ^ hc_source = at_place(Source)
    ; Held ^ hc_source = from_person(Source)
    ),
    ( Held ^ hc_clue = placed(_, Person, Place, Slot), Kind = "record"
    ; Held ^ hc_clue = witness_saw(_, Person, Place, Slot), Kind = "testimony"
    ; Held ^ hc_clue = trace(_, Place, Slot, _), Kind = "trace", Person = ""
    ; Held ^ hc_clue = sound_heard(_, Place, Slot), Kind = "sound", Person = ""
    ).

:- func number(int) = string.
number(N) = string.int_to_string(N).

:- func object(list(string)) = string.
object(Fields) = "{" ++ string.join_list(",", Fields) ++ "}".
:- func array(list(string)) = string.
array(Items) = "[" ++ string.join_list(",", Items) ++ "]".
:- func field(string, string) = string.
field(Key, Value) = quote(Key) ++ ":" ++ Value.

quote(Text) = "\"" ++ string.join_list("", list.map(escape, string.to_char_list(Text))) ++ "\"".

:- func escape(char) = string.
escape(C) = Encoded :-
    Code = char.to_int(C),
    ( if Code = 34 then Encoded = "\\\""
      else if Code = 92 then Encoded = "\\\\"
      else if Code < 32 then Encoded = string.format("\\u%04x", [i(Code)])
      else Encoded = string.from_char(C) ).
:- end_module visual_data.
