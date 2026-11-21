# Drawr: product and engineering plan

Repository: https://github.com/manofval0r/DRAWR

## Overview

Drawr is a multiplayer mobile word and trivia game for 2 to 10 players, built with React Native and Expo (Expo Go first) for iOS and Android. Players gather around a tabletop board game laid out on a wooden classroom desk, answer category prompts as a mechanical center clock picks turns, and compete for two wins in every match: last clover standing and highest rarity score.

## Engineering workflow and git rules

- Clean `main` branch at all times. Every implementation lives on its own feature branch (`feat/...`, `fix/...`, `docs/...`).
- Small, frequent commits along the way with clear messages. No cap on commits per day.
- Pull requests for every unit of work: create PR, review diff, verify tests, then merge into `main`.
- No reliance on GitHub Actions. Every new implementation ships with its own local automated test suite (`pnpm test`), run and verified locally before committing and opening a PR.
- Update the Progress Tracker below as tasks finish and commit tracker updates alongside the work.

## Visual direction and table feel

The mobile build has no top navigation bar and no UI clutter. The classroom board fills the screen edge to edge, and secondary controls (leaderboard drawer, sound/haptics, invite link/code, settings) sit as minimal floating buttons at the corners.

- Category-driven board art: the board surface, margin linework, desk props, and tilted vinyl stickers adapt directly to the categories active in the Circle (map contours and compass rose for Countries, court lines for Sports, filmstrip edges for Movies, vinyl grooves for Music, halftone bursts for Superheroes, laurel and Polaroid sketches for Famous People).
- Immersive center clock: a layered brass and enamel mechanical spinner whose oversized hands extend well beyond the clock face right up toward the player nameplates for clear coverage across the whole Circle. The long hand points directly at the active player while the short hand and outer dial arc count down the turn timer. Wrong answers and timeouts fire crisp haptics. When a player runs out of time or loses their last leaf, both oversized hands whip wild out of control across the table, snap together pointing straight at that player's seat, and their nameplate fades out of the active round while keeping their rarity score on the leaderboard.
- High-definition living clovers: botanical heart-shaped leaflets with central veins, dew highlights, curled stems, and metallic gold veins on the 4th and 5th bonus leaves.
- Creative desk nameplate seats and live keystroke slips: each seat is a folded classroom nameplate pinned with a brass tack and a custom doodle mascot (paper airplane, grumpy eraser, tiny owl, cassette buddy, comic mask, coffee cup). A sticky-note slip clipped right beside each seat shows their last answer tinted by rarity and updates live by the keystroke (~75ms throttle) on their turn so everyone watches them type in real time.
- Chalkboard question card: forest-green classroom slate with a chalk notch bar that wears down as the question approaches expiration.
- Signature "it" factor touches: live keystroke tension on the desk slip, rubber-stamp and wax-seal slams on `Phantom` and `Drawn Once` answers that leave a faint ink mark on the board for the rest of the match, permanent first-drawer attribution on `Drawn Once` answers, and a buzzer-beater chime for valid words submitted under 1.5s.

## Core game rules

- Turn modes: Sequence (spins once for first player, then ticks clockwise) and Random (spins with momentum to a random surviving player each turn).
- Starter categories (6): Sports, Countries, Movies, Famous People, Music, Superheroes. Prompts are broad and uneven in difficulty (for example under Countries: "Countries ending with an A", "Countries that fought in WWI", "Countries that banned Attack on Titan").
- Dynamic question expiration (`QuestionLifecycleEngine` in `packages/shared`): instead of fixed answer limits, each question's lifespan scales dynamically from three inputs: `alivePlayers` (`A`, 2 to 10), the question's `poolSize` (`tight`, `medium`, `open`), and a bounded random jitter so players cannot count exact turns to game the final seat.
  - Tight pool (5 to 12 answers): `maxAnswers = clamp(round(A * 0.75) + jitter(-1..+1), 3, min(8, floor(estimatedCount * 0.7)))`; 1st failure gives 1 grace turn, then expires.
  - Medium pool (15 to 50 answers): `maxAnswers = clamp(round(A * 1.4) + jitter(-1..+2), 5, 14)`; 2nd failure gives 1 grace turn, then expires.
  - Open pool (100+ answers): `maxAnswers = clamp(round(A * 2.0) + jitter(-2..+2), 6, 20)` so 2 players rotate every 4 to 6 answers and 10 players rotate cleanly after ~2 full cycles; once past 65% of `maxAnswers`, base turn time trims 1s every `max(2, floor(A / 2))` turns (floor `4.5s`).
  - All thresholds live in a single typed config object (`LifecycleConfig`) passed into pure state-transition functions so every variable is testable and easy to tune.
- Five-tier rarity scale: `Common` (1 pt), `Clever` (3 pts), `Obscure` (8 pts), `Phantom` (16 pts), `Drawn Once` (30 pts, ultra-rare and first time ever submitted in Drawr).
- Dual winners: Survivor (last player with a clover leaf) and Rarity Winner (highest rarity points even if eliminated earlier).
- Leaderboard perks (2 to 10 players):
  - Top 40% get +2.5s bonus answer time (Top 1 for 2-3 players, Top 2 for 4-5, Top 2-3 for 6-7, Top 3-4 for 8-10).
  - Top 20% can earn an extra clover leaf by holding #1 for 5 consecutive questions (4 in 2-3 player Circles) or #2 for 8 consecutive questions (in 6-10 player Circles).
- Guest profiles: display name and doodle mascot saved locally on device, no login required.
- Discovery and host migration: join via deep link, short room code, or global Public Circles browser; creator chooses min-to-start and max seats (2 to 10); if the creator leaves or skips the next round, host transfers automatically to the earliest-joined active player.

## Solo mode: "After Hours" (play against yourself)

Solo mode works offline using the local pre-indexed category packs and gives players two distinct loops on the same classroom board:

1. **Beat the Bell (endless escalating run):** You start with 3 clover leaves and face waves of questions. Each question sets a rarity point quota (for example, 14 points on "Countries ending with an A"): you can scramble safe Common answers or drop one Phantom to clear it fast and bank leftover clock seconds into the next wave. Every 5th prompt is a **Boss Question** (a Tight-pool prompt where Common answers are crossed off the chalkboard); clearing it regrows a lost leaf or sprouts a golden 4th leaf.
2. **Ghost Seat (race Past You):** Drawr saves your best run locally. On future attempts, a faint pencil-sketch seat of Past You sits across the table, replaying your own previous words and timestamps live on its sticky-note slip so you literally play against yourself.
3. **Daily Chalkboard:** Five shared daily prompts (same seed worldwide), one attempt per day, ending with a shareable clover and rarity stamp card.

## Valoran Points (VP) rating and rank system (chess Elo, floor 900)

Deepcut uses a skill rating called **Valoran Points (VPs)** (formerly Ola; backward-compatible API/DB keys preserved) with a hard floor of `900 VP` (ratings can never drop below `900`) and a starting rating of `1200 VP`.

- **Multiplayer calculation (pairwise Elo for 2 to 10 seats):** Each match blends 40% Survival placement and 60% Rarity Leaderboard placement into a match score, then runs pairwise Elo comparisons against every other seat in the Circle (beating higher-VP players awards more; losing to much higher-VP players costs very little).
- **Rarity & Rival kickers:** Landing a `Drawn Once` adds a flat `+6 VP` bonus, and beating **Loki** applies a `rivalMultiplier` (up to `1.35x` on positive VP gains).
- **Steeper diminishing-gain K-factor curve:** `K = 38` for the first 8 provisional matches under `1450 VP`, scaling down smoothly (`30` -> `24` -> `18` -> `13` -> `9` -> `6` at `2400+ VP`) with an upper-tier positive-gain dampener (`1.0` -> `0.5`) so climbing gets genuinely harder at Phantom & Drawn Once ranks while losses keep competitive weight. Final rating is always clamped with `Math.max(900, Math.round(current + delta))`.
- **Solo safeguard:** Solo runs can award small VP gains up to a `1500 VP` cap so players can warm up and climb early ranks offline, while pushing past `1500 VP` requires live multiplayer Circles or beating Loki.

### Valoran Points (VP) rank ladder (6 classroom desk pins)

| VP range | Rank | Desk pin |
| :--- | :--- | :--- |
| 900 to 1199 | Doodler | Yellow #2 pencil stub |
| 1200 to 1449 | Front Row | Brass paperclip and star |
| 1450 to 1749 | Chalkhand | Forest-green slate and chalk |
| 1750 to 2049 | Clockmaker | Spun-brass watch gear |
| 2050 to 2399 | Phantom | Burnished gold wax seal |
| 2400+ | Drawn Once | Crimson and gold 4-leaf seal |

## Architecture and stack (`pnpm` + Expo Go + Cloudflare Free Tier)

- Package manager: `pnpm` workspaces (`apps/mobile`, `apps/server`, `packages/shared`).
- Project structure and local vs. tracked boundary:
  - Committed to Git: `apps/mobile/`, `apps/server/` (code, seeded packs, `wrangler.toml` without secrets), `packages/shared/`, `artifacts/`, `references/README.md`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `.env.example`, `.gitignore`.
  - Kept strictly local (`.gitignore`): `.env`, `.env.local`, `.dev.vars` (API keys), `.wrangler/` (local Durable Object SQLite & dev cache), `node_modules/`, `.expo/`, `dist/`, `coverage/`, OS/editor caches, and heavy local media scratch files.
- Mobile client: React Native + Expo (Expo Go compatible: Expo Router, TypeScript, `react-native-reanimated`, `react-native-gesture-handler`, `react-native-svg`, `expo-haptics`, `@react-native-async-storage/async-storage`, `partysocket`). Supports both landscape and portrait with an adaptive custom keyboard tray and a one-tap toggle to the system keyboard.
- Realtime server: Cloudflare Workers + Durable Objects (`PartyServer`) on the Workers Free plan (100k req/day, SQLite storage, WebSocket hibernation), runnable locally via `wrangler dev` when offline.
  - Incremental cached leaderboard: room state maintains a pre-sorted score map updated on each turn to keep ranking compute near zero.
  - Near-instant validation (<20ms fast path): room duplicate check, pre-indexed fuzzy matcher with precomputed rarity scores, optional Gemini Flash-Lite / Groq fallback cached in D1/KV, and a global `Drawn Once` ledger.

---

## Round-by-round roadmap and progress tracker

### Round 0: Foundation, plan, mockups, and repo setup
- [x] Finalize game rules, rarity tiers, pool-size expiration, and free-tier architecture
- [x] Verify local toolchain (`git`, `node`, `pnpm`), GitHub auth (`manofval0r`), and Cloudflare MCP auth
- [x] Create `/artifacts` and `/references` workspace structure
- [x] Upgrade interactive HTML mockups (`artifacts/mockups.html`) with floating controls, category board art, high-def clovers, live keystroke slips, creative seat cards, and timeout elimination spin
- [x] Push Round 0 branch, open PR, review, and merge into `main`

### Round 1: Monorepo scaffold and shared game engine (`packages/shared`)
- [x] Initialize `pnpm-workspace.yaml`, root `package.json`, TypeScript config, and local test runner (Vitest)
- [x] Implement shared protocol types, room state models, and rarity tier definitions
- [x] Implement pool-size question expiration engine (Tight, Medium, Open + escalating timer)
- [x] Implement cached incremental leaderboard ranker, Top 40% / Top 20% perk thresholds, and clover streak logic
- [x] Implement FIFO host migration rules
- [x] Write and pass full unit test suite for `packages/shared`

### Round 2: Curated question packs and fast validation engine (`apps/server`)
- [x] Seed rich, non-trivial question packs across all 6 categories (Sports, Countries, Movies, Famous People, Music, Superheroes) with pool sizes and precomputed rarity tables
- [x] Build <20ms normalized + fuzzy answer validator (typo tolerance + room duplicate guard)
- [x] Build `Drawn Once` global ledger and optional LLM fallback interface (with write-through cache)
- [x] Write and pass validation, fuzzy-matching, and rarity scoring test suite

### Round 3: Realtime multiplayer server (`apps/server` on PartyServer / Durable Objects)
- [x] Implement `CircleRoom` Durable Object (authoritative clock, Sequence/Random modes, turn timers, timeout elimination, live keystroke broadcast)
- [x] Implement `LobbyDirectory` Durable Object (Public Circles browser, min/max seats, room code lookup)
- [x] Configure `wrangler.toml` for local dev (`wrangler dev`) and Cloudflare free-tier deploy
- [x] Write and pass multiplayer room lifecycle, timer, and host migration integration tests

### Round 4: Expo Go mobile shell, guest profile, and Circles lobby (`apps/mobile`)
- [x] Scaffold Expo Router app with `pnpm` (strictly Expo Go compatible packages)
- [x] Build local guest profile setup (username + classroom doodle mascot persisted via AsyncStorage)
- [x] Build Home desk screen, Create Circle flow (min/max seats, Public/Private, category stickers, mode), Join by Code, Deep Link handler, and live Public Circles browser
- [x] Write and pass component and state tests for profile and lobby flows

### Round 5: Interactive classroom board, clock, clovers, and custom keyboard (`apps/mobile`)
- [x] Build responsive classroom desk + category-themed illustrated board (adaptive landscape and portrait layouts, zero topbar clutter, floating buttons)
- [x] Build high-definition botanical SVG living clovers (1 to 5 leaves + snap/sprout animations)
- [x] Build immersive mechanical brass clock (120fps Reanimated spring pointer, timer ring, wild-spin timeout + dual-hand point + seat fade-out, `expo-haptics`)
- [x] Build creative desk nameplate seat cards with doodle mascots and live keystroke sticky-note slips
- [x] Build adaptive custom Drawr keyboard tray + 1-tap OS keyboard switch
- [x] Write and pass UI/interaction tests for board state and keyboard input

### Round 6: Live multiplayer polish, push-down top drawers, splash screen, and post-match podium
- [x] Share all 6 curated category packs and sub-5ms fuzzy matcher in `@drawr/shared` so both server and mobile run all 6 categories
- [x] Switch wrong/duplicate submissions to instant rejection + retry until time (+ grace) expires (no clover lost on a missed guess)
- [x] Replace blocking modals (Standings, Desk Setup, Ola Ranks) with Reanimated swipe-dismissible `PushTopDrawer` that slides the live screen down
- [x] Build hand-crafted `IllustrativeSplash` (brass clock medallion, 4-leaf clover, hand-lettered `DRAWR` + tilted `DRAWN ONCE` wax seal)
- [x] Build Post-Match Podium & Ola Delta screen (crowns both Survivor and Rarity winners, animates Ola gains/rank-ups, highlights `Drawn Once` firsts, 1-tap Next Round with FIFO host handoff)
- [x] Build Audio, Haptics & Server Host settings top drawer
- [x] Wire full multi-phone WebSocket state reconciliation + Groq/Gemini Flash-Lite live LLM fallback with D1 write-through cache

### Round 7: Solo mode ("After Hours"), Drawn Once Ledger, and Ola engine
- [x] Implement pairwise multiplayer Ola rating calculator (900 floor, 60/40 Rarity/Survival split, 6-rank ladder) + unit tests in `packages/shared`
- [x] Implement Beat the Bell wave quota, Boss Question common-word lockouts, Past-You Ghost Seat replay recorder, and Daily Chalkboard seed engine
- [x] Build Solo Desk screen (`app/solo.tsx`) and Drawn Once Hall of Firsts ("The Ledger" screen)

### Round 8: Cloudflare free-tier deployment and release readiness
- [x] Provision Cloudflare Workers, Durable Objects, and D1 database via Cloudflare MCP (`drawr-db` created & migrated, `drawr-edge.workers.dev` subdomain reserved, `worker.ts` + `wrangler.toml` + `0001_init.sql` bundled and unit tested)
- [x] Deploy `deepcut-server` to Cloudflare Edge (`https://deepcut-server.drawr-edge.workers.dev`) with live Durable Objects (`CircleRoomDO`, `LobbyDirectoryDO`) and D1 (`DEEPCUT_DB` -> `drawr-db`), plus `POST /validate` online Tier-2 fallback for Solo & Practice Desk
- [x] Final regression test pass across all suites and clean production README

### Round 9: Deepcut Rebrand, 8 HD Category Desks, Audio, Locker, Chalk Reactions, OTA & Onboarding
- [x] Rebrand app, workspace packages (`@deepcut/*`), splash wordmark, deep links (`deepcut://`), and server to **Deepcut**
- [x] Generate 8 cohesive HD top-down category desks + Multi-Category Desk Composer (single, 2-way split blend, 3–6 mosaic collage, All-7 Grand Playing Desk)
- [x] Synthesized tabletop sound engine (`expo-audio` + Web Audio), Drawn Words History strip + drawer tab, 3-step How to Play tour (auto-shown once on first launch), Desk Locker, Live SVG Chalk Reactions, and bespoke Match Over classroom illustration
- [x] Double all 6 non-Korea packs to 80 prompts / 3,400+ curated answers + tactile 48pt keycaps + OS `KeyboardAvoidingView` + OTA Check for Updates with dynamic progress bar

### Round 10: In-Lobby QR Invite, Host Controls & Bot Difficulty Roster
- [x] Pure SVG QR code invite drawer (`QrCodeSvg.tsx`) for instant in-person Circle joins
- [x] Live Waiting Lobby Host Controls: swap categories, toggle Sequence/Random (`update_config`), and kick/remove AFK seats (`kick_player`)
- [x] Practice Desk Bot Difficulty (`Casual` / `Sharp` / `Grandmaster`) controlling bot speed and rarity tier selection

### Round 11: Dedicated `/profile` Student Dossier, Match History & 2-Tab Global Ola Leaderboard
- [x] Local Match History store (`match-history.ts`) recording Circle & Solo outcomes
- [x] Dedicated `/profile` screen (Rank Glyph hero, win rate, Double Crowns, favorite category, shareable Student Card, Match History ledger)
- [x] Global Ola Standings D1 table (`0004_ola_leaderboard.sql`), `GET/POST /ola-leaderboard` API, and 2-tab `/daily-leaderboard` (`Daily Chalkboard` | `Global Ola`)

### Round 12: Dedicated `/create-pack` Custom Prompt Deck Builder & Deepcut Web Round W1
- [x] Dedicated `/create-pack` screen to author private custom prompt decks (persisted locally + playable in Solo & Practice Desk)
- [x] Deepcut Web Round W1: `/c/[code]` instant browser join gate, widescreen desktop tabletop (`>= 900px`), physical keyboard native play (`Enter` to draw, `Esc` clear, `Alt+1/2/3` reactions), and 1-click Copy Invite Link (see `artifacts/DEEPCUT_WEB_PLAN.md`)

### Round 13: Keyboard +10% Height & Numbers Row, Post-Match Podium Pinned Footer Fix, Custom Device Keyboard Polish, and Desk BGM (3 Open-Source Tracks) + Settings Upgrade
- [x] Upgrade `DeskKeyboard` with +10% keycap height, a dedicated `1–0` numbers row for numeric/year/hardware answers, and refined tactile press feedback
- [x] Fix Post-Match Podium layout with a pinned bottom action footer so `Next Round` / `Return to Desk` buttons never clip on compact mobile screens
- [x] Polish custom/device OS keyboard toggle and `KeyboardAvoidingView` behavior plus floating retry/notice pills that never shift the keyboard tray
- [x] Add procedural & open-source **Desk BGM** (3 curated tabletop tracks: *Cozy Study Desk*, *Chalkboard Groove*, *Brass Clock Sprint*) with dedicated BGM toggle, volume/track selector, and Custom Sayonara message input in Settings

### Round 14: 7 New Categories & Mega Question Expansion (192 Prompts / 6,845+ Answers)
- [x] Expand `CategoryId` from 7 to **14 categories** across `@deepcut/shared`, `@deepcut/server`, and `@deepcut/mobile` by adding **Nigeria**, **Animals** (with SVG `animal_silhouette` visual clue cards), **Random** (wildcard grab-bag that mixes across packs), **Computer Hardware**, **Computer Software**, **History**, and **English**
- [x] Ship curated packs for all 7 new categories (`new-categories.ts`) plus a mega expansion across all 7 original categories (`mega-expansion.ts`), reaching **192 prompts / 6,845+ verified answers** with zero-repeat session depth
- [x] Update server health, validator, `CircleRoomEngine` snapshot `visualClue` forwarding, and 14-category server test suites (`packs.test.ts`, `worker.test.ts`)

### Round 15: Two-Bot System (Valor & Loki), Valoran Points (1200 VP Start), Spar Setup Drawer, Skip & Sayonara, and Home/Solo Desk Upgrades
- [x] Launch the **Two-Bot System** (`packages/shared/src/bots.ts`): **Valor** (encouraging, conservative mentor seated across the Practice & Solo After Hours desk) and **Loki** (fast-typing, razor-sharp rival with **Dynamic Clock Siphon** that trims your clock only when you're playing hot, plus witty memory-callback roasts & grudging respect quips)
- [x] Rebrand Ola to **Valoran Points (VPs)** starting at **1200 VP** (`VP_FLOOR = 900`) with steeper diminishing-gain K-factor curves, upper-tier gain dampener, Loki `rivalMultiplier` bonus, and server `1200 VP` defaults across `worker.ts`, `local-dev-server.ts`, and `circle-room.ts`
- [x] Upgrade the **Spar Setup Drawer** to pick between **Valor** or **Loki** and choose **Sequence** vs **Random** turn modes before sitting down
- [x] Add **Skip Turn / Skip Question** (forfeits 1 leaf to advance to a fresh prompt) and **Sayonara ("Bye")** (appears on your final leaf `leaves === 1`, displaying your custom Sayonara chalk banner from Settings before bowing out gracefully)
- [x] Apply Home Desk & Solo After Hours visual polish (tactile wooden desk hierarchy, Valor's live mentor side panel in Solo, SVG animal silhouette clue chips, and zero-emoji restraint)
