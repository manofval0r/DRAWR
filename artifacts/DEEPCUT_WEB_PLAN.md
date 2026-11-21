# Deepcut Web — Phased Rounds Plan (Shared Infrastructure)

Goal: Ship **Deepcut Web** (`https://deepcut.app`) so anyone on desktop or mobile browsers can join live Circles, spar against **Valor** & **Loki** in Practice Desk, play After Hours Solo & Daily Chalkboard, and compete on the exact same global **Valoran Points (VP)** & **Daily Leaderboard** as iOS and Android players — powered by the **same Cloudflare Workers + Durable Objects + D1 (`DEEPCUT_DB`) backend** and `@deepcut/shared` game engine.

---

## Architecture Alignment (Zero Duplication)
- **Shared Core (`packages/shared`)**: Same 14 categories / 192 curated prompts (6,845+ answers, including Animals SVG silhouette clues), Damerau-Levenshtein + SymSpell + Double Metaphone matcher, rarity scoring, 60/40 **Valoran Points (1200 VP start)** Elo with steeper diminishing-gain curve, Valor & Loki bot engine with Dynamic Clock Siphon, and Solo/Daily deterministic deck generator.
- **Shared Edge Backend (`apps/server/src/worker.ts`)**:
  - `CircleRoomDO` (WebSockets) handles mixed rooms where iOS, Android, and Web browser players sit around the exact same desk (`#K7M2`), forwarding `visualClue` metadata and `1200 VP` seat defaults.
  - `LobbyDirectoryDO` serves live public Circles (`GET/POST /circles`).
  - Cloudflare D1 (`DEEPCUT_DB`) powers global `drawn_once_ledger`, `knowledge_entities` / `knowledge_fts` (Tier-2), `daily_scores` (`GET/POST /daily-leaderboard`), and global VP standings (`GET/POST /ola-leaderboard`).
- **Web App Target**: Deploy `apps/mobile` Expo Web static export (`npx expo export -p web`) OR a dedicated lightweight React/Vite web shell on **Cloudflare Pages** (`deepcut.app`), with deep links (`https://deepcut.app/c/K7M2`) routing straight into a live Circle without requiring an app download.

---

## Round W1 — Instant Web Join & Responsive Desktop Tabletop [COMPLETED]
- [x] **Shareable Invite URLs (`/c/[code]`)**: Opening `https://deepcut.app/c/K7M2` lands directly on a clean guest nametag gate (1-click `"Sit Down"` with auto-saved browser `localStorage` guest profile + Ola).
- [x] **Physical Keyboard Native Play**:
  - Detect desktop viewport (`>= 900px` on web); hide the on-screen touch tray automatically.
  - Physical keyboard chalk input dock: press `Enter` to strike `DRAW!` on your turn, `Esc` to clear draft, `Alt+1/2/3` hotkeys to fire SVG Chalk Reactions (`Bravo`, `Sharp`, `Crown`).
- [x] **Desktop Widescreen Tabletop Layout**:
  - Left/Center: Full-bleed HD Custom Category Desk (`CategoryBoardArt`) with oversized Brass Clock and up to 10 crew seats.
  - Right Dock: Persistent chalkboard prompt, live Drawn Words History rail, inline Rarity Standings, physical-keyboard chalk input bar, and 1-click Web Clipboard `"Copy Invite Link"`.

## Round W2 — Cloudflare Edge Production Cutover & Cross-Platform Rooms [COMPLETED]
- [x] Verify Cloudflare account email (`apexheightgames.valor@gmail.com`) and deploy `deepcut-server` Worker + Durable Objects live at `https://deepcut-server.drawr-edge.workers.dev` (`wss://deepcut-server.drawr-edge.workers.dev`) with D1 (`DEEPCUT_DB` -> `drawr-db`) and all 14 categories / 192 packs.
- [x] Set `EXPO_PUBLIC_SERVER_HOST=deepcut-server.drawr-edge.workers.dev` in both EAS Preview/Production builds and Cloudflare Pages Web deploy so mobile and web clients connect to the exact same live rooms.
- [x] Add `Copy Invite Link` button (Web Clipboard API + native Share sheet) that copies `https://deepcut.app/c/K7M2` with a crisp toast confirmation.
- [x] Verify cross-platform play: 1 iOS/Android Expo player + 1 desktop browser player + 1 mobile Safari/Chrome player in the same Circle with synchronized clock, live typing slips, SVG chalk reactions, and Post-Match Podium.

## Round W3 — Web Audio, Desktop Parity (Valor & Loki, 14 Categories, BGM, Hotkeys), PWA & Zero-Install Polish
- [ ] **Valor & Loki Desktop Desks**: Render `BotDeskSidePanel` cleanly inside the widescreen desktop tabletop (`>= 900px`) for both Practice Desk (Valor/Loki with Dynamic Clock Siphon glow) and Solo After Hours (Valor mentor seat), plus full 14-category sticker grid and Animals SVG silhouette clue cards.
- [ ] **Procedural Desk BGM & Web Audio Unlock**: Unlock Web Audio API cleanly on first click/keypress so all procedural tabletop sounds (`key`, `urgentTick`, `accept`, `rareStamp`, `bell`, `reaction`) and the 3 Desk BGM tracks (*Cozy Study Desk*, *Chalkboard Groove*, *Brass Clock Sprint*) play with zero latency on Chrome, Safari, and Firefox.
- [ ] **Skip & Sayonara Desktop Hotkeys**: Support keyboard shortcuts (`Shift+S` to Skip Turn/Question, `Shift+B` to trigger custom Sayonara banner on your final leaf) alongside mouse clicks on the desktop action dock.
- [ ] Add PWA manifest (`manifest.json`), service worker offline shell for Solo After Hours, and OpenGraph social share meta cards (`og:title`, `og:image`) so sharing a Circle link or Daily Chalkboard score in WhatsApp/Discord/iMessage renders a rich Deepcut preview card.
- [ ] Eliminate the minor React Native Web `transform-origin` SVG console warning by normalizing SVG origin props on web.

## Round W4 — Cross-Device Accounts & Synced Progress (Optional Sign-In)
- Keep zero-friction guest play as the default (play in under 5 seconds).
- Add optional Magic Link / Google / Apple Sign-In backed by D1 `users` table so players who start on Web and later install the iOS/Android app carry over their **Valoran Points (VP) Rank**, **The Ledger (Drawn Once discoveries)**, **Table Milestones**, and **Desk Locker unlocks**.
- Sync Desk Locker wood/clock/ink themes across devices.

## Round W5 — Spectator Streams, Streamer Mode & Daily Challenges on Web
- **Big-Screen / Classroom Projector Mode**: Clean full-bleed spectator view (`?projector=1`) showing the HD desk, sweeping Brass Clock, live typing slips, and QR code to join from phones — ideal for classrooms, game nights, and Discord streams.
- **Daily Chalkboard Web Embed & Archive**: Browse past 7 days of Daily Chalkboard leaderboards and challenge friends to beat your ghost score via direct URL.
