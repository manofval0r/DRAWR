# Competitors: friends-vs-friends rarity word games

Scope note: the brief says "Crillion"; the game found is spelled **Krillion**. Research date context: December 2026. Budget used: 10 search/fetch calls. Two fetches failed on DNS (aiidelist.com, mobilesyrup.com) and one (dexerto.com) failed too, so those sources are cited only from search snippets, and the snippets are flagged below.

## Krillion (the obscure-answer game) and rarity mechanics

### Takeaway
Krillion is the closest direct competitor: a free browser trivia game where correct but rare answers score more, with a private-room multiplayer mode (Puffer Party) that joins by code. Its reputation is hurt by answer-validation problems and an autocorrect exploit.

### Cited Findings
- Free daily browser game; goal is to give the least common valid answers, rarer answers score more — [The Word Finder daily answers page](https://www.thewordfinder.com/misc-solvers/krillion-answers/2026-11-30/) (dated Nov 30, 2026, "Krillion #138"; the page is a fan solver, used only for the game's numbering and daily cadence)
- Rarity tiers from Plankton (10 pts) up to "One in a Krillion" (100 pts); Rare 60, Deep Cut 85 — per search snippet of [aiidelist guide](https://aiidelist.com/blog/krillion-game-guide-how-to-play-rare-answers.md) (page could not be fetched; snippet only, treat as unverified)
- Rarity is graded against how often other players have submitted the answer, so an answer's tier can shift over time — per the same search snippet (unverified)
- Format: 7 prompts, 25 seconds each — per [Dexerto snippet](https://www.dexerto.com/twitch/krillion-creator-considers-scrapping-autocorrect-as-ludwig-gets-best-score-blindfolded-3431914/) (page could not be fetched; snippet only). A different listing mentions 12 prompts per round, so format may vary by version.
- Launched "in July" per the same Dexerto snippet; the year is not stated in the snippet.
- Exploit controversy: players found a "James method" that inflated scores. The developer's Instagram said "James" had been typed 1,275,309 times in two days. Streamer Ludwig played the autocorrect blindfolded and got the best score, and said he was no longer sure he could support the game. The creator was reportedly considering scrapping autocorrect — [Dexerto snippet](https://www.dexerto.com/twitch/krillion-creator-considers-scrapping-autocorrect-as-ludwig-gets-best-score-blindfolded-3431914/)
- Answer validation is a recurring complaint: players say the game is "pretty spotty" about which answers it recognises — [MobileSyrup/search snippets](https://mobilesyrup.com/2026/11/30/trivia-game-krillion-dive-deep-rare-answers) (snippet only)
- Puffer Party multiplayer: the host sets room visibility from "Public · Listed" to "Private · Code Only"; friends join with the code; the host and players ready up before the match starts; no subscription needed — [Beebom guide](https://beebom.com/puzzle/krillion-puffer-party/) (single source, menu labels may have changed)
- Friends feature: shareable invite link builds a friends list and a friends-only leaderboard; results can be shared — [Krillion search summary, sources listed at](https://www.pi.fyi/thing/cmxbbhi5u0vw825lfd2rpbt57) (secondary review; not verified on a primary site)

### Inferences
- Rarity scored against live player submissions is the core loop, and the autocorrect/validation problems are the biggest risk to copy. A rarity system that depends on a fuzzy matcher is fragile; exact-match plus a visible "accepted answers" list is the safer design for us.
- Private code-only rooms are the expected multiplayer pattern for this genre. Public listed rooms are a secondary option.

### Gaps
- No primary Krillion source (official site, store listing, or developer page) was reachable. Monetisation, launch year, and retention numbers are unknown.
- Friends-leaderboard complaints: no direct player feedback found. Searches returned unrelated results.
- Bot/solo mode details for Krillion: not found.

## Other rarity and "unique answer" games

### Takeaway
The "pointless/rare answer" mechanic has a proven format outside Krillion. Pointless (TV) and the official Scattergories app both reward uncommon answers, and Scattergories' reviews show the same fuzzy-validation complaint.

### Cited Findings
- Pointless: contestants score by giving the least-popular answer to a survey asked of 100 people beforehand; each has 100 seconds; rounds scored independently; a "pointless" answer (almost no one gave it) drives the jackpot — [Wikipedia summary via search](https://www.wikipedia.org/wiki/pointless); [Aperiodical "how to win at Pointless"](https://aperiodical.com/2013/07/how-to-win-at-pointless/) (search snippets; pages not fetched)
- Pointless jackpot amounts differ by source (£250 per pointless answer vs £1,000 rollover), so they likely reflect different eras — same Wikipedia search result (unverified).
- Official Scattergories app: points rise with answer rarity in many modes; friend play via unique codes; reviews say it rejects answers that are not obscure, categories not updated in over a year, UK answers not recognised, and the app sticks on the server sync screen — [Scattergories App Store listing](https://apps.apple.com/us/app/id1011376303?l=en-us) and search snippets (listing and review summary; not fetched).
- ScatterBuddies Lite: on-device, no sign-up, no Wi-Fi needed; matching answers cancel out, so the most original answer wins — [App Store listing](https://apps.apple.com/app/id588180735) (search snippet only)
- Immaculate Grid: **search returned nothing relevant.** Any claim about its rarity percentage comes from model memory and is unverified. Do not cite it in the report without a source.

### Inferences
- "Matching answers cancel out" (ScatterBuddies) is a simpler scoring rule than a live rarity percentage and needs no server-side answer database. Worth considering for an offline or low-infrastructure mode.
- Both Scattergories and Krillion get the same complaint: users think a valid answer was rejected. Validation transparency is a clear differentiator.

### Gaps
- Pointless and Scattergories page content not fetched in full.
- No verified source on Immaculate Grid scoring.

## Friend-play table stakes (party and drawing games)

### Takeaway
Across Jackbox, Skribbl.io, and Gartic Phone, the expected friends flow is: no account, join by a short room code or link on any phone browser, private rooms by default, and a host screen that others can watch. Private rooms with a code are the standard.

### Cited Findings
- Jackbox: players need no account and no app; open jackbox.tv in any browser and enter the 4-letter room code; the host's screen shows the code — [Jackbox support: how to join](https://support.jackboxgames.com/hc/en-us/articles/15794759479959-How-do-I-join-a-game) and [Jackbox support: getting started](https://support.jackboxgames.com/hc/en-us/articles/15794771245975-How-do-I-get-started-playing-Jackbox-Games)
- Jackbox recommends hiding the room code from public view and sending it privately to people who should join — [Jackbox how-to](https://www.jackboxgames.com/how-to) (search snippet)
- Skribbl.io: free, no sign-up required, private rooms for friends; the host shares a link or code. One review says the room settings flow stopped working — [Cinevva review](https://app.cinevva.com/game-reviews/2026-11-21-best-multiplayer-browser-games) (search snippet; cap of 12 players per one source)
- Gartic Phone: free, browser-based, no sign-up; player caps differ across sources (2 to 30) — [FRVR guide](https://frvr.com/blog/guides/lists/best-browser-games-to-play-with-friends/) (listicle, unverified)

### Inferences
- Table stakes for our app: join by code or link in a mobile browser, no account, host can share a room code by text, and a host-view screen on a TV or laptop. Accounts should be optional.
- Rematch and share-card features did not come up in any source. Treat them as unverified demand, not established table stakes.

### Gaps
- Rematch, share-card, and retention numbers for any of these games: not found.
- Official Skribbl and Gartic pages not fetched; limits may be out of date.

## Notes on source quality
- Dead links this session (DNS refused in the sandbox): aiidelist.com, mobilesyrup.com, dexerto.com. Their claims above rely on search snippets. Allow these hosts in the session network settings to verify.
- Most Krillion facts come from a handful of secondary guides and one news snippet. Treat them as a starting point and confirm against the live game before building any copy.
- Monetisation: no source found for any of the games. Krillion is described as free; Pointless and Scattergories pricing was not checked.
