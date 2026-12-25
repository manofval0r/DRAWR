# Rules review

Evidence notes: `research_notes/DRAWR design and competition/perks_rules.md`, mostly search snippets, so treated as weak. No rule targets a specific player and no outcome is scripted.

## Changed
| Rule | Problem | Change | Why | Basis |
|---|---|---|---|---|
| Perk places | A knocked-out leader held the only bonus slot | Perks rank only players still in | Perks should affect the live game | Judgement |
| Grace on last leaf | Shortest (1.5 s): the trailer was penalised | 3 s | Visible comeback aid tied to a public state | Notes: pair leader perks with trailer help |
| Clover cap | Unlimited: a leader could stall a match forever | Max 5 | Bounds the snowball | Notes: cap streak bonuses |
| Rarity Crown tie | Decided by seat order | More leaves wins | Deterministic and earned | Judgement |
| Random turn order | Someone could wait many turns while another played twice | One turn each per round | Fair turn order | Judgement |
| Disconnect (live) | Dropping cost leaves at once | First missed turn while disconnected is free, once per match | Forgives bad signal without letting anyone hide | Judgement; no source found |
| Rematch | Same questions could return | Unseen questions first until the pool is used up | Freshness | Judgement |

All of these are written in How to Play except tie-break, round order and repeat avoidance, which change no decision a player makes.

## Checked and left alone
| Rule | View |
|---|---|
| Lives (3), timer by pool size and answers so far | Fine; tune from play data |
| Latency: answers accepted until grace end + 350 ms, timeout waits for an in-time check | Already a fair invisible helper |
| Skips and "Sayonara" | On-device only; live rooms have neither. Keep until live play asks for them |
| Repeated answers within a question, host transfer, typo forgiveness | Fine |
| Buzzer beater scores nothing | Fine: a speed bonus would punish slow typists |

## Accepted by the owner and built
| Idea | How it works |
|---|---|
| Same Prompt mode | 3-10 rounds (default 5), 30 s scaled by difficulty; one locked answer, retries until the clock ends; points are ten times the turn scale plus up to half again for speed (server receive time); shared answers keep half their rarity points; words hidden until the round closes; disconnected players are not waited for; ties go to faster total time, then join order |
| Knocked-out predictions | Guess who goes out next; correct calls count toward a side title, not match points |
| Knocked-out category vote | Majority picks the next question's category; a tie or no vote changes nothing; nobody waits |
| One winner | Most points (ties by leaves). Last clover standing is an award; ratings follow points |
| Visible difficulty | Relaxed, standard or sharp; only the clock length changes |
