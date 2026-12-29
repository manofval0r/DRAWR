# Waywarrd engineering critique (read-only review of /home/user/DRAWR at 308fd6c, 2026-12-29)

Paths: S = apps/server/src, M = apps/mobile, P = packages/shared/src/packs. Cloudflare facts come from the official docs search tool (direct fetch of developers.cloudflare.com was blocked in this session).

## What are the biggest risks, ranked?

### Takeaway
The top four: (1) a live match lives only in Durable Object memory, so any deploy or restart erases it; (2) non-hibernating sockets cap the free tier at about 28 occupied room-hours a day; (3) every answer ships to the client and the APIs are open, so competition results are easy to fake; (4) the Daily Board upload likely exceeds the free 10 ms CPU limit. Tests and typecheck are green, so these are design gaps, not regressions.

### Cited Findings
Ranked list (details and sources in the sections below):
1. High, reliability: match state lost on restart/deploy (S/worker.ts:644, 999).
2. High, cost/availability: `server.accept()` pins the object; free duration cap (S/worker.ts:999).
3. High, cheating: answer lists in the client bundle, open `/validate` oracle, unlimited Daily retries (M/app/solo.tsx:10; S/worker.ts:274, 412).
4. High, limits: Daily scoring CPU (measured 52 ms cold, 21 ms warm) vs 10 ms free (S/worker.ts:108-145).
5. High, abuse: no rate limiting anywhere; public writes, room creation, lobby and shared verdict cache (S/worker.ts:274-328, 556-590, 994).
6. Medium, reliability: ghost seats, half-open sockets, ~26 s reconnect give-up (S/circle-room.ts:258, 553; M/app/circle/[code].tsx:441-470).
7. Medium, availability: a D1 outage or daily-quota hit blocks joining any room (S/worker.ts:1029).
8. Medium, content accuracy: wrong/truncated Wikidata entries, permanent fallback verdicts (P/wikidata/history.ts:19).
9. Medium, store readiness: unused microphone permission, no privacy policy/deletion/report (M/app.json:40-43).
10. Medium, release and observability: manual releases, no CI, no staging, almost no logs.
11. Low-medium, performance: ~1.1 MB gzip of JS before first screen on web, mostly question packs.

### Inferences
- Cheapest high-value order: rate limit + room-code check (hours), fix ghost seats and D1 guard (hours), delete bad entries and the mic permission (hours), CI (hours), then persist match state + hibernation (days; fixes 1 and 2 together).

### Gaps
- No load test or live-server probing (ruled out by the task). No physical-device or browser run. Production CPU, request and D1 usage dashboards were not read.

## Reliability: reconnects, eviction, persistence, deploys

### Takeaway
Room settings and seen questions are persisted; the match itself (seats, scores, leaves, turn, bets-in-memory) is not. Players reconnect into an empty lobby after any restart.

### Cited Findings
- The engine is an in-memory field (S/worker.ts:644); only `config` and `asked` are written to storage (S/worker.ts:1054-1056, syncLobby). `alarm()` returns at once if there is no engine (S/worker.ts:765), so a restarted object never resumes the clock.
- Cloudflare: objects restart on code updates, runtime updates and host moves, and WebSockets are terminated; clients must reconnect and restore from storage. — [Lifecycle](https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/); [WebSockets](https://developers.cloudflare.com/durable-objects/best-practices/websockets/) ("Web Standard WebSocket API ... connections are disconnected when the code update is applied").
- Bets survive in D1 and are refunded, but only when someone next sends a chip message in that room, or after 6 h when anyone does (S/bets.ts refundStale; S/worker.ts handleChips). Ratings for the lost match are never written.
- Client retries 6 times with delays 0.65, 1.2, 2.2, 4.1, 7.6, 10 s (about 26 s), then shows "lost" (M/app/circle/[code].tsx:449-466). It does wake on app foreground / `online` (lines 680-700).
- Client pings every 24 s but ignores the pong (M/app/circle/[code].tsx:441, 470), so a half-open socket is never detected by the client; the server has no heartbeat either.
- Ghost seats: a lobby disconnect only sets `connected = false` (S/circle-room.ts:553); the "full" check counts all seats (S/circle-room.ts:258). Disconnected people block new joiners until the host kicks them or a match starts (start filters them out).

### Inferences
- Great solution (1): add `engine.toJSON()/fromJSON()`, `storage.put('match', ...)` after each state change, rebuild in the constructor, then switch to `ctx.acceptWebSocket` with `serializeAttachment({playerId, keyed})` and `webSocketMessage/Close` handlers. One test: run a turn, build a new DO over the same storage, assert same turn and scores. Until then, deploy only when no match is running (add a `/health` count of live matches).
- Reconnect: close and reopen if no pong within ~10 s; keep retrying at a 10 s cadence instead of stopping at 6.
- Ghost seats: in `join`, when full and status is not playing, evict the longest-disconnected seat.

### Gaps
- How often Cloudflare restarts objects in practice for this account is unknown.

## Cost and free-tier limits

### Takeaway
Duration is the tightest limit: about 28 connected room-hours per day in total; exceeding any daily limit makes operations fail until 00:00 UTC.

### Cited Findings
- Durable Objects free: 100,000 requests/day, 13,000 GB-s/day; `accept()` charges duration for the whole time the socket is connected; incoming WebSocket messages bill 20:1; auto-responses are free. — [DO pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- DO SQLite free: 5M rows read/day, 100,000 rows written/day, 5 GB; `setAlarm` is one row written; over the daily row limit, objects cannot start. — [same page](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- D1 free: 5M rows read, 100,000 rows written/day; queries fail when exceeded. — [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/); [D1 enforcement](https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/)
- Workers free: 100,000 requests/day, 10 ms CPU, 50 external subrequests/request. — [Limits](https://developers.cloudflare.com/workers/platform/limits/)
- The server uses `server.accept()` (S/worker.ts:999). `setWebSocketAutoResponse` (S/worker.ts:658) only applies to hibernatable sockets; pings are answered by the message listener.
- `syncLobby()` calls the single global lobby object after joins, answers, timeouts and closes (S/worker.ts:810-860, 1080, 1188), and it rewrites the whole room list each time (S/worker.ts:582).
- Worker bundle from `wrangler deploy --dry-run`: 2532 KiB, 566 KiB gzip: well within size limits.

### Inferences
- 13,000 GB-s / 0.128 GB ≈ 101,600 s ≈ 28 room-hours/day. Three friend groups with tabs left open overnight can use it all; an idle open tab counts the same as play.
- Great solution: hibernation (see reliability). Stopgap: server closes rooms idle for N minutes; client disconnects when backgrounded. Sync the lobby only when its visible fields change (compare the JSON string; one line).
- Workers Paid ($5/month, per the pricing page) removes the hard daily failure; worth it before a public launch.

### Gaps
- Actual current usage not checked.

## Security and cheating

### Takeaway
Server-authoritative timing and scoring in rooms is good, and write keys protect claimed identities. But there is no rate limit, the answers are public, and several endpoints accept anonymous writes.

### Cited Findings
- Good: speed measured by server receipt time (S/circle-room.ts lockAnswer); one check in flight per player; 4 KB frame cap; input cleaned; `/ola-leaderboard` POST can only rename; bets use DB constraints in one batch (S/bets.ts).
- Answer lists are in the web bundle (the `__common` chunk holds 14,663 `baseRarityScore` entries in a fresh export); solo/profile import `ALL_QUESTION_PACKS` (M/app/solo.tsx:10; M/app/profile.tsx:14).
- `/validate` is anonymous for any question id, and on a miss calls Wikipedia and writes `cached_fallback_answers` for everyone (S/worker.ts:274-328, D1KnowledgeTierStore.save).
- Daily Board: server rescores words but keeps the best of unlimited retries with no timing (S/worker.ts:412); deck is computable from the date.
- No rate-limit code or binding in wrangler.toml.
- No bot/paste detection: nothing in the server looks at answer latency or typing frames before accepting (S/worker.ts submit_answer; S/circle-room.ts submitAnswer).
- Room `code` from the query string is unvalidated (S/worker.ts:555, 994); any client can create any number of rooms with `create: true` (1046) or `POST /circles`, which lists a room with `playerCount: 1` and a caller-chosen title for 2 h (S/worker.ts:600-635; S/lobby-directory.ts STALE_LOBBY_TTL_MS).
- IDs: first keyed write claims a player ID; legacy unclaimed IDs can be squatted (noted in code, S/worker.ts:88-90); IDs are public in leaderboards and snapshots.
- Chips: each new ID gets 1000 + 100/day (S/bets.ts), so alts can farm and move chips by parimutuel; ratings can likewise be farmed with a second device that loses on purpose (S/ratings.ts needs only two non-bot IDs).

### Inferences
- Great solutions, in order: (a) Workers rate limiting binding per IP on `/validate`, `/circles`, `/ws`, leaderboard POSTs; (b) require `code` to match `^[A-Z0-9]{4}$`; (c) `/validate` should not write the shared cache, or only with a player key; (d) Daily Board: count only the first submission per player per day (`ON CONFLICT DO NOTHING`); (e) anti-bot for friends: show "answered in 0.4 s / pasted" badge when no typing frames preceded the answer, let the group judge; do not build heavy detection; (f) keep chips cosmetic, no chip leaderboard or rewards; rate only one match per pair of players per hour if ratings start to matter. (g) Full answer secrecy conflicts with offline solo; accept it and treat solo/daily boards as casual, say so in the UI.

### Gaps
- Whether `caches`/`ratelimit` bindings are configured in the dashboard outside the repo is unknown. Exploits were not tried against production.

## Limits that bite today: Daily scoring CPU and D1 dependency

### Takeaway
The Daily upload does far more CPU work than the free allowance, and joining a room hard-depends on D1.

### Cited Findings
- Local measurement (Node in this sandbox, no D1, 40 answers): `POST /daily-leaderboard` used 52 ms CPU cold, 21 ms warm. The handler accepts up to 120 answers (S/worker.ts:125). Free limit is 10 ms — [Limits](https://developers.cloudflare.com/workers/platform/limits/).
- `join` awaits `mayWriteAs`, which queries D1 with no catch (S/worker.ts:92-105, 1029); a failure falls into `catch` and replies "Malformed message" (S/worker.ts:1174). Leaderboard handlers have no try/catch either.

### Inferences
- Sandbox timing is not production timing, but a 2-5x excess is large enough to check in Workers logs for "exceeded CPU" errors.
- Great solution: move scoring into a Durable Object (30 s default CPU) or lower the cap to ~30 and skip fuzzy matching for misses; wrap `mayWriteAs` so a DB error lets the player join as unrated/unkeyed (no chips) with an honest message.

### Gaps
- Production CPU times not observed.

## Answer checking and question bank

### Takeaway
The matcher is strong (near-miss eval: 8985/9927 one-letter slips fixed, 5 wrong; 8 of 10,282 foreign answers scored). The weak point is the data and the Wikipedia fallback.

### Cited Findings
- 864 questions, 14 categories, 41-72 per category; none has fewer than 5 answers; median curated list 24-32. In 11 of 14 categories more than half of the questions declare `estimatedAnswerCount` over twice the curated list, so correct answers depend on the live fallback. (Counted from `ALL_QUESTION_PACKS`.)
- Near-miss eval (`scripts/eval/eval-near-miss.mts`, run today). Its shorthand false accepts: "Lagos" → University of Lagos, "Tiger" → Tiger Snake, "Ogun" → Ogun River, "Kree" → Kree-Skrull War, "Stare/Stair" → Satire.
- Bad generated data: canonical "Peace of Westph" (truncated) in the peace-treaty question; alias "Chinese Revolution" scores as Cultural Revolution; "Queen Elizabeth" scores as Elizabeth I in the English monarchs question; the "battle of the Vietnam War" list includes "Gulf of Tonkin incident" (arguably not a battle) — P/wikidata/history.ts.
- Generator takes the top 80 items by sitelink count and derives rarity from list position (scripts/questions/gen.mjs), so rarity is Wikipedia fame, and long lists are cut off (several battle lists sit at ~80).
- Fallback verdicts are cached in D1 with no expiry, review or per-answer removal (S/worker.ts save; migration 0007 had to purge the whole cache once).
- Fallback User-Agent names `https://deepcut.app`, not the product's site (S/wikipedia-verifier.ts:1324).

### Inferences
- Great solutions: (1) a data lint test (canonical ends mid-word / alias equals a different entity / alias lacks the canonical's numeral, e.g. "Queen Elizabeth" for "Elizabeth I"); hand-fix the three above; (2) "Was that right?" button after a reveal: host/group vote plus a `reports` table, which is both the dispute flow and the data-fix queue; (3) store `source` and timestamp so bad cached verdicts can be deleted individually; (4) use a real contact URL in the User-Agent.

### Gaps
- Live Wikipedia-fallback accuracy (`eval-answers.mts`, `eval-rare.mts`) needs network access and was not run. Only history Wikidata entries were eyeballed; other categories likely have similar errors.

## Performance and bundle size

### Takeaway
Web downloads about 1.1 MB of gzipped JS before the first screen; question data is the largest part.

### Cited Findings
- Fresh `expo export --platform web`: `__common` 2,303 KB raw / 619 KB gzip (the packs), `entry` 1,121 / 295, root `_layout` 1,008 / 207; `[code]` 19 KB gzip, `solo` 8 KB.
- `asyncRoutes` is on (M/app.json extra.router) but packs still land in the common chunk because shared's index re-exports them (packages/shared/src/index.ts:8).
- `apps/mobile/dist` currently holds an Android export (5.6 MB hbc), while M/wrangler.jsonc publishes `./dist` as the website.

### Inferences
- Great solution: export packs from a separate entry (`@deepcut/shared/packs`) and `import()` it only in solo and profile; initial load would fall by roughly the packs chunk (not measured). Make `web:build` + deploy one script so a stale or Android `dist` cannot be published.

### Gaps
- No Lighthouse/device timing. Why `_layout` is 1 MB raw was not analysed.

## Tests, release process, observability

### Takeaway
Server (138) and mobile (56) tests plus the shared package's pass and typecheck is clean, but nothing runs them automatically and nothing tests real Workers/DO behaviour or UI.

### Cited Findings
- `pnpm test` and `pnpm typecheck` passed today. Server tests use a fake D1 (S/__tests__/fake-d1.ts).
- No `.github` directory and no active git hooks; releases are hand-run steps recorded in docs/handoff.md (lines 7-61), including manual D1 migrations with "do not re-run" notes.
- One D1 database and one Worker; no staging environment in wrangler.toml.
- `runtimeVersion.policy: appVersion` (M/app.json:7-8): an over-the-air update built after adding a native module without bumping the version would reach old binaries. expo-camera has been added recently (docs/handoff.md:82).
- wrangler.toml has no `[observability]` block; the server has one `console.error` (bets); errors are swallowed as "Malformed message" (S/worker.ts:1174). `/health` is static. No client error boundary or crash reporting in M/app/_layout.tsx.

### Inferences
- Great solutions: a 20-line CI workflow (install, typecheck, test); `wrangler d1 migrations apply` instead of per-file execute; `[observability] enabled = true` plus logging in the two bare catches; switch runtimeVersion policy to `fingerprint`; a few `@cloudflare/vitest-pool-workers` tests for join/reconnect/eviction.

### Gaps
- Mobile test coverage percentage not measured. Cloudflare dashboard logging settings not checked.

## Privacy and store readiness

### Takeaway
Not ready for a store submission: an unneeded microphone permission and no privacy, deletion or moderation surface.

### Cited Findings
- `android.permission.RECORD_AUDIO`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK` are declared (M/app.json:40-43) although camera config disables mic and no recorder API is used in app/ or src/.
- No privacy-policy screen or file, no delete-my-data control or endpoint (no DELETE route; CORS allows GET/POST only, S/worker.ts).
- Usernames and room titles are user content shown publicly (lobby, leaderboards) with no filter, report or block; only the host can kick.
- Wrong answers are sent to Wikipedia from the server (S/wikipedia-verifier.ts fetchWikiSearch).
- Android app links use `autoVerify` but `public/.well-known/assetlinks.json` does not exist (M/public), so links open the website.
- Package IDs are still `com.deepcut.game` (M/app.json), which cannot change after first publish.

### Inferences
- Great solutions: remove the three permissions (check the merged manifest after expo-audio's plugin); publish a one-page privacy policy; "Delete my data" that removes rows by playerId + writeKey; name/title wordlist filter and a report button; add assetlinks.json; decide the package ID now.

### Gaps
- Current Apple/Google policy texts were not fetched; treat store requirements (privacy policy, account/data deletion, UGC moderation) as to be confirmed against their guidelines.
