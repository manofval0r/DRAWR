import React, { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { WEB_ATLAS } from '../theme';
import { LetterCipherCanvas } from './web-bits/LetterCipherCanvas';

export type ObservatoryNavTab = 'home' | 'categories' | 'daily' | 'ledger' | 'locker' | 'profile';

interface ObservatoryShellProps {
  children: React.ReactNode;
  activeTab?: ObservatoryNavTab;
  showNav?: boolean;
  /** Locks the outer container to exact 100dvh with overflow hidden (for Live Circle & Solo Duel) */
  fullViewport?: boolean;
  rightMeta?: React.ReactNode;
}

export function WaywardBrandGlyph({ size = 28 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
      <Circle cx={18} cy={18} r={15.5} fill="#0f1d38" stroke={WEB_ATLAS.brass} strokeWidth={1.8} />
      <Circle cx={18} cy={18} r={11} stroke="rgba(226,180,79,0.42)" strokeWidth={1} strokeDasharray="2 3" />
      <Path d="M18 6 L20.5 16 L18 20 L15.5 16 Z" fill="#d94434" />
      <Path d="M18 30 L16 20 L18 16 L20 20 Z" fill={WEB_ATLAS.brass} />
      <Circle cx={18} cy={18} r={2.3} fill={WEB_ATLAS.inkPrimary} />
    </Svg>
  );
}

/**
 * Nocturnal Celestial Star-Atlas outer shell for Web:
 * - Zero top navbar or bottom dock chrome — each screen owns its natural navigation links.
 * - GPU-composited entrance transition (opacity + subtle 7px rise, 190ms ease-out) respecting reduced motion.
 */
export function ObservatoryShell({
  children,
  fullViewport = false,
}: ObservatoryShellProps) {
  const reducedMotion = useReducedMotion();
  const enterOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const enterY = useSharedValue(reducedMotion ? 0 : 7);

  useEffect(() => {
    if (reducedMotion) {
      enterOpacity.value = 1;
      enterY.value = 0;
      return;
    }
    const easing = Easing.bezier(0.23, 1, 0.32, 1);
    enterOpacity.value = withTiming(1, { duration: 190, easing });
    enterY.value = withTiming(0, { duration: 210, easing });
  }, [enterOpacity, enterY, reducedMotion]);

  const transitionStyle = useAnimatedStyle(() => ({
    opacity: enterOpacity.value,
    transform: [{ translateY: enterY.value }],
  }));

  return (
    <View
      style={[
        styles.root,
        fullViewport && Platform.OS === 'web' && ({ height: '100dvh', maxHeight: '100dvh', overflow: 'hidden' } as object),
      ]}
    >
      {/* Procedural 2D Canvas Letter/Cipher Matrix + Astrolabe Background */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <LetterCipherCanvas subtle={fullViewport} />
      </View>

      {/* GPU-Composited Route Transition Slot */}
      <Animated.View style={[styles.bodySlot, transitionStyle]}>
        {children}
      </Animated.View>
    </View>
  );
}

/**
 * Lightweight conditional wrapper: on web renders children inside the Nocturnal Star-Atlas
 * ObservatoryShell (no navbar); on native iOS/Android passes children through untouched.
 */
export function WebScreenFrame({
  activeTab,
  children,
}: {
  activeTab: ObservatoryNavTab;
  showNav?: boolean;
  children: React.ReactNode;
}) {
  if (Platform.OS !== 'web') return <>{children}</>;
  return <ObservatoryShell activeTab={activeTab}>{children}</ObservatoryShell>;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: WEB_ATLAS.bgDeep,
    position: 'relative',
  },
  bodySlot: {
    flex: 1,
    zIndex: 2,
    minHeight: 0,
  },
});
