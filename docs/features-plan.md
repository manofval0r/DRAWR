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

## P0: make results true
1. Turn race: drop stale verdicts; hold the timeout while an in-time answer is being checked.
2. LLM never decides: only Wikipedia/Wikidata confirms. Purge `cached_fallback_answers` (rows don't record their judge).
3. `/validate` is read-only and rate limited; only rooms and server-run Daily write the ledger.
4. Server-owned Daily: submit answers, server computes the score; first attempt counts.
5. Adding a bot must not close the room.
6. Persist room state once per turn (only config is saved today); hibernating WebSockets.
7. Seat secret for reconnects: `playerId` is visible in snapshots and leaderboards.

## P1: trust, bots, best mode
**Answer validation, first hit wins:** exact/alias accepts; typo, phonetic or prefix asks "Did you mean X?" (never auto-accept); D1 cache of confirmed answers; Wikipedia/Wikidata against the question's `verifyRule`; source down means "Couldn't check", no penalty. Say why an answer failed. Dispute button: room majority restores points in that room only and queues owner review.

**Question validation (CI):** fail on missing `verifyRule` on open prompts, an alias pointing to two answers, too few answers (40 open / 20 medium / 8 tight), "current"/"latest" without a date, or no common-to-obscure spread. Retire prompts with >15% disputed or >50% timeouts after 30 plays. Fix weak prompts before adding packs.

**Modes (three):**
- Same Prompt (new): everyone answers at once, 5 prompts of 30 s, matching answers score 0, reveal together. Default for 4+ once playtested (10 players on 20 s turns wait about 3 minutes).
- Circle: turns, lives, no repeats. Default for 2-3.
- Daily 5. Solo waves sit under "Practice".

Reveal in all modes (rarest pick, three rare answers nobody found). One-tap rematch.

**Bots** run in the room object through the same submit path as people, labelled, never writing to ledger or ratings:
| Bot | Finds answer | Wrong/duplicate try | Rarity | Median delay |
|---|---|---|---|---|
| Rookie | 65% | 20% | common | 11 s |
| Valor | 82% | 10% | clever | 8 s |
| Loki | 93% | 4% | obscure | 6 s |

Long-tailed random delays; two strong and two weak categories each.

## P2: rarity and ranking
- Seed rarity within each prompt from QRank popularity (check licence). Blend: `(30*seed + n*observed)/(30+n)`, freeze weekly, exclude bots and practice. Unknown verified answers start at Obscure. "Drawn Once" means first this season; all-time first stays as a credit. Show "picked by 3%".
- Friend season table first (points by finish 5/3/2/1, best 10, head-to-head), with a guest ID and recovery code.
- Daily board: friends, then global.
- Global rating last, only from server-run matches with 2+ humans; OpenSkill; "Provisional" for 10 matches; reset client-owned ratings.
- "Beat my Daily 5" link. One product name (Wayward / DRAWR / Deepcut).

## Free-tier guardrails
Batch D1 writes, one save per turn, typing updates at most 2/s, cache rejections 7 days, limit live lookups per player, curated packs must work with Wikipedia and D1 down.

## Exit tests
Race and restart tests pass, forged scores rejected; on 300 hand-labelled answers under 2% wrong accepts and 5% wrong rejects; 3 real groups choose Same Prompt again before it becomes default.

Not building: accounts, chat, currency, more packs, LLM features, public matchmaking.
