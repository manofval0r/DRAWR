# Waywarrd growth, retention and distribution (extends reports/DRAWR design and competition.md)

Research date 2026-12-29. Method limit: WebFetch to support.google.com and blog.duolingo.com failed (hosts outside the session's network allow-list), so web facts below come from search-result summaries, not full pages. Verify the Play policy items in Play Console before acting. Repo facts come from reading code; nothing was run.

## Invite and onboarding friction, and sharing

### Takeaway
Join-by-code/QR/link with no account is already the genre bar. The cheapest gaps are Android links that probably do not open the app, and share text that is weaker than a spoiler-free visual grid.

### Cited Findings
- Browser play with no install and room codes is repeatedly credited for Gartic Phone / skribbl.io growth, along with streamer private rooms (low-quality secondary source) — [Know Your Meme](https://knowyourmeme.com/editorials/guides/what-is-gartic-phone-and-why-do-streamers-love-it-the-multiplayer-drawing-game-explained)
- Wordle took off in Dec 2021 after adding a one-tap copy of spoiler-free emoji squares — [Wikipedia](https://wikipedia.com/wiki/Wordle), [The Spinoff](https://thespinoff.co.nz/business/13-01-2022/those-coloured-boxes-on-twitter-are-new-zealands-fault)
- `app.json` declares an `autoVerify` https intent filter for `waywarrd.pages.dev/c/`, but no `assetlinks.json` exists anywhere in the repo (`apps/mobile/public` has no `.well-known`) — [app.json](/home/user/DRAWR/apps/mobile/app.json)
- Android verifies app/web ownership through Digital Asset Links, matched to the signing key (Play's signing key may differ from the upload key) — [Chrome for Developers](https://developer.chrome.com/docs/android/trusted-web-activity/quick-start.md)
- The Daily share card is four text lines (date, clovers, score, Drawn Once/Phantom counts) plus a challenge URL; no per-question grid — [solo-engine.ts:180](/home/user/DRAWR/packages/shared/src/solo-engine.ts), [solo.tsx:920](/home/user/DRAWR/apps/mobile/app/solo.tsx)
- The profile share is stats text with no URL — [profile.tsx](/home/user/DRAWR/apps/mobile/app/profile.tsx)

### Inferences
- Add `apps/mobile/public/.well-known/assetlinks.json` with the real SHA-256 (from EAS credentials, plus Play App Signing later). Without it invite links open the browser instead of the installed app. Check the live URL first in case it is served from outside the repo. Effort: tiny. Highest value per line.
- Daily share: one row of 5 tier squares/marks (no answers) + score + link. The tier system already exists. Effort: small.
- Every share should carry a URL (add it to the profile share). Match-end share "I found X rarest answer" + room rematch link.
- Do not add sign-up. Ask for a name only at join.
- "Beat my Daily 5" link is already in docs/features-plan.md and a challenge URL builder exists; finish and surface it rather than designing anew.

### Gaps
- No primary source on Jackbox onboarding funnel data or on invite-to-join conversion for any party game. No analytics dependency is in `apps/mobile/package.json`, so the project cannot measure its own; add minimal server-side counters (room created, joined, match 2 started, D1/D7 return).

## Async/daily play, streaks and seasons

### Takeaway
Daily 5, streak and freeze already exist; what is missing is a social reason to return (friend streaks, friend tables, monthly reset). Streak evidence is Duolingo's and only partly causal.

### Cited Findings
- Learners with at least one Friend Streak are 22% more likely to finish the daily lesson (observational, not an A/B result) — [Duolingo blog](https://blog.duolingo.com/product-lessons-friend-streak/)
- Making the streak easier to extend (one lesson) gave +3.3% relative D14 retention in an A/B test — [Duolingo blog](https://blog.duolingo.com/improving-the-streak)
- A redesigned streak milestone animation raised new learners' 7-day retention 1.7%; up to two freezes can be equipped — [Duolingo blog](https://blog.duolingo.com/how-duolingo-streak-builds-habit)
- Waywarrd already has a daily streak with up to 3 freezes, stored on the device — [solo-engine.ts:196](/home/user/DRAWR/packages/shared/src/solo-engine.ts), [progress-store use](/home/user/DRAWR/apps/mobile/app/daily-leaderboard.tsx)
- `expo-notifications` is not a dependency — [package.json](/home/user/DRAWR/apps/mobile/package.json)

### Inferences
- Count a day as played on any finished match or Daily, not only Daily (lower bar, per the Duolingo A/B).
- Friend-group monthly season table (already planned P2) is the main retention feature; add a "friend streak" (same group played this week, weekly not daily, since party games are not daily habits).
- Server-held streak matters only once there are accounts or rewards; device storage is fine now (note it is lost on reinstall).
- Skip push notifications for v1: a permission prompt and data-safety entry for unproven gain. A shared link in the group chat is the notification.

### Gaps
- No retention data found for party or word games specifically, nor for seasons/battle-pass resets.

## Big-screen party mode, user packs and moderation

### Takeaway
A projector view already exists; make it the host's one-tap "TV mode". User packs and usernames are UGC and need report/block plus a name filter before a Play launch.

### Cited Findings
- Jackbox's family-friendly filter does not filter player-written content; Jackbox relies on a separate profanity filter and host moderation settings, and recommends strict + moderation for public streams — [Jackbox streaming safety](https://jackboxgames.com/streaming-moderation-accessibility-features-jackbox-party-pack-eight), [Jackbox guide](https://www.jackboxgames.com/how-to-keep-your-stream-safe-while-playing-jackbox-games/)
- Play's UGC policy requires in-app ways to report and block both content and users — [Play Console Help](https://support.google.com/googleplay/android-developer/answer/12923286?hl=en), [UGC policy](https://support.google.com/googleplay/android-developer/answer/9876937?hl=en)
- Server usernames are only trimmed to 20 chars and stripped of control characters; no word filter. Host kick exists; no report or block found — [worker.ts:1019, :1140](/home/user/DRAWR/apps/server/src/worker.ts)
- Live chat is reactions only on the server (`reaction` message) — [worker.ts:1113](/home/user/DRAWR/apps/server/src/worker.ts)
- Custom packs are shared by import URL — [create-pack.tsx:133](/home/user/DRAWR/apps/mobile/app/create-pack.tsx)

### Inferences
- Minimum set: blocklist on names and pack titles/answers, "Report" on a player and on an imported pack (writes a D1 row), block = hide that player id locally. Host kick already covers live rooms.
- Keep packs private link-only; no public browser/gallery (that is where moderation cost explodes). The earlier report parks Pack Studio; keep it parked until disputes and reports work.
- Party mode: projector shows QR + code large, no answers typed on screen until reveal, family-safe toggle. Streamer-friendly = hide-room-code toggle so a stream audience cannot grab seats. Audience voting: skip; spectator picks cover it.

### Gaps
- No evidence on how much user packs drive retention in small indie party games.

## Android APK / Google Play requirements (new developer, 2026-27)

### Takeaway
The long pole is the closed test: 12 testers opted in 14 continuous days for new personal accounts. Start it now, and in parallel fix the unused microphone/foreground-service permissions, privacy policy and deletion path.

### Cited Findings
- Personal developer accounts created after 13 Nov 2023 must run a closed test with at least 12 testers continuously opted in for 14 days before applying for production access — [Play Console Help](https://support.google.com/googleplay/android-developer/answer/14151465). Secondary claim (unconfirmed) that dropping below 12 resets the clock — [DEV](https://dev.to/theionproject/the-12-tester-rule-that-quietly-adds-two-weeks-to-your-first-google-play-launch-4bp3)
- New apps and updates must target Android 16 (API 36) from 31 Aug 2026 — [Play Console Help](https://support.google.com/googleplay/android-developer/answer/11926878?hl=en), [developer.android.com](https://developer.android.com/google/play/requirements/target-sdk)
- Android developer verification enforcement began 30 Sep 2026 in Brazil, Indonesia, Singapore and Thailand, global expansion 2027; unregistered sideloaded APKs then need an "advanced flow" or ADB — [Android Developers Blog](https://android-developers.googleblog.com/2026/03/android-developer-verification-rolling-out-to-all-developers.html), [Android developer console help](https://support.google.com/android-developer-console/answer/16561738?hl=en)
- Apps with account creation must offer deletion in-app and by a web link entered in the Data safety form; all developers answer the data deletion questions; apps without accounts can declare that — [Play Console Help](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en)
- `app.json` requests RECORD_AUDIO, MODIFY_AUDIO_SETTINGS, FOREGROUND_SERVICE and FOREGROUND_SERVICE_MEDIA_PLAYBACK; no recording calls found in app or src, and the camera plugin sets `recordAudioAndroid: false` — [app.json](/home/user/DRAWR/apps/mobile/app.json)
- EAS `production` builds an AAB, `preview` an APK — [eas.json](/home/user/DRAWR/apps/mobile/eas.json)
- No privacy-policy or account-deletion page/endpoint found by grep of worker and app — [worker.ts](/home/user/DRAWR/apps/server/src/worker.ts)

### Inferences
- Remove the four audio/service permissions (set expo-audio plugin options / blockedPermissions; then check sound still plays in a release build). A mic permission on a word game hurts installs and complicates review.
- Data safety will likely need: username, player id, gameplay/leaderboard data, IP (server side); camera used on-device for QR. Publish a one-page privacy policy and a "delete my data" page on pages.dev. The player key is arguably an account; offering delete is cheaper than arguing.
- Register for developer verification even for direct APK distribution.
- Recruit testers from the friend groups who already play; recruit ~15-20 for slack.
- Ship the Expo AAB; a TWA wrapper of the PWA is unnecessary since a native app exists.
- Package id is `com.deepcut.game` under a game named Waywarrd; it cannot be changed after first Play upload, so decide before uploading.

### Gaps
- Exact current Data safety category wording and production-access questionnaire not fetched.
- Whether organisation accounts are explicitly exempt is not confirmed in Google's text.

## Chip betting: simulated-gambling rating risk

### Takeaway
Free chips are not real-money gambling, but the parimutuel pool with a house cut looks like simulated betting and could push the rating to adults. Make it a stake-free "call the winner", or leave betting out of the Play build.

### Cited Findings
- Current design: 1000 free chips, +100 daily, not buyable/cashable, parimutuel pool, 5% house commission, settled server-side — [spectator-bets.md](/home/user/DRAWR/docs/specs/spectator-bets.md), [bets.ts](/home/user/DRAWR/apps/server/src/bets.ts)
- PEGI: games with gambling themes are rated 12 and games that simulate gambling 18 (older titles keep old ratings); secondary sources, exact betting criterion not found — [Wikipedia PEGI](https://en.wikipedia.org/wiki/PEGI), [Games Denmark](https://gamesdenmark.dk/learn/pegi)
- ESRB "simulated gambling": player can gamble without betting real cash or currency, typically casino-like — [ESRB](https://www.esrb.org/ratings-guide/)
- Play's Families policy treats real or simulated gambling as a violation, and ads rules restrict simulated-gambling promotion — [Developer Program Policy](https://support.google.com/googleplay/android-developer/answer/17190352?hl=en)
- Korea: games with simulated gambling are treated as unsuitable for under-19s — [country requirements](https://support.google.com/googleplay/android-developer/answer/6223646?hl=en)
- CONFLICT: a search summary reports policy text saying apps must not provide simulated gambling content (social casino, virtual slots) — [Real-Money Gambling policy](https://support.google.com/googleplay/android-developer/answer/9877032?hl=en); IARC ratings elsewhere treat it as a rated descriptor, not a ban. Read the live page before shipping bets.

### Inferences
- Lowest risk: spectator predicts the winner, correct calls add to a "called it" tally. No balance, stake, pool or commission; keeps the engagement, deletes bets/chips code. Second choice: keep on web, hide on Android, and answer the IARC questionnaire truthfully for whatever ships (misdeclaring risks removal).
- Kids/families audience and betting are incompatible; do not opt into Families while bets exist.
- This needs the owner's decision: betting was their idea.

### Gaps
- IARC questionnaire wording and how it classifies non-casino friend betting: not found.

## PWA / web distribution

### Takeaway
Web plus shared links is the primary channel; portals (Poki, CrazyGames) are a later, solo-mode experiment.

### Cited Findings
- Repo already has a manifest, maskable icons, service worker, og image, robots and sitemap — [public/](/home/user/DRAWR/apps/mobile/public)
- Poki reports 100M+ monthly players (company claim) — [Poki report](https://poki.com/blog/state-of-web-gaming-report-2026); CrazyGames claims 60M+, outside estimate ~35M; both portals are ad-supported and need their SDK for full launch — [Cinevva guide](https://app.cinevva.com/guides/publish-web-game); itch.io and Newgrounds only need an upload — same source
- The earlier closest competitor, Krillion, is free in-browser with daily plus private rooms — see existing report

### Inferences
- Do now: itch.io listing (free, small reach), post in word-game/party communities, give streamers a hide-code toggle.
- Portals require SDK integration and ads, conflicting with "all free, no ads" intent; defer.
- Discord Activity is a natural fit for friend groups but is a new surface; defer until web retention is measured.
- Move to a custom domain before marketing: links, assetlinks and search reputation attach to the domain.

### Gaps
- No current Discord Activities submission requirements checked; no word-game-specific portal data.

## Recommended order (researcher's judgment)

### Takeaway
Unblock distribution first (cheap, long lead times), then sharing, then retention.

### Cited Findings
- See sections above.

### Inferences
1. Start 12-tester closed test; decide package id and betting.
2. assetlinks.json; strip unused permissions; privacy + deletion page.
3. Name filter + report/block.
4. Emoji-tier Daily grid, URL on every share, one-tap rematch (already planned).
5. Minimal usage counters; then friend season table and weekly friend streak.
6. TV mode polish, itch.io; later portals/Discord; public packs last or never.

### Gaps
- None of these are validated with Waywarrd players.
