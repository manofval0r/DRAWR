# DRAWR: UI/UX Rules and Design-System Practice

Scope: a competitive friends word/trivia game on phones (portrait and landscape) and web. Research run with 9 search/fetch calls. Two primary sources (W3C pages, Apple HIG layout page) were unreachable or returned no body text, so those points are flagged below.

## Design systems: what practitioners say

### Takeaway
Treat tokens as the base layer, then components, then screens. Enforce the system actively, or it drifts. Both failure modes (too rigid and too loose) are common.

### Cited Findings
- Brad Frost calls design tokens the "subatomic" layer beneath atomic design's atoms, and says a token only takes effect once applied to a component (e.g. a button's background). Tokens store color, type and spacing agnostically so one system can serve several platforms and themes. — [Brad Frost, "Design Tokens + Atomic Design = ❤️"](https://bradfrost.com/blog/post/design-tokens-atomic-design-❤️/); [Frost, "Extending Atomic Design"](https://bradfrost.com/blog/post/extending-atomic-design)
- NN/G: systems usually fail because nobody polices adherence. Too rigid: teams stop using components and build custom ones. Too loose: "brand colors and fonts" are the only rule, and sprawl follows (e.g. dozens of carousel variants). Small deviations compound. — [NN/G, "Your Design System Needs an Enforcer"](https://www.nngroup.com/articles/design-system-enforcer/)
- NN/G: drift between the design library and coded components causes handoff failures; designers specify what developers cannot build. — [NN/G, "Design Systems 101"](https://www.nngroup.com/articles/design-systems-101/)
- Dieter Rams' principles (1973 onward) include "good design is as little design as possible." Only four were verified this session (innovative, useful, aesthetic, makes a product understandable). The full set is not verified from a primary source. — [IxDF summary](https://ixdf.org/literature/article/dieter-rams-10-timeless-commandments-for-good-design); [Vitsœ] (authoritative wording, not fetched)

### Inferences
- For DRAWR, the token layer should hold: color roles (answer correct, wrong, timer warning, player colors), a type scale, spacing, radii, and motion durations. Screens should then consume only tokens, never raw hex or px.
- Enforcement needs a lint rule or a review gate, or the NN/G "too loose" failure will happen as soon as more than one person edits UI.
- Design library and code should be generated from one source (tokens JSON), to avoid the drift NN/G describes.

### Gaps
- Nathan Curtis and Don Norman not fetched in this pass (budget). Norman's "affordance and feedback" principles are stated from general knowledge, not cited here.
- Jakob Nielsen's 10 heuristics not fetched. Relevant for the timer and feedback rules below; verify before quoting.

## Game HUD, thumb zones, and landscape

### Takeaway
Keep only the few controls needed per moment visible. Put primary actions in the bottom reachable area, and test the layout in both orientations, because reach changes when the phone rotates.

### Cited Findings
- Fortnite mobile guidance: no more than 5–6 active controls visible at once; a plain, easy-to-navigate UI is preferred. — [Epic, "Designing for mobile in Fortnite"](https://dev.epicgames.com/documentation/fortnite/designing-for-mobile-in-fortnite)
- Thumb-zone concept (credited to Steven Hoober): keep key controls in the comfortable one-handed area. One secondary source puts it in the bottom 30–40% of the screen, centred, tested separately for left and right hands. — [Smashing Magazine, "The Thumb Zone"](https://www.smashingmagazine.com/2016/09/the-thumb-zone-designing-for-mobile-users); figures are secondary, verify against Hoober's research.
- Landscape shifts the comfortable zone toward the near edges; a portrait-built thumb layout does not resize cleanly. Test portrait and landscape and check whether controls jump. — [GameAnalytics, "Mobile desktop UI design"](https://www.gameanalytics.com/blog/mobile-desktop-ui-design); [Game Developer, "Bigger phones require GUI redesign"](https://gamedeveloper.com/design/bigger-phones-require-gui-redesign)
- Apple: safe area is the part of the window not covered at the edges by hardware or system views. In landscape, content inset from the sides and home indicator; test rotation in both directions. Centred, symmetric controls behave consistently across rotation. — [Apple HIG, Layout](https://developer.apple.com/design/human-interface-guidelines/layout); [Apple Tech Talk on iPhone X (2017, historical)](https://developer.apple.com/videos/play/tech-talks/801/)

### Inferences
- In landscape, split the screen into a left thumb zone and right thumb zone; put the answer input and primary button in those, and keep the question/ scoreboard in the centre or top.
- Use a single symmetric safe-area inset function for all four edges, not per-orientation hard-coded offsets, so rotation does not move controls.
- Turn/timer feedback should be a single visual channel that changes (color plus a shape or text change), not several competing animations.

### Gaps
- No primary source for a custom in-game keyboard layout in landscape. The "custom in-game keyboard" question is not answered here; needs a dedicated search.
- No verified source for "juice without noise" guidance; unanswered.

## Hard numbers

### Touch targets
- Material 3: interactive targets at least 48×48 dp even when the visual is smaller; spacing 8 dp or more between targets. Settings interactions must keep default 48 target sizes even in dense mode. — [Material, Accessibility](https://m3.material.io/foundations/designing/structure); [Material, Density](https://m3.material.io/foundations/layout/grids-spacing/density)
- Material text notes iOS recommends 44×44 pt. — [Material, Icon buttons](https://m3.material.io/components/icon-buttons/accessibility) (cross-reference via search snippet; Apple's own 44 pt figure not fetched)
- WCAG 2.2 SC 2.5.8 (AA): pointer targets at least 24×24 CSS px, with exceptions; SC 2.5.5 (AAA enhanced) is 44×44. — [W3C Understanding 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) (via search snippet; W3C page not fetchable this session)
- **Recommended DRAWR rule:** 48 dp minimum for all tap targets (answer keys, buttons, bot/mode toggles); 44 pt minimum on iOS; spacing ≥ 8 dp.

### Contrast (WCAG)
- SC 1.4.3: 4.5:1 for normal text; 3:1 for large text. SC 1.4.11: 3:1 for UI components and graphical objects.
- **Status: from training knowledge, NOT verified this session.** The W3C fetch failed (host not resolvable). Verify before publishing numbers. Large text is conventionally 18.66px bold / 24px regular.

### Safe areas and small landscape heights
- Apple: respect safe area on all rotations; avoid critical controls at window edges.
- Target device sizes for testing (from general knowledge, not sourced): 667×375 landscape (iPhone SE-class, 375 pt tall height in landscape); foldables and short phones need a compact-height layout breakpoint.
- **Gap:** no sourced guidance on minimum landscape height breakpoints. Recommend an explicit compact-height breakpoint in the token system (below ~430 pt height) and test at 667×375 and 740×360.

### Reduced motion
- Gap: not verified this session. Apple exposes Reduce Motion; Material and WCAG 2.3.3 (AAA) describe motion-from-interaction. Needs a primary source.

### Type scale
- Gap: no sourced numbers. Use Material/Apple Dynamic Type scale at implementation time; verify.

## Summary of what to implement (sourced where marked)
1. Token layer: color roles, type, spacing, radii, motion durations, all consumed by components (Frost; NN/G).
2. Enforcement gate on raw values (NN/G enforcer).
3. Tap targets ≥ 48 dp, spacing ≥ 8 dp (Material; WCAG 2.5.8 is the AA floor at 24 px).
4. Symmetric safe-area insets; test both landscape rotations (Apple).
5. ≤ 5–6 visible active controls per moment; primary actions in the thumb zone; left/right symmetric in landscape (Epic; secondary sources).
6. Compact-height landscape breakpoint; test at 667×375.

## Unanswered questions (for a follow-up pass)
- Custom keyboard layout for word games in landscape.
- Nielsen heuristics and Norman's feedback/affordance principles with primary citations.
- Reduced-motion primary guidance.
- Contrast numbers verified from W3C 1.4.3 and 1.4.11 (blocked by network).
