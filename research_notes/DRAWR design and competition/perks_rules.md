# Perks, Catch-Up and Behind-the-Scenes Rules for Friend-Competition Word/Trivia Games

Scope: 8 searches, plus 3 page fetches that all failed (medium.com, jackboxgames.com and gamedeveloper.com do not resolve in this session). Claims below rest on search-result snippets unless noted. **[unverified]** marks items that need a full-page read.

## Should leaders get rewards (snowballing) or trailing players get help (catch-up)?

### Takeaway
Catch-up suits short, casual multi-player games. It fails when it makes skilled play feel meaningless. Keep catch-up visible and skill-based rather than hidden.

### Cited Findings
- Rubber banding is negative feedback that helps trailers close the gap; snowballing compounds early leads. — [Feedback loops, Chemeketa](https://computerscience.chemeketa.edu/cis125greader/MechanicsDynamics/FeedbackLoops.html); [Second looks at snowballing, Gamasutra](https://gamasutra.com/design/second-looks-at-snowballing)
- Critics say rubber bands make good play meaningless, and hardcore players resent nullified advantage. — [Rubber banding as an engagement driver, Game Developer](https://gamedeveloper.com/design/the-value-of-rubber-banding-an-engagement-driver-)
- Street Fighter 4's ultra is cited as good catch-up because it rewards skill; Mario Kart's blue shell is cited as discouraging good play. — [Rubber Band AI, TV Tropes](https://tvtropes.org/pmwiki/pmwiki.php/Main/RubberBandAI)
- Alternatives: flatten the advantage slope, keep games short, or use bragging-rights and multiple endings. — [Snowball effect, Tuts+](https://code.tutsplus.com/the-snowball-effect-and-how-to-avoid-it-in-game-design--cms-21892a)
- Mario Kart weights item drops by race position; leaders get small defensive items. Exact tuning is not public. — [Rubber Band AI, Giant Bomb](https://giantbomb.com/wiki/Concepts/Rubber_Band_AI)
- Fan complaints say Mario Kart's rubber-band AI feels "rigged" (not a controlled study). — [CheatCC](https://www.cheatcc.com/articles/why-mario-kart-s-rubber-band-ai-feels-rigged-not-just-hard/) **[unverified]**

### Inferences
- A "+3 s for the leader" perk is a mild snowball. Pair it with a trailer benefit and cap it so it cannot decide the final result alone.
- Streak clovers reward skill, which matches the "good catch-up" pattern above.

### Gaps
- No source quantifies how big leader or trailer perks should be. Needs playtest data.

## What keeps eliminated players engaged?

### Takeaway
Soft elimination (ghost or spectator roles that still affect play) keeps people in the game. Hard elimination with no role causes drop-off.

### Cited Findings
- Hard vs. soft elimination is a standard distinction. — [Player Elimination, TV Tropes](https://www.tvtropes.org/pmwiki/pmwiki.php/Main/PlayerElimination)
- Trivia Murder Party 2: eliminated players become ghosts who can still win in the final round. — [TMP2, Jackbox wiki](https://jackboxgames.fandom.com/wiki/Trivia_Murder_Party_2?oldid=3322)
- Take My Bomb: eliminated players return as ghosts who can interfere; the early-access date in the snippet is unclear. — [Steam](https://store.steampowered.com/app/2534310) **[unverified]**
- Jackbox audience votes count less than player votes but can swing close outcomes. — [Destructoid, Party Pack 3](https://www.destructoid.com/reviews/review-the-jackbox-party-pack-3/)
- Roomerang audience polls can eliminate a player (from a Jackbox page snippet). — [Jackbox audience explainer](https://www.jackboxgames.com/how-audience-play-along-differs-in-each-jackbox-game) **[unverified]**

### Inferences
- Give eliminated players a light role: a vote or a final-round chance to win. This is the cheapest retention lever.

### Gaps
- No Mario Kart or Bomb Party sources on engagement after elimination. The Bomb Party search returned no page on the game.

## Hidden helpers: which work, which cause backlash?

### Takeaway
Latency hiding is accepted when invisible. Hidden difficulty or "momentum" scripting that players can feel causes backlash. Transparency is the common fix.

### Cited Findings
- Client-side prediction and reconciliation hide latency; lag compensation rewinds server state. Done poorly, players see rubber-banding. — [Client-side prediction, Wikipedia](https://en.wikipedia.com/wiki/Client-side_prediction); [Server rewind, Unity](https://docs.unity3d.com/Packages/com.unity.netcode@1.7/manual/server-rewind.html)
- Lag compensation can make a target appear to die after reaching cover. — [Server rewind, Unity](https://docs.unity3d.com/Packages/com.unity.netcode@1.7/manual/server-rewind.html)
- A 2025 preprint says players value transparency and control, and hidden adjustment can reduce trust. — [Sakyev preprint](https://www.preprints.org/manuscript/202511.2251/v1/download) **[unverified]**
- EA FC players allege hidden "momentum" scripting that slows the leader; EA denies DDA exists. — [Dexerto](https://dexerto.com/ea-sports-fc/ea-fc-24-players-expose-concerning-ut-champs-difficulty-adjustment-2360018)
- Resident Evil 4's hidden rank system is cited as covert adjustment players accept. — [Editorial GE](https://editorialge.com/ethics-of-dynamic-difficulty-adjustment/) **[unverified]**

### Inferences
- Likely accepted: input buffering, latency hiding, and a short reconnect window that keeps the player's score.
- Backlash risk: secret outcome changes for one player (hidden difficulty drops for trailers, secret item weighting).
- Repeat-question avoidance and turn-order rotation are low-risk if stated on the rules screen (designer judgment, not sourced here).

### Gaps
- **Disconnect grace periods: no source found.** The only hit was a jump-buffer recipe.
- **Pity rules: no source found.** Wordle results covered hard mode and the word list only.
- **Question-difficulty matching and repeat avoidance: no sources found.**

## Elimination, tie-break, streak and timer rules

### Takeaway
Kahoot-style streak bonuses are documented and easy to explain. Speed scoring needs a floor so fast answers do not dominate.

### Cited Findings
- Kahoot speed formula: time divided by timer, halved, subtracted from 1, times max points; under 0.5 s earns the max. — [How points work, Kahoot](https://support.kahoot.com/hc/articles/115002303908)
- Kahoot Answer Streak Bonus: 100 at streak two, 200 at three, capped at 500 after streak 5. From older blog posts; **check current docs**. — [Answer streaks, Kahoot blog](https://medium.com/inside-kahoot/experimenting-with-answer-streaks-to-help-make-learning-awesome-3b3357e42595) **[unverified]**
- Kahoot users have asked to disable streak bonuses and speed scaling, so some groups find them frustrating. — [Kahoot community](https://support.kahoot.com/hc/en-us/community/posts/360033686653-Disable-Answer-Streak-Bonus?page=3)
- Kahoot's Confidence mode resets the streak on a confident wrong answer. — [Confidence experience, Kahoot](https://support.kahoot.com/hc/en-us/articles/32200674639261)

### Inferences
- Cap streak bonuses, add a speed floor, and show the streak counter on screen so the bonus is never a surprise.
- Ties: split the prize or use sudden death (common practice, not sourced here).

### Gaps
- No verified source on friend-game tie-break rules. Kahoot streak figures need checking against current documentation.
