import React, { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Polygon,
  Stop,
} from 'react-native-svg';
import { COLORS } from '../theme';
import { LivingClover } from './LivingClover';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const HOME_DESK_BG = require('../../assets/desks/home_scholar_desk.jpg');

interface IllustrativeSplashProps {
  onFinished: () => void;
}

const CLOCK_TICKS = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330] as const;

/**
 * Archival Scholar Desk Splash Screen:
 * - Pre-renders `home_scholar_desk.jpg` beneath a warm study vignette so transitioning
 *   to Home has zero flash or texture pop-in.
 * - Renders all circular medallion shadows inside SVG space (never on a square View with
 *   Android `elevation`), eliminating rectangular drop-shadow artifacts across all platforms.
 * - Tap anywhere to enter immediately; auto-dismisses smoothly after 1.45s.
 */
export function IllustrativeSplash({ onFinished }: IllustrativeSplashProps) {
  const reducedMotion = useReducedMotion();
  const [dismissed, setDismissed] = useState(false);

  const containerOpacity = useSharedValue(1);
  const cardScale = useSharedValue(reducedMotion ? 1 : 0.95);
  const cardOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const handRotation = useSharedValue(reducedMotion ? 42 : -68);
  const minuteRotation = useSharedValue(reducedMotion ? -24 : -130);
  const sealScale = useSharedValue(reducedMotion ? 1 : 1.38);
  const sealOpacity = useSharedValue(reducedMotion ? 1 : 0);

  const finishNow = () => {
    if (dismissed) return;
    setDismissed(true);
    containerOpacity.value = withTiming(0, {
      duration: 240,
      easing: Easing.out(Easing.cubic),
    });
    setTimeout(onFinished, 250);
  };

  useEffect(() => {
    if (!reducedMotion) {
      cardOpacity.value = withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) });
      cardScale.value = withSpring(1, { damping: 18, stiffness: 210 });
      handRotation.value = withDelay(110, withSpring(42, { damping: 13, stiffness: 150 }));
      minuteRotation.value = withDelay(90, withSpring(-24, { damping: 16, stiffness: 140 }));
      sealOpacity.value = withDelay(340, withTiming(1, { duration: 150 }));
      sealScale.value = withDelay(340, withSpring(1, { damping: 12, stiffness: 220 }));
    }

    const timer = setTimeout(finishNow, 1450);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rootStyle = useAnimatedStyle(() => ({
    opacity: containerOpacity.value,
  }));

  const folioStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
    transform: [{ scale: cardScale.value }],
  }));

  const handStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${handRotation.value}deg` }],
  }));

  const minuteStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${minuteRotation.value}deg` }],
  }));

  const sealStyle = useAnimatedStyle(() => ({
    opacity: sealOpacity.value,
    transform: [{ rotate: '-9deg' }, { scale: sealScale.value }],
  }));

  return (
    <Animated.View style={[styles.overlay, rootStyle]}>
      <Pressable
        style={styles.pressFill}
        onPress={finishNow}
        accessibilityRole="button"
        accessibilityLabel="Enter Deepcut desk"
      >
        {/* Real painted scholar desk backdrop + warm study glaze for seamless Home handoff */}
        <Image source={HOME_DESK_BG} resizeMode="cover" style={StyleSheet.absoluteFill} />
        <View pointerEvents="none" style={styles.studyVignette} />

        {/* Archival Parchment Desk Plate */}
        <Animated.View style={[styles.folioCard, folioStyle]}>
          <View style={styles.folioInnerFrame}>
            {/* Corner brass pins */}
            <View style={[styles.cornerPin, styles.pinTL]} />
            <View style={[styles.cornerPin, styles.pinTR]} />
            <View style={[styles.cornerPin, styles.pinBL]} />
            <View style={[styles.cornerPin, styles.pinBR]} />

            {/* Circular Wax Seal Stamp */}
            <Animated.View style={[styles.waxSeal, sealStyle]}>
              <View style={styles.waxSealInner}>
                <Text style={styles.waxSealText}>DRAWN</Text>
                <Text style={styles.waxSealText}>ONCE</Text>
              </View>
            </Animated.View>

            {/* True Circular Brass Pocket Chronometer (shadow drawn inside SVG — zero square box!) */}
            <View style={styles.chronometerWrap}>
              <Svg width={156} height={156} viewBox="0 0 156 156">
                <Defs>
                  <LinearGradient id="brassRim" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0%" stopColor="#f0ca6d" />
                    <Stop offset="50%" stopColor="#d5a342" />
                    <Stop offset="100%" stopColor="#8e6419" />
                  </LinearGradient>
                  <LinearGradient id="enamelDial" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0%" stopColor="#fffbf0" />
                    <Stop offset="100%" stopColor="#efe3cc" />
                  </LinearGradient>
                </Defs>

                {/* Soft circular contact shadow inside SVG coordinate space */}
                <Circle cx={78} cy={83} r={67} fill="rgba(28, 18, 10, 0.22)" />

                {/* Crown loop at 12 o'clock */}
                <Circle
                  cx={78}
                  cy={8}
                  r={5.5}
                  fill="none"
                  stroke="#8e6419"
                  strokeWidth={2.4}
                />

                {/* Outer burnished brass bezel + enamel dial */}
                <Circle
                  cx={78}
                  cy={78}
                  r={65}
                  fill="url(#enamelDial)"
                  stroke="url(#brassRim)"
                  strokeWidth={7.5}
                />
                <Circle
                  cx={78}
                  cy={78}
                  r={58}
                  fill="none"
                  stroke="rgba(142, 100, 25, 0.45)"
                  strokeWidth={1.2}
                />
                <Circle
                  cx={78}
                  cy={78}
                  r={49}
                  fill="none"
                  stroke="rgba(34, 48, 62, 0.16)"
                  strokeWidth={1.3}
                  strokeDasharray="3 4"
                />

                {/* 12 precision engraved dial ticks */}
                {CLOCK_TICKS.map((deg) => {
                  const isCardinal = deg % 90 === 0;
                  const isTwelve = deg === 0;
                  return (
                    <G key={deg} rotation={deg} originX={78} originY={78}>
                      <Line
                        x1={78}
                        y1={isCardinal ? 22 : 24}
                        x2={78}
                        y2={isTwelve ? 33 : isCardinal ? 31 : 28.5}
                        stroke={isTwelve ? COLORS.rarity.drawn_once : COLORS.ink}
                        strokeWidth={isTwelve ? 3.2 : isCardinal ? 2.2 : 1.3}
                        strokeLinecap="round"
                        opacity={isCardinal ? 0.9 : 0.45}
                      />
                    </G>
                  );
                })}
              </Svg>

              {/* Secondary Brass Counter-Hand */}
              <Animated.View pointerEvents="none" style={[styles.handLayer, minuteStyle]}>
                <Svg width={156} height={156} viewBox="0 0 156 156">
                  <Path
                    d="M78 86 L78 39"
                    stroke={COLORS.brassDark}
                    strokeWidth={3.4}
                    strokeLinecap="round"
                  />
                </Svg>
              </Animated.View>

              {/* Primary Sweeping Crimson-Tipped Escapement Hand */}
              <Animated.View pointerEvents="none" style={[styles.handLayer, handStyle]}>
                <Svg width={156} height={156} viewBox="0 0 156 156">
                  <Path
                    d="M78 90 L78 30"
                    stroke={COLORS.ink}
                    strokeWidth={4.6}
                    strokeLinecap="round"
                  />
                  <Polygon
                    points="78,18 71.5,33 84.5,33"
                    fill={COLORS.rarity.drawn_once}
                    stroke={COLORS.ink}
                    strokeWidth={1.4}
                  />
                  <Circle
                    cx={78}
                    cy={78}
                    r={7.5}
                    fill={COLORS.brass}
                    stroke={COLORS.ink}
                    strokeWidth={2}
                  />
                  <Circle cx={78} cy={78} r={2.4} fill={COLORS.ink} />
                </Svg>
              </Animated.View>

              {/* Botanical 4-Leaf Gold Clover on Rim */}
              <View style={styles.medallionClover}>
                <LivingClover leaves={4} size={46} />
              </View>
            </View>

            {/* Crisp Tabletop Wordmark & Tagline */}
            <View style={styles.wordmarkGroup}>
              <Text style={styles.wordmark}>DEEPCUT</Text>
              <View style={styles.brassDividerRow}>
                <View style={styles.brassDividerLine} />
                <View style={styles.brassDiamond} />
                <View style={styles.brassDividerLine} />
              </View>
              <Text style={styles.tagline}>Rare words beat safe ones.</Text>
            </View>
          </View>
        </Animated.View>

        <Text style={styles.skipWhisper}>Tap anywhere to sit down</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 999,
    backgroundColor: '#241810',
  },
  pressFill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  studyVignette: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(26, 17, 11, 0.54)',
  },
  folioCard: {
    width: '100%',
    maxWidth: 332,
    backgroundColor: COLORS.boardPaper,
    borderRadius: 26,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    padding: 8,
    shadowColor: '#120a05',
    shadowOpacity: 0.42,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
    elevation: 12,
  },
  folioInnerFrame: {
    borderRadius: 19,
    borderWidth: 1.5,
    borderColor: 'rgba(142, 100, 25, 0.48)',
    backgroundColor: '#f8f2e4',
    paddingTop: 22,
    paddingBottom: 20,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 14,
    position: 'relative',
  },
  cornerPin: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.brass,
    borderWidth: 1,
    borderColor: COLORS.brassDark,
  },
  pinTL: { top: 9, left: 9 },
  pinTR: { top: 9, right: 9 },
  pinBL: { bottom: 9, left: 9 },
  pinBR: { bottom: 9, right: 9 },
  waxSeal: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#b93221',
    borderWidth: 2,
    borderColor: '#7b1d12',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  waxSealInner: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255, 236, 214, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  waxSealText: {
    color: '#fff5e8',
    fontSize: 7.5,
    fontWeight: '900',
    letterSpacing: 0.7,
    lineHeight: 9.5,
  },
  chronometerWrap: {
    width: 156,
    height: 156,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handLayer: {
    position: 'absolute',
    width: 156,
    height: 156,
    alignItems: 'center',
    justifyContent: 'center',
  },
  medallionClover: {
    position: 'absolute',
    right: -2,
    bottom: 0,
  },
  wordmarkGroup: {
    alignItems: 'center',
    gap: 6,
  },
  wordmark: {
    color: COLORS.ink,
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: 3.2,
  },
  brassDividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  brassDividerLine: {
    width: 44,
    height: 1.5,
    backgroundColor: COLORS.brass,
    opacity: 0.75,
  },
  brassDiamond: {
    width: 6,
    height: 6,
    backgroundColor: COLORS.rarity.drawn_once,
    transform: [{ rotate: '45deg' }],
  },
  tagline: {
    color: COLORS.inkSoft,
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: 0.2,
    textAlign: 'center',
  },
  skipWhisper: {
    marginTop: 16,
    color: 'rgba(246, 239, 225, 0.78)',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
});
