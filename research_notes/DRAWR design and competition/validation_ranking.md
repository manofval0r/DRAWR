# Validation, Rarity, Ranking and Bots for DRAWR (free stack: Workers + Durable Objects + D1)

Scope note: about 11 tool calls. The Cloudflare docs host (developers.cloudflare.com) failed to resolve in this session, so every Cloudflare limit below comes from search snippets, not fetched pages. Verify before relying on any number.

## 1. Answer checking (Wikidata, Wikipedia, FTS5, aliases/typos)

### Takeaway
Wikidata's Action API (which hosts `wbsearchentities`) is free and has no published numeric cap, but it requires a compliant User-Agent and backoff on 429. Use it for entity/alias lookup, cache results in D1, and do typo tolerance locally. FTS5 trigram is substring matching, not typo tolerance.

### Cited Findings
- Wikidata data access asks clients to send a proper User-Agent and follow the robot policy — [Wikidata:Data access](https://www.wikidata.org/wiki/Wikidata:Data_access)
- Wikimedia's 2024 API policy update: operators must follow the User-Agent policy, and the Foundation may send deprecation notices to the contact in that header — [API Policy Update 2024](https://meta.wikimedia.org/wiki/API_Policy_Update_2024)
- Requests without a User-Agent may be blocked without notice; an empty header returns HTTP 400 `missing-user-agent`. Accepted contact forms: a wiki user page link, an external website URL, or an email — [Wikimedia APIs access policy](https://www.mediawiki.org/wiki/Wikimedia_APIs/Access_policy); [API:Etiquette](https://www.mediawiki.org/wiki/API:Etiquette/ha) (the link is the Hausa-locale page as returned by search)
- Third-party Wikidata client issue: HTTP 429 "Too many requests" fixed by sending a compliant User-Agent — [dahlia/wikidata issue 43](https://www.github.com/dahlia/wikidata/issues/43)
- No numeric limit for `wbsearchentities` was confirmed. A Wikidata talk-page thread says GET item reads have no limit, but that is user discussion, not policy — [Wikidata talk: REST API](https://www.wikidata.org/wiki/Wikidata_talk:REST_API). Treat as unverified.
- SQLite FTS5 trigram tokenizer enables substring matching (e.g. "arg" matches "parse_arguments"); queries need at least 3 characters or they fall back to a slow plan. It does not handle misspellings — [SQLite forum: trigram indexes](https://sqlite.org/forum/forumpost/76b444bebe?t=c); [FTS5 docs](https://sqlite.org/fts5.html)
- Forum reports of trigram tables returning no results with external-content and contentless configurations — [SQLite forum](https://sqlite.org/forum/forumpost/369988dac1?t=c&hist). Test your exact table setup.
- Default unicode61 tokenizer drops non-Latin substrings; trigram fixes that — [DEV: FTS5 default tokenizer](https://dev.to/omochi_dev/why-sqlite-fts5s-default-tokenizer-drops-your-japanese-substrings-and-the-one-line-fix-1k2d)

### Inferences
- Pipeline that fits the stack: normalize (lowercase, strip punctuation, Unicode NFKD) → exact match on a cached alias table → FTS5 trigram for substring → edit distance (e.g. Damerau-Levenshtein ≤ 1–2 for length ≥ 5) on candidate terms only. The edit-distance step is our own design; no source above validates it.
- Cache Wikidata lookups in D1 keyed by normalized query, so each user query does not hit Wikidata.

### Gaps
- Workers AI and Vectorize: not researched; no pricing or free-tier limits found.
- Wikipedia REST endpoint rate limits: not confirmed. The Go client doc claiming 200 req/s is third-party and unverified.
- Official Wikimedia User-Agent policy page was not fetched.

## 2. Rarity from popularity data

### Takeaway
QRank is a free, weekly, Wikidata-keyed popularity score built from 12 months of Wikimedia pageviews. It is a good prior for "how well-known is this answer," but a log-scaled popularity score plus observed player data is the better rarity signal.

### Cited Findings
- QRank scores Wikidata entities by aggregating Wikimedia pageviews (Wikipedia, Wikibooks, Wikispecies, etc.) over the trailing 12 months; computed weekly, publicly downloadable — [brawer/wikidata-qrank design doc](https://github.com/brawer/wikidata-qrank/blob/main/doc/design.md); [Simon Willison on QRank](https://simonwillison.net/2024/Apr/21/qrank)
- Official release is a gzipped CSV, qrank.csv.gz. A community repo republishes it as SQLite with a single Wikidata-ID → integer table — [hikeratlas/qrank](https://github.com/hikeratlas/qrank)
- The release date and current update status were not confirmed.

### Inferences
- Rarity = f(QRank, observed player hit rate). Example: `rarity = 1 - percentile(QRank)` as a prior, blended with `1 - correct_rate` after N ≥ 30 attempts (Bayesian shrinkage toward the prior). The formula is our proposal, not sourced.
- Store QRank in D1 only for answers we actually use, not the full dump (D1 size limits, see section 5).

### Gaps
- Whether QRank values are fresh enough for seasonal or news-driven answers: unknown.
- No source on how real trivia platforms compute rarity.

## 3. Ranking for 2–10 player free-for-all

### Takeaway
For FFA with placements, Weng-Lin / OpenSkill (Plackett-Luce) is the free, open-license choice that natively takes a finishing order. Glicko-2 is for pairwise games and needs many games per rating period. Use Elo only as a fallback.

### Cited Findings
- OpenSkill is a Weng-Lin Bayesian rating implementation for multiplayer games, with ports in other languages; its recommended model for most use cases is Plackett-Luce. Ruby docs show a 5-player free-for-all example that takes a finishing order — [Weng-Lin paper arXiv:2401.05451](https://arxiv.org/abs/2401.05451); [openskill on PyPI](https://pypi.org/project/openskill/5.1.0/); [openskill Ruby docs](https://www.rubydoc.info/gems/openskill/1.0.1)
- The PandaSkill paper notes OpenSkill does not natively use per-player performance in updates, and proposes framing matches as free-for-all — [PandaSkill arXiv:2501.10049](https://arxiv.org/pdf/2501.10049)
- Glicko-2 tracks rating, rating deviation (RD), and volatility; RD grows with inactivity; Glicko-2 works best with about 15–20 games per player per rating period, per search summary — [Glicko rating system (Wikipedia)](https://en.wikipedia.org/wiki/Glicko_rating_system); [Lichess Glicko-2 mechanics](https://lichess.org/forum/general-chess-discussion/the-mechanics-and-maths-of-the-glicko2-system)
- Lichess ratings are not true Glicko-2 (no defined rating periods; different volatility) — [Lichess forum](https://lichess.org/@/Toadofsky/blog/lichess-ratings-are-not-glicko-2/x1bpwn38)

### Inferences
- Use OpenSkill (Plackett-Luce) with the finishing order from the round score. Ties share a rank.
- Mu/sigma from OpenSkill gives a natural conservative display rating (mu − 3·sigma), and sigma growth over time handles decay. The decay rule itself is our design, not sourced.
- Placement matches: treat the first 5–10 matches as high-sigma. Smurf handling: a high-sigma new account moves fast, so the lobby needs a match-quality check. Neither was researched; treat as design hypotheses.

### Gaps
- No source found on placement-match length, decay schedules, or smurf detection in practice.
- Elo for multiplayer was not researched; it is a known weak fit for FFA.
- Weng-Lin paper's exact FFA update equations were not fetched.

## 4. Human-feeling bots by difficulty

### Takeaway
Research supports modeling a bot's buzz timing and accuracy per question, not just a fixed accuracy number. Human-like bots need randomized delay and occasional misses, since instant correct answers are a tell.

### Cited Findings
- In quizbowl research, human benchmarks were players buzzing at about 65% of the question with about 60% accuracy; buzz timing is the signal for simulating human play — [Quizbowl: The Case for Incremental Question Answering](https://arxiv.org/pdf/1904.04792)
- Quizbowl clues decrease in difficulty and end with a giveaway; a lower-skill bot can buzz later or miss earlier clues — same source
- Human-like agents should be "indistinguishable from human players"; instantaneous responses can betray a non-human partner — [Human or Not? A Gamified Approach to the Turing Test](https://arxiv.org/pdf/2305.20010)
- A UMD group emphasizes response time alongside accuracy — [UMD: can AI and people play nice](https://terp.umd.edu/can-ai-and-people-play-nice.md)
- One hobbyist HQ bot targeted answers under 5 seconds and reported about 10/12 correct per game. Single anecdote — [Building the ultimate HQ bot](https://medium.com/@LtHummus/building-the-ultimate-hq-bot-c8f89a120fe2)

### Inferences
- Bot = (skill, buzz-latency distribution). Per difficulty tier, sample a target accuracy and a latency that is lognormal and wider than human noise, then let the bot answer correctly only if a difficulty-adjusted draw passes. Parameters are our proposal; fit them later against real round logs.
- A "wait for the clue" mechanic makes bots look human. Our own game can use the same idea: skill sets a probability of answering before the final clue.

### Gaps
- CAIMIRA (item-response-theory difficulty model) was mentioned in a search summary but I did not retrieve its source; not cited.
- No source for bot response-time distributions on a mobile game.

## 5. Cloudflare free-tier limits (from search snippets, UNVERIFIED against primary docs)

### Takeaway
D1 Free allows 10 databases, 500 MB per database, 5 GB per account, 50 queries per invocation, and daily read/write caps. Durable Objects Free is SQLite-only with a 5 GB account cap. The sources disagree on some numbers, so confirm before building.

### Cited Findings
- D1 Free: 10 databases per account; 500 MB max database size; 5 GB total storage; 50 queries per Worker invocation (1,000 on Paid); daily read/write caps, and queries fail when the cap is hit — [D1 limits](https://developers.cloudflare.com/d1/platform/limits); [D1 FAQ](https://developers.cloudflare.com/d1/reference/faq)
- Conflict: the row/string/BLOB limit is 2 MB on the current page and 1 MB on an older cached copy; the Paid total storage figure also differs between copies — same D1 limits page
- Durable Objects Free: SQLite-backed objects only (key-value needs Paid); 5 GB account storage. One page lists 1 GB per SQLite object on Free, and another lists 10 GB on Paid — [DO limits](https://developers.cloudflare.com/durable-objects/platform/limits); [DO pricing](https://developers.cloudflare.com/durable-objects/platform/pricing)
- Free-tier limits reset daily at 00:00 UTC; exceeding one fails that operation type for the day — [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/index.md)
- Workers Free: 50 subrequests per invocation (10,000 on Paid); KV Free: 100,000 key reads/day, 1,000 key writes/day — [Workers limits](https://developers.cloudflare.com/workers/platform/limits)
- D1 FTS5: no FTS5-specific limits found; general D1 limits apply.

### Inferences
- The 50-queries-per-invocation Free cap is the tightest constraint for answer validation. Batch lookups and cache aggressively. Per-room state fits Durable Objects (SQLite-backed) naturally.
- The 50 subrequest cap means one Wikidata call per request at most, plus D1, so validation must be cached in D1 and not called live per answer.

### Gaps
- Could not fetch the official D1 limits page (DNS failure). Re-check this section against the live page; in this session, developers.cloudflare.com needs to be allowed in the session's network settings.
- Current daily D1 read/write numbers: not found.
- December 2026 status of every number above is unconfirmed; the snippets carry no dates.

## Summary of recommendations (for the planning session)
1. Answer checks: normalize → alias cache in D1 → FTS5 trigram → local edit distance. Call Wikidata only on cache miss, with a descriptive User-Agent and backoff on 429.
2. Rarity: QRank prior blended with observed correct-rate after about 30 attempts.
3. Ranking: OpenSkill Plackett-Luce with finishing order; show mu − 3·sigma; use sigma for placement and decay. Verify smurf and decay choices with real data.
4. Bots: per-tier (skill, latency distribution) with random misses. Calibrate later from real logs.
5. Verify every Cloudflare number on the live docs before committing to a design.
