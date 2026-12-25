% Project module M4: play the opening on an interactive terminal.
:- module skit_player.
:- interface.
:- import_module io, list.
:- import_module game.
:- pred play(list(game_event)::in, io::di, io::uo) is det.

:- implementation.
:- import_module string.

play(Scenes, !IO) :-
    interactive(IsTerminal, !IO),
    ( if IsTerminal = 1 then
        io.write_string("[Press Enter to skip the opening]\n", !IO),
        play_beats(Scenes, !IO)
    else
        list.foldl(print_beat, Scenes, !IO)
    ).

:- pred print_beat(game_event::in, io::di, io::uo) is det.
print_beat(game_event(_, Text), !IO) :-
    io.write_string(Text ++ "\n", !IO).

:- pred play_beats(list(game_event)::in, io::di, io::uo) is det.
play_beats([], !IO).
play_beats([Beat | Beats], !IO) :-
    print_beat(Beat, !IO),
    ( if Beats = [_ | _] then
        io.flush_output(!IO),
        wait_for_skip(2800, Skip, !IO),
        ( if Skip = 1 then true
        else play_beats(Beats, !IO)
        )
      else true ).

:- pred interactive(int::out, io::di, io::uo) is det.
:- pred wait_for_skip(int::in, int::out, io::di, io::uo) is det.

:- pragma foreign_decl("C", "
#include <stdio.h>
#if defined(_WIN32)
    #include <conio.h>
    #include <io.h>
    #include <windows.h>
#else
    #include <sys/select.h>
    #include <unistd.h>
#endif
").

:- pragma foreign_proc("C",
    interactive(Ready::out, _IO0::di, _IO::uo),
    [will_not_call_mercury, promise_pure, thread_safe],
"
#if defined(_WIN32)
    Ready = (_isatty(_fileno(stdin)) && _isatty(_fileno(stdout))) ?
        1 : 0;
#else
    Ready = (isatty(STDIN_FILENO) && isatty(STDOUT_FILENO)) ?
        1 : 0;
#endif
").

:- pragma foreign_proc("C",
    wait_for_skip(Milliseconds::in, Skip::out, _IO0::di, _IO::uo),
    [will_not_call_mercury, promise_pure, not_thread_safe],
"
    Skip = 0;
#if defined(_WIN32)
    for (MR_Integer elapsed = 0; elapsed < Milliseconds; elapsed += 20) {
        if (_kbhit() && _getch() == '\\r') {
            Skip = 1;
            break;
        }
        Sleep(20);
    }
#else
    fd_set inputs;
    FD_ZERO(&inputs);
    FD_SET(STDIN_FILENO, &inputs);
    struct timeval delay = { Milliseconds / 1000, (Milliseconds % 1000) * 1000 };
    if (select(STDIN_FILENO + 1, &inputs, NULL, NULL, &delay) > 0) {
        int ch;
        do {
            ch = getchar();
        } while (ch != '\\n' && ch != EOF);
        Skip = 1;
    }
#endif
").
:- end_module skit_player.
