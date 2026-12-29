# Waywarrd game design critique and proposals

Source key: code and docs links are absolute paths in the repo (read on 2026-12-29, nothing edited). "Sim" means my own illustrative numbers, not play data. No play data was available for any claim here.

## Is the core scoring sound, and what is the dominant strategy?

### Takeaway
The "rarer scores more" core is a proven idea, but the 1/3/8/16/30 spread is so steep that one obscure answer outweighs many safe ones, and points alone decide the winner, so lives and survival barely matter to who wins. The dominant strategy is: memorise or look up niche names, and use the whole clock if it gets you a rarer one.

### Cited Findings
- Tiers: Common (<0.35) 1, Clever 3, Obscure (0.65+) 8, Phantom (0.85+) 16, Drawn Once (0.90+ and never submitted before, globally) 30. Under 1.5 s left is a badge only. — [rarity.ts](/home/user/DRAWR/packages/shared/src/rarity.ts)
- Rarity is a fixed per-answer number in the curated packs, not how often players actually say it. Only the Drawn Once gate uses the global draw count. — [rarity.ts](/home/user/DRAWR/packages/shared/src/rarity.ts), [validator.ts](/home/user/DRAWR/apps/server/src/validator.ts)
- For answers verified through Wikipedia, rarity comes from daily pageviews: 35-150 views/day gives 0.85-0.89 (16 pts), under 35 gives 0.91+ (30 if first). An open-knowledge hit with no score defaults to 0.7 (8 pts). — [wikipedia-verifier.ts](/home/user/DRAWR/apps/server/src/wikipedia-verifier.ts), [validator.ts](/home/user/DRAWR/apps/server/src/validator.ts)
- Curated content (my count): 483 questions, 12,565 answers; 34% Common, 32% Clever, 20% Obscure, 6% Phantom, 7.5% (941) at Drawn Once level; 402 questions hold at least one 0.90+ answer; median 25 curated answers per question. — [packs index](/home/user/DRAWR/packages/shared/src/packs/index.ts)
- Winner = most points, ties by lives left. "Last clover standing" is only an award. — [leaderboard.ts](/home/user/DRAWR/packages/shared/src/leaderboard.ts), [scoring.md](/home/user/DRAWR/docs/scoring.md)
- Spectator bets pay on the Survivor, not the points winner; the spec says so and the worker settles on `survivorWinnerId`. — [spectator-bets.md](/home/user/DRAWR/docs/specs/spectator-bets.md), [worker.ts](/home/user/DRAWR/apps/server/src/worker.ts)
- Pointless (BBC) is the closest precedent: score = how many of 100 surveyed people gave the answer (lower is better), a wrong answer scores the maximum 100. Its rarity is a measured, continuous scale. — [Pointless, Wikipedia](https://en.wikipedia.org/wiki/Pointless)
- Scattergories uses the other rarity idea: an answer two players share scores nothing for either. — [rules summary](https://officialgamerules.org/game-rules/scattergories/)

### Inferences
- Sim: 30 Common answers = 1 Drawn Once; 8 Clever answers (24) still lose to one Phantom plus one Obscure (24). A match can be decided by one or two answers.
- Same Prompt: points are 10x the tier plus up to 50% speed, shared answers keep half. A slow Obscure (80) beats an instant Common (15) by 5x, and even shared-and-slow Obscure (40) beats it. Speed only matters between players in the same tier. Best play is always "rarest thing you can spell".
- Drawn Once rewards whoever played first. The curated pool of 941 is consumed permanently, so early players get 30s and later friends get 16s for the same answer. Make it "first in this room/friend group" or "first this week" instead, or both.
- Two "winners" (points for rank, survival for bets and award) is confusing: a knocked-out player can win the match while spectators' chips pay on someone else.
- Better rules: (a) compress to 1/2/4/6/8 for match points and keep big numbers as cosmetic "ink"; or keep the tiers and add a survivor bonus (e.g. +10 per life left at the end) so lives matter; (b) recalibrate each curated answer's rarity from the game's own draw ledger once it has enough draws (Pointless-style), blended with the hand value; (c) show the winner as one thing and settle bets on that same thing.
- Tuning point to decide before (a): a survivor bonus is the smaller change and keeps the rarity thrill.

### Gaps
- No data on how often players actually reach each tier, so I cannot say how often one answer decides a match.
- Whether web search mid-turn is a real problem in friend games is unmeasured; with 20-35 s clocks and no app-switch detection seen, assume it is possible. I did not check the client for any focus/paste checks.

## Are turn timers, lives, elimination and waiting time right?

### Takeaway
Waiting is the biggest boredom risk: with 6 or more players in turn modes a player waits about a minute or more between turns, and the first person out can sit for 10-35 minutes with little to do. Same Prompt has neither problem and should be the default for groups.

### Cited Findings
- Base clock: 30 s tight, 25 s medium, 20 s open; falls in 1.5 s steps as answers fill, floor 10 s, cap 35 s; +2 s with 8+ alive; difficulty scales x1.35 / x1 / x0.75. Grace 2.2 s, or 3 s for the last life or bonus holders. — [turn-timer.ts](/home/user/DRAWR/packages/shared/src/turn-timer.ts), [types.ts](/home/user/DRAWR/packages/shared/src/types.ts)
- 3 starting lives, max 5; 2-10 players. — [leaderboard.ts](/home/user/DRAWR/packages/shared/src/leaderboard.ts), [room-rules.ts](/home/user/DRAWR/packages/shared/src/room-rules.ts)
- Only timeouts cost a life; wrong or duplicate answers can be retried until the clock ends. — [circle-room.ts](/home/user/DRAWR/apps/server/src/circle-room.ts)
- Answers per question at question 1 run from 5-9 (2 players) to 14-28 (10 players) by pool size. — [question-lifecycle.ts](/home/user/DRAWR/packages/shared/src/question-lifecycle.ts)
- Knocked-out players can predict who goes out next (side title only) and vote the next category. — [rules-review.md](/home/user/DRAWR/docs/rules-review.md)
- JKLM's BombParty uses a shared random 10-30 s fuse that resets to at least 5 s after each valid word, which keeps turns very short (search summary of the FAQ; the page itself could not be fetched). — [JKLM FAQ](https://jklm.fun/faq)
- Trivia Murder Party keeps the dead playing as ghosts who can still win the final round. — [TMP2 wiki](https://jackboxgames.fandom.com/wiki/Trivia_Murder_Party_2?oldid=3322)

### Inferences
- Sim (assumes 10 s per successful turn, 24 s per failed turn, no clover rewards, fail chance per turn 10% / 20%; 4,000 runs, medians):

| Players | Match minutes (10% / 20%) | Minutes first-out waits to the end | Seconds between your turns |
|---|---|---|---|
| 2 | 7 / 4 | 0 | 11 / 13 |
| 4 | 19 / 11 | 8 / 4 | 34 / 38 |
| 6 | 31 / 18 | 16 / 9 | 57 / 64 |
| 10 | 54 / 30 | 35 / 19 | 103 / 115 |

- Rules to change for 5+ players: 2 lives instead of 3 (about two thirds of the length), or a fixed length (e.g. 6 questions, most points wins, lives only gate bonus points). A fixed length also removes elimination waiting.
- Ghost play: knocked-out players answer the current question privately for half points that count toward the final total, or "steal" the answer when the active player times out. Both reuse the existing validator.
- During others' turns, let waiting players pre-commit one secret guess ("shadow answer"): +points if nobody else uses it before the question ends. Turns dead time into play.
- Sequence mode gives a positional effect: the player after you sees what you typed live and which words are gone. Early in a question you have the whole pool, late you get the hard remainder; who starts is random, but order then repeats. Rotate the starting seat per question.
- Live typing shown to everyone means a failed attempt by the active player hands the next player the idea. Consider showing only "typing..." or the letter count.

### Gaps
- Real turn durations, fail rates and drop-off after elimination are unknown. Log these four numbers before tuning.

## Where is it unfair (typing speed, connection, non-native English, local knowledge, perks)?

### Takeaway
The largest unfairness is knowledge and language, not speed: rarity pays most for niche English-Wikipedia knowledge. The perks also lean toward whoever is already ahead.

### Cited Findings
- Bonus time (+3 s and longer grace) goes to the top 40% with points; extra lives go to 1st (4-5 question streak) and 2nd (8-question streak, 6+ players). — [leaderboard.ts](/home/user/DRAWR/packages/shared/src/leaderboard.ts)
- Catch-up in the other direction is limited to 3 s grace on the last life. — [turn-timer.ts](/home/user/DRAWR/packages/shared/src/turn-timer.ts)
- Latency protection: answers accepted until grace end + 350 ms; timeout waits for a pending check; one free missed turn while disconnected per match; Same Prompt waits 5 s for a dropped player and measures speed by server receive time. — [circle-room.ts](/home/user/DRAWR/apps/server/src/circle-room.ts)
- Curated categories include Korea and Nigeria alongside general ones. — [types.ts](/home/user/DRAWR/packages/shared/src/types.ts)
- Second-language lexical retrieval is slower and less error-free than first-language, with a steeper gap for low-frequency words (experimental psycholinguistics, not games). — [Frontiers review](https://frontiersin.org/articles/10.3389/fpsyg.2021.732030/full), [Kroll et al.](https://www.andrew.cmu.edu/user/natashat/Krolletal.pdf)
- WCAG 2.2.1 asks for time limits to be adjustable, with an exception for real-time events such as auctions; a game difficulty setting is one way to adjust. — [W3C Understanding 2.2.1](https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html)

### Inferences
- Leader perks are a snowball: the player with the most points gets more time to find more rare words and can gain lives. Flip it: bonus time to the bottom 40%, keep the streak clover as a skill reward or turn it into points. Low effort (one condition in `hasBonusTime`).
- Typing speed matters mostly in turn modes on the 10 s floor (7.5 s on Sharp). Slow typists on phones lose lives to long names. Autocomplete would help but must not reveal answers; simpler: freeze the clock at submit (already effectively done by the pending-check defer) and accept a recognised unique prefix of what was typed only as "did you mean", which exists.
- Connection: the turn clock is armed when the server resolves the previous answer, so a player with 600 ms delay loses that on the way down, and only 350 ms leniency on the way up. Add per-player measured round-trip to the leniency, capped near 1 s (`sync_clock` already exists).
- Non-native players: give a per-player, visible "extra time" handicap (+25-50%) chosen in the lobby, rather than only the room-wide difficulty. Friends games tolerate declared handicaps better than hidden ones (judgement).
- Local knowledge: let the lobby show the categories and let each player ban one; weight home-region packs equally. Wikipedia pageview rarity treats things famous in one country but small on English Wikipedia as "Phantom": locals get cheap 16-30s. This is fine for a friends game if categories are chosen openly.

### Gaps
- No measurement of typing speed or latency spread among this player base.
- I did not check which language editions of Wikipedia the pageviews come from beyond the code's endpoint.

## Modes, bots, solo, spectators, progression

### Takeaway
Same Prompt is the strongest mode and should lead; solo and bots are fine as practice; ranking rewards playing a lot with Drawn Once luck and currently ignores survival despite the "60/40" rating formula.

### Cited Findings
- Modes: sequence (the default on room creation), random (one turn each per round), same_prompt (3-10 rounds, default 5, 30 s x difficulty, one locked answer). — [worker.ts](/home/user/DRAWR/apps/server/src/worker.ts), [rules-review.md](/home/user/DRAWR/docs/rules-review.md)
- Same Prompt has no betting and no elimination. — [spectator-bets.md](/home/user/DRAWR/docs/specs/spectator-bets.md)
- Bots: Rookie finds 65% (median 11 s, common answers), Valor 82% (8 s, clever), Loki 93% (6 s, obscure+); Loki can trim a strong player's clock by up to 32%, floor 5.5 s. — [bots.ts](/home/user/DRAWR/packages/shared/src/bots.ts)
- Solo: waves with points and answer quotas, boss every 5th refusing commons, four relics; daily 5 prompts with streak and up to 3 freezes; a text share card. — [solo-engine.ts](/home/user/DRAWR/packages/shared/src/solo-engine.ts)
- Ranking: pairwise Elo-style, floor 900, start 1200, gain dampening at high ranks, +6 per Drawn Once. The formula is meant to be 60% rarity / 40% survival, but the server passes the points order for both, so survival has no effect. — [ola.ts](/home/user/DRAWR/packages/shared/src/ola.ts), [ratings.ts](/home/user/DRAWR/apps/server/src/ratings.ts)
- Ratings need only two people; bots are excluded. — [ratings.ts](/home/user/DRAWR/apps/server/src/ratings.ts)
- Bets: free chips (1000 start, +100/day), parimutuel, 5% house cut, one bet per match, closes at the final two. — [spectator-bets.md](/home/user/DRAWR/docs/specs/spectator-bets.md), [bets.ts](/home/user/DRAWR/apps/server/src/bets.ts)
- Duolingo reported streak changes raising the share keeping 7+ day streaks (vendor data, seen via search summaries, directional only). — [UX Mag](https://uxmag.com/?p=20707)

### Inferences
- Rating: the +6 Drawn Once bonus is not zero-sum, so ratings inflate with play; two friends can farm it. Drop the bonus (cosmetic badge instead) and either pass real knockout order as `survivalRank` or delete the 40% term.
- For a friends game, a per-group season table (wins, rarest word, head-to-head) is worth more than a global Elo ladder.
- Bets: with one bettor the 5% cut and floor rounding only remove chips (solo bettor on the winner gets 95% back: a loss for being right). Drop the house cut, chips are free anyway. With few friends parimutuel odds are meaningless; a fixed "correct pick = x2, shown on the result screen" is clearer. Keep it free chips only, never purchasable or cashable.
- Bettors can influence: a knocked-out bettor still votes the next category, which can favour their pick. Disable the vote for anyone with an open bet, or accept it as banter and say so.
- Solo lacks a reason to return beyond streaks; an async "beat my daily" link to friends reuses the daily prompts and share card.
- Loki's clock trim is a hidden-feeling penalty for doing well; keep it only if shown on screen.

### Gaps
- No retention or mode-popularity data. No source measuring betting's effect on spectator engagement in party games was found (not searched in depth).

## What should change, ranked by value versus effort?

### Takeaway
Fix the single-winner and perk-direction problems first (small code), then give waiting players something to do, then add one co-op and one asynchronous mode.

### Cited Findings
- Just One: simultaneous clues, identical ones cancel, the group scores together over 13 cards: a tested co-op pattern. — [Just One, Wikipedia](https://en.wikipedia.org/wiki/Just_One_(board_game))
- Jackbox games use time limits and comeback mechanics to keep people engaged to the end (press analysis). — [TechCrunch](https://techcrunch.com/2020/05/04/all-product-creators-can-learn-something-from-jackbox-games-user-experiences/)

### Inferences
Ranked list (value / effort are my judgement; S = hours, M = days, L = weeks):

| # | Change | Value | Effort | Why |
|---|---|---|---|---|
| 1 | One winner everywhere: settle bets on the points winner, or add a survival bonus to points so both usually agree | High | S | Removes contradiction |
| 2 | Bonus time goes to trailers, not leaders | High | S | Stops snowball |
| 3 | Suggest Same Prompt as default for 4+ players; 2 lives (host option) for 6+ in turn modes | High | S | Cuts waiting |
| 4 | Ratings: remove Drawn Once VP bonus; fix or delete survival term | Med | S | Fair ladder |
| 5 | Room-scoped or weekly "first draw" for Drawn Once | Med | S-M | Latecomers can earn it |
| 6 | Latency-aware leniency; per-player declared extra time | High | M | Fairness for slow nets and non-native English |
| 7 | End-of-match recap: rarest word, best steal, "answers you all missed", rematch button, share card | High | M | Banter is the point of friend games; card code exists for daily |
| 8 | Ghost answers for knocked-out players (half points or steal on timeout) | High | M | Ends spectating boredom |
| 9 | Shadow guess while waiting | High | M | Ends between-turn boredom |
| 10 | Compress tiers or calibrate rarity from real draws | High | M-L | Fixes dominant strategy; needs data first |
| 11 | Bet polish: no house cut, x2 fixed payout | Low | S | Clarity |

New modes, best first:
1. **Herd / Anti-herd rounds** (Same Prompt variant): score for matching the most players in some rounds, for being unique in others. Common knowledge becomes valuable, which helps non-experts and non-native players. S-M: reuses the reveal and `uses` count.
2. **Co-op Fill the Board**: the group names N answers against one clock with shared lives; identical simultaneous answers cancel (Just One style). No ranking, good for mixed ability. M.
3. **Teams** (2v2 to 5v5): alternate within team, team score; halves the pressure on weaker players. M.
4. **Steal mode**: on a timeout anyone may buzz the answer for its points. M; favours fast typists, so keep it optional.
5. **Async challenge**: same 5 prompts, friends play within 24 h, compare words afterwards. M: daily prompts and share card exist.
6. **Bluff round**: players invent one fake answer; others vote which accepted-looking word is fake (verifier confirms it is not real). L, needs moderation.

Minimum next step if only one thing is done: items 1-3 together.

### Gaps
- Value and effort ratings are unvalidated; no playtest. Effort assumes the current architecture and was not broken down per file.
- Herd Mentality rules were not researched directly; the herd-round idea is proposed from the general mechanic.
