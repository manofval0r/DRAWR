import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

let hapticsEnabled = true;

export function setHapticsEnabled(enabled: boolean): void {
  hapticsEnabled = enabled;
}

export function isHapticsEnabled(): boolean {
  return hapticsEnabled;
}

export function hapticSelect(): void {
  if (!hapticsEnabled || Platform.OS === 'web') return;
  void Haptics.selectionAsync().catch(() => {});
}

export function hapticImpact(
  style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light,
): void {
  if (!hapticsEnabled || Platform.OS === 'web') return;
  void Haptics.impactAsync(style).catch(() => {});
}

export function hapticNotify(type: Haptics.NotificationFeedbackType): void {
  if (!hapticsEnabled || Platform.OS === 'web') return;
  void Haptics.notificationAsync(type).catch(() => {});
}
