# Haptics for a timed word game (Expo, Android first, iOS, web)

## Takeaway
Use few, short, consistent haptics, with strength tied to importance. On Android, prefer `View.performHapticFeedback` constants over raw vibration. Expo's Android docs are unverified here because docs.expo.dev did not resolve. Battery and heartbeat timing have no sourced numbers.

## Platform rules
- **Apple:** Make haptics optional. Use system patterns only for their documented meaning. Keep haptics short and sparing. Match intensity and sharpness to the visual ([Playing haptics](https://developer.apple.com/design/human-interface-guidelines/playing-haptics), via search snippet; the fetch returned only the title). Success, warning and error map to `UINotificationFeedbackGenerator` ([FeedbackType](https://developer.apple.com/documentation/uikit/uinotificationfeedbackgenerator/feedbacktype)).
- **Android:** Favour clear over buzzy haptics. With only buzzy available, choose none. Strength should follow importance and frequency. Keep patterns consistent. Avoid one-shot vibrations ([Haptics design principles](https://developer.android.com/develop/ui/views/haptics/haptics-principles)).
- **Android keypress and submit:** Use `VIRTUAL_KEY` and `VIRTUAL_KEY_RELEASE`, and `CONFIRM` versus `REJECT` for submit. The View route needs no `VIBRATE` permission and honours the system haptics setting ([Add haptic feedback to events](https://developer.android.com/develop/ui/views/haptics/haptic-feedback)).

## Event table

| Event | Recommended call / pattern | Source |
|---|---|---|
| Key press (custom keyboard) | Android: `VIRTUAL_KEY` on down, `VIRTUAL_KEY_RELEASE` on up. iOS: light impact. Keep under about 20 ms. | [haptic-feedback](https://developer.android.com/develop/ui/views/haptics/haptic-feedback), [principles](https://developer.android.com/develop/ui/views/haptics/haptics-principles) (keyclick 10–20 ms) |
| Submit | `CONFIRM` (Android), light/medium impact (iOS) | [haptic-feedback](https://developer.android.com/develop/ui/views/haptics/haptic-feedback) |
| Correct answer, by rarity tier | Single `CONFIRM`; rarer tiers get a stronger or richer effect (for example a click then a tick). Android composition: `PRESET_CLICK` at scale 0.8–1.0. | [custom effects](https://developer.android.com/develop/ui/views/haptics/custom-haptic-effects) |
| Wrong answer | `REJECT`; notification `.error` on iOS | [haptic-feedback](https://developer.android.com/develop/ui/views/haptics/haptic-feedback) |
| "Did you mean" | Light `.warning` or a single soft tick. Not a full error. | Design judgement, unverified |
| Your turn starts | One clear, medium-strength notification. Android: `PRESET_CLICK` or `CONFIRM`. | Design judgement; [principles](https://developer.android.com/develop/ui/views/haptics/haptics-principles) (notifications may use stronger effects) |
| Last 10 s urgency | Heartbeat, see below. Scale rate or strength up as time falls. | No sourced timing found |
| Losing a life | `REJECT`-strength or `.error` once. Avoid repeating it. | Design judgement |
| Winning | `.success` once, or a short build-up of `PRESET_TICK` ticks. | [Apple FeedbackType](https://developer.apple.com/documentation/uikit/uinotificationfeedbackgenerator/feedbacktype) |
| Gaining a life | Light `CONFIRM`-style tap. Lighter than winning. | Design judgement |
| Button taps | Light impact or `VIRTUAL_KEY`. One feedback type across all buttons. | [principles](https://developer.android.com/develop/ui/views/haptics/haptics-principles) (consistency) |

## Heartbeat
- **Sourced:** Android says to leave at least 50 ms between primitives, or the gap will not be discernible ([custom effects](https://developer.android.com/develop/ui/views/haptics/custom-haptic-effects)).
- **Not sourced:** No BPM or lub-dub timing was found in the pages I read. Starting point, unverified: a two-tap pair (about 80 ms apart) every 1 s, rising to every 0.5 s in the last 3 s.

## Expo (unverified)
- `impactAsync` and `notificationAsync` are described as cross-platform. On Android the docs say they are simulated through the Vibrator API ([search snippet](https://docs.expo.dev/versions/latest/sdk/haptics/)).
- `performAndroidHapticsAsync` appears in the v56 docs and not in v54 ([v56](https://docs.expo.dev/versions/v56.0.0/sdk/haptics.md), [v54](https://docs.expo.dev/versions/v54.0.0/sdk/haptics.md)). Snippets say it avoids the VIBRATE permission. Snippets also say the docs advise against the Vibrator API, which conflicts with the note above. Check on a device.

## Web (`navigator.vibrate`)
- Requires sticky user activation, so call it only after a tap ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/vibrate)).
- Effectively Chromium-only. Firefox removed it in v129. WebKit does not ship it ([W3C implementation report](https://w3c.github.io/vibration/reports/implementation.html)).
- iOS Safari support is disputed between sources. Treat it as unsupported.

## Accessibility and settings
- Make all haptics optional. Offer an on/off toggle and an intensity slider ([Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/include-toggle-slider-for-any-haptics/)). Xbox XAG 110 says haptics must be additional, never the only cue ([XAG 110](https://devdocs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-110-haptic-feedback)).
- Android says haptics can help with colour-vision differences ([accessibility principles](https://developer.android.com/guide/topics/ui/accessibility/principles)). Pair haptics with visual or audio cues.

## Battery
- No reliable figure found. Apple's support note says keyboard haptics may affect battery life (quoted in search output, page not fetched, unverified). Rejected: the Alibaba battery percentages, which cite no source.

## Gaps
- No numeric frequency limit was published on any page I read.
- Heartbeat BPM and battery cost are unsourced.
- Expo docs unreachable (`docs.expo.dev` returned ENOTFOUND). Expo claims rest on search snippets. Allow that host to verify.
- Apple "Playing haptics" full text was not retrieved.
