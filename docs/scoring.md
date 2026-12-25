# Scoring

Numbers come from `packages/shared/src/rarity.ts`, `leaderboard.ts`, `turn-timer.ts` and `ola.ts`.

## Points per accepted answer
| Tier | Rarity score | Points |
|---|---|---|
| Common | under 0.35 | 1 |
| Clever | 0.35+ | 3 |
| Obscure | 0.65+ | 8 |
| Phantom | 0.85+ | 16 |
| Drawn Once | 0.90+ and never drawn before | 30 |

A "buzzer beater" (under 1.5 s left) is a badge only: no extra points. Bots never claim Drawn Once. Solo endless against Loki, or with the wax magnifier relic, multiplies Obscure and better by 1.25 each.

## What standing buys (rooms, including on-device practice)
Players are ranked by points; ties go to whoever joined first. `n` is the number of seats, 2 to 10, counting knocked-out ones.

**Bonus time** for the top `max(1, floor(0.4 n))` players with more than 0 points: +3 s on the turn clock and a 3 s grace period (otherwise 2.2 s with 2+ leaves, 1.5 s on the last leaf).

| Players | Bonus-time places | Clover for 1st | Clover for 2nd |
|---|---|---|---|
| 2-3 | 1 | 4 questions in a row on top | none |
| 4 | 1 | 5 | none |
| 5 | 2 | 5 | none |
| 6-7 | 2 | 5 | 8 questions in a row in 2nd |
| 8-9 | 3 | 5 | 8 |
| 10 | 4 | 5 | 8 |

A streak is counted each time a question ends, and resets on losing the place. A clover reward adds one leaf, with no upper limit; knocked-out players get nothing.

## Solo
No ranking. Each wave needs a points quota and a minimum number of answers. Clearing a boss wave (every 5th, common answers refused) adds a leaf.

## Match winners and rating
Two winners: last with leaves (ties by leaves, then points) and most points. Live matches with 2+ people are rated by the server, weighted 60% points rank and 40% survival rank.

## Verified, and gaps
| Check | Result |
|---|---|
| Live rooms apply bonus time and streak clovers | Yes, tested (`bot-levels-typing.test.ts`) |
| Bots earn the same perks | Yes, they are ordinary seats |
| On-device practice awards streak clovers | Was missing; fixed in the app, not run on a device |
| App shows the bonus badge in live rooms | It ignored the server's standings; fixed, not run |
| Solo boss-wave leaf | Present in code |
| Knocked-out players still occupy ranked places | Open: a knocked-out leader can hold the only bonus slot |
| `TOP_40_BONUS_TIME_MS` (2500) in `leaderboard.ts` is unused; the real bonus is 3000 | Cleanup |
