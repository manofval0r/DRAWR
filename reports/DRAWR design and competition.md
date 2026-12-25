# Fix fairness first, then redesign Wayward

Wayward can stand apart on two things its genre does badly: **answers players trust and a board that works in any orientation**. Today it delivers neither. A slow answer check can collide with the turn timer, a typo-rewriting matcher and an unverified AI judge decide what counts, adding a bot drops the live room, and landscape on a phone crushes the play mat to a sliver. The redesign should use one token system built around the clock and answer rarity, with two real layouts (tall and short) instead of one layout stretched. Scope should shrink: keep rarity scoring, clover lives, private rooms and the Daily 5, add a simultaneous-answer mode, and park the clock-stealing bot, relics and Pack Studio. Build order is correctness, then layout, then features.

## The rarity loop is crowded, and trust is the open lane

The closest competitor found is Krillion, a free browser game where rarer valid answers score more, played daily ([fan solver](https://www.thewordfinder.com/misc-solvers/krillion-answers/2026-11-30/)) and in code-joined private rooms ([Beebom](https://beebom.com/puzzle/krillion-puffer-party/)). Its reported weak points are **spotty answer recognition** ([MobileSyrup](https://mobilesyrup.com/2026/11/30/trivia-game-krillion-dive-deep-rare-answers)) and an **autocorrect exploit** ([Dexerto](https://www.dexerto.com/twitch/krillion-creator-considers-scrapping-autocorrect-as-ludwig-gets-best-score-blindfolded-3431914/)). Both rest on search snippets because the pages did not load. Scattergories draws the same rejected-answer complaint, again from an unfetched review summary ([App Store](https://apps.apple.com/us/app/id1011376303?l=en-us)).

Friends games set the entry bar: no account, join by short code in any phone browser ([Jackbox](https://support.jackboxgames.com/hc/en-us/articles/15794759479959-How-do-I-join-a-game)). Wayward already has codes, QR, share links and a projector view, so parity exists. The gap is what happens after someone joins.

Wayward's turns are sequential. With 10 players and 20-second clocks, one player can wait about three minutes between turns (9 × 20 s, from `turn-timer.ts:19-23`). That is my arithmetic and judgment, not user data, but it is the biggest design risk for a friends game. A **"Same Prompt" mode**, where everyone answers at once and matching answers cancel, removes the wait. ScatterBuddies uses that cancel rule ([App Store](https://apps.apple.com/app/id588180735), snippet only).

## The code undercuts fairness in six places

These come from reading the code. None was reproduced at runtime.

| Weakness | Where | Effect and fix |
|---|---|---|
| **Turn race.** `submitAnswer` awaits validation and never rechecks whose turn it is | `apps/server/src/circle-room.ts:316-378`; alarm `worker.ts:694`; Wikipedia timeout up to 5.5 s, `llm-fallback.ts:129` | A timeout can fire mid-check, then the late answer still scores and advances the turn again. Capture `turnId` before the await and drop stale results; accept by submit time |
| **AI judge is trusted blindly.** Raw player text goes into the prompt; an LLM "valid" is saved to D1 for good | `llm-fallback.ts:57-63, 135`; `validator.ts:243-272` | A crafted answer can talk the judge into yes, and a hallucination becomes permanent. Let the LLM only suggest a title that Wikipedia or Wikidata then confirms |
| **Matcher rewrites guesses** by prefix, phonetics and up to 3 edits | `validator.ts:205-216`; `packages/shared/src/packs/matcher.ts:324-329, 633` | The code's own example turns "kong" into "Congo", with a hand-kept guard list for country collisions. This is the autocorrect trap. Accept exact and alias; for typos ask "Did you mean X?" |
| **Open write endpoints.** `/validate` takes client-sent used answers and writes the global draw ledger; daily scores are whatever the client posts | `worker.ts:198-255, 36-66, 257-330` | Anyone can burn "Drawn Once" answers or post a top score. Recompute scores server-side |
| **Rating lives on the phone**, with `matchesPlayed: 5` hard-coded | `apps/mobile/app/circle/[code].tsx:1330-1356`; K-factor `ola.ts:92-99` | Editable by the player, and everyone under 1450 stays on the fast placement K of 38 forever |
| **Adding a bot closes the socket** and turns the room local | `circle/[code].tsx:873-885` | Friends already in the room are abandoned. Bots must run in the Durable Object |

Two smaller risks matter. The room uses `server.accept()` and saves only its config (`worker.ts:750, 614-620`), so an eviction or deploy loses a match in progress. Rarity is a fixed per-answer score that player behaviour changes only for the first-ever draw (`rarity.ts:36-55`), so a popular "obscure" answer stays obscure.

For checking, the free path is: normalise, exact and alias lookup cached in D1, typo suggestion by edit distance, then Wikidata on a miss. Wikimedia requires an identifying User-Agent with contact details ([access policy](https://www.mediawiki.org/wiki/Wikimedia_APIs/Access_policy)); the code sends `deepcut.app` (`wikipedia-verifier.ts:1323`), so confirm you own that domain. SQLite's trigram index does substring matching, not typo correction ([SQLite forum](https://sqlite.org/forum/forumpost/76b444bebe?t=c)). Every rejection needs a "that should count" button feeding a review queue.

For rarity, seed from **QRank**, a free weekly popularity score keyed to Wikidata and built from a year of Wikimedia pageviews ([design doc](https://github.com/brawer/wikidata-qrank/blob/main/doc/design.md)), then blend in observed pick rates after about 30 plays. The blend is my proposal. Cloudflare's free tier caps D1 queries and subrequests at 50 per invocation ([D1 limits](https://developers.cloudflare.com/d1/platform/limits), [Workers limits](https://developers.cloudflare.com/workers/platform/limits); snippets only, verify), so batch and cache.

## One desk system should replace two palettes and 34 font sizes

The current look is two unrelated themes, wood-and-chalk `COLORS` and navy-and-brass `WEB_ATLAS` (`apps/mobile/src/theme.ts`). The app and component files hold **305 distinct hex colours and 34 distinct font sizes**. Screens run 2,600 to 3,900 lines each, so nothing is enforced. The screenshots show the result: painted collages compete with the prompt, a large brass clock covers the centre of the mat, the phone home screen is mostly empty panel, and the portrait room's top bar clips "Standings".

Practitioners agree on the cure: tokens sit below components and count only once components consume them ([Brad Frost](https://bradfrost.com/blog/post/design-tokens-atomic-design-%E2%9D%A4%EF%B8%8F/)), and systems fail when nobody enforces them ([NN/g](https://www.nngroup.com/articles/design-system-enforcer/)). Dieter Rams's line that good design is as little design as possible ([IxDF](https://ixdf.org/literature/article/dieter-rams-10-timeless-commandments-for-good-design)) is the right cut test here.

My recommended direction, **"Ink and Clock"**, is built from how the game plays. The clock is the prompt: a ring around the question, replacing the separate dial. Rarity is ink: five tiers, each with a colour, a mark shape and a word, so colour never carries meaning alone. Lives are three clover leaves. One warm paper surface, one dark ink, one action colour, five rarity inks, one danger colour. Category art becomes a header band or accent, never the background under text. Use two type families (a display serif for prompts, a plain sans for everything else), six sizes, a 4-point spacing scale, and three motion durations with a reduced-motion path. Add a CI check that rejects raw hex and font sizes outside the token file.

Three.js earns a place only on the home hero and end-of-match podium, such as answers settling into ink layers by rarity. Keep it off the play screen, where it costs battery and attention, and give native a static image. This is judgment; the research found no source on it.

## Landscape needs its own layout, not a wider portrait

The landscape screenshots show the mat squashed to a thin strip with avatars stacked over the clock, and home content running off the bottom. The cause is visible in code: landscape is just `width > height` (`solo.tsx:277`, `circle/[code].tsx:276`, `index.tsx:231`), no layout asks whether height is short in landscape, and web at 900 px or wider counts as desktop (`solo.tsx:276`, `circle/[code].tsx:275`), so **a large phone turned sideways in a browser gets the desktop layout**.

Choose layout by height first. **Compact** means height under 430; test at 667×375 and 740×360. The breakpoint is my recommendation. Respect safe areas on both rotations ([Apple HIG](https://developer.apple.com/design/human-interface-guidelines/layout)), and show few controls at once; Epic advises five or six on mobile ([Fortnite guide](https://dev.epicgames.com/documentation/fortnite/designing-for-mobile-in-fortnite)).

| Zone | Portrait | Compact landscape | Desktop or projector |
|---|---|---|---|
| Status (lives, score, turn) | Top strip | One strip, about 40 px | Left rail |
| Prompt and clock ring | Upper half | Left two thirds, ring beside text | Centre |
| Players | Row of chips | Right third, compact list | Right rail |
| Answer and Send | Above keyboard | Full width above keyboard | Under prompt |
| Keyboard | Bottom | Bottom, full width, 3 rows | Physical |

The keyboard keeps its full width in landscape because ten letter keys do not fit half of a 667 px screen comfortably. Buttons are at least 48 dp with 8 dp gaps ([Material](https://m3.material.io/foundations/designing/structure)). Letter keys cannot be 48 wide on a phone, so give them 44 to 48 height and never go below WCAG's 24 px floor ([W3C](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html), snippet). Target 4.5:1 text contrast and 3:1 for large text and controls; verify against WCAG, which did not load. Other failure cases to test: 1.3× font scaling, 20-character names, 80-character answers, 10 players, rotation mid-turn and reconnect mid-turn.

## Keep the loop, cut the gimmicks, make bots fallible

| Verdict | Feature |
|---|---|
| Keep | Rarity tiers, clover lives, private code/link/QR, projector, Daily 5 with share card and streak, solo waves, custom category mixing |
| Add | Same Prompt mode; end-of-question reveal ("rarest answers you missed"); one-tap rematch; friend-group season table; dispute button; async "beat my Daily 5" link |
| Cut or park | Loki's clock siphon (punishes playing well, `bots.ts:88-180`, and runs only on the client); boss relics; Pack Studio from the home screen; free-text banter panel in favour of reactions |
| Rename | "VP" and "Valoran Points", which echo Riot's Valorant currency. Use one plain word such as "Rating" and delete the Ola aliases. Settle DRAWR vs Wayward vs Deepcut |

Rematch demand is unverified; no source covered it.

Current bots never guess wrong: they pick a real remaining answer from a rarity band (`circle/[code].tsx:1455-1470`) and type at fixed speeds (`bots.ts:209-261`). Research on human-like agents notes instant, mechanical responses give a bot away ([Human or Not](https://arxiv.org/pdf/2305.20010)), and quizbowl work treats answer timing as the key human signal ([Rodriguez et al.](https://arxiv.org/pdf/1904.04792)). Give each of three levels a miss rate, a duplicate-answer mistake and a randomised, long-tailed delay, then tune on real logs. Run them server-side so they can fill a friends room.

For ranking, friends care about their own table, so lead with a **season table per friend group**. Add a global rating only once the server owns results, using **OpenSkill (Plackett-Luce)**, which takes a finishing order for free-for-all ([paper](https://arxiv.org/abs/2401.05451), [docs](https://www.rubydoc.info/gems/openskill/1.0.1)). It replaces the home-made 60/40 pairwise Elo (`ola.ts:105-221`). Placement, decay and smurf rules remain unresearched.

## Conclusion

The surprise is that the visual complaint and the bigger risk are separate. A better design system fixes the 6-out-of-10 look, but the turn race, trusted AI judge, rewriting matcher and local-only bots would still make friends argue or drop out. Those are small, contained fixes compared with a redesign, so they go first and in parallel.

The open unknowns are player behaviour: whether friends prefer turns or simultaneous play, and how often valid answers get rejected. Log rejections and disputes from day one, and playtest Same Prompt before making it the default.

## Build plan in two workstreams

| Priority | Design | Features and backend |
|---|---|---|
| P0 | Token file and rarity marks; hi-fi mockups of home, play, reveal and results at 390×844, 667×375 and desktop; approval before code | Fix turn race; lock `/validate` and daily scores; stop bot seat closing the room; stop persisting unconfirmed LLM answers |
| P1 | Shared play layout for solo and circle with compact-height breakpoint; keyboard rebuild; split the three large screen files along that layout | Exact/alias plus "Did you mean"; reveal and dispute; server-side bots with miss model; persist room state |
| P2 | Home, category picker, lobby; lint rule for raw values; accessibility and device matrix pass | Same Prompt mode; rematch; friend-group season table; one naming |
| P3 | Three.js hero and podium, reduced-motion fallback | QRank-seeded rarity; OpenSkill global rating; async challenge link |
| Removals | Delete `WEB_ATLAS`/`COLORS` split once screens migrate | Park Loki siphon, relics, Pack Studio entry, banter text |
