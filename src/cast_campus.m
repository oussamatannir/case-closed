% Project module M1: cast, campus and movement.
:- module cast_campus.
:- interface.
:- import_module io, list.
:- import_module world.

:- pred load(list(person)::out, list(place)::out, list(string)::out,
    io::di, io::uo) is det.
:- pred parse_role(string::in, role::out) is semidet.
:- func travel_slots(list(place), place_id, place_id) = int.
:- func place_label(list(place), place_id) = string.
:- func person_label(list(person), person_id) = string.
:- pred location(list(place)::in, place_id::in, place::out) is semidet.
:- pred allows(evidence_kind::in, place_kind::in) is semidet.
:- pred evidence(string::in, evidence_kind::out) is semidet.
:- func evidence_label(evidence_kind) = string.
:- pred rows(string::in, list(string)::out, list(string)::out, io::di, io::uo) is det.

:- implementation.
:- import_module bool, maybe, string.

load(People, Places, Errors, !IO) :-
    rows("data/cast.txt", Cast, CastErrors, !IO),
    rows("data/campus.txt", Campus, CampusErrors, !IO),
    list.filter_map(parse_person, Cast, People),
    list.filter_map(parse_place, Campus, Places),
    Errors = CastErrors ++ CampusErrors
        ++ check_rows("data/cast.txt", Cast, list.map((func(P) = P ^ pid), People))
        ++ check_rows("data/campus.txt", Campus, list.map((func(P) = P ^ place_key), Places)).

:- func check_rows(string, list(string), list(string)) = list(string).
check_rows(File, Rows, Ids) = Errors :-
    ( if Rows = [] then Errors = [File ++ ": no data rows"]
      else if not list.same_length(Rows, Ids) then
        Errors = [File ++ ": at least one malformed data row"]
      else if not list.same_length(list.sort_and_remove_dups(Ids), Ids) then
        Errors = [File ++ ": duplicate IDs"]
      else Errors = [] ).

rows(File, Rows, Errors, !IO) :-
    io.open_input(File, Open, !IO),
    ( Open = ok(Stream),
        io.read_file_as_string(Stream, Read, !IO),
        io.close_input(Stream, !IO),
        ( Read = ok(Content),
            Lines = list.map(string.strip, string.split_at_char('\n', Content)),
            Rows = list.filter((pred(L::in) is semidet :-
                L \= "", not string.prefix(L, "#")), Lines),
            Errors = []
        ; Read = error(_, Error), Rows = [],
            Errors = [File ++ ": " ++ io.error_message(Error)]
        )
    ; Open = error(Error), Rows = [],
        Errors = [File ++ ": " ++ io.error_message(Error)]
    ).

:- pred parse_person(string::in, person::out) is semidet.
parse_person(Line, Person) :-
    [Id, RoleText, Flag, Name] = string.split_at_char('|', Line),
    Id \= "", Name \= "",
    parse_role(RoleText, Role),
    ( if Flag = "culprit_allowed", Role = ga then Allowed = yes
      else if (Flag = "never", Role \= student ; Flag = "eligible", Role = student)
      then Allowed = no
      else fail ),
    Person = person(Id, Role, Name, Allowed, no, no, "#334155", no).

parse_role("doctor", doctor).
parse_role("ga", ga).
parse_role("student", student).

:- pred parse_place(string::in, place::out) is semidet.
parse_place(Line, place(Id, Name, Building, Floor, Kind)) :-
    [Id, Name, BuildingText, FloorText, KindText] = string.split_at_char('|', Line),
    Id \= "", Name \= "",
    ( if BuildingText = "blackwood" then Building = blackwood
      else BuildingText = "main", Building = main_building ),
    string.to_int(FloorText, Floor),
    parse_kind(KindText, Kind).

:- pred parse_kind(string::in, place_kind::out) is semidet.
parse_kind("classroom", classroom).
parse_kind("lab", lab).
parse_kind("office", office).
parse_kind("hall", hall).
parse_kind("cafeteria", cafeteria).
parse_kind("entrance", entrance).

location(Places, Id, Place) :-
    find_first_match((pred(P::in) is semidet :- P ^ place_key = Id), Places, Place).

travel_slots(Places, From, To) = Slots :-
    ( if From = To then Slots = 0
      else if location(Places, From, A), location(Places, To, B), A ^ bldg = B ^ bldg
      then Slots = 1
      else Slots = 2 ).

place_label(Places, Id) = (if location(Places, Id, Place) then Place ^ place_name else Id).
person_label(People, Id) = Name :-
    ( if find_first_match((pred(P::in) is semidet :- P ^ pid = Id), People, Person)
      then Name = Person ^ pname else Name = Id ).

evidence("id_swipe", id_swipe).
evidence("printer_log", printer_log).
evidence("moodle_login", moodle_login).
evidence("cafeteria_receipt", cafeteria_receipt).
evidence("wifi", wifi).
evidence("lab_session", lab_session).
evidence("booking", booking).
evidence("key_log", key_log).
evidence("security_log", security_log).

evidence_label(id_swipe) = "ID swipe".
evidence_label(printer_log) = "Printer log".
evidence_label(moodle_login) = "Moodle log".
evidence_label(cafeteria_receipt) = "Cafeteria receipt".
evidence_label(wifi) = "Wi-Fi record".
evidence_label(lab_session) = "Lab PC session".
evidence_label(booking) = "Room booking".
evidence_label(key_log) = "Key log".
evidence_label(security_log) = "Security log".

allows(id_swipe, entrance).
allows(id_swipe, lab).
allows(id_swipe, office).
allows(printer_log, lab).
allows(printer_log, office).
allows(moodle_login, lab).
allows(moodle_login, classroom).
allows(cafeteria_receipt, cafeteria).
allows(wifi, _).
allows(lab_session, lab).
allows(booking, classroom).
allows(booking, lab).
allows(booking, office).
allows(key_log, office).
allows(security_log, entrance).
allows(security_log, hall).
:- end_module cast_campus.

