import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/**
 * Height of the iOS software keyboard overlapping the window (0 elsewhere).
 * Android resizes the window itself (adjustResize), so drawers anchored to the
 * bottom edge already ride above the keyboard there; iOS needs the explicit inset.
 */
export function useKeyboardInset(): number {
  const [inset, setInset] = useState(0);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const show = Keyboard.addListener('keyboardWillChangeFrame', (e) => {
      setInset(Math.max(0, Math.round(e.endCoordinates.height)));
    });
    const hide = Keyboard.addListener('keyboardWillHide', () => setInset(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return inset;
}
