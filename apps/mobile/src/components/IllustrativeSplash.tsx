import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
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
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { COLORS } from '../theme';
import { LivingClover } from './LivingClover';

interface IllustrativeSplashProps {
  onFinished: () => void;
}

/**
 * Hand-crafted classroom tabletop splash screen:
 * Ornate spun-brass mechanical pocket clock + blooming 4-leaf clover +
 * creative hand-lettered DEEPCUT emblem with tilted crimson "DRAWN ONCE" wax seal.
 * Tap anywhere to skip immediately; auto-dismisses smoothly after 1.65s.
 */
export function IllustrativeSplash({ onFinished }: IllustrativeSplashProps) {
  const reducedMotion = useReducedMotion();
  const [dismissed, setDismissed] = useState(false);

  const containerOpacity = useSharedValue(1);
  const containerScale = useSharedValue(1);
  const emblemScale = useSharedValue(reducedMotion ? 1 : 0.92);
  const emblemOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const handRotation = useSharedValue(reducedMotion ? 36 : -45);
  const stampScale = useSharedValue(reducedMotion ? 1 : 1.35);
  const stampOpacity = useSharedValue(reducedMotion ? 1 : 0);

  const finishNow = () => {
    if (dismissed) return;
    setDismissed(true);
    containerOpacity.value = withTiming(0, {
      duration: 240,
      easing: Easing.bezier(0.23, 1, 0.32, 1),
    });
    containerScale.value = withTiming(0.96, {
      duration: 240,
      easing: Easing.bezier(0.23, 1, 0.32, 1),
    });
    setTimeout(onFinished, 250);
  };

  useEffect(() => {
    emblemOpacity.value = withTiming(1, { duration: 320, easing: Easing.out(Easing.cubic) });
    emblemScale.value = withSpring(1, { duration: 480, dampingRatio: 0.82 });
    handRotation.value = withDelay(
      140,
      withSpring(36, { duration: 680, dampingRatio: 0.72 }),
    );
    stampOpacity.value = withDelay(420, withTiming(1, { duration: 180 }));
    stampScale.value = withDelay(
      420,
      withSpring(1, { duration: 360, dampingRatio: 0.7 }),
    );

    const timer = setTimeout(finishNow, 1650);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rootStyle = useAnimatedStyle(() => ({
    opacity: containerOpacity.value,
    transform: [{ scale: containerScale.value }],
  }));

  const emblemStyle = useAnimatedStyle(() => ({
    opacity: emblemOpacity.value,
    transform: [{ scale: emblemScale.value }],
  }));

  const handStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${handRotation.value}deg` }],
  }));

  const stampStyle = useAnimatedStyle(() => ({
    opacity: stampOpacity.value,
    transform: [{ rotate: '-11deg' }, { scale: stampScale.value }],
  }));

  return (
    <Animated.View style={[styles.overlay, rootStyle]}>
      <Pressable style={styles.pressFill} onPress={finishNow}>
        {/* Warm parchment + desk compass background linework */}
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%" viewBox="0 0 420 840" preserveAspectRatio="xMidYMid slice">
            <Defs>
              <LinearGradient id="deskGrad" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0%" stopColor="#d8ad78" />
                <Stop offset="55%" stopColor="#c39059" />
                <Stop offset="100%" stopColor="#9c6a3a" />
              </LinearGradient>
            </Defs>
            <Rect width="420" height="840" fill="url(#deskGrad)" />
            <Circle cx={210} cy={355} r={195} fill="none" stroke="#f6efe1" strokeOpacity={0.22} strokeWidth={1.5} strokeDasharray="6 6" />
            <Circle cx={210} cy={355} r={255} fill="none" stroke="#4f2f14" strokeOpacity={0.14} strokeWidth={1.2} />
            <Line x1={26} y1={0} x2={26} y2={840} stroke="#5a3619" strokeOpacity={0.14} strokeWidth={1.5} />
            <Line x1={394} y1={0} x2={394} y2={840} stroke="#5a3619" strokeOpacity={0.14} strokeWidth={1.5} />
          </Svg>
        </View>

        {/* Centerpiece Illustrated Emblem */}
        <Animated.View style={[styles.centerpiece, emblemStyle]}>
          {/* Ornate Brass Clock Medallion + 4-Leaf Clover */}
          <View style={styles.medallion}>
            <Svg width={156} height={156} viewBox="0 0 156 156">
              <Circle cx={78} cy={78} r={70} fill="#f7f0e0" stroke={COLORS.brass} strokeWidth={7} />
              <Circle cx={78} cy={78} r={62} fill="none" stroke={COLORS.brassDark} strokeWidth={1.5} />
              <Circle cx={78} cy={78} r={53} fill="none" stroke="rgba(34,48,62,0.18)" strokeWidth={1.6} strokeDasharray="4 4" />
              <G stroke={COLORS.ink} strokeLinecap="round" opacity={0.7}>
                <Line x1={78} y1={16} x2={78} y2={26} stroke={COLORS.rarity.drawn_once} strokeWidth={3.5} />
                <Line x1={140} y1={78} x2={130} y2={78} strokeWidth={2.6} />
                <Line x1={78} y1={140} x2={78} y2={130} strokeWidth={2.6} />
                <Line x1={16} y1={78} x2={26} y2={78} strokeWidth={2.6} />
              </G>
            </Svg>

            {/* Animated Sweeping Clock Hand */}
            <Animated.View style={[styles.handLayer, handStyle]}>
              <Svg width={176} height={176} viewBox="0 0 176 176">
                <Path d="M88 98 L88 24" stroke={COLORS.ink} strokeWidth={5} strokeLinecap="round" />
                <Polygon points="88,10 80,28 96,28" fill={COLORS.rarity.drawn_once} stroke={COLORS.ink} strokeWidth={1.5} />
                <Circle cx={88} cy={88} r={9} fill={COLORS.brass} stroke={COLORS.ink} strokeWidth={2} />
              </Svg>
            </Animated.View>

            {/* Botanical 4-leaf clover nestled at bottom-right rim */}
            <View style={styles.medallionClover}>
              <LivingClover leaves={4} size={52} />
            </View>
          </View>

          {/* Creative Hand-Lettered Wordmark + Tilted Crimson Wax Stamp */}
          <View style={styles.wordmarkBlock}>
            <Animated.View style={[styles.waxStamp, stampStyle]}>
              <Text style={styles.waxStampText}>DRAWN ONCE</Text>
            </Animated.View>

            <Svg width={316} height={74} viewBox="0 0 320 74">
              {/* Warm tactile offset letter shadow */}
              <SvgText
                x="163"
                y="55"
                textAnchor="middle"
                fontSize="48"
                fontWeight="900"
                letterSpacing="3"
                fill="#5a3619"
                opacity={0.34}
              >
                DEEPCUT
              </SvgText>
              {/* Cream paper outline + deep ink fill */}
              <SvgText
                x="160"
                y="51"
                textAnchor="middle"
                fontSize="48"
                fontWeight="900"
                letterSpacing="3"
                fill="#22303e"
                stroke="#f6efe1"
                strokeWidth="3"
              >
                DEEPCUT
              </SvgText>
            </Svg>

            <View style={styles.ruleLine} />
            <Text style={styles.tagline}>Rare words beat safe ones.</Text>
          </View>
        </Animated.View>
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
  },
  pressFill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerpiece: {
    alignItems: 'center',
    gap: 18,
  },
  medallion: {
    width: 156,
    height: 156,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2c1808',
    shadowOpacity: 0.34,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  handLayer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  medallionClover: {
    position: 'absolute',
    right: -12,
    bottom: -10,
  },
  wordmarkBlock: {
    alignItems: 'center',
    position: 'relative',
    paddingTop: 12,
  },
  waxStamp: {
    position: 'absolute',
    top: -6,
    right: 6,
    backgroundColor: '#fff8ef',
    borderWidth: 2.2,
    borderColor: COLORS.rarity.drawn_once,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    zIndex: 10,
  },
  waxStampText: {
    color: COLORS.rarity.drawn_once,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  ruleLine: {
    width: 96,
    height: 2.5,
    borderRadius: 99,
    backgroundColor: '#f6efe1',
    opacity: 0.65,
    marginTop: 2,
    marginBottom: 8,
  },
  tagline: {
    color: '#2c1a0c',
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
});
