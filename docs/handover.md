# Waywarrd handover

Written 2027-01-02 by the cloud supervisor, for whoever takes over (most likely a local session on the owner's PC).
Checked that day: `main` at `ba96f04` with nothing unmerged from the current branches, server `/health` ok (864 packs), https://waywarrd.pages.dev answers 200, no open pull requests, no scheduled tasks.

`docs/handoff.md` is the running log (newest first). This file is the summary; read it once, then keep using the log.

## 1. Take over in five minutes

1. `git pull` on `main`, then `pnpm install`.
2. `pnpm test && pnpm typecheck` (last run: 87 shared, 54 mobile, 120 server tests, all passing).
3. Read the top few entries of `docs/handoff.md`.
4. Nothing is half-done and nothing is waiting to be released.

## 2. What Waywarrd is

A friends-competition category word game. Rarer answers score more; miss your clock and you lose a clover leaf. Turn modes, "Everyone at once" (Same Prompt), bots, solo, daily five, custom packs, join by code, link or QR. It is a demo: **not** on the Play Store.

The visible name is Waywarrd. Old names remain in places: package `deepcut`, Android ID `com.deepcut.game`, server `deepcut-server`, database `drawr-db`, local folder `C:/CD STF/Waywarrd`. The GitHub repo shows as `manofval0r/Waywarrd` (was `DRAWR`). **The repo is public.**

| Path | What |
|---|---|
| `apps/mobile` | Expo SDK 58 app, used for Android and web. Screens in `app/`, design system "Far Field" in `src/far/` |
| `apps/server` | Cloudflare Worker, Durable Objects (`CircleRoomDO`, `LobbyDirectoryDO`), D1. Rooms in `src/circle-room.ts`, routing in `src/worker.ts` |
| `packages/shared` | Rules, answer matching, question packs |
| `scripts/play/play-local.mjs` | Plays real matches against `wrangler dev` and reports problems |
| `scripts/questions/`, `scripts/eval/` | Question generation and answer-checking tests |
| `artifacts/design/` | Design system notes, mockups, review log, music and capture scripts |
| `docs/specs/winner-calls.md` | The "Call the winner" rules |
| `docs/legal/` | Draft privacy notice, terms, credits, checklist |
| `reports/`, `research_notes/` | Research. Latest: `reports/Waywarrd full critique and features.md` |

## 3. Live state

| Thing | State |
|---|---|
| Server | https://deepcut-server.drawr-edge.workers.dev, version `1ac2bea2`, deployed from `8247a77` (later commits did not change the server) |
| Database | D1 `drawr-db`. Migrations 0001 to 0008 applied |
| Web | https://waywarrd.pages.dev, Pages project `waywarrd`, from `8dd9a44` (deployment `33b1a509`) |
| Android | APK 0.2.0 (EAS build `6a4103d8-93dc-46ea-85e0-6c8e0e08b505`) plus over-the-air updates. Latest: group `bca3aa89-1d85-406e-a696-f651173c5d93` from `8dd9a44`, channel `preview`, runtime `0.2.0` |
| EAS | owner `manofval0r`, slug `deepcut`, project `8f2af441-5c0e-4b5e-833a-d41b26453122` |

## 4. The sessions and who did what

| Session | Role | State now |
|---|---|---|
| Cloud supervisor ("DRAWR main session supervisor", `session_01W5pkoNEAD7Vn7Nz7YT1Dhe`) | Plans, merges other sessions' branches, tests, releases server and Android update, reports to the owner | Author of this file |
| Local supervisor ("Waywarrd supervisor (local)", `session_01W5pkoNnryPfAWGoSSXcYk3`) | On the owner's PC. Deploys the web, builds the APK, checks in a browser | Archived. Its last work: web deployed and results fix confirmed (`ba96f04`). Unarchive it or start a new one |
| "DRAWR Opus redesign" (`session_01W5pkoMbSc8ARS17soH3kza`) | Design system and every screen; `claude/drawr-far-field-2` | Idle, all merged |
| "DRAWR features and backend" (`session_01W5pkoNNNaHBtXR8KZGtKzK`) | Rules, questions, answer checking, betting (since removed); `claude/drawr-features-backend-2` | Idle, all merged |
| "DRAWR redesign (Sonnet)" (`session_01W5pkoQZCzNGuxxMaHkYegf`) | Two small layout fixes; `claude/drawr-design-sonnet` | Idle, done |

None of the idle sessions needs closing. None has work the next person is waiting for.

**Branches**
- Release from `main`. The cloud supervisor worked on `cc/funny-volta-umvs9p` and pushed the same commits to `main`.
- `claude/drawr-far-field` and `claude/drawr-features-backend` (no `-2`) hold the pre-rewrite history from 2026-12-26. **Never merge them.**
- The other `claude/*` branches are fully merged.

**How cloud and local talk:** through `docs/handoff.md` only. The cloud session could not message the local one. The owner also pastes prompts between them.

## 5. The owner's rules

- The owner approves every release: database migration, server deploy, web deploy, Android update, APK build.
- No real money anywhere. "Call the winner" stakes nothing, and the screen says so.
- Commit and push to `main` as each piece passes tests. Many small real commits; no empty or filler ones.
- Commits use the owner's git identity as author (copy it from recent `git log`), with a Claude co-author trailer.
- The owner's usage limits matter: be economical, and use a cheaper model for side work when asked.
- Play Store release is not planned yet.

## 6. How to release

Order matters when the server changes: **migration, server, web, Android update.** A server deploy or restart **ends every match in progress**, so pick a quiet moment.

**Checks**
```bash
pnpm test && pnpm typecheck
```

**Migration** (only a new file; there is no tracking table, so never re-run old ones), from `apps/server`:
```bash
npx wrangler d1 execute drawr-db --remote --file=./migrations/NNNN_name.sql
```

**Server**, from `apps/server`:
```bash
npx wrangler deploy
```
```bash
curl https://deepcut-server.drawr-edge.workers.dev/health
```

**Web**, from `apps/mobile`. The local side does this; these two lines are the usual form, not copied from its shell history, so check them against your own:
```bash
npx expo export --platform web --clear
```
```bash
npx wrangler pages deploy dist --project-name waywarrd
```
Cloudflare has answered 429 (too many requests) on upload; wait ten minutes and retry. `apps/mobile/wrangler.jsonc` (name `wayward`) is not the Pages project. The web app has a service worker (`public/sw.js`), so a browser may need a reload to show a new version.

**Android update**, from `apps/mobile` (running it from the repo root creates a stray `app.json`):
```bash
npx eas-cli@latest update --channel preview --environment preview --platform android --message "..."
```
The app takes it after being opened, fully closed and opened again.

**New APK** is needed only for native changes (`app.json`, new native packages):
```bash
npx eas-cli@latest build --profile preview --platform android
```

**Cloud-only notes:** Expo and Cloudflare tokens were injected by the environment's proxy. The Cloudflare token there could deploy the Worker but not touch D1 (the Cloudflare connector did that), and could not upload to Pages.

**Local testing**
```bash
npx wrangler dev --port 8799
```
```bash
node scripts/play/play-local.mjs http://127.0.0.1:8799
```
Run the first from `apps/server` and the second from the repo root. `pnpm dev` in the server is a simpler Node server that differs from the Worker. A long match with bots can outlast the script's 240 s limit.

## 7. What changed recently

- Chip betting was built, released, then removed for a no-stakes "Call the winner".
- Unknown room codes say "No room with that code" and offer to create it.
- Players who are behind (no longer the leaders) get 3 extra seconds.
- Same Prompt reveal shows the right round and question.
- How to play opens on a first visit. Hosting no longer auto-shares. The invite page says what the game is.
- Phone web results screen showed only the winner; fixed and confirmed live.
- Redesign, reactive background, 189 new Wikidata questions, narrow-phone and sideways layout fixes.

## 8. Open work, in suggested order

**Check first**
- Nothing has been tried on a real phone by us: speed, sound, vibration, camera scanning, winner calls.

**Small bugs seen**
- A 6-seat lobby says "of 6" but still draws 10 seat shapes.
- Two bots both show as "Loki" in the lobby.
- Taken answers cover the standings during a match on wide windows.
- No "answers" recap or share on the results screen.

**Next from the research report** (read it for evidence and sizes)
1. Protect the server: rate limits, room-code check, free seats held by disconnected players, let players join when the database fails, fix bad answers in the history pack, add CI and logging.
2. Save live matches so a deploy or restart does not end them (also cuts Durable Object cost; the free plan was estimated at about 28 connected room-hours a day).
3. Remove unused Android permissions (`RECORD_AUDIO`, foreground service) at the next APK build.
4. Results recap and share card; something for knocked-out players to do; a friend season table.

**Other leftovers**
- `apps/mobile/public/.well-known/assetlinks.json` is missing, so invite links likely open the browser, not the app.
- Custom packs cannot be played with friends.
- Some Wikidata questions accept loose answers; few new animals questions, none for superheroes or English.
- Legal drafts need the owner's name, country and a contact email they are happy to publish, then links in the app. Font licence text (OFL) and Wikipedia/Wikidata credit are not shown yet.
- The D1 `chips` and `bets` tables are unused.

## 9. Traps

- `gh api` from the cloud needed the old repo name, `repos/manofval0r/drawr`. Tag pushes were refused there.
- Wikipedia throttles cloud addresses, so answer-evaluation scripts may see 429.
- Installed apps older than the latest update may send messages the server no longer knows; it ignores them.
- Review scores given by sessions were self-scores. No independent person has judged the design on a device.
