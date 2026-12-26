import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, useWindowDimensions, type LayoutChangeEvent } from 'react-native';

/**
 * Height of the software keyboard overlapping the window (always enabled on iOS and the web;
 * opt-in on Android via `{ includeAndroid: true }` when tight-vertical UI needs
 * to compact or lift above an edge-to-edge IME).
 */
export function useKeyboardInset(options?: { includeAndroid?: boolean }): number {
  const includeAndroid = options?.includeAndroid ?? false;
  const [inset, setInset] = useState(0);

  useEffect(() => {
    if (Platform.OS === 'web') {
      const vv = typeof window === 'undefined' ? null : window.visualViewport;
      if (!vv) return undefined;
      const read = () => {
        // Pinch zoom also shrinks this viewport; only a keyboard does it at normal scale.
        const covered = vv.scale > 1.05 ? 0 : Math.round(window.innerHeight - vv.height);
        setInset(covered > 80 ? covered : 0);
        // Safari scrolls the page to show the field. The layout already lifts it, so undo that.
        if (covered > 80) window.scrollTo(0, 0);
      };
      vv.addEventListener('resize', read);
      return () => vv.removeEventListener('resize', read);
    }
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

/**
 * Computes exact runtime Android `paddingBottom` lift so the native OS keyboard never
 * overlays the bottom chalk input bar on edge-to-edge Android 15-17 (API 35-37),
 * while avoiding double-padding on older Android versions where `adjustResize` still
 * shrinks the outer container.
 *
 * Note: Android's `keyboardDidShow` `endCoordinates.height` already excludes the system
 * navigation bar inset (`SafeAreaView` consumes `insets.bottom`), so do NOT subtract
 * `insets.bottom` a second time.
 */
export function useAdaptiveKeyboardLift(
  keyboardInset: number,
  enabled: boolean,
): { paddingBottom: number; onContainerLayout: (e: LayoutChangeEvent) => void } {
  const { width } = useWindowDimensions();
  const baselineHeightRef = useRef(0);
  const lastWidthRef = useRef(width);
  const [layoutHeight, setLayoutHeight] = useState(0);

  if (Math.abs(lastWidthRef.current - width) > 2) {
    lastWidthRef.current = width;
    baselineHeightRef.current = 0;
  }

  const onContainerLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const nextH = Math.round(e.nativeEvent.layout.height);
      if (nextH <= 0) return;
      setLayoutHeight(nextH);
      if (keyboardInset <= 0) {
        baselineHeightRef.current = Math.max(baselineHeightRef.current, nextH);
      }
    },
    [keyboardInset],
  );

  if (Platform.OS !== 'android' || !enabled || keyboardInset <= 0) {
    return { paddingBottom: 0, onContainerLayout };
  }

  const alreadyShrunk =
    baselineHeightRef.current > 0 && layoutHeight > 0
      ? Math.max(0, baselineHeightRef.current - layoutHeight)
      : 0;

  const rawLift = Math.max(0, Math.round(keyboardInset - alreadyShrunk));
  const paddingBottom = rawLift > 0 ? rawLift + 6 : 0;

  return { paddingBottom, onContainerLayout };
}
