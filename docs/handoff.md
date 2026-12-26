# Handoff

Shared note between the cloud supervisor and the local supervisor. Newest entry first.
Cloud: read this before starting work, and add an entry when work finishes or local help is needed.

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
