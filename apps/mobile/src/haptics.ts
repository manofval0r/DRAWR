import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

let hapticsEnabled = true;

export function setHapticsEnabled(enabled: boolean): void {
  hapticsEnabled = enabled;
}

export function isHapticsEnabled(): boolean {
  return hapticsEnabled;
}

function vibrateWeb(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Graceful no-op when vibration is unsupported or blocked before gesture
  }
}

export function hapticSelect(): void {
  if (!hapticsEnabled) return;
  if (Platform.OS === 'web') {
    vibrateWeb(8);
    return;
  }
  void Haptics.selectionAsync().catch(() => {});
}

export function hapticImpact(
  style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light,
): void {
  if (!hapticsEnabled) return;
  if (Platform.OS === 'web') {
    const durationMs =
      style === Haptics.ImpactFeedbackStyle.Heavy || style === Haptics.ImpactFeedbackStyle.Rigid
        ? 22
        : style === Haptics.ImpactFeedbackStyle.Medium
          ? 16
          : 12;
    vibrateWeb(durationMs);
    return;
  }
  void Haptics.impactAsync(style).catch(() => {});
}

export function hapticNotify(type: Haptics.NotificationFeedbackType): void {
  if (!hapticsEnabled) return;
  if (Platform.OS === 'web') {
    const pattern =
      type === Haptics.NotificationFeedbackType.Success
        ? [12, 36, 18]
        : type === Haptics.NotificationFeedbackType.Warning
          ? [16, 42, 16]
          : [22, 38, 22, 38, 28];
    vibrateWeb(pattern);
    return;
  }
  void Haptics.notificationAsync(type).catch(() => {});
}
