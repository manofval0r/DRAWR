# Far Field: the Wayward design system

Wayward has one idea: **the obvious answer is close, the rare answer is far away.** The whole screen is a picture of that. The question is a hill. Bands of sky rise from it, one per rarity. A sun crosses the sky and is the turn clock. Your friends stand on the horizon and watch whoever is up.

Demo: `app-demo/` runs the app’s own components with sample data. Build it with `node app-demo/build.mjs`.
App: `apps/mobile/src/far/` holds the tokens, layout engine, art and views. Web, iOS and Android run the same code. `src/shoot-app.js` and `src/play-app.js` photograph and play the real build.

## Principles, each tied to a mechanic

| Mechanic | Rule |
|---|---|
| Rarity scores | Distance is value. An answer flies outward and stops in its band; the longer it flies, the better it was. |
| The turn clock | The whole screen is the clock. The sun carries the seconds; the colour behind it wipes the sky. No separate dial. |
| Whose turn | The ground changes. Yours is hot (yellow, wiped by coral). Everyone else's is cool (two blues). You can tell from across a table. |
| Drawn Once | The only dark moment in the game. Nothing else may use a dark ground. |
| Lives | Three clover leaves to start, up to five earned. A lost leaf stays as a dashed outline, so the loss is visible. |
| Friends | Players are characters with eyes, and the eyes follow the active player. |
| Category mix | The sky splits into one slice per picked topic. |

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

The pointier the rarer. Marks always have an ink outline (white on dark), so they read in greyscale.

## Type

- **Anybody** 800, a width-variable face, for questions, the code, scores and the sun. The text picks the widest cut that fits: short questions go wide, long ones go narrow. Native ships four static cuts: 130, 100, 75 and 55.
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
| Last 12 s | Sun and sky pulse together. Beat gap 1,050 ms down to 350 ms, pulse grows | Low double thump, louder | Each beat |
| Last 5 s | Sun turns white with an ink ring | Same | Double beat |
| Answer accepted | Mark hops band by band, about 250 ms each; word and shape change on each hop | One note per band, rising | Stronger per band |
| Drawn Once | Burst, then the sky goes dark | Chord | Long pattern |
| Rejected | Input shakes, strip names the reason | Low buzz | Triple |
| Time out | Leaf becomes an outline | Falling tone | Long |
| Screen change | The field's geometry eases to the next screen; panels rise 24 to 40 px | None | None |

**Reduced motion:** no scaling, shaking, hopping or easing. The answer appears in its band; urgency stays in the number, the coral wipe and the sun's colour swap. The mute button sits in the top bar on every screen. Screen readers hear the turn, the question, 10 and 5 seconds left, and each result.

## Layouts: height first, then width

| | Tall | Short (height ≤ 430, wider than tall) | Wide (≥ 900 and not short) |
|---|---|---|---|
| Home, lobby | Field, then a 2 × 2 dock | Field left; four large buttons right | Field full width; dock along the bottom |
| Category pick | Slices above, scrolling tiles, pinned action | Slices left, tiles right | Slices left, tiles right |
| Your turn | Field, players, input, keyboard | Question on top; keyboard **split for two thumbs**, input and Send between | Field, players, input; physical keyboard |
| Friend's turn | Keyboard leaves, field grows | Same, with players | Same |
| Results | Field, scrolling table, pinned Rematch | Field left, table right | Field left, table right |
| Sheets | Bottom | Centred, scrolls | Centred, 440 wide |

The layout is computed from the bottom up: dock height sets the horizon, fitted text sets the hill, and the bands share what is left. That is why nothing needs a fixed height.

## Edge cases and what prevents them

| Case | Prevention |
|---|---|
| Phone sideways in a browser gets desktop | Height is tested before width |
| Notch on either side | Insets pad the bar, dock, sun path and marks; the ground still bleeds to the edge |
| Very long question | Width cut, then size, then wrap; capped at half the sky (62% when short) |
| One unbreakable word | Breaks only at the smallest size |
| Long player name | Ellipsis on the horizon, full name in standings |
| Long answer | 80 characters max; ellipsis in the field, full text on the hill |
| 10 players on a phone | Heads shrink to fit and short names sit under them. When typing in landscape or on a very small phone, heads and leaf counts move to the header |
| Crowded bands | Each mark looks for a free, labelled spot; the rest are counted in "+N more", and the taken button lists all of them |
| Sun over the question | Its path is lifted above the text box |
| Large text | Text scales; buttons and tiles use minimum heights and wrap |
| Rejected answer | The reason shows above the input (in the header when short), and Send never moves. "Count it?" is in the demo only; the app needs a server endpoint for it |
| Colour-blind play | Shape, word, points and distance all carry the tier |

## Three.js

Not used. The field already does the job a 3D hero would, costs no battery, and is the same code on native and web.
