% Project module M3.
%
% 03_case_code.m : case codes for replay and sharing.
%
%   CC-<E|M|H>-<6 characters>        for example  CC-H-7F3K2Q
%
% The 6 characters are a 30-bit seed in Crockford base-32: the digits 0-9
% and the letters A-Z without I, L, O, U, so a code is easy to read aloud.
% The same code always rebuilds the same case.

:- module case_code.
:- interface.

:- import_module world.

:- type seed == int.                    % 0 .. 2^30 - 1

:- func encode(difficulty, seed) = string.

    % Fails on a malformed code. Accepts lower case, and reads O as 0 and
    % I or L as 1 (the Crockford rule for typing mistakes).
:- pred decode(string::in, difficulty::out, seed::out) is semidet.

    % The seed for re-roll number N of a code. Deterministic, so a case that
    % needed re-rolls still reproduces from its code.
:- func derive_seed(seed, int) = seed.

%---------------------------------------------------------------------------%

:- implementation.

:- import_module char.
:- import_module int.
:- import_module maybe.
:- import_module list.
:- import_module string.

:- func alphabet = string.
alphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ".

encode(Level, Seed) =
    "CC-" ++ level_letter(Level) ++ "-" ++ digits(Seed, 6).

    % The last N base-32 digits of a number, most significant first.
:- func digits(int, int) = string.
digits(N, Count) = Result :-
    ( if Count =< 0 then Result = ""
      else
        Rest = digits(N // 32, Count - 1),
        Last = string.from_char(string.det_index(alphabet, N mod 32)),
        Result = Rest ++ Last ).

:- func level_letter(difficulty) = string.
level_letter(easy) = "E".
level_letter(medium) = "M".
level_letter(hard) = "H".

decode(Code, Level, Seed) :-
    string.to_upper(Code) = Upper,
    string.length(Upper) = 11,
    string.prefix(Upper, "CC-"),
    string.index(Upper, 3, LevelChar),
    letter_level(LevelChar, Level),
    string.index(Upper, 4, '-'),
    Tail = string.right(Upper, 6),
    list.foldl(add_digit, string.to_char_list(Tail), yes(0)) = yes(Seed).

:- pred letter_level(char::in, difficulty::out) is semidet.
letter_level('E', easy).
letter_level('M', medium).
letter_level('H', hard).

:- func add_digit(char, maybe(int)) = maybe(int).
add_digit(C, yes(Acc)) =
    ( if value_of(fix_typo(C), V) then yes(Acc * 32 + V) else no ).
add_digit(_, no) = no.

:- func fix_typo(char) = char.
fix_typo(C) = (if C = 'O' then '0' else if (C = 'I' ; C = 'L') then '1' else C).

:- pred value_of(char::in, int::out) is semidet.
value_of(C, V) :- string.sub_string_search(alphabet, string.from_char(C), V).

    % Mix the seed and the attempt number with a few shifts and xors.
derive_seed(Seed, Attempt) =
    ((Seed * 1103515245 + Attempt * 12345 + 1) `xor` (Seed `unchecked_right_shift` 7))
        /\ 0x3FFFFFFF.

:- end_module case_code.


