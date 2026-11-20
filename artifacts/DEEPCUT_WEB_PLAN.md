# Deepcut Web — Phased Rounds Plan (Shared Infrastructure)

Goal: Ship **Deepcut Web** (`https://deepcut.app`) so anyone on desktop or mobile browsers can join live Circles, spar in Practice Desk, play After Hours Solo & Daily Chalkboard, and compete on the exact same global **Ola** & **Daily Leaderboard** as iOS and Android players — powered by the **same Cloudflare Workers + Durable Objects + D1 (`DEEPCUT_DB`) backend** and `@deepcut/shared` game engine.

---

## Architecture Alignment (Zero Duplication)
- **Shared Core (`packages/shared`)**: Same 79+ curated prompts (3,200+ answers), Damerau-Levenshtein + SymSpell + Double Metaphone matcher, rarity scoring, 60/40 Ola Elo, and Solo/Daily deterministic deck generator.
- **Shared Edge Backend (`apps/server/src/worker.ts`)**:
  - `CircleRoomDO` (WebSockets) handles mixed rooms where iOS, Android, and Web browser players sit around the exact same desk (`#K7M2`).
  - `LobbyDirectoryDO` serves live public Circles (`GET/POST /circles`).
  - Cloudflare D1 (`DEEPCUT_DB`) powers global `drawn_once_ledger`, `knowledge_entities` / `knowledge_fts` (Tier-2), and `daily_scores` (`GET/POST /daily-leaderboard`).
- **Web App Target**: Deploy `apps/mobile` Expo Web static export (`npx expo export -p web`) OR a dedicated lightweight React/Vite web shell on **Cloudflare Pages** (`deepcut.app`), with deep links (`https://deepcut.app/c/K7M2`) routing straight into a live Circle without requiring an app download.

---

## Round W1 — Instant Web Join & Responsive Desktop Tabletop
- **Shareable Invite URLs (`/c/[code]`)**: Opening `https://deepcut.app/c/K7M2` lands directly on a clean guest nametag gate (1-click `"Sit Down"` with auto-saved browser `localStorage` guest profile + Ola).
- **Physical Keyboard Native Play**:
  - Detect desktop pointer/keyboard; hide the on-screen touch tray automatically on desktop viewports (`>= 900px` with fine pointer).
  - Global typing capture: start typing anytime to pre-type your draft, press `Enter` to strike `DRAW!` on your turn, `Esc` to clear draft, `1/2/3` hotkeys to fire SVG Chalk Reactions (`Bravo`, `Sharp`, `Crown`).
- **Desktop Widescreen Tabletop Layout**:
  - Left/Center (68%): Full-bleed HD Custom Category Desk (`CategoryBoardArt` — single, 2-way split, 4-corner collage, or Grand Playing Desk) with oversized Brass Clock and up to 10 crew seats.
  - Right Dock (32%): Persistent chalkboard prompt, live Drawn Words History rail, inline Rarity Standings, and physical-keyboard chalk input bar.

## Round W2 — Cloudflare Edge Production Cutover & Cross-Platform Rooms
- Verify Cloudflare account email (`apexheightgames.valor@gmail.com`) and deploy `deepcut-server` Worker + Durable Objects to `wss://deepcut-server.drawr-edge.workers.dev` (or custom `api.deepcut.app`).
- Set `EXPO_PUBLIC_SERVER_HOST=deepcut-server.drawr-edge.workers.dev` in both EAS Preview/Production builds and Cloudflare Pages Web deploy so mobile and web clients connect to the exact same live rooms.
- Add `Copy Invite Link` button (Web Clipboard API + native Share sheet) that copies `https://deepcut.app/c/K7M2` with a crisp toast confirmation.
- Verify cross-platform play: 1 iOS/Android Expo player + 1 desktop browser player + 1 mobile Safari/Chrome player in the same Circle with synchronized clock, live typing slips, SVG chalk reactions, and Post-Match Podium.

## Round W3 — Web Audio, PWA & Zero-Install Polish
- Unlock Web Audio API cleanly on first click/keypress so all procedural tabletop sounds (`key`, `urgentTick`, `accept`, `rareStamp`, `bell`, `reaction`) play with zero latency on Chrome, Safari, and Firefox.
- Add PWA manifest (`manifest.json`), service worker offline shell for Solo After Hours, and OpenGraph social share meta cards (`og:title`, `og:image`) so sharing a Circle link or Daily Chalkboard score in WhatsApp/Discord/iMessage renders a rich Deepcut preview card.
- Eliminate the minor React Native Web `transform-origin` SVG console warning by normalizing SVG origin props on web.

## Round W4 — Cross-Device Accounts & Synced Progress (Optional Sign-In)
- Keep zero-friction guest play as the default (play in under 5 seconds).
- Add optional Magic Link / Google / Apple Sign-In backed by D1 `users` table so players who start on Web and later install the iOS/Android app carry over their **Ola Rank**, **The Ledger (Drawn Once discoveries)**, **Table Milestones**, and **Desk Locker unlocks**.
- Sync Desk Locker wood/clock/ink themes across devices.

## Round W5 — Spectator Streams, Streamer Mode & Daily Challenges on Web
- **Big-Screen / Classroom Projector Mode**: Clean full-bleed spectator view (`?projector=1`) showing the HD desk, sweeping Brass Clock, live typing slips, and QR code to join from phones — ideal for classrooms, game nights, and Discord streams.
- **Daily Chalkboard Web Embed & Archive**: Browse past 7 days of Daily Chalkboard leaderboards and challenge friends to beat your ghost score via direct URL.
