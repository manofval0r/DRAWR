import React, { useEffect, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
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
  Text as SvgText,
} from 'react-native-svg';
import { COLORS, WEB_ATLAS } from '../theme';
import { LivingClover } from './LivingClover';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const HOME_DESK_BG = require('../../assets/desks/home_scholar_desk.jpg');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const OBSERVATORY_SPLASH_ART = require('../../assets/splash-observatory.jpg');

interface IllustrativeSplashProps {
  onFinished: () => void;
}

const CLOCK_TICKS = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330] as const;

/**
 * Wayward Archival Compass-Chronometer Splash Screen:
 * - Pre-renders `home_scholar_desk.jpg` beneath a warm study vignette for a zero-flash Home handoff.
 * - Engraved 4-point brass compass rose + 12-tick pocket chronometer (all shadows drawn in SVG space
 *   to prevent rectangular Android/Web elevation boxes).
 * - Asymmetric Emil-style motion: enters from scale(0.95) in 240ms ease-out; exits faster in 180ms.
 */
export function IllustrativeSplash({ onFinished }: IllustrativeSplashProps) {
  const reducedMotion = useReducedMotion();
  const [dismissed, setDismissed] = useState(false);

  const containerOpacity = useSharedValue(1);
  const cardScale = useSharedValue(reducedMotion ? 1 : 0.95);
  const cardOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const handRotation = useSharedValue(reducedMotion ? 38 : -64);
  const minuteRotation = useSharedValue(reducedMotion ? -32 : -136);
  const sealScale = useSharedValue(reducedMotion ? 1 : 1.24);
  const sealOpacity = useSharedValue(reducedMotion ? 1 : 0);

  const finishNow = () => {
    if (dismissed) return;
    setDismissed(true);
    containerOpacity.value = withTiming(0, {
      duration: 180,
      easing: Easing.bezier(0.23, 1, 0.32, 1),
    });
    setTimeout(onFinished, 190);
  };

  useEffect(() => {
    if (Platform.OS === 'web') {
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
          e.preventDefault();
          finishNow();
        }
      };
      if (typeof window !== 'undefined') {
        window.addEventListener('keydown', onKeyDown);
      }
      const timer = setTimeout(finishNow, 2100);
      return () => {
        clearTimeout(timer);
        if (typeof window !== 'undefined') {
          window.removeEventListener('keydown', onKeyDown);
        }
      };
    }

    if (!reducedMotion) {
      cardOpacity.value = withTiming(1, {
        duration: 240,
        easing: Easing.bezier(0.23, 1, 0.32, 1),
      });
      cardScale.value = withSpring(1, { damping: 18, stiffness: 220 });
      handRotation.value = withDelay(80, withSpring(38, { damping: 14, stiffness: 165 }));
      minuteRotation.value = withDelay(60, withSpring(-32, { damping: 16, stiffness: 150 }));
      sealOpacity.value = withDelay(220, withTiming(1, { duration: 140 }));
      sealScale.value = withDelay(220, withSpring(1, { damping: 13, stiffness: 230 }));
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

  if (Platform.OS === 'web') {
    return (
      <Animated.View style={[styles.webOverlay, rootStyle]}>
        <Pressable
          style={styles.webPressFill}
          onPress={finishNow}
          accessibilityRole="button"
          accessibilityLabel="Enter Wayward Observatory Lobby"
        >
          <Image
            source={OBSERVATORY_SPLASH_ART}
            resizeMode="contain"
            style={styles.webSplashImage}
          />
        </Pressable>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[styles.overlay, rootStyle]}>
      <Pressable
        style={styles.pressFill}
        onPress={finishNow}
        accessibilityRole="button"
        accessibilityLabel="Enter Wayward desk"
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

            {/* Circular Crimson Wax Seal Stamp */}
            <Animated.View style={[styles.waxSeal, sealStyle]}>
              <View style={styles.waxSealInner}>
                <Text style={styles.waxSealText}>DRAWN</Text>
                <Text style={styles.waxSealText}>ONCE</Text>
              </View>
            </Animated.View>

            {/* Circular Brass Compass-Chronometer (all shadows drawn in SVG — zero square box) */}
            <View style={styles.chronometerWrap}>
              <Svg width={160} height={160} viewBox="0 0 160 160">
                <Defs>
                  <LinearGradient id="waywardBrassRim" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0%" stopColor="#f2ce73" />
                    <Stop offset="50%" stopColor="#d5a342" />
                    <Stop offset="100%" stopColor="#8c6218" />
                  </LinearGradient>
                  <LinearGradient id="waywardEnamelDial" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0%" stopColor="#fffcf2" />
                    <Stop offset="100%" stopColor="#efe2ca" />
                  </LinearGradient>
                </Defs>

                {/* Soft circular contact shadow inside SVG coordinate space */}
                <Circle cx={80} cy={85} r={68} fill="rgba(26, 17, 10, 0.22)" />

                {/* Pocket-compass crown ring at 12 o'clock */}
                <Circle
                  cx={80}
                  cy={9}
                  r={5.5}
                  fill="none"
                  stroke="#8c6218"
                  strokeWidth={2.4}
                />

                {/* Outer burnished brass bezel + warm enamel dial */}
                <Circle
                  cx={80}
                  cy={80}
                  r={66}
                  fill="url(#waywardEnamelDial)"
                  stroke="url(#waywardBrassRim)"
                  strokeWidth={7.5}
                />
                <Circle
                  cx={80}
                  cy={80}
                  r={59}
                  fill="none"
                  stroke="rgba(142, 100, 25, 0.45)"
                  strokeWidth={1.2}
                />
                <Circle
                  cx={80}
                  cy={80}
                  r={46}
                  fill="none"
                  stroke="rgba(34, 48, 62, 0.14)"
                  strokeWidth={1.2}
                  strokeDasharray="3 4"
                />

                {/* Engraved 4-point Wayward compass rose watermark */}
                <Polygon
                  points="80,44 85,75 116,80 85,85 80,116 75,85 44,80 75,75"
                  fill="rgba(213, 163, 66, 0.16)"
                  stroke="rgba(142, 100, 25, 0.28)"
                  strokeWidth={1}
                />
                <Polygon
                  points="80,56 83,77 104,80 83,83 80,104 77,83 56,80 77,77"
                  fill="rgba(34, 48, 62, 0.08)"
                />

                {/* Subtle engraved cardinal compass points */}
                <SvgText
                  x={80}
                  y={36}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight="900"
                  fill={COLORS.rarity.drawn_once}
                >
                  N
                </SvgText>
                <SvgText
                  x={128}
                  y={83}
                  textAnchor="middle"
                  fontSize="7.5"
                  fontWeight="800"
                  fill={COLORS.inkSoft}
                  opacity={0.7}
                >
                  E
                </SvgText>
                <SvgText
                  x={80}
                  y={131}
                  textAnchor="middle"
                  fontSize="7.5"
                  fontWeight="800"
                  fill={COLORS.inkSoft}
                  opacity={0.7}
                >
                  S
                </SvgText>
                <SvgText
                  x={32}
                  y={83}
                  textAnchor="middle"
                  fontSize="7.5"
                  fontWeight="800"
                  fill={COLORS.inkSoft}
                  opacity={0.7}
                >
                  W
                </SvgText>

                {/* 12 precision engraved chronometer ticks */}
                {CLOCK_TICKS.map((deg) => {
                  const isCardinal = deg % 90 === 0;
                  const isTwelve = deg === 0;
                  return (
                    <G key={deg} rotation={deg} originX={80} originY={80}>
                      <Line
                        x1={80}
                        y1={isCardinal ? 19 : 21}
                        x2={80}
                        y2={isTwelve ? 26 : isCardinal ? 25 : 25.5}
                        stroke={isTwelve ? COLORS.rarity.drawn_once : COLORS.ink}
                        strokeWidth={isTwelve ? 2.8 : isCardinal ? 2 : 1.2}
                        strokeLinecap="round"
                        opacity={isCardinal ? 0.85 : 0.42}
                      />
                    </G>
                  );
                })}
              </Svg>

              {/* Secondary Brass Counter-Hand */}
              <Animated.View pointerEvents="none" style={[styles.handLayer, minuteStyle]}>
                <Svg width={160} height={160} viewBox="0 0 160 160">
                  <Path
                    d="M80 90 L80 42"
                    stroke={COLORS.brassDark}
                    strokeWidth={3.2}
                    strokeLinecap="round"
                  />
                </Svg>
              </Animated.View>

              {/* Primary Sweeping Wayward Compass-Needle Hand */}
              <Animated.View pointerEvents="none" style={[styles.handLayer, handStyle]}>
                <Svg width={160} height={160} viewBox="0 0 160 160">
                  <Path
                    d="M80 98 L80 32"
                    stroke={COLORS.ink}
                    strokeWidth={4.4}
                    strokeLinecap="round"
                  />
                  <Polygon
                    points="80,20 73.5,35 86.5,35"
                    fill={COLORS.rarity.drawn_once}
                    stroke={COLORS.ink}
                    strokeWidth={1.35}
                  />
                  <Polygon
                    points="80,104 76.5,93 83.5,93"
                    fill={COLORS.brass}
                    stroke={COLORS.ink}
                    strokeWidth={1.1}
                  />
                  <Circle
                    cx={80}
                    cy={80}
                    r={7.5}
                    fill={COLORS.brass}
                    stroke={COLORS.ink}
                    strokeWidth={2}
                  />
                  <Circle cx={80} cy={80} r={2.3} fill={COLORS.ink} />
                </Svg>
              </Animated.View>

              {/* Botanical 4-Leaf Gold Clover on Rim */}
              <View style={styles.medallionClover}>
                <LivingClover leaves={4} size={46} />
              </View>
            </View>

            {/* Crisp Tabletop Wordmark & Tagline */}
            <View style={styles.wordmarkGroup}>
              <Text style={styles.wordmark}>WAYWARD</Text>
              <View style={styles.brassDividerRow}>
                <View style={styles.brassDividerLine} />
                <View style={styles.brassDiamond} />
                <View style={styles.brassDividerLine} />
              </View>
              <Text style={styles.tagline}>Off the beaten path. Beat the clock.</Text>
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
  webOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 999,
    backgroundColor: WEB_ATLAS.bgDeep,
  },
  webPressFill: {
    flex: 1,
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  webSplashImage: {
    width: '100%',
    height: '100%',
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
    width: 160,
    height: 160,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handLayer: {
    position: 'absolute',
    width: 160,
    height: 160,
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
    fontSize: 33,
    fontWeight: '900',
    letterSpacing: 3.4,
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
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.15,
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
