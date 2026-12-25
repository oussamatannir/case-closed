% Project module M1.
%
% 01_world.m : the shared types of Case Closed.
%
% Everything the other modules agree on lives here: people, places,
% time slots, evidence, clues, and the case itself.
%
% THE KEY RULE: only students, and GAs marked "can be guilty" in the cast
% file, can be suspects or culprits. Doctors never can. The TYPE SYSTEM
% enforces it: `suspect` is abstract, and the only way to build one is
% make_suspect/2, which is semidet and FAILS for doctors and unmarked GAs.
% Any predicate that takes a `suspect` can therefore never be handed a
% doctor, and the compiler checks that for us.

:- module world.
:- interface.

:- import_module bool.
:- import_module list.
:- import_module maybe.

%---------------------------------------------------------------------------%
% People

:- type person_id == string.

:- type role
    --->    doctor
    ;       ga                  % every TA is a GA (design decision)
    ;       student.

:- type person
    --->    person(
                pid         :: person_id,
                prole       :: role,
                pname       :: string,
                guilt_ok    :: bool,            % "can be guilty" mark, GAs only
                home_place  :: maybe(place_id), % usual place
                quirk       :: maybe(string),   % one light line for dialogue
                colour      :: string,          % "#RRGGBB" portrait colour
                portrait    :: maybe(string)    % path to the ANSI portrait
            ).

    % A person who is allowed to be guilty. Abstract on purpose.
:- type suspect.

:- pred make_suspect(person::in, suspect::out) is semidet.
:- func suspect_person(suspect) = person.
:- func suspect_id(suspect) = person_id.

%---------------------------------------------------------------------------%
% Places

:- type place_id == string.

:- type building
    --->    blackwood
    ;       main_building.

:- type place_kind
    --->    classroom
    ;       lab
    ;       office
    ;       hall
    ;       cafeteria
    ;       entrance.

:- type place
    --->    place(
                place_key   :: place_id,
                place_name  :: string,
                bldg        :: building,
                floor       :: int,
                kind        :: place_kind
            ).

%---------------------------------------------------------------------------%
% Time: the day is cut into 10-minute slots numbered 0 (00:00) .. 143.

:- type slot == int.

:- pred time_to_slot(string::in, slot::out) is semidet.   % "13:42" -> 82
:- func slot_to_time(slot) = string.                      % 82 -> "13:40"

%---------------------------------------------------------------------------%
% Evidence and clues

:- type evidence_kind
    --->    id_swipe
    ;       printer_log
    ;       moodle_login
    ;       cafeteria_receipt
    ;       wifi
    ;       lab_session
    ;       booking
    ;       key_log
    ;       security_log.

    % Where a clue is held: reading a place's records, or asking a person.
    % Visiting the source costs one action and reveals the clue.
:- type source
    --->    at_place(place_id)
    ;       from_person(person_id).

    % A clue is one fact. No clue ever says who the culprit is outright;
    % the solver combines them.
:- type clue
    --->    placed(evidence_kind, person_id, place_id, slot)
            % a record puts this person at this place in this slot
    ;       trace(evidence_kind, place_id, slot, string)
            % an unnamed record of the crime itself (a print job, a login)
    ;       witness_saw(person_id, person_id, place_id, slot)
            % witness, person seen, where, when
    ;       sound_heard(string, place_id, slot).
            % for example a phone shutter tick heard in a lab exam

%---------------------------------------------------------------------------%
% The case

:- type difficulty
    --->    easy
    ;       medium
    ;       hard.

:- type scenario
    --->    scenario(
                sc_id       :: string,
                sc_title    :: string,
                sc_story    :: string,
                sc_object   :: string,
                sc_place    :: place_id,        % the crime place
                sc_places   :: list(place_id),  % the stops on the map
                sc_from     :: slot,            % crime window
                sc_to       :: slot,
                sc_evidence :: list(evidence_kind),
                sc_client   :: role,
                sc_pool     :: role,            % who may be a suspect
                sc_twists   :: list(twist),
                sc_levels   :: list(difficulty),
                sc_flavour  :: maybe(string)
            ).

:- type twist
    --->    liar                % the culprit lies when questioned
    ;       mistaken_witness.   % one honest witness gets a detail wrong

:- type the_case
    --->    the_case(
                case_scenario   :: scenario,
                case_level      :: difficulty,
                case_client     :: person,
                case_suspects   :: list(suspect),
                case_culprit    :: suspect,
                case_witnesses  :: list(person),
                case_clues      :: list(held_clue),
                case_truth      :: truth          % kept hidden until the recap
            ).

:- type held_clue
    --->    held_clue(
                hc_source   :: source,
                hc_clue     :: clue,
                hc_noise    :: bool     % a red herring, not needed for the proof
            ).

    % The hidden truth: where every person really was, slot by slot.
:- type truth == list(whereabouts).

:- type whereabouts
    --->    whereabouts(person_id, slot, place_id).

%---------------------------------------------------------------------------%
%---------------------------------------------------------------------------%

:- implementation.

:- import_module int.
:- import_module string.

:- type suspect
    --->    suspect(person).

make_suspect(Person, suspect(Person)) :-
    eligible(Person ^ prole, Person ^ guilt_ok).

    % Doctors have no clause, so they always fail. A GA needs the mark.
:- pred eligible(role::in, bool::in) is semidet.

eligible(student, _).
eligible(ga, yes).

suspect_person(suspect(P)) = P.
suspect_id(suspect(P)) = P ^ pid.

time_to_slot(String, Slot) :-
    [HourStr, MinStr] = string.split_at_char(':', String),
    string.to_int(HourStr, Hour),
    string.to_int(MinStr, Min),
    Hour >= 0, Hour =< 23,
    Min >= 0, Min =< 59,
    Slot = Hour * 6 + Min // 10.

slot_to_time(Slot) = string.format("%02d:%02d", [i(Slot // 6), i((Slot mod 6) * 10)]).

:- end_module world.
