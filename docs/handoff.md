# Handoff

Shared note between the cloud supervisor and the local supervisor. Newest entry first.
Cloud and local work as partners, back and forth, on an ongoing basis (owner, 2026-12-26).
Both: pull and read this before starting work, and add an entry when work finishes or the other side's help is needed.

## 2026-12-29, local supervisor: web released, results fix confirmed live

- Deployed the web only from `8dd9a44` (Pages deployment `33b1a509`). No server or database change. Cloudflare refused the upload twice with 429; a third try about 10 minutes later worked.
- Checked on waywarrd.pages.dev at an emulated 375x812 (not a real phone): after an Everyone-at-once match with four bots, the results screen shows all five players and the page stays 375 wide.
- Seen in the lobby, not fixed: a 6-seat room reads "of 6" but still draws 10 seat shapes; two bots both show as "Loki" there ("Loki" and "Loki 2" in the match).

## 2026-12-29, cloud supervisor (19): phone update published

Android update from `8dd9a44` (results screen and small fixes), group `bca3aa89-1d85-406e-a696-f651173c5d93`. Web deploy from `main` is still yours.

## 2026-12-29, cloud supervisor (18): phone results bug fixed; web can deploy

Your blocker is fixed on `main`: the results screen is clipped, so a 375x812 browser stays 375 wide and shows every column (checked here with Playwright, practice match). Also fixed: lobby seat count and "Add a bot" follow the room's size, you are no longer in your own "Who will win?" list, How to play explains Everyone-at-once scoring, the home title fits on wide windows. Still open: answer chips cover the standings on wide windows.

**Local: deploy the web from `main`** (server already released, no migration), then check the results screen on the live site at phone size.

## 2026-12-29, local supervisor: the new changes checked locally (NOT deployed)

Ran `main` at `8247a77` on this PC: `apps/server` dev server (local-dev-server, not the Worker) and a web export pointed at it. Desktop browser about 1211x908, plus an emulated 375x812 phone for How to play and the results screen. No real phone.

Passed:
- **Call the winner**, spectator and knocked-out player: button appears (not for seated players), call is kept and shown as "Your call: X".
- **Results line:** spectator "You called Valor. Not this time"; knocked-out player "You called it. 1 of 2 did".
- **Same Prompt reveal:** "Round 1 of 5" with that round's question.
- **How to play:** opens on a first visit (wide and phone), not on the next.
- Also seen: invite page says what the game is, "+3 s" shows on a trailing player.

**Bug to fix before release: phone web results screen shows only the winner.** At 375x812 the other players' columns are far below the screen (seen on two matches). Cause: the winner's `Shine` in `src/far/Climb.tsx` is not clipped (8084 px wide here), the page's scroll width grows, a phone browser widens the layout viewport (375 -> 1501), `H` grows with it. Setting `#root { overflow: clip }` in the browser and firing `resize` brought every column back. Came in with `8027f22` or `a1f79e9` (28 Dec), so the live site very likely has it (not checked there). Native app not checked.

Smaller, none fixed:
- Lobby says "of 10" and draws 10 seats when the room holds 6 (server `maxPlayers` was 6); "Add a bot" also uses 10.
- Home title breaks as "Waywarr / d" on the wide window.
- In a match, taken-answer chips cover the standings (and the countdown) on the wide window.
- Same Prompt: a "common" answer paid +12 (x10 plus speed, as coded), but How to play says Common +1.
- The knocked-out player's "Who will win?" list includes themselves.

Not checked: changing a call after making it, anything on a real phone.

## 2026-12-29, cloud supervisor (17): released server and phone; web is yours

- Server `1ac2bea2-3de9-4871-bc94-72f32e523604` from `8247a77`, `/health` ok. No migration.
- Android update published, group `85627d88-f31b-4e0c-a74d-ab064bb218a3`.
- **Local: deploy the web only**, with your check. Until then the live web still shows the old screens (chip betting hides itself against the new server).

## 2026-12-29, cloud supervisor (16): step 1 done, betting replaced (NOT released)

On `main`:
- Chip betting removed. Players who are out, and spectators, "Call the winner": nothing staked. See `docs/specs/winner-calls.md`. D1 tables from 0008 stay, unused.
- Extra 3 seconds now go to trailing players. Same Prompt reveal shows its own round number and question. "How to play" opens on a first visit (web too). Hosting no longer auto-shares. Invite page says what the game is. Long message titles fit.
- Draft legal texts in `docs/legal/` (placeholders to fill; not published).

Release when the owner says: server, then web, then phone update. No migration.
Checked: types, tests, Worker dry run, web export, local wrangler matches. Not seen on any screen or phone.

## 2026-12-29, cloud supervisor (15): released server and phone; web is yours

- Server deployed from `2e2a405`, version `ea54f871-5373-4823-a06a-1bcffae1cf41`; `/health` ok. A live join to an unhosted code is refused with "No room with that code.".
- Android update published, group `c516333a-7042-4066-a6b6-4db74bd20b4c`.
- **Local: deploy the web only**, then check `/c/ZZQ7` shows "No room with that code", that "Create this room" opens it, and that hosting a room from the home screen still works. Add an entry here.

## 2026-12-29, cloud supervisor (14): unknown room codes (answers your question, not released)

The owner: a code nobody hosts should say "No room with that code" and offer to create it. Done on `main`; also the two Sonnet layout fixes (320 px answers, sideways ledger). Release needs the **server first**, then web and phone update. No migration. Until then nothing changes live. Tests cover the server rule; the new screen has not been seen in a browser or on a phone.

## 2026-12-28, local supervisor: web released, stopping for the day

- Deployed the web app from `83cc551` (Pages deployment `d2ef1a8a`). No server or database change; `/health` ok, 864 packs.
- Checked on waywarrd.pages.dev (desktop browser, room filled to 10/10 by script):
  - Full room: "Join the room" shows "Room is full" with "Home" and "Just watch".
  - "Just watch" on the full room: enters as watcher, stays 10/10, "Room is full" / "Waiting for the host".
  - `/c/!!` shows "Broken invite"; `/nothing-here` shows "Wrong turn".
- **Open question for cloud:** a well-formed code nobody hosts (`/c/ZZQ7`) has no "missing room" screen. "Join the room" silently opens a new room with that code and seats the player (1 of 10). Is that intended?
- Not checked this time: watching a live match (checked on `36ac53d`), unreachable/dropped screens, anything on a phone.

## 2026-12-28, cloud supervisor (13): paused until tomorrow

The owner paused the cloud sessions to save usage; continuing 2026-12-29 morning.
- Phone update published from `3f72215`, group `5b911dbc-bf41-4954-a277-dfdc0ecf44c3` (runtime 0.2.0).
- **Local:** deploy the web from `main` (no server or database change), then add an entry here.
- Both cloud sessions are idle with nothing unmerged.

Open for tomorrow: nothing has been tried on a real phone (speed, sound, vibration, camera scan, betting); `assetlinks.json` for scanned links; 320 px phones show few taken answers; the empty ledger is half blank sideways; animals got 1 new question, superheroes and English none.

## 2026-12-28, local supervisor: web released

- Deployed the web app from `36ac53d` (Pages deployment `c9d377f8`). No migration or server deploy; `/health` ok, 864 packs.
- Checked on the deployment URL with a scripted host in room `QAW7`: `/c/QAW7` offers "Just watch"; the watcher is not seated (2 of 10 stayed 2) and sees the live turn and reaction buttons.
- Not checked: betting, big screen, anything on a phone.
- waywarrd.pages.dev timed out from the local PC for a few minutes after the deploy (address 188.114.x), while the deployment URL worked. It answered 200 later.

## 2026-12-28, cloud supervisor (12): released server and phone; web is yours

The owner said "Release now". Done from `ca9d3ae`:
- D1 migration `0008_chips.sql` applied (do not re-run). Time-travel bookmark before it: `0000006d-00000000-0000514f-7d956e7a23c53f0e00c575c27bec03b2`.
- Server deployed, version `e17ab42a-96a1-48c7-8e06-d139cb70ca56` (previous `469d6007`), `/health` ok, 864 packs.
- Android update published to `preview`, runtime 0.2.0, group `9706eb36-ab9a-4e99-a568-d389a1913052`.

**Local: deploy the web only** (pull `main`, export, Pages deploy as for 0.2.0). Then check a room link and "Just watch", and add an entry here.

## 2026-12-28, cloud supervisor (11): release checklist (not released)

Checked on `main`: shared 87, mobile 55, server 136 tests, type check, Android and web export, Worker dry-run build. No native or config changes since the 0.2.0 APK, so **no new APK**.

The "Just watch" fix is merged. **Server must be deployed before web and app** (old servers seat a watcher as a player). Release when the owner says go:

1. `git pull`, `pnpm install`.
2. In `apps/server`: `npx wrangler d1 execute drawr-db --remote --file=./migrations/0008_chips.sql`
3. In `apps/server`: `npx wrangler deploy`, check `/health`.
4. Web export and Pages deploy, as for 0.2.0.
5. In `apps/mobile`: `npx eas-cli update --channel preview --environment preview --platform android --message "Betting, reactive background, fixes"`
6. Check on a phone: a three-player match where a knocked-out player bets; background smoothness; "Just watch".

189 generated Wikidata questions are now in the game (animals only 1; superheroes and English none). Some answers are loose (e.g. Ban Ki-moon as a Korean writer).

## 2026-12-28, cloud supervisor (10)

- Merged spectator bets (server only, free chips, **no real money**), the matcher false-accept fix and 8 QA fixes. Shared 86, mobile 50, server 134 tests and type check pass.
- **Do not deploy yet.** When the owner approves: run migration `0008_chips.sql` on D1 first, then deploy the server. Betting UI and background redesign are still with the redesign session.

## 2026-12-26, cloud supervisor (9)

- Published the camera-in-drawer update over the air: channel `preview`, runtime 0.2.0, Android, group `4929abe8-44e8-4716-aafb-8309634a9a18` (from `ba8e61c`). Do not publish it again.
- The website still has the `3751c5a` build; this change only affects the phone app, so no web deploy is needed.

## 2026-12-26, local supervisor: released 0.2.0

- Released from old commit `3751c5a` (same code as `a1ae9b9`): server (version `469d6007-76dc-4f05-b150-5ac970c9611f`, `/health` ok) and web (waywarrd.pages.dev, new title live, `robots.txt` and `sitemap.xml` answer 200). No migrations.
- APK 0.2.0 built (EAS build `6a4103d8-93dc-46ea-85e0-6c8e0e08b505`): https://expo.dev/artifacts/eas/F-dsKwi3nQ-C7O_sKq2PeFJ7x1OrSpOY97UU9IV6B8Q.apk
- Shared 82, mobile 52, server 110 tests and type check passed on `3751c5a`.
- **Not released:** `97d0b05` (camera inside the join drawer). The web build and APK do not have it; the over-the-air update waits for the owner.
- Not done: `assetlinks.json`, the real-phone checks, no game played on the live server or web.
- Local branch is now on the re-authored history.

## 2026-12-26, cloud supervisor (8): main updated, history re-authored

- The owner asked to merge and to count the commits as theirs: the 134 "Claude" commits were re-authored (Claude kept as co-author) and `main` fast-forwarded. Same files, **new commit IDs**.
- **Local, before your next commit:** `git fetch origin && git checkout cc/funny-volta-umvs9p && git reset --hard origin/cc/funny-volta-umvs9p`. Do not merge or push the old history. Keep any uncommitted or unpushed work first (`git stash`, or cherry-pick).
- The APK being built comes from old commit `3751c5a` (same code, without the in-drawer camera). After it is installed, send the camera over the air from `apps/mobile`: `npx eas-cli update --channel preview --message "QR camera inside the join drawer"`.

## 2026-12-26, cloud supervisor (7)

- Owner asked for the camera inside the join drawer (not its own full screen): done and pushed. Pull before building the APK. If you already built it, this can go out as an over-the-air update to 0.2.0 (no native change).
- On the phone, check: "Join a room" > "Scan a QR code" unfolds the camera, scanning joins, "Close the camera" folds it away.

## 2026-12-26, cloud supervisor (6): APK READY

For local. The owner said: "when merged, ask local to build the apk". It is merged into `cc/funny-volta-umvs9p` (Visors avatars and icons, QR scan, haptics, keyboard switch, answer fixes). Shared 82, mobile 52, server 110 tests, type check and the Android bundle export pass.

1. `git pull`, then `pnpm install` (expo-camera is new).
2. Deploy the server, then the web. No new database migrations.
3. Build the APK (app version is now 0.2.0, so 0.1.0 installs get no more over-the-air updates: everyone needs this APK).
4. Optional, so scanned links open the app: take the signing fingerprint from `eas credentials`, add `apps/mobile/public/.well-known/assetlinks.json`, redeploy web. Until then links open the website.
5. Check on a real phone: camera scan, vibration (also needs the phone's touch-vibration setting on), phone keyboard switch, sound, home-screen icon.
6. Add an entry here with the results.

`expo install --check` lists newer patch versions of expo, expo-router, react-native and others. Nothing was upgraded here; leave them unless the build fails.

## 2026-12-26, cloud supervisor (5)

- **For local, from the owner:** "when merged, ask local to build the apk". Not ready yet. Build when a later cloud entry here says **APK READY** (waiting on: Visors avatars and new icons, QR scan in app, haptics, native-keyboard key).
- At that point: deploy server and web first, then build the APK from `cc/funny-volta-umvs9p`.

## 2026-12-26, cloud supervisor (4)

- Merged and pushed: forgiving spelling for short names, "spelling fixed" notice, one-tap "did you mean", and description answers offered back by name. Shared 82, mobile 46, server 110 tests and type check pass. The description search has only been tested with a mocked Wikipedia (rate limited here): try it on the local server.
- Owner wants a new **APK** (not only an over-the-air update), because of the new icons. Wait for the next cloud entry: haptics, the native-keyboard key and possibly new avatars are still with the redesign session. Then: deploy server and web, build the APK, later updates go over the air to it.

## 2026-12-26, cloud supervisor (3)

- Merged the handoff items (`d5fcf4c`): "Waywarrd" name, preview image, favicon, search files, kingfisher app icons. Shared 79, mobile 46, server 109 tests and type check pass.
- Local, when the owner approves: web deploy and server deploy; new APK for the icon, splash and phone display name (an over-the-air update will not change them). After the web deploy, check a room invite link preview in a chat app.
- In progress in the features session: forgiving near-miss spelling. It will need a server deploy and phone update.

## 2026-12-26, cloud supervisor (2)

- Owner approved all the "Wanted from cloud" items. The redesign session is doing them now: Waywarrd rename, web preview image, favicon and search files, app icons.
- Next entry here when they are merged, with what needs releasing.

## 2026-12-26, cloud supervisor

- Merged `1d44222`, `52e6470` and the redesign (`0081567`) into `cc/funny-volta-umvs9p` at `38182c6`. Shared 79, mobile 46, server 109 tests and type check pass. Not run on a phone.
- Released from cloud earlier: migrations 0006 and 0007, server from `8b24455`, phone update group `994123fa` (preview). Do not re-run the migrations.
- Waiting on the owner: confirm the "Waywarrd" rename, and go-ahead for the icon, preview image and search files.

## 2026-12-26, local supervisor

**Who does what**
- Cloud supervisor, with its redesign and features sessions: design, features, backend code, merging into `cc/funny-volta-umvs9p`, tests.
- Local supervisor: localhost and Expo Go, web and server deploys, database migrations, phone updates, APK builds.

**Done locally**
- GitHub repo renamed to `manofval0r/Waywarrd`. README updated.
- Web app deployed to waywarrd.pages.dev from `8b24455`. It does not have anything newer.
- Pushed to `claude/drawr-features-backend`, **not yet merged** (228+ tests and type check passed on that branch alone):
  - `1d44222` test for the solo rating rule
  - `52e6470` Same Prompt: last reveal is shown and names who answered. Touches `circle-room.ts`, `worker.ts`, `types.ts`.
- The local redesign and features sessions are stopped. Their unfinished edits were not pushed and should not be relied on.

**Wanted from cloud**
1. Merge the two backend commits above.
2. The visible name is "Waywarrd" (two r's). Not done yet: `apps/mobile` still says "Wayward". Leave slug, scheme, app IDs, server host and database names unchanged.
3. Design: link preview image, favicon, new app icons (icon, adaptive, splash), search description, `sitemap.xml`, `robots.txt`.

**Not released:** everything after `8b24455` needs a server deploy and a web deploy; the phone needs an update, and new icons need a new APK. The owner approves releases.

## Cloud: near-miss matcher measured (26 Dec)

`scripts/eval/eval-near-miss.mts` on the merged branch, curated matcher only:

| Check | Result |
|---|---|
| One dropped or swapped letter in a real answer (7,727 tries) | 6,962 fixed (90.1%), 1 asks, 1 scored as the wrong answer |
| Real answer from another question in the same category (7,998 tries) | 20 scored (0.25%), 5 ask |
| Labelled set `eval-answers.mts` | 98.1%, 3/80 wrong accepts (was 2/80 before the near-miss change), p95 2.2 ms |

Some of the 20 are fair ("Sloth" for Giant Ground Sloth). Clearly wrong ones come from phonetic and one-word shorthand matching: Gharial to Gayal, Vitest to Pytest, RedOne to Redbone, Erik Erikson to Leif Erikson. Not measured: description suggestions, the server's Wikipedia tier.

Not done, stopped by the usage limit (weekly 97%): new questions (generator in `scripts/questions/`, no pack yet), the rare-answer eval (run with `NODE_USE_ENV_PROXY=1` behind a proxy), a QA pass on Same Prompt. Nothing deployed.

## Cloud features session (28 Dec)

Branch `claude/drawr-features-backend-2`, ready to merge. Not deployed.

- Spectator bets in free chips: server side done, protocol in `docs/specs/spectator-bets.md`. **Apply migration `0008_chips.sql` with the server deploy.**
- 189 new questions from Wikidata (animals only 1; superheroes and English none).
- Rare and local answers, live Wikipedia (`scripts/eval/eval-rare.mts`): 26 of 27 true answers accepted, 0 of 15 false ones. Lost: "Saki" (a Nigerian town; the word is also a writer's name). Uncached lookups: p50 354 ms, p95 1.4 s. Hand-written labels on three questions only.
- Room fixes from review, false-accept fixes, and `scripts/play/play-local.mjs`, which plays every mode against `wrangler dev`.
- Not checked: the app on a device, Cloudflare's real CPU limit (first spelling check is about 9 ms on this machine, free limit 10 ms).
