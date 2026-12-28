# Design review log

Scores come from a separate Sonnet critic given only the screens, the page and the requirements. The owner adds their own score in the last column.

| Phase | Round | Critic | Main reasons | Owner |
|---|---|---|---|---|
| 1 demo | 1 | 7.4 | Distinctive and derived from the mechanics. But landscape hid the names of taken answers, some labels dropped at random, nine of ten players were anonymous, long questions got too narrow, and the last seconds were too quiet. | |
| 1 demo | 2 | 8.3 | Urgency, landscape and the lobby read well. But crowded skies dropped answers without saying so, the taken list was hidden behind plain text, names were cut without an ellipsis, and scroll fades looked like disabled rows. | |
| 1 demo | after 2 | not re-scored | Round 2 fixes are in the demo: a visible "taken" button, "+N more" when the sky is full, a two-column list in landscape, ellipses, lighter fades. Rounds 3 and 4 were kept for the app itself to save budget. | |
| 2 app | 1 | 8.2 | Strong identity, urgent last seconds, clear reveal. But the answer pop-up covered the rarity guide, a clue squeezed the question in landscape, the solo goal was cut off, scroll areas gave no cue, and side screens felt plain. | |
| 2 app | 2 | 7.8 | A new, stricter critic. Real defects: a rejected answer hid Send in landscape, the alarm frame covered controls, small and landscape turns lost the players, the header wrapped badly. Taste: side screens feel empty next to the turn. | |
| 2 app | 3 | 8.7 | Earlier defects confirmed fixed. Left: a scroll arrow over text, the error covering the header in landscape, a cramped 320 px header, and empty skies on profile, leaderboard and pack studio. | |
| 2 app | 4 (last allowed) | 9.1 | No blocking defects. Two phone defects: pack answers and profile answers crowded out of a small sky. Taste: landscape home and lobby cards still roomy, desktop turn has a wide middle. | |

After round 4 the two phone defects were fixed (the title shrinks so the answers fit, and "+N more" shows whenever some do not). That fix has not been re-scored. The 9.5 target was not reached.

## Owner review of the first demo

Relayed by the supervisor session: aesthetics 7/10, usability 4/10. The owner's own comments on the demo said it was too small, the rankings made no sense, the players looked like a team, the clovers and leaderboard were weak, space was wasted, the clock lacked urgency, and opponents should stand on opposing sides.

What changed: you and your rival stand on opposite sides with large scores and clovers; live typing shows above each head; the clock has three stages; the rarity ladder shows only when an answer scores; results are a full-screen climb; ten redesigned characters; topics own their colours; solo offers your past self, Valor or Loki; Same Prompt, room rules, bot levels, predictions and votes have screens. The demo now runs the app's own components. The owner has not scored this version yet.

A critic then scored this version using the owner's list as the criteria.

| Round | Critic | Main reasons |
|---|---|---|
| 5 | 7.3 | First score against the owner's list. Crowded landscape results, small clovers, a rank list over the rival on desktop. |
| 6 | 8.1 | Those were mostly fixed. Left: missing gaps to the winner and a weak landscape headline on results. |
| 7 (last) | 8.3 | Passes: rivals, clock, typing above heads, results, characters, selected states. Partly: clovers in the small strips, the amount of plain sky on the lobby, daily and progress screens, a faint ladder, long answers and names cut short on small screens. |

The target was above 8.2, so it is met by a small margin. The critic saw still pictures only, not motion, sound or touch.

After round 7 only wording changed: "How to play" no longer calls the clock a sun.

## Second owner review, on the live app

New requests: no popup cards, drawers instead; characters redone (cooler, older, not smiley); the countdown back in the background with a much stronger pulse; a better turn change; a settings page with character, name and reduced motion; new music.

| Round | Critic | Main reasons |
|---|---|---|
| 8, characters only | direction A picked | Flock 7, Cut Shapes 5, Expedition 5 (rounded averages). Ten drawing fixes listed and made. |
| 9, drawers and first Flock | 7.6 | Drawers and settings pass. Lone Rules button, clipped focus ring, a wrapped option, wrapping titles. Fixed. |
| 10, background countdown, turn change, heavier-lidded birds | 6.8 | A new critic marked every request "partly". Number ran into the scores, was buried when sideways, bird edges showed under the turn change, podium text cramped, guide too faint. Fixed after the score, not scored again. Still open: it finds outlined birds a little family-friendly, other players small on phones with 10 players, and the top of the lobby empty. |


## Third owner review: the background and every screen

The owner likes the answer board and the question card, but found the background's response "pretty bad". Films of the old version showed why: typing, wrong answers and taken answers changed nothing in the sky. It was rebuilt to react to each event (see "The sky reacts" in the design system). Before and after clips are in `clips/` and in the demo under "Background: before and after". No critic has scored this version.

Speed, measured in Chrome with the processor slowed four times, the worst case because the web has no native driver: 35 to 49 frames a second on your turn, against 55 for the old sky. At normal speed it holds 60. No real phone has been measured.

Fixed while going through every screen in five sizes:

- Results: the light stopped at a hard line under the top bar, confetti covered the rating, and "10 behind" broke over two lines.
- Desktop turn: taken answers shrank to 13 px exactly when it was your turn. They now stay at 18 px or more.
- Desktop turn: a long rival name ran into the question.
- Small phones (320 wide): the two clovers touched, and a new answer could land on top of the other players.
- Messages such as "did not match" pushed the whole screen up. They now float over it.
- Live rooms: a refused answer now gets the same reaction as in practice.
- Today's five: the start screen was nearly empty. It now lists what each kind of answer is worth.
- Daily leaderboard on desktop: the last symbol was cut off.
- Ledger: the empty page now offers a game.
- Home: the example line sat against the edge and broke on small phones.

Then added: betting with chips for spectators and knocked-out players. Building it showed that "Just watch" and "Show this room on a big screen" had never connected to the room; they played an invented match. Both now watch the real one. Checked with `src/play-bets.cjs` against the real server code on a local database. No critic has scored the betting screens.

Speed, second pass: the play screen was redrawn on every clock tick (ten a second). Now only the turning sky is. Six runs each, side by side with the old sky, processor slowed four times: your turn 50 to 56 frames a second (old 42 to 49), last seconds 42 to 48 (old 32 to 49), rival's turn 49 to 56 (old 47 to 58). These replace the numbers above.

## Improvement loop

Scores are my own, out of 10, from screenshots in up to four sizes. They are not from an independent critic.

| Round | Lowest | What was wrong | Now |
|---|---|---|---|
| 1 | 2 | A full, unreachable or closed room looked exactly like being in it, and a dropped live match kept playing by itself on the phone | 9: each case has its own screen and a way forward; live matches are never decided on the device |
| 1 | 2 | An unknown address showed a black developer page | 8.5 |
| 1 | 4 | Offline leaderboard said "can't reach the server" and "nobody has played" together | 8.5 |
| 2 | 6 | Invite and empty ledger were half blank | 8.5 |
| 2 | 7 | Leaderboard dates filled four rows on a phone | 8.5 |

Not judged: sound, vibration and feel on a real phone. Script for the failure states: `src/bad-day.cjs`.
