# Review log

## Round 1: independent Sonnet QA, given the requirements and the diff only. Score 6/10

| # | Finding | Outcome |
|---|---|---|
| 1 | Anyone could join a live room as another player and move their rating | Fixed: `join` carries the write key. Farming with two identities of your own stays open (needs accounts or rate limits) |
| 2 | Daily replay accepted 40 answers in wave 1 | Fixed with the client's wave rules. The tester's "one answer per wave" premise was wrong (a wave needs 5+); checking it showed the 40 cap also cut off honest runs, now fixed |
| 3 | Old app builds cannot post Daily scores; deploy order matters | Accepted: keeping the old path keeps forging open. Documented |
| 4 | Old LLM verdicts still in the cache | Fixed: migration 0007 |
| 5 | Add bot did nothing after the first match | Fixed |
| 6 | Lone host lost the room on reconnect | Fixed |
| 7 | Old public IDs can be claimed by a script before their owners | Open: needs accounts. `DELETE FROM ola_rankings` at deploy removes the value of claiming old rows |

Deploy order: migrations 0006 and 0007, then the server and the app update together.

## Answer checking: accuracy and latency

`scripts/eval/eval-answers.mts`, 156 labelled cases, offline curated matcher (the tier that judges curated answers on both clients and the server).

| Version | Accuracy | Wrong accepts | Real answers lost | p50 / p95 |
|---|---|---|---|---|
| Base branch matcher (unchanged until the fragment fix) | 92.3% | 12/80 | 0/76 | 0.18 / 2.5 ms |
| Fragments become "Did you mean?" | 98.7% | 2/80 | 0/76 | 0.18 / 2.5 ms |

Not measured: the removed LLM judge (no keys here) and the Wikipedia tier (host blocked in this container). The set was written by the author of the fix, so treat the score as optimistic until real disputes are added to it.
