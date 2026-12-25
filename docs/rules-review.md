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

## For the owner to decide (changes the feel)
| Idea | Why it might help | Risk |
|---|---|---|
| Eliminated players predict who goes out next, scored as a side title | Notes: soft elimination keeps people in | New UI and rules |
| Eliminated players vote on the next category | Same | Slows the pace |
| Same Prompt mode | Removes waiting and elimination | New mode |
| One winner by points instead of two crowns | Easier to explain | Changes identity |
| Match question difficulty to the group | Fewer dead turns for new players | Needs answer-rate data; hidden tuning risks distrust, so show a "difficulty" setting |
