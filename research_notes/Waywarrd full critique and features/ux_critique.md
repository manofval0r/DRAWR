# Waywarrd user experience: first-time experience, screens and flows, accessibility, small screens

**How to read the sources.** "Seen" means it was on screen in a local web export of the current HEAD, run with Playwright on 2026-12-29 (UTC) at 320x568, 390x844, 667x375, 844x390 and 1440x900. Outside network was blocked, and real-room screens ran against `wrangler dev` on a local database. "Code" means read in the source and not seen. Screenshots are in `/tmp/claude-0/s/399397698796/scratchpad/uxr_own/` (`shots/`, `bets/`, `together/`), which is temporary storage. Source links are repo paths under `/home/user/DRAWR/`. Severity and effort ratings are this researcher's judgment, not measurements or user testing.

## Where would a new player get confused or drop off?

### Takeaway
The biggest drop-off risk is the invite path: a friend who taps a link sees a code, a name box and "Join", with nothing saying what the game is, and the web never shows the rules on its own. After that, players meet unexplained labels, a mislabelled Same Prompt reveal, and two different meanings of "winning".

### Cited Findings
Ranked by impact.

1. **Invite page does not say what the game is (Seen).** `/c/WYR4K` shows three helmets, the code, "You're invited. No account needed.", a name box, "Just watch" and "Join the room". It gives no game name, no one-line pitch and no rules. The default name is a machine-looking "Desk_64", shown in the lobby as "Desk". — [c/[code].tsx](apps/mobile/app/c/%5Bcode%5D.tsx), `shots/small-gate.png`, `together/lobby.png`
   - **Fix:** title "Waywarrd", then "Name a ___. Rarer answers score more. Miss your clock, lose a leaf." and the home podium in miniature. Show the room code small. Leave the name box empty with a friendly random suggestion instead of `Desk_NN`.
2. **Web players are never shown How to play (Code).** The first-run rules drawer is inside `if (Platform.OS !== 'web')`, and the invite and lobby screens do not open it either. Web is where invite links land. — [index.tsx](apps/mobile/app/index.tsx)
   - **Fix:** one three-line card in the lobby the first time on any platform (answer, rarity ladder, leaves), dismissible. Not a timed drawer over the home screen.
3. **Same Prompt reveal is labelled with the next round's number (Seen and Code).** After round 1 of 3 the reveal is headed "Round 2 of 3 — Here's what everyone said" and lists round 1's answers. The server calls `startRound` (which advances the number) before the reveal is shown. The final round is held separately and keeps its number, so two reveals in a row read "Round 3 of 3". The second sentence is inferred from code. — [circle-room.ts](apps/server/src/circle-room.ts), [CircleView.tsx](apps/mobile/src/far/CircleView.tsx) `Together`, `together/reveal.png`
   - **Fix:** in `Together`, title the reveal `Round ${open && not final ? number - 1 : number}`, or have the server send `reveal.round`. The reveal also does not show the question that was answered; add it as the subtitle.
4. **"No room with that code" renders one word per line (Seen).** At 390 wide the title is five giant stacked words that run into the helmets. This is the newest screen. Other long `Message` titles may do the same (inferred). — `together/fail0.png`, [Message.tsx](apps/mobile/src/far/Message.tsx), [Stage.tsx](apps/mobile/src/far/Stage.tsx)
   - **Fix:** cap Message titles at two lines with a lower maximum size, or shorten to "No such room" and keep the detail in the subtitle. Add the screen to `shoot-app.js`.
5. **Two ideas of winning (Seen and Code).** Results are headed "Ada wins" by points, with a "Last standing" badge on the survivor. Bets are on "who survives", and the sheet says "The last player with leaves wins it, whatever the score", where "it" means the bet. When the top scorer and the survivor differ, a bettor who backed the player named in "X wins" can still see "Your bet lost", with no explanation. — [BetBar.tsx](apps/mobile/src/far/BetBar.tsx), [CircleView.tsx](apps/mobile/src/far/CircleView.tsx) `Over`, `bets/2-pick.png`, `bets/4-over.png`
   - **Fix:** say "Bets pay on the last player with leaves, not the top score." On results, put "Ada survived — your bet won 285" in the payout line.
6. **Unexplained labels in the first turn (Seen).** "0 taken", "All level", "Wave 1, 0/10 pts 0/5 words", "All 14", and tier names such as "Drawn Once". The back arrow is also the only way to Skip. — `shots/port-duel.png`, `shots/port-solo.png`, `shots/port-room.png`, [PlayView.tsx](apps/mobile/src/far/PlayView.tsx)
   - **Fix:** "Used answers (0)"; show the race line only once someone leads ("You lead by 3"); "Wave 1 goal: 10 points or 5 answers"; "Pick all"; a visible "Skip (1 leaf)" or a "more" icon for the in-game menu.
7. **Spectators are not told they are watching (Seen).** The watcher's screen reads "Ada is up / Tobi is next" with a large clock, a bet button and reaction buttons; there is no "Watching" label. — `bets/1-watching.png`
   - **Fix:** header "Watching — Ada is up". After a knock-out, show "You're out. Call who falls next." once.
8. **Hosting on web fires the share action before the lobby is seen (Code).** `handleHostCircle` calls `shareOrCopyText` straight after creating the room, so a share sheet or silent clipboard write happens unasked. The lobby already has "Send invite". — [index.tsx](apps/mobile/app/index.tsx)
   - **Fix:** delete that block.
9. **Custom packs cannot be played with friends (Code).** A saved pack offers "Play solo", "Play a bot", "Share" (a deck code) and "Delete". There is no "Start a room with this pack". For a friends game this is a dead end. Saved packs also sit below the whole creation form and import box. — [create-pack.tsx](apps/mobile/app/create-pack.tsx)
   - **Fix (feature, needs server work):** "Play with friends" on each pack; put saved packs first when any exist.
10. **Menu is heavy for a first visit (Seen).** It opens with "Front Row, rating 1200. 0-day streak, 0 streak freezes". — `shots/port-menu.png`
    - **Fix:** hide rating and streak until there has been at least one finished game.

### Inferences
- The likely real first session is link → invite page → lobby → first turn on a phone browser. Items 1, 2 and 6 all sit on that path, so they outrank polish elsewhere.
- Item 3 will read as "the game skipped a round" to players.

### Gaps
- No real people were watched playing, so drop-off points are reasoned, not measured. I looked at no analytics.
- The live site was not opened; findings come from the local export of HEAD.
- Sound, vibration, animation feel, the native keyboard, QR scanning and a real phone were not tested.

## What feels weak, cluttered or inconsistent, and what would a great fix look like?

### Takeaway
The turn screen, podium results, split landscape keyboard and bet sheet are strong. The weak spots are text that ignores the user's size setting, a question that shrinks below the clock on small phones, large empty or oversized decorative areas in side screens and lobbies, and a results screen that ends the fun without showing or sharing what was said.

### Cited Findings
Ranked by impact.

1. **System text size is ignored (Code).** The shared text component and both input components set `allowFontScaling={false}`, which also makes the app's 1.32x scaling cap in `font-guard.ts` ineffective for them. Low-vision players on native get no larger text. — [ui.tsx](apps/mobile/src/far/ui.tsx), [HomeView.tsx](apps/mobile/src/far/HomeView.tsx) `Field`, [PlayView.tsx](apps/mobile/src/far/PlayView.tsx), [font-guard.ts](apps/mobile/src/font-guard.ts)
   - **Fix:** allow scaling with `maxFontSizeMultiplier` about 1.3 on body text, notes and sheets; keep it off only for fitted display type (clock, code, titles). Many components already read an `fs` factor from `useScreen`; whether it follows the system setting was not checked.
2. **On a 320 px phone with many players the question is the smallest big thing (Seen).** "Name a country with a reigning king, queen or other monarch." is set in tiny condensed type under a much larger "23" and a row of eight opponents. — `shots/small-duel10.png`
   - **Fix:** on short screens, shrink the clock first (never below the question), and collapse the opponent row to "8 others" with the standings sheet behind it.
3. **Results end without a recap or anything to share (Seen and Code).** The finished screen has the podium, "Home" and "Rematch"/"Watch next match" only. No list of what was said, no best answer, no share. — `bets/4-over.png`, [CircleView.tsx](apps/mobile/src/far/CircleView.tsx) `Over`
   - **Fix:** "Best answer: Nauru (Phantom) — Tobi", a swipe-up list of all words by rarity, and a "Share result" button. This is the main growth loop a friends game has.
4. **Clock numerals have weak contrast (Seen, judged by eye).** Pale blue "21" on pale blue while watching; amber "29" on pale yellow on your turn. No ratio was measured. The last-seconds red state is clear. — `bets/1-watching.png`, `shots/port-duel.png`, `shots/small-late.png`
   - **Fix:** measure against WCAG's 3:1 for large text and darken the amber and blue until they pass.
5. **Same Prompt borrows the knock-out interface (Seen).** Clover leaves and "0" sit under every player although the rules sheet says nobody is knocked out. The answering screen shows one opponent large and the third as a small icon at the top, which suggests a duel in a three-way round. A rejected-answer banner covers both characters and their scores. — `together/rules.png`, `together/answer.png`, `together/locked.png`
   - **Fix:** in this mode drop the leaves and show one even row of players with a "locked in" tick.
6. **Lobbies and side screens are mostly empty or oversized decoration (Seen).** The practice lobby in portrait is about half blank sky. In phone landscape, home and lobby buttons become huge tiles with a small character in a corner. The "Still trying to reach the room…" screen is mostly blank. The review log records the same taste complaint from independent critic rounds. — `shots/port-lobby.png`, `shots/land-home.png`, `shots/land-lobby.png`, [review-log.md](artifacts/design/review-log.md)
   - **Fix:** use the lobby space for what the player needs: the rarity ladder or "how a turn works", and the chosen topics by name. In landscape, use normal-height buttons and give the room back to the hero or code.
7. **Offline answer message is confusing (Seen, with the server blocked on purpose).** A nonsense word in solo returns "Couldn't check that one. No leaf at risk this turn; try another.", covering the player's avatar and score. — `shots/port-wrong.png`
   - **Fix:** "Offline: that one isn't in our list. No leaf lost." placed above the question area.
8. **Offline leaderboard keeps every filter and date chip live above one line of error (Seen).** — `shots/port-daily2.png`
   - **Fix:** an error block with a Retry button in place of the filters; "Refresh" in the far corner is easy to miss.
9. **Profile on small and landscape screens pushes the name field below the character grid (Seen).** The field is cut by the fold with a small chevron as the only cue. — `shots/small-profile.png`, `shots/land-profile.png`
   - **Fix:** name first, then characters.

**Recommended features, after the fixes (researcher's proposals, not cited facts):**
- A 30-second playable first round against Rookie from the invite page while waiting for the host.
- Post-match recap card with share and "rematch with the same friends".
- "Nearly!" reveal after a timeout: show two or three answers the player could have given, one rare.
- Start a room with a custom pack (see finding 9 in the first section).
- Keep betting to free chips; the current sheet states "Chips are free and have no cash value", which should stay.

**What works and should be kept (Seen):** home podium explaining rarity in one picture; split keyboard in landscape with the question kept large; red last-seconds state; bet sheet stating gain and loss in one sentence before confirming; rarity shown by shape as well as colour; invite, lobby and join screens fit at 320 px. The audit in `shoot-app.js` flagged only the horizontally scrolling date chips on the daily leaderboard.

### Inferences
- Findings 2, 5 and 6 share one cause: a single "stage" layout is stretched across modes and sizes. Per-mode and short-screen variants would solve more than spacing tweaks.
- `artifacts/design/src/play-together.js` is stale: it uses `?created=1`, which no longer creates a room since the unknown-room change (`create=1` does). Running it unchanged fails at the "Rules" button. Seen.

### Gaps
- Screen-reader behaviour was not tested. Code shows labels, live regions and turn/10 s/5 s announcements, but nobody listened to them.
- Keyboard-only and focus order on web, pinch zoom and colour-blind simulation were not checked.
- Real-room results in landscape, knocked-out "Bench" sheets, the solo end screen, the daily summary and the pack-saved state were not seen; only code was read for the Bench.
- No contrast ratios were computed.
