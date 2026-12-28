# Waywarrd

A friends-against-friends word and trivia game for mobile and web (2 to 10 players in multiplayer Circles, plus Solo "After Hours"), built with React Native + Expo SDK 58, `pnpm` workspaces, and Cloudflare Workers + Durable Objects. Play it at https://waywarrd.pages.dev.

## How it plays

- **Two winners every match:** the last player with a clover leaf standing (Survivor) and the player with the highest rarity score (Rarity Crown), even if they were eliminated earlier.
- **Five rarity tiers:** `Common` (1 pt), `Clever` (3 pts), `Obscure` (8 pts), `Phantom` (16 pts), and `Drawn Once` (30 pts for an ultra-rare answer never submitted before).
- **Fourteen categories:** Countries, Sports, Movies, Famous People, Music, Superheroes, Korea, Nigeria, Animals, Computer Hardware, Computer Software, History, English and Random.
- **Countdown:** the time allowed depends on how large the answer pool is (30s Tight, 25s Medium, 20s Open), followed by a grace period.
- **Retry until timeout:** wrong or duplicate guesses reject in under 20ms so players can keep trying until their clock and grace window run out.
- **Ola rating & 6 ranks:** floor `900 Ola`, weighted 60% Rarity / 40% Survival, from `Doodler` up to `Drawn Once`.
- **After Hours (Solo):** Beat the Bell escalating wave quotas with banked clock seconds, Boss Waves where Common answers are locked out, a translucent Past-You Ghost Seat, and a deterministic Daily Chalkboard.

## Playing

- **Ten Visor characters** whose visors react to your turn, your typing, a lost leaf and a win.
- **Forgiving answers:** small slips are corrected and you are told; close matches and descriptions are offered back with one tap.
- **Join by code or QR:** the lobby shows a QR code, and the phone app scans it from the join drawer.
- **Your keyboard or ours:** switch between the game keys and the phone's keyboard at any time.

## Monorepo structure

```text
waywarrd/
├── artifacts/           # Product plan (DRAWR_PLAN.md) and design mockups
├── references/          # Reference drops
├── packages/shared/     # Rules engine, rarity, Ola Elo, Solo engine, category packs, tests
├── apps/server/         # Authoritative CircleRoom, LobbyDirectory, fuzzy + Wikipedia validator, Cloudflare Worker + D1 SQL
└── apps/mobile/         # Expo SDK 58 React Native app (iOS & Android, Portrait & Landscape)
```

## Local development

```powershell
pnpm install
pnpm test
pnpm typecheck
```

Start the local LAN multiplayer server and Expo Go:

```powershell
# Terminal 1: local multiplayer server (port 8787)
pnpm --filter @deepcut/server dev

# Terminal 2: Expo Go SDK 58
cd apps/mobile
npx expo start --clear
```

## Cloudflare free-tier deployment

Cloudflare D1 database `drawr-db` (`e83bba33-44f2-45a2-9f02-477cfdda7e50`) is already provisioned and migrated with [`apps/server/migrations/0001_init.sql`](apps/server/migrations/0001_init.sql), and subdomain `drawr-edge.workers.dev` is reserved in [`apps/server/wrangler.toml`](apps/server/wrangler.toml).

Once your Cloudflare account email is verified, deploy the Worker (`deepcut-server.drawr-edge.workers.dev`) with:

```powershell
cd apps/server
npx wrangler deploy
```

To set up a fresh Cloudflare account from scratch instead:

```powershell
cd apps/server
npx wrangler d1 create drawr-db
npx wrangler d1 execute drawr-db --remote --file=./migrations/0001_init.sql
npx wrangler d1 execute drawr-db --remote --file=./migrations/0002_knowledge_fts.sql
npx wrangler d1 execute drawr-db --remote --file=./migrations/0003_daily_leaderboard.sql
npx wrangler d1 execute drawr-db --remote --file=./migrations/0004_ola_leaderboard.sql
# Required before deploying: leaderboard writes fail without this table.
npx wrangler d1 execute drawr-db --remote --file=./migrations/0006_player_keys.sql
npx wrangler d1 execute drawr-db --remote --file=./migrations/0007_purge_fallback_cache.sql
npx wrangler d1 execute drawr-db --remote --file=./migrations/0008_chips.sql
npx wrangler deploy
```

To bulk-seed Tier 2 long-tail Wikidata + QRank or TMDB CSV datasets into D1 FTS5 Trigram (`knowledge_entities` / `knowledge_fts`):

```powershell
node scripts/seed-d1-knowledge.mjs --csv path/to/entities.csv --out apps/server/migrations/seed_knowledge.sql
cd apps/server && npx wrangler d1 execute drawr-db --remote --file=./migrations/seed_knowledge.sql
```

Answers outside the curated packs are checked against Wikipedia/Wikidata. No API keys are needed.
