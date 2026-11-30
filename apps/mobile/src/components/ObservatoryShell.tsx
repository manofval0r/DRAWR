import React, { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { COLORS, WEB_ATLAS } from '../theme';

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
        !fullViewport && styles.rootPaper,
        fullViewport && Platform.OS === 'web' && ({ height: '100dvh', maxHeight: '100dvh', overflow: 'hidden' } as object),
      ]}
    >
      {/* Dual-Atmosphere Background: Midnight Star-Atlas for Playing Arenas, Warm Study-Desk Parchment for Lobby/Sub-pages */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {fullViewport ? (
          <Svg width="100%" height="100%" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
            <Defs>
              <LinearGradient id="obsBg" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor="#070d1a" />
                <Stop offset="55%" stopColor="#0e192f" />
                <Stop offset="100%" stopColor="#162644" />
              </LinearGradient>
              <RadialGradient id="obsZenith" cx="50%" cy="14%" r="60%">
                <Stop offset="0%" stopColor="#284a82" stopOpacity={0.34} />
                <Stop offset="100%" stopColor="#070d1a" stopOpacity={0} />
              </RadialGradient>
              <RadialGradient id="obsBrassGlow" cx="86%" cy="88%" r="48%">
                <Stop offset="0%" stopColor="#e2b44f" stopOpacity={0.09} />
                <Stop offset="100%" stopColor="#070d1a" stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Rect x={0} y={0} width={1440} height={900} fill="url(#obsBg)" />
            <Rect x={0} y={0} width={1440} height={900} fill="url(#obsZenith)" />
            <Rect x={0} y={0} width={1440} height={900} fill="url(#obsBrassGlow)" />
            <Circle cx={720} cy={450} r={390} stroke="rgba(226,180,79,0.14)" strokeWidth={1} strokeDasharray="4 8" fill="none" />
            <Circle cx={720} cy={450} r={545} stroke="rgba(226,180,79,0.09)" strokeWidth={1} fill="none" />
            <Path
              d="M110 175 L205 122 L292 164 L350 94 L424 140 M205 122 L245 236 L158 282"
              stroke="rgba(226,180,79,0.22)"
              strokeWidth={0.85}
              fill="none"
            />
            <Path
              d="M1040 132 L1142 94 L1232 148 L1322 108 M1142 94 L1176 216 L1278 260"
              stroke="rgba(226,180,79,0.22)"
              strokeWidth={0.85}
              fill="none"
            />
            <Path
              d="M90 662 L195 620 L272 714 L366 690 M1076 680 L1172 634 L1286 710 L1362 648"
              stroke="rgba(226,180,79,0.18)"
              strokeWidth={0.85}
              fill="none"
            />
            <Circle cx={205} cy={122} r={1.8} fill="#f4d37e" opacity={0.75} />
            <Circle cx={350} cy={94} r={1.4} fill="#f5f0e4" opacity={0.65} />
            <Circle cx={1142} cy={94} r={1.9} fill="#f4d37e" opacity={0.75} />
            <Circle cx={1232} cy={148} r={1.3} fill="#f5f0e4" opacity={0.6} />
            <Circle cx={195} cy={620} r={1.6} fill="#f4d37e" opacity={0.65} />
            <Circle cx={1172} cy={634} r={1.6} fill="#f4d37e" opacity={0.65} />
            <Circle cx={640} cy={140} r={1.2} fill="#f5f0e4" opacity={0.45} />
            <Circle cx={880} cy={760} r={1.2} fill="#f5f0e4" opacity={0.45} />
          </Svg>
        ) : (
          <Svg width="100%" height="100%" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
            <Defs>
              <LinearGradient id="paperBg" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor={COLORS.boardPaper} />
                <Stop offset="62%" stopColor="#f2e8d6" />
                <Stop offset="100%" stopColor={COLORS.boardWarm} />
              </LinearGradient>
              <RadialGradient id="paperWarmGlow" cx="50%" cy="10%" r="65%">
                <Stop offset="0%" stopColor="#fffaf0" stopOpacity={0.7} />
                <Stop offset="100%" stopColor={COLORS.boardPaper} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Rect x={0} y={0} width={1440} height={900} fill="url(#paperBg)" />
            <Rect x={0} y={0} width={1440} height={900} fill="url(#paperWarmGlow)" />
            {/* Subtle sepia/navy drafting compass rings echoing the Star-Atlas arena */}
            <Circle cx={720} cy={440} r={410} stroke="rgba(18, 28, 42, 0.055)" strokeWidth={1} strokeDasharray="5 9" fill="none" />
            <Circle cx={720} cy={440} r={575} stroke="rgba(142, 100, 25, 0.08)" strokeWidth={1} fill="none" />
          </Svg>
        )}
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
  rootPaper: {
    backgroundColor: COLORS.boardPaper,
  },
  bodySlot: {
    flex: 1,
    zIndex: 2,
    minHeight: 0,
  },
});
