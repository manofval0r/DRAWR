import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/**
 * Height of the software keyboard overlapping the window (always enabled on iOS;
 * opt-in on Android via `{ includeAndroid: true }` when tight-vertical UI needs
 * to compact while Android's `adjustResize` shrinks the viewport).
 */
export function useKeyboardInset(options?: { includeAndroid?: boolean }): number {
  const includeAndroid = options?.includeAndroid ?? false;
  const [inset, setInset] = useState(0);

  useEffect(() => {
    if (Platform.OS === 'ios') {
      const show = Keyboard.addListener('keyboardWillChangeFrame', (e) => {
        setInset(Math.max(0, Math.round(e.endCoordinates.height)));
      });
      const hide = Keyboard.addListener('keyboardWillHide', () => setInset(0));
      return () => {
        show.remove();
        hide.remove();
      };
    }
    if (Platform.OS === 'android' && includeAndroid) {
      const show = Keyboard.addListener('keyboardDidShow', (e) => {
        setInset(Math.max(0, Math.round(e.endCoordinates.height)));
      });
      const hide = Keyboard.addListener('keyboardDidHide', () => setInset(0));
      return () => {
        show.remove();
        hide.remove();
      };
    }
    return undefined;
  }, [includeAndroid]);

  return inset;
}
