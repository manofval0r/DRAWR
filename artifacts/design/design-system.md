# Far Field: the Waywarrd design system

Waywarrd has one idea: **the obvious answer is close, the rare answer is far away.** The whole screen is a picture of that. The question is a hill. Bands of sky rise from it, one per rarity. The countdown is the background: a number as big as the sky, behind the question. You stand on the left, your rival on the right.

Demo: `app-demo/` runs the app’s own components with sample data. Build it with `node app-demo/build.mjs`.
App: `apps/mobile/src/far/` holds the tokens, layout engine, art and views. Web, iOS and Android run the same code. `src/shoot-app.js` and `src/play-app.js` photograph and play the real build.

## Principles, each tied to a mechanic

| Mechanic | Rule |
|---|---|
| Rarity scores | Distance is value. An answer flies outward and stops in its band; the longer it flies, the better it was. |
| The turn clock | The whole screen is the clock. A huge number behind the question carries the seconds; the colour behind it wipes the sky. No badge, no dial. |
| Whose turn | The ground changes. Yours is hot (yellow, wiped by coral). Everyone else's is cool (two blues). You can tell from across a table. |
| Drawn Once | The only dark moment in the game. Nothing else may use a dark ground. |
| Rivalry | You and your rival stand on opposite sides, each with score, place and clover. Live typing shows above each head. Everyone else is in a ranked list (wide) or a strip (phones). |
| Winning | Most points wins. Results are a climb: everyone stands as high as their score, with the gap to the winner. Last standing is an award. |
| Lives | Three clover leaves to start, up to five earned. A lost leaf stays as a dashed outline, so the loss is visible. |
| Friends | Players are Visors: masked characters with one lit slit, mirrored so two rivals face off. |
| Category mix | The sky splits into one slice per picked topic, in that topic's own colour (`CAT_COLOR`). |

If an element does not explain a mechanic or let the player act, it goes.

## Tokens

| Token | Value | Use |
|---|---|---|
| `ink` | `#1B1730` | All text and outlines on light grounds; primary button |
| `inkSoft` | `#4A4660` | Secondary text on white or `key` only |
| `paper` | `#FFFFFF` | Dock, panels, sheets |
| `key` | `#ECEFF6` | Keyboard keys, secondary buttons |
| `sky` / `skySpent` | `#A5DAF7` / `#7FC1EC` | Not your turn; menus |
| `sun` / `sunSpent` | `#FFD43A` / `#FF8163` | Your turn; time gone |
| `dark` | `#1B1730` | Drawn Once only |
| `say` | `#FFE3DB` | Rejected answer strip, always with words |

Every light ground carries `ink` at 6.9:1 or better, so the clock edge can pass behind text safely. Bands are white at 17% over the ground; the hill is white at 62%.

### Rarity: shape, word, points, distance, then colour

| Tier | Mark | Points on the shape | Fill | Score |
|---|---|---|---|---|
| Common | Dot | 0 | `#FFFFFF` | 1 |
| Clever | Leaf | 2 | `#7BE0B0` | 3 |
| Obscure | Triangle | 3 | `#5B8CFF` | 8 |
| Phantom | Star | 5 | `#FF8FD0` | 16 |
| Drawn Once | Burst | 12 | `#FFD43A` | 30 |

The full ladder shows only when an answer scores, for about a second, while the sky takes that rarity's colour. In normal play each answer just carries its own points.

The pointier the rarer. Marks always have an ink outline (white on dark), so they read in greyscale.

## Type

- **Anybody** 800, a width-variable face, for questions, the code, scores and the countdown. The text picks the widest cut that fits: short questions go wide, long ones go narrow. Native ships four static cuts: 130, 100, 75 and 55.
- **Instrument Sans** 500 to 700 for everything else.
- Six sizes: 14, 16, 18, 24, 34, and display (fitted, 18 to 200). Band labels may be 13.
- Sentence case. No all-caps labels.

## Space, shape and touch

4-point spacing: 4, 8, 12, 16, 24. Radius 10 (key), 18 (tile, input), 26 (button, sheet). No shadows; the horizon line is the only rule. Controls are at least 48 × 48. Letter keys are 48 tall and as wide as ten across allows (about 32 at 390).

## Motion, sound and haptics

| Moment | Motion | Sound | Haptic |
|---|---|---|---|
| Press | Scale .94, 120 ms | Soft tick | Light |
| Your turn starts | Ground turns hot, 450 ms; screen settles from 1.03 | Three rising notes | Double |
| Turn change | The next player charges across in their own colour with their name, and drags the new turn in behind it. You come from the left, rivals from the right. 820 ms, after the answer has had its moment; typing works all the while | None | None |
| Last 12 s | Each beat sends a ring out of the hill, floods the sky red and swells the number and question. Beat gap 1,050 ms down to 350 ms, flood up to 60% | Low double thump, louder | Each beat |
| Last 10 s: warning | The number turns coral, grows, and every new second slams in from 1.45 times its size | Low double thump | Each beat |
| Last 5 s: critical | Deep red number up to 1.9 times its size on each slam; other answers clear away; both visors narrow | Same | Double beat |
| Answer accepted | Mark hops band by band, about 250 ms each; word and shape change on each hop | One note per band, rising | Stronger per band |
| Drawn Once | Burst, then the sky goes dark | Chord | Long pattern |
| Rejected | Input shakes, strip names the reason | Low buzz | Triple |
| Time out | Leaf becomes an outline | Falling tone | Long |
| Screen change | The field's geometry eases to the next screen; panels rise 24 to 40 px | None | None |

**Reduced motion** (the device setting, or the switch in settings): no scaling, shaking, hopping or easing. The answer appears in its band; urgency stays in the number, the coral wipe and the number's size and colour. The mute button sits in the top bar on every screen. Screen readers hear the turn, the question, 10 and 5 seconds left, and each result.

## The sky reacts

Code: `src/far/Sky.tsx`. The bands are plain views moved by the native driver, never a redrawn picture. Nothing moves while nothing happens.

| What happens | What the sky does |
|---|---|
| Typing | Light in the player's colour grows from their side, and each letter sends out a ring. Your rival's typing does the same from their side. |
| Wrong answer | Red flush, a sideways jolt, bands flinch from the outside in, the typing light drains |
| Already taken | That answer lights up on the board, the others fade for a moment |
| Accepted | Bands light up one by one in the rarity's colour, up to the rarity reached. Rarer means more bands and stronger landing rings. |
| Turn change | The next player's colour sweeps across (`Handover`) |
| Last seconds | Bands close in on the question and turn red |
| Leaf lost | The sky goes dark and a giant clover leaf falls through |
| You are out | The sky loses its colour while others play |
| Win | Light turns behind the winner, confetti in their colour |

With reduced motion there is no bounce, shake, ring or falling leaf. The colours and the lit-up answer stay, and the clock still turns. A message never moves the rest of the screen.

## Betting

Code: `src/bets.ts`, `src/far/BetBar.tsx`. One yellow button above the other spectator buttons, only for people who are out or watching, only while betting is open. It opens a drawer: players first, then your stake and what you would get, then the rules. Results show how the bet ended.

- Always say "last one standing". The bet is not on the highest score.
- Always say what you can lose next to what you can win.
- The amount shown is an estimate; the server decides.
- Chips are free and have no cash value, and the drawer says so.

## Layouts: height first, then width

| | Tall | Short (height ≤ 430, wider than tall) | Wide (≥ 900 and not short) |
|---|---|---|---|
| Home, lobby | Field, then a 2 × 2 dock | Field left; four large buttons right | Field full width; dock along the bottom |
| Category pick | Slices above, scrolling tiles, pinned action | Slices left, tiles right | Slices left, tiles right |
| Your turn | Field, players, input, keyboard | Question on top; keyboard **split for two thumbs**, input and Send between | Field, players, input; physical keyboard |
| Friend's turn | Keyboard leaves, field grows | Same, with players | Same |
| Results | Full-screen climb, pinned Rematch | Headline left, climb right | Full-screen climb |
| Results, 5 to 10 players | Winner, then a ranked list | Ranked list | Full-screen climb |
| Drawers | From the bottom, up to 92% high | From the right, 460 wide, full height | From the right, 540 wide, full height |
| Settings | Drawer in the app, page on the web | Same | Same |

The layout is computed from the bottom up: dock height sets the horizon, fitted text sets the hill, and the bands share what is left. That is why nothing needs a fixed height.

## Edge cases and what prevents them

| Case | Prevention |
|---|---|
| Phone sideways in a browser gets desktop | Height is tested before width |
| Notch on either side | Insets pad the bar, dock, clock and marks; the ground still bleeds to the edge |
| Very long question | Width cut, then size, then wrap; capped at half the sky (62% when short) |
| One unbreakable word | Breaks only at the smallest size |
| Long player name | Ellipsis on the horizon, full name in standings |
| Long answer | 80 characters max; ellipsis in the field, full text on the hill |
| 10 players on a phone | Heads shrink to fit and short names sit under them. When typing in landscape or on a very small phone, heads and leaf counts move to the header |
| Crowded bands | Each mark looks for a free, labelled spot; the rest are counted in "+N more", and the taken button lists all of them |
| Countdown behind the question | The hill sits over it, so the question always has a near-white ground; answers sit on light patches |
| Large text | Text scales; buttons and tiles use minimum heights and wrap |
| Rejected answer | The reason shows above the input (in the header when short), and Send never moves. "Count it?" is in the demo only; the app needs a server endpoint for it |
| Colour-blind play | Shape, word, points and distance all carry the tier |

## Visors

Ten masked characters, drawn once in `src/far/visors.ts` as flat planes. Rules for a new one: no outline, no face, light from the left, its own silhouette at 28 px, one podium colour that ink reads on, and one lit slit. All ten in every state: `characters/visors.png`.

The slit is how they act. It breathes while that player is up, flashes with every letter typed, stutters when a leaf goes, narrows in the last seconds, flares on a win or a good answer, and is dark when they are out. Rivals are mirrored, so they face off.

The Knight is Valor and the Trickster is Loki; players choose from the other eight. Nobody shares one in a room: whoever joined first keeps their pick, the next player gets the next free one, and every phone works out the same answer. The styles that were not chosen are in `characters/round3.html` and `characters/directions.html`.

## Drawers and lists

Nothing opens as a centred card. Everything that covers a screen is one component, `Sheet`: drag the top, press outside, press the cross or Escape to close. Inside it, choices are full-width `Item` rows (picture, name, one line about it, arrow) and on/off settings are `Toggle` switches with a tick, never a pair of buttons. Three options with long labels stack; they never wrap inside a narrow button.

## Music

Three loops, Calm, Groove and Fast, made by `music/make.py` from CC0 recordings. Sources are in `apps/mobile/assets/music/LICENSE.md`.

## Same Prompt

One question, everyone answers together. Everyone uses the hot ground. When the round ends, all answers appear at once on the climb. Nobody is knocked out.

## Three.js

Not used. The field already does the job a 3D hero would, costs no battery, and is the same code on native and web.

## Vibration

One table, `apps/mobile/src/haptics.ts`: every event, with its Android, iPhone and web pattern. Nothing else may vibrate the phone. (The Haptic column in the motion table above gives the intent; the code is the truth.)

- Android uses the system's own effects (key tap, confirm, reject). The library's impact calls there are 40 to 60 ms motor buzzes, too long for a key.
- Rarer answers feel longer and stronger, one step every 85 ms, in time with the answer flying up. Other players' answers are a single faint tick.
- The heartbeat is felt only on your turn, from ten seconds, and is strongest in the last three. Its timing is our judgement.
- A more important event interrupts a weaker one: a key press never blurs a lost leaf.

## Keyboards

The game's own keys are the default. The keyboard key on them hands over to the phone's keyboard; a yellow "Game keys" button beside the field brings them back. The choice is saved and is the same setting as in the settings page. Sideways with the phone's keyboard open, the screen becomes one strip: clock, question, scores, then the field.

## Brand images

App icon, splash, favicon and link preview are drawn by `brand/make.mjs` from the same shapes the app uses. The mark is the Racer on yellow: one lit slit, readable at 48 px, and not a bot character. Run it again after changing a character. The visible name is Waywarrd, with two r's.

## Joining by QR

The room's QR code sits in the lobby sky above the typed code, on any screen with room for it; elsewhere it is one tap away. The app scans it from "Join a room"; only our own links and bare codes are accepted. On the web, the phone's own camera opens the link.
