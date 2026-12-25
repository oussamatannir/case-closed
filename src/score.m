% Project module M4.
%
% 08_score.m : actions, hints, points and detective rank.
%
%   Actions per case: Easy 10, Medium 8, Hard 6 (`go` and `ask` cost 1)
%   Hints: at most 3.   Accusations: 2 tries.
%   Points start at 100: -2 per action, -15 per hint, -30 per wrong accusation.
%   Ranks: Rookie < 40, Constable 40-59, Inspector 60-74,
%          Detective 75-89, Sherlock 90+.
%
% rank_of/1 is `det`: the compiler checks that every number of points maps
% to exactly one rank.

:- module score.
:- interface.

:- import_module world.

:- type tally
    --->    tally(
                t_actions   :: int,
                t_hints     :: int,
                t_wrong     :: int
            ).

:- type rank
    --->    rookie
    ;       constable
    ;       inspector
    ;       detective
    ;       sherlock.

:- func actions_for(difficulty) = int.
:- func max_hints = int.
:- func max_wrong = int.

:- func points(tally) = int.
:- func rank_of(int) = rank.
:- func rank_name(rank) = string.

%---------------------------------------------------------------------------%

:- implementation.

:- import_module int.

actions_for(easy) = 10.
actions_for(medium) = 8.
actions_for(hard) = 6.

max_hints = 3.
max_wrong = 2.

points(tally(Actions, Hints, Wrong)) =
    int.max(0, 100 - 2 * Actions - 15 * Hints - 30 * Wrong).

rank_of(Points) = Rank :-
    (   if      Points < 40 then Rank = rookie
        else if Points < 60 then Rank = constable
        else if Points < 75 then Rank = inspector
        else if Points < 90 then Rank = detective
        else                     Rank = sherlock
    ).

rank_name(rookie) = "Rookie".
rank_name(constable) = "Constable".
rank_name(inspector) = "Inspector".
rank_name(detective) = "Detective".
rank_name(sherlock) = "Sherlock".

:- end_module score.
