# Settle fairness before Waywarrd adds features

Waywarrd's core idea works: rarer answers score more, the turn screen, podium and split landscape keyboard are strong, and the server times and scores room play itself. What will cost you friends is elsewhere. **The match can reward the wrong things** (one rare answer outweighs many safe ones, leaders get extra time, and the screen has two different winners), **a live match vanishes on any server restart**, and **the invite page never says what the game is**. Cheating is easy and the free Cloudflare plan caps you at roughly 28 connected room-hours a day. Most of the fixes are small, so do them before new features; then give waiting players something to do and give finished matches something to share. All of this comes from reading the code at commit `308fd6c`, a local web build and desk research on 29 December 2026. Nobody has been watched playing, so treat severity and order as informed judgement.

## The rules currently favour obscure knowledge and whoever is already ahead

The tiers pay 1, 3, 8, 16 and 30 points ([rarity.ts](../packages/shared/src/rarity.ts)), so **one "Drawn Once" answer equals thirty common ones**. The best strategy is to memorise or look up niche names and spend the whole clock finding a rarer one. The supply of big scores is wide: of 864 questions, 557 hold at least one answer rare enough for Drawn Once, while 32% of the 31,765 listed answers are Common, 36% Clever, 22% Obscure and 10% higher ([question packs](../packages/shared/src/packs/index.ts)). Each rarity value is a fixed number or an estimate from Wikipedia pageviews, not a measure of what players say ([wikipedia-verifier.ts](../apps/server/src/wikipedia-verifier.ts)). The TV show Pointless does the opposite and scores by how many surveyed people gave the answer ([Wikipedia](https://en.wikipedia.org/wiki/Pointless)).

| Problem | Why it hurts | Fix (size) |
|---|---|---|
| **Two winners.** Points decide the match; bets pay the last player with lives ([worker.ts](../apps/server/src/worker.ts)) | A screen can say "Ada wins" while your bet on Ada loses | Make them one thing. Add a survival bonus to points, say "bets pay the last player standing", and name that player in the payout line (small) |
| **Leaders get bonus time.** The extra seconds go to the top 40% ([leaderboard.ts](../packages/shared/src/leaderboard.ts)) | The gap grows by itself | Give the time to the bottom 40% (small) |
| **Long waits.** Turn modes make players sit | With six players, about a minute passes between your turns | Suggest Same Prompt for four or more; offer two lives for six or more (small) |
| **Drawn Once goes to early players.** The first use anywhere, ever, takes it | Latecomers cannot earn it | Count the first use in this room, or this week (small to medium) |
| **Rating ignores survival.** The formula claims 60% rarity and 40% survival, but the server passes points rank for both ([ratings.ts](../apps/server/src/ratings.ts)) | The rating is not what it says, and the +6 Drawn Once bonus inflates it | Pass the real knock-out order or delete the survival term; make Drawn Once a badge (small) |
| **Slow networks and second-language players** lose seconds | Retrieving rare words is harder in a second language ([Frontiers review](https://frontiersin.org/articles/10.3389/fpsyg.2021.732030/full)) | Add measured delay to the grace period, capped near one second; let a player take visible extra time (medium) |
| **One obscure answer dominates** | The match can turn on a single recall | Once you have play data, shrink the tiers or recalibrate from real picks (medium to large) |

The waiting problem is the one most likely to end a game night. A model assuming 10 seconds per successful turn, 24 per failed one and a 10% to 20% failure rate gives these figures. They are **illustrations, not play data**.

| Players | Match length | First player out then waits |
|---|---|---|
| 2 | 4 to 7 minutes | 0 |
| 4 | 11 to 19 minutes | 4 to 8 minutes |
| 6 | 18 to 31 minutes | 9 to 16 minutes |
| 10 | 30 to 54 minutes | 19 to 35 minutes |

Same Prompt, where everyone answers at once and nobody is knocked out, avoids both waits and should lead. Its own weakness is that rarity swamps speed: a slow Obscure answer scores 80 and an instant Common one 15. Keep chips free and unbuyable. The 5% house cut only drains them: a lone bettor who picks correctly gets 95% back ([bets.ts](../apps/server/src/bets.ts)). Drop the cut and pay a correct pick double.

## New players meet an unexplained page, then confusing screens

The likely first session is a link in a group chat, then the invite page, lobby and first turn on a phone browser. The [invite page](../apps/mobile/app/c/%5Bcode%5D.tsx) shows a code, a name box and "Join", with **no game name, pitch or rules**. The first-run rules open only on native apps, never on the web ([home screen](../apps/mobile/app/index.tsx)). Put one line on the invite page ("Name a ___. Rarer answers score more. Miss your clock, lose a leaf.") and a dismissible three-line card in every first-time player's lobby.

| Problem (most costly first) | Fix |
|---|---|
| **Same Prompt reveal carries the next round's number** and omits the question ([CircleView.tsx](../apps/mobile/src/far/CircleView.tsx)); it reads as a skipped round | Label it with the finished round and print the question under it |
| "No room with that code" breaks into five giant lines on a phone ([Message.tsx](../apps/mobile/src/far/Message.tsx)) | Say "No such room", cap titles at two lines |
| Unexplained "0 taken", "All level", "All 14"; the back arrow doubles as Skip ([PlayView.tsx](../apps/mobile/src/far/PlayView.tsx)) | "Used answers (0)", show the race line only once someone leads, label Skip with its cost |
| Watchers are never told they are watching | Header "Watching: Ada is up" |
| Results end with no recap and nothing to share | Best answer, all words by rarity, a share button |
| A saved custom pack cannot be played with friends ([create-pack.tsx](../apps/mobile/app/create-pack.tsx)) | "Play with friends" on each pack; list saved packs first |
| Hosting on the web opens the share sheet or copies the link unasked | Delete the automatic call; the lobby has "Send invite" |
| **System text size is ignored** ([ui.tsx](../apps/mobile/src/far/ui.tsx)) | Allow scaling up to about 1.3 on body text; keep fitted titles fixed |
| On a 320 px phone with many players, the question is smaller than the clock | Shrink the clock first; collapse opponents to "8 others" |
| Pale clock numerals on pale backgrounds (judged by eye) | Measure and darken until they reach 3:1 contrast |
| Same Prompt shows knock-out leaves it never uses | One row of players with a "locked in" tick |
| Offline, a wrong word says "Couldn't check that one" over your score | "Offline: not in our list. No leaf lost." placed clear of the scores |
| Lobbies are half empty; landscape buttons become huge tiles | Show the rules and chosen topics there; keep buttons normal height |

Smaller items: replace the `Desk_NN` default name with a friendly suggestion, hide rating and streak until a first game, put the name field above the character grid, and replace the offline leaderboard's live filters with a Retry button. Screen readers, keyboard-only use, sound, vibration and a real phone were not tested.

## Restarts, free-plan limits and open endpoints are the engineering risks

Room settings are saved, but seats, scores, lives and turn live only in memory ([worker.ts](../apps/server/src/worker.ts)). Cloudflare restarts these objects on code updates and host moves and drops their sockets ([lifecycle](https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/)), so **every deploy ends every match** and players return to an empty lobby. Save the match after each change, rebuild it on start, and switch to hibernating WebSockets. That one change also fixes cost: today an idle open tab is billed like play. The free plan's 13,000 GB-seconds a day ([pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)) works out to **about 28 connected room-hours in total**, after which operations fail until midnight UTC. Until it ships, deploy only when nobody is playing, and consider the $5 paid plan before any public launch.

The Daily leaderboard upload also used 52 ms of processor time cold and 21 ms warm in a local test, against a free limit of 10 ms ([limits](https://developers.cloudflare.com/workers/platform/limits/)). Production was not measured, so check the logs for "exceeded CPU" errors, then lower the 120-answer cap or move scoring into a Durable Object.

| Risk | What happens | Fix (size) |
|---|---|---|
| **No rate limit anywhere** | Anyone can flood room creation, the lobby list or answer checks | Cloudflare rate limiting per IP; require four-character room codes (small) |
| **Answer checker is public** and saves verdicts for everyone | A script can probe answers and fill the shared cache | Require a player key before writing (small) |
| **Daily board allows unlimited untimed retries** | Top scores mean little | Count only the first upload each day (small) |
| Answers ship inside the web app | Cheating by reading the code; unavoidable with offline solo | Accept it and call solo boards casual; show "pasted" or "answered in 0.4 s" in rooms and let friends judge (small) |
| Disconnected players keep their seats | A full room refuses a returning friend | Free the oldest dead seat when someone joins (small) |
| Client gives up reconnecting after about 26 s and ignores ping replies ([room screen](../apps/mobile/app/circle/%5Bcode%5D.tsx)) | Stuck or "lost" players | Reconnect on a missed reply; keep retrying every 10 s (small) |
| A database error blocks joining and says "Malformed message" | The whole game stops with a false reason | Let the player in unranked with an honest message (small) |
| Wrong data: "Peace of Westph", "Queen Elizabeth" scoring as Elizabeth I ([history pack](../packages/shared/src/packs/wikidata/history.ts)) | Arguments you cannot settle | Fix these, add a data check test, and a "Was that right?" button feeding a review list (small to medium) |
| No automatic tests on push, no staging, almost no logs | Faults reach players unnoticed | A short CI workflow, Cloudflare observability on, log the silent errors (small) |
| Releases are hand-run; the web folder currently holds an Android build ([wrangler.jsonc](../apps/mobile/wrangler.jsonc)) | A wrong or stale site can be published | One script that builds then deploys (small) |

Also worth doing: about 1.1 MB of compressed code loads before the first web screen, mostly question packs, so load them only for solo and profile. Tests and type checks passed; there was no load test or live probing. The answer matcher did well in its own near-miss test (8,985 of 9,927 one-letter slips fixed, 5 wrong), though it accepts some shorthand it should not, such as "Lagos" for University of Lagos. The live Wikipedia fallback was not tested.

## Android release and sharing need groundwork, some with long lead times

A new personal Play developer account needs **12 testers opted in for 14 continuous days** before it can apply for production ([Play Console Help](https://support.google.com/googleplay/android-developer/answer/14151465)), so recruit 15 to 20 friends early. New apps must target Android 16 ([requirements](https://developer.android.com/google/play/requirements/target-sdk)). These policy facts come from search summaries, so confirm them in Play Console.

| Gap | Fix |
|---|---|
| Package ID is `com.deepcut.game` and is permanent after the first upload ([app.json](../apps/mobile/app.json)) | Decide the name now |
| Microphone and background-audio permissions that nothing appears to need | Remove them, then check sound in a release build |
| No privacy policy or "delete my data" ([deletion rules](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en)) | One web page each, plus a delete action |
| Names, room titles and packs have no filter, report or block ([UGC policy](https://support.google.com/googleplay/android-developer/answer/9876937?hl=en)) | Word blocklist, report button, local block; keep packs link-only |
| No Android link verification file in the repo, so invite links likely open the browser | Add `.well-known/assetlinks.json` after checking the live site |
| Daily share is four text lines and the profile share has no link | A row of five rarity squares, no spoilers, and a link on every share |
| No usage counts | Count rooms created, joins, second matches and next-week returns |

Betting needs your decision. It stays free chips, but **a stake, pool and house cut can look like simulated gambling** to store reviewers, which raises age ratings ([PEGI](https://en.wikipedia.org/wiki/PEGI), [ESRB](https://www.esrb.org/ratings-guide/)). Sources conflict on whether Play merely rates it or restricts it, so read the live [policy](https://support.google.com/googleplay/android-developer/answer/9877032?hl=en) first. The options are a stake-free "call the winner" tally everywhere (lowest risk), or free-chip betting on the web and hidden on Android.

## Recommended features: end the dead time, then give friends a reason to return

These come after the fixes above. They are proposals, and none has been playtested.

| Feature | What players get | Size |
|---|---|---|
| **End-of-match recap** with rarest word, answers you all missed, share card and one-tap rematch | Banter, and the main way new friends hear about the game | Medium |
| **Ghost answers**: knocked-out players answer privately for half points | No sitting out; Trivia Murder Party keeps its dead playing too ([wiki](https://jackboxgames.fandom.com/wiki/Trivia_Murder_Party_2?oldid=3322)) | Medium |
| **Shadow guess**: waiting players lock one secret answer for bonus points | No dead time between turns | Medium |
| **Herd rounds**: score for matching most players | Common knowledge counts, which helps non-experts | Small to medium |
| **Friend season table** and a weekly group streak | A reason to meet again; better than a global ladder for friends | Medium |
| **"Beat my Daily 5" link** | Asynchronous play using prompts and share card you already have | Small to medium |
| **Teams** and **co-op fill-the-board** (shared lives, duplicates cancel, as in [Just One](https://en.wikipedia.org/wiki/Just_One_(board_game))) | Mixed-ability groups can play together | Medium |
| **Practice round while waiting** for the host | New players learn before it counts | Medium |
| **Host TV mode** with large QR and hidden-code toggle | Sofa play and streaming | Small to medium |

Later, if players ask: steal-on-timeout, a bluff round where friends spot the fake answer, and a Discord version. Skip public pack galleries, push notifications and game portals for now; each adds moderation, permissions or ads before you know people return.

## Suggested order of work

Each step leaves the game better on its own. Start the Play tester clock during step 2, because it runs while you do other work.

| Step | Do | Done when |
|---|---|---|
| 1. Quick fairness and first impression | One winner, bonus time to trailers, reveal label, invite pitch and rules card, short "No such room", remove auto-share | A stranger can join from a link and explain the scoring after one round |
| 2. Protect the server, open the Play path | Rate limit, room-code check, dead seats, database fallback, bad data, CI and logs; decide package ID and betting; remove permissions; privacy and deletion pages; recruit testers | Abuse is throttled and tests run on every push |
| 3. Survive restarts | Save match state, hibernating sockets, better reconnect, Daily CPU | A deploy mid-match loses nothing |
| 4. Make sharing work | Recap and rematch, share grid, link verification, name filter and report, usage counts | You can see how many groups play a second match |
| 5. Kill the waiting | Same Prompt suggestion, ghost answers or shadow guess, accessibility fixes | Knocked-out players stay in the room |
| 6. Bring them back | Season table, Daily challenge link, herd rounds; recalibrate rarity from real picks | Groups return the following week |

## Conclusion

The thing to learn next is not in the code. Nobody has measured how often one answer decides a match, how long turns really take, or whether knocked-out friends drift away. **One evening of watching a real group, with a few counters switched on, will tell you more than another review**, and should settle the two riskiest calls here: compressing the point tiers and making Same Prompt the default. Do the small fairness and invite fixes first so that evening tests the game and not its rough edges.
