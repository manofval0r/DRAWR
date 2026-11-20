import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path, Polygon } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { COLORS } from '../theme';

interface MechanicalClockProps {
  /** Target angle in degrees (0 = 12 o'clock) pointing at active player */
  targetAngleDeg: number;
  /** Remaining turn seconds to display */
  remainingSeconds: number;
  /** Progress 0..1 of remaining turn time */
  progress: number;
  /** Has Top 40% +2.5s bonus active */
  hasBonusTime?: boolean;
  /** Incremented whenever a player times out or loses, triggering wild dual-hand spin */
  timeoutTrigger: number;
  /** Diameter of the brass clock face */
  size?: number;
}

/**
 * Immersive mechanical brass clock with oversized hands that extend beyond
 * the dial right toward the player nameplates. On timeout/loss, both hands
 * whip wild out of control and snap together pointing straight at the player.
 */
export function MechanicalClock({
  targetAngleDeg,
  remainingSeconds,
  progress,
  hasBonusTime = false,
  timeoutTrigger,
  size = 136,
}: MechanicalClockProps) {
  const longHandDeg = useSharedValue(targetAngleDeg);
  const shortHandDeg = useSharedValue(targetAngleDeg + 55);
  const clockShake = useSharedValue(0);

  useEffect(() => {
    longHandDeg.value = withSpring(targetAngleDeg, {
      duration: 520,
      dampingRatio: 0.78,
    });
    shortHandDeg.value = withTiming(targetAngleDeg + (1 - progress) * 280, {
      duration: 240,
      easing: Easing.out(Easing.cubic),
    });
  }, [targetAngleDeg, progress, longHandDeg, shortHandDeg]);

  // Dramatic wild-spin when someone times out or gets eliminated
  useEffect(() => {
    if (timeoutTrigger <= 0) return;

    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);

    clockShake.value = withSequence(
      withTiming(-6, { duration: 60 }),
      withTiming(6, { duration: 60 }),
      withTiming(-4, { duration: 60 }),
      withTiming(4, { duration: 60 }),
      withTiming(0, { duration: 60 }),
    );

    // Both oversized hands spin wild in opposite directions, then lock together pointing at the player!
    longHandDeg.value = withTiming(targetAngleDeg + 1080, {
      duration: 860,
      easing: Easing.out(Easing.exp),
    });
    shortHandDeg.value = withTiming(targetAngleDeg - 720, {
      duration: 860,
      easing: Easing.out(Easing.exp),
    });
  }, [timeoutTrigger, targetAngleDeg, longHandDeg, shortHandDeg, clockShake]);

  const longHandStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${longHandDeg.value}deg` }],
  }));

  const shortHandStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${shortHandDeg.value}deg` }],
  }));

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${clockShake.value}deg` }],
  }));

  const danger = remainingSeconds <= 3;
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - Math.max(0, Math.min(1, progress)));

  // Hands canvas extends 44px past the dial on every side for huge visual coverage
  const handCanvasSize = size + 84;

  return (
    <Animated.View style={[styles.container, { width: size, height: size }, shakeStyle]}>
      {/* Brass & Enamel Dial */}
      <View style={[styles.dial, { width: size, height: size, borderRadius: size / 2 }]}>
        <Svg width={size} height={size} viewBox="0 0 156 156">
          <Circle cx={78} cy={78} r={54} fill="none" stroke="rgba(142,100,25,0.22)" strokeWidth={2} strokeDasharray="4 4" />
          <Circle cx={78} cy={78} r={radius} fill="none" stroke="rgba(34,48,62,0.12)" strokeWidth={6} />
          <Circle
            cx={78}
            cy={78}
            r={radius}
            fill="none"
            stroke={danger ? COLORS.rarity.drawn_once : COLORS.brass}
            strokeWidth={6}
            strokeLinecap="round"
            strokeDasharray={`${circumference}`}
            strokeDashoffset={dashOffset}
            rotation={-90}
            origin="78, 78"
          />
          <G stroke={COLORS.ink} strokeLinecap="round" opacity={0.65}>
            <Line x1={78} y1={14} x2={78} y2={24} strokeWidth={2.8} />
            <Line x1={142} y1={78} x2={132} y2={78} strokeWidth={2.8} />
            <Line x1={78} y1={142} x2={78} y2={132} strokeWidth={2.8} />
            <Line x1={14} y1={78} x2={24} y2={78} strokeWidth={2.8} />
          </G>
        </Svg>
      </View>

      {/* Oversized Short Brass Timer Hand */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.handOverlay,
          { width: handCanvasSize, height: handCanvasSize },
          shortHandStyle,
        ]}
      >
        <Svg width={handCanvasSize} height={handCanvasSize} viewBox="0 0 240 240">
          <Path d="M120 132 L120 42" stroke="#a67218" strokeWidth={5.5} strokeLinecap="round" />
          <Polygon points="120,28 113,46 127,46" fill={COLORS.brass} stroke={COLORS.ink} strokeWidth={1.4} />
        </Svg>
      </Animated.View>

      {/* Oversized Long Pointer Hand extending right toward the player seat */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.handOverlay,
          { width: handCanvasSize, height: handCanvasSize },
          longHandStyle,
        ]}
      >
        <Svg width={handCanvasSize} height={handCanvasSize} viewBox="0 0 240 240">
          <Path d="M120 136 L120 16" stroke={COLORS.ink} strokeWidth={5.5} strokeLinecap="round" />
          <Polygon
            points="120,2 110,24 130,24"
            fill={COLORS.rarity.drawn_once}
            stroke={COLORS.ink}
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <Circle cx={120} cy={120} r={10} fill={COLORS.brass} stroke={COLORS.ink} strokeWidth={2.2} />
          <Circle cx={120} cy={120} r={3.5} fill={COLORS.ink} />
        </Svg>
      </Animated.View>

      {/* Live Countdown Pill */}
      <View style={[styles.timerPill, danger && styles.timerPillDanger]}>
        <Text style={styles.timerText}>
          {remainingSeconds.toFixed(1)}s{hasBonusTime ? ' (+2.5)' : ''}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  dial: {
    backgroundColor: '#f7f0e0',
    borderWidth: 5,
    borderColor: COLORS.brass,
    shadowColor: '#22303e',
    shadowOpacity: 0.28,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerPill: {
    position: 'absolute',
    bottom: -14,
    backgroundColor: COLORS.ink,
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderRadius: 99,
    borderWidth: 2,
    borderColor: COLORS.boardPaper,
  },
  timerPillDanger: {
    backgroundColor: COLORS.rarity.drawn_once,
  },
  timerText: {
    color: '#f8f2e4',
    fontSize: 11,
    fontWeight: '800',
  },
});
