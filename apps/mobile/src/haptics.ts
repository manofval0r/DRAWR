import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

/**
 * Every vibration in the app, in one table. Call `haptic('event')`; nothing else vibrates the phone.
 *
 * Android plays the system's own effects (short and crisp, and they follow the phone's touch-feedback setting).
 * expo-haptics' impact/notification/selection calls are avoided there: they are plain motor buzzes of 40 to 60 ms.
 * Web only works where the browser has navigator.vibrate (Chrome on Android).
 */
export type HapticEvent =
  | 'key' | 'tap' | 'submit'
  | 'common' | 'clever' | 'obscure' | 'phantom' | 'drawn_once' | 'rival'
  | 'wrong' | 'hint' | 'success' | 'turn'
  | 'beat1' | 'beat2' | 'beat3'
  | 'leafLost' | 'leafGained' | 'win';

type Android = `${Haptics.AndroidHaptics}`;
type Ios = 'selection' | `${Haptics.ImpactFeedbackStyle}` | `${Haptics.NotificationFeedbackType}`;
type Steps<T> = Array<[at: number, effect: T]>;
interface Pattern { rank: 0 | 1 | 2 | 3; android: Steps<Android>; ios: Steps<Ios>; web: number[] }

/** Rarity climbs one step every 85 ms, in time with the answer flying up the bands. */
export const HAPTICS: Record<HapticEvent, Pattern> = {
  key: { rank: 0, android: [[0, 'keyboard-tap']], ios: [[0, 'light']], web: [8] },
  tap: { rank: 0, android: [[0, 'virtual-key']], ios: [[0, 'selection']], web: [10] },
  submit: { rank: 1, android: [[0, 'context-click']], ios: [[0, 'medium']], web: [14] },

  common: { rank: 2, android: [[0, 'confirm']], ios: [[0, 'light']], web: [18] },
  clever: { rank: 2, android: [[0, 'clock-tick'], [85, 'confirm']], ios: [[0, 'light'], [85, 'medium']], web: [10, 75, 22] },
  obscure: { rank: 2, android: [[0, 'clock-tick'], [85, 'virtual-key'], [170, 'confirm']], ios: [[0, 'light'], [85, 'light'], [170, 'medium']], web: [10, 75, 14, 71, 28] },
  phantom: { rank: 2, android: [[0, 'clock-tick'], [85, 'virtual-key'], [170, 'virtual-key'], [255, 'long-press']], ios: [[0, 'light'], [85, 'light'], [170, 'medium'], [255, 'heavy']], web: [10, 75, 14, 71, 18, 67, 40] },
  drawn_once: { rank: 3, android: [[0, 'clock-tick'], [85, 'virtual-key'], [170, 'virtual-key'], [255, 'long-press'], [340, 'long-press'], [480, 'confirm']], ios: [[0, 'light'], [85, 'light'], [170, 'medium'], [255, 'heavy'], [340, 'heavy'], [480, 'success']], web: [10, 75, 14, 71, 18, 67, 30, 55, 60] },
  rival: { rank: 0, android: [[0, 'clock-tick']], ios: [[0, 'soft']], web: [] },

  wrong: { rank: 2, android: [[0, 'reject']], ios: [[0, 'error']], web: [28, 60, 28] },
  hint: { rank: 2, android: [[0, 'context-click']], ios: [[0, 'soft']], web: [14] },
  success: { rank: 2, android: [[0, 'confirm']], ios: [[0, 'success']], web: [18, 60, 24] },
  turn: { rank: 2, android: [[0, 'virtual-key'], [130, 'long-press']], ios: [[0, 'medium'], [130, 'heavy']], web: [18, 110, 40] },

  /* lub-dub, three strengths. Timing is our judgement, there is no published figure. */
  beat1: { rank: 1, android: [[0, 'virtual-key'], [120, 'clock-tick']], ios: [[0, 'soft'], [120, 'soft']], web: [14, 106, 8] },
  beat2: { rank: 1, android: [[0, 'long-press'], [110, 'virtual-key']], ios: [[0, 'medium'], [110, 'light']], web: [26, 84, 14] },
  beat3: { rank: 1, android: [[0, 'long-press'], [95, 'long-press']], ios: [[0, 'heavy'], [95, 'rigid']], web: [40, 55, 34] },

  leafLost: { rank: 3, android: [[0, 'reject'], [190, 'long-press']], ios: [[0, 'error']], web: [60, 80, 90] },
  leafGained: { rank: 3, android: [[0, 'clock-tick'], [90, 'confirm']], ios: [[0, 'light'], [90, 'medium']], web: [10, 80, 20] },
  win: { rank: 3, android: [[0, 'clock-tick'], [95, 'clock-tick'], [185, 'virtual-key'], [270, 'virtual-key'], [370, 'long-press'], [520, 'confirm']], ios: [[0, 'light'], [95, 'light'], [185, 'medium'], [270, 'medium'], [370, 'heavy'], [520, 'success']], web: [10, 85, 10, 80, 16, 69, 16, 84, 60] },
};

/** Older Android versions lack some effects; these stand in. */
const OLDER: Partial<Record<Android, Android>> = { confirm: 'virtual-key', reject: 'long-press' };

let enabled = true;
let busyUntil = 0;
let busyRank = 0;
let timers: Array<ReturnType<typeof setTimeout>> = [];

export function setHapticsEnabled(next: boolean): void {
  enabled = next;
  if (!next) { timers.forEach(clearTimeout); timers = []; busyUntil = 0; }
}
export function isHapticsEnabled(): boolean { return enabled; }

function fire(effect: Android | Ios): void {
  if (Platform.OS === 'android') {
    const play = (e: Android) => Haptics.performAndroidHapticsAsync(e as Haptics.AndroidHaptics);
    void play(effect as Android).catch(() => { const alt = OLDER[effect as Android]; return alt ? play(alt).catch(() => {}) : undefined; });
  } else if (effect === 'selection') void Haptics.selectionAsync().catch(() => {});
  else if (effect === 'success' || effect === 'warning' || effect === 'error') void Haptics.notificationAsync(effect as Haptics.NotificationFeedbackType).catch(() => {});
  else void Haptics.impactAsync(effect as Haptics.ImpactFeedbackStyle).catch(() => {});
}

/** Plays an event, unless something more important is still playing: a key press never blurs a lost leaf. */
export function haptic(event: HapticEvent): void {
  if (!enabled) return;
  const p = HAPTICS[event], now = Date.now(), steps = Platform.OS === 'android' ? p.android : p.ios;
  if (now < busyUntil && p.rank < busyRank) return;
  timers.forEach(clearTimeout);
  timers = [];
  busyRank = p.rank;
  busyUntil = now + steps[steps.length - 1]![0] + 60;
  if (Platform.OS === 'web') {
    try {
      if (p.web.length && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(p.web);
    } catch {
      // blocked until the first tap on the page
    }
    return;
  }
  for (const [at, effect] of steps) if (at) timers.push(setTimeout(() => fire(effect), at)); else fire(effect);
}
