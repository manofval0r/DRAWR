# Features plan

Win on three things: rulings players trust, no waiting in a group, and a rivalry that carries on after the match. Fix P0 before adding anything.
Source: code read plus reports/DRAWR design and competition.md. Numbers are starting values to tune.

## Verdicts
| Verdict | Feature |
|---|---|
| Keep | Rarity tiers, clover lives, code/link/QR rooms, projector, spectating, Daily 5 with share card and streak |
| Keep, simplify | Solo waves with ghost run (drop boss relics); achievements and locker out of the path to play |
| Change | One match winner by points ("last standing" is an award); third miss in a turn costs 3 s |
| Park | Loki clock siphon and 1.35x bonus, relics, Pack Studio home entry, free-text banter |
| Remove | Client-computed rating, Ola/VP aliases, LLM verdicts |
| Add | Same Prompt, reveal, dispute, rematch, server bots, friend season table, Daily challenge link |

Priority: **P0** fairness and trust (before anything else) · **P1** reasons to play · **P2** reasons to come back · **P3** later. Status: done = on this branch, not yet deployed.

## Fairness and trust
| P | Item | Status |
|---|---|---|
| P0 | Turn race: stale verdicts dropped, timeout waits for an in-time answer | done |
| P0 | No language model decides an answer | done |
| P0 | `/validate` read-only on the draw ledger; Daily scored from answers; device write key | done |
| P0 | Server-owned rating for live matches | done |
| P0 | Adding a bot keeps the room | done |
| P0 | Word fragments ask "Did you mean?" instead of scoring | done |
| P0 | Persist room state once per turn; hibernating WebSockets | open |
| P0 | Seat secret for reconnects (`playerId` is public) | open |
| P0 | Rate limit `/validate` and leaderboard posts per IP | open |
| P1 | Dispute button: room majority restores points in that room, queues owner review | open |
| P1 | Server-run Daily session (first attempt counts, answers checked live) | open |

## Answer and question checking
Order, first hit wins: exact/alias, typo or full phonetic spelling, D1 cache of confirmed answers, Wikipedia/Wikidata against `verifyRule`, then "Did you mean X?". Measured by `scripts/eval/eval-answers.mts` (156 cases, offline): 98.7% accuracy, p95 2.5 ms. The network tier is not measured yet.

| P | Item |
|---|---|
| P1 | Say why an answer failed: used, wrong category, not found, or "couldn't check" (no penalty) |
| P1 | Lone first names and first words ("Isaac", "Holy") still score: suggest instead |
| P1 | Grow the labelled set from real disputes; add a live Wikipedia latency run; cache rejections 7 days |
| P1 | Pack CI: `verifyRule` on open prompts, no alias on two answers, minimum pool 40/20/8, no undated "current" |
| P2 | Retire prompts with >15% disputed or >50% timeouts after 30 plays |

## Features
| P | Feature | Why |
|---|---|---|
| P1 | End-of-question reveal: everyone's picks, three rare answers nobody found | The moment friends talk about |
| P1 | One-tap rematch (same room, same seats) | Cheapest way to get a second game |
| P1 | "Did you mean" as a tappable chip (redesign) | Typing it again is slow on a timer |
| P2 | Friend group: saved table with head-to-head and rarest find | Rivalry that outlives a room |
| P2 | "Beat my Daily 5" link, spoiler-free | Free growth |
| P2 | Seasons (monthly) on friend and daily boards | Fresh start for late joiners |
| P3 | Player-made packs, reviewed before public | Only once dispute tooling exists |

## Modes
| P | Mode | Rules |
|---|---|---|
| P1 | **Same Prompt** | All answer at once; 5 prompts, 30 s, one locked answer; identical answers score 0; reveal together. Default for 4+ once playtested: 10 players on 20 s turns wait about 3 minutes |
| keep | Circle | Turns, lives, no repeats. Default for 2-3 |
| keep | Daily 5 | Same prompts for everyone |
| keep | Practice (solo waves and ghost) | No rating effect |
| P3 | Teams of two | Pooled points, shared used-answer list |

## Bots
Now: server bots answer from curated answers, miss 18% of turns, skip the ledger and rating.

| P | Item |
|---|---|
| P1 | Three levels below; labelled as bots; difficulty chosen by host |
| P1 | Occasionally try a used or wrong answer, so they look fallible |
| P2 | Per-bot strong and weak categories; simulate 1,000 matches to check the order holds |

| Bot | Finds answer | Wrong/duplicate try | Rarity | Median delay |
|---|---|---|---|---|
| Rookie | 65% | 20% | common | 11 s |
| Valor | 82% | 10% | clever | 8 s |
| Loki | 93% | 4% | obscure | 6 s (no clock siphon) |

## Rarity and ranking
| P | Item |
|---|---|
| P1 | One winner by points; "last standing" is an award |
| P2 | Seed rarity within each prompt from QRank (check licence), then blend `(30*seed + n*observed)/(30+n)`, frozen weekly, excluding bots and practice |
| P2 | Unknown verified answers start at Obscure; "Drawn Once" means first this season, all-time first stays as credit; show "picked by 3%" |
| P2 | Friend season table: points by finish 5/3/2/1, best 10 matches |
| P3 | Global rating with OpenSkill, server matches only, "Provisional" for 10 matches |

## Retention
| P | Item |
|---|---|
| P1 | Daily streak with freeze (exists); share card shows rarity squares, no spoilers |
| P1 | Rematch and reveal (above) |
| P2 | Weekly recap: rarest find, rival, streak |
| P2 | Opt-in reminder notification for the Daily, once a day at most |
| P3 | Cosmetic unlocks for play, never for power |

## Edge cases
| P | Case | Intended behaviour |
|---|---|---|
| P0 | Room restarts mid-match | Restore from the last turn (open) |
| P0 | Reconnect or second tab with the same ID | Seat secret; newest socket wins (open) |
| P1 | Every human leaves a bot room | End the match; stop the alarm (open) |
| P1 | Host leaves | Next human becomes host (done) |
| P1 | Wikipedia down or slow | "Couldn't check", no penalty (open) |
| P1 | Old app talking to new server | Daily post rejected and `add_bot` needs both updated: ship together |
| P1 | New app talking to old server | `add_bot` is ignored: deploy the server first or together |
| P2 | Player joins mid-match | Spectates, seated next match |
| P2 | Two players send the same word at once | First verdict wins, the other is "already used" |
| P2 | Clock skew, app backgrounded | Server deadline is authoritative |
| P2 | Non-Latin input, emoji, 80-character names | Normalise, truncate, never crash |

## Free-tier guardrails
Batch D1 writes, one save per turn, typing updates at most 2/s, cache rejections 7 days, limit live lookups per player, curated packs must work with Wikipedia and D1 down.

## Exit tests
Race and restart tests pass, forged scores rejected; on 300 hand-labelled answers under 2% wrong accepts and 5% wrong rejects; 3 real groups choose Same Prompt again before it becomes default.

Not building: accounts, chat, currency, more packs, LLM features, public matchmaking.
