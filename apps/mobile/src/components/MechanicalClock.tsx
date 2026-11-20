import React, { useEffect, useRef } from 'react';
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
import {
  computeClockSweepAngle,
  type ClockUrgencyPhase,
} from '@deepcut/shared';
import { COLORS } from '../theme';

interface MechanicalClockProps {
  /** Target angle in degrees (0 = 12 o'clock) pointing at active player */
  targetAngleDeg: number;
  /** Remaining main turn milliseconds */
  remainingMs: number;
  /** Total main turn milliseconds (e.g. 20s, 25s, 30s) */
  totalTurnMs: number;
  /** Remaining grace period ms once short hand completes 360 deg */
  graceRemainingMs: number;
  /** Total grace duration ms */
  totalGraceMs: number;
  /** Current urgency phase: calm | warning | urgent | grace | expired */
  phase: ClockUrgencyPhase;
  /** Has Top 40% bonus active */
  hasBonusTime?: boolean;
  /** Incremented ONLY when grace expires or player loses a leaf -> dramatic dual-hand spin */
  lossTrigger: number;
  /** True while lobby is waiting for host to press Start */
  isWaiting?: boolean;
  /** Diameter of brass clock face */
  size?: number;
  /** Optional Desk Locker clock face overrides */
  dialBg?: string;
  rimColor?: string;
  tickColor?: string;
}

/**
 * Immersive mechanical brass clock:
 * - Long oversized pointer hand extends right toward the active player's seat.
 * - Short brass timer hand sweeps a complete 0 -> 360° circle for the turn duration.
 * - Escalates clearly through calm -> warning (amber) -> urgent (3..2..1 pulse + haptics)
 *   -> explicit GRACE last-chance window -> ONLY THEN wild spin & dual-hand lock on loss!
 */
export function MechanicalClock({
  targetAngleDeg,
  remainingMs,
  totalTurnMs,
  graceRemainingMs,
  totalGraceMs,
  phase,
  hasBonusTime = false,
  lossTrigger,
  isWaiting = false,
  size = 148,
  dialBg = '#f8f1e2',
  rimColor = COLORS.brass,
  tickColor = COLORS.ink,
}: MechanicalClockProps) {
  const longHandDeg = useSharedValue(targetAngleDeg);
  const shortHandDeg = useSharedValue(0);
  const clockShake = useSharedValue(0);
  const dialPulse = useSharedValue(1);
  const lastUrgentSecRef = useRef<number | null>(null);
  const lastPhaseRef = useRef<ClockUrgencyPhase>('calm');

  // Long hand points straight at active player with crisp spring detent
  useEffect(() => {
    longHandDeg.value = withSpring(targetAngleDeg, {
      duration: 500,
      dampingRatio: 0.78,
    });
  }, [targetAngleDeg, longHandDeg]);

  // Short hand sweeps an exact full 0 -> 360° circle over totalTurnMs
  useEffect(() => {
    if (isWaiting || phase === 'expired') return;
    const sweepDeg = computeClockSweepAngle(remainingMs, totalTurnMs);
    shortHandDeg.value = withTiming(sweepDeg, {
      duration: 110,
      easing: Easing.linear,
    });
  }, [remainingMs, totalTurnMs, isWaiting, phase, shortHandDeg]);

  // Clear tactile warning cues BEFORE time expires (warning -> 3..2..1 urgent -> grace)
  useEffect(() => {
    if (isWaiting) return;

    if (phase === 'warning' && lastPhaseRef.current === 'calm') {
      void Haptics.selectionAsync();
    }

    if (phase === 'urgent') {
      const sec = Math.ceil(remainingMs / 1000);
      if (sec !== lastUrgentSecRef.current && sec > 0) {
        lastUrgentSecRef.current = sec;
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        dialPulse.value = withSequence(
          withTiming(1.04, { duration: 90 }),
          withTiming(1, { duration: 160 }),
        );
      }
    } else {
      lastUrgentSecRef.current = null;
    }

    if (phase === 'grace' && lastPhaseRef.current !== 'grace') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      dialPulse.value = withSequence(
        withTiming(1.06, { duration: 110 }),
        withTiming(1, { duration: 180 }),
      );
    }

    lastPhaseRef.current = phase;
  }, [phase, remainingMs, isWaiting, dialPulse]);

  // Dramatic wild-spin ONLY after grace expires or invalid answer loses a leaf
  useEffect(() => {
    if (lossTrigger <= 0) return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);

    clockShake.value = withSequence(
      withTiming(-6, { duration: 60 }),
      withTiming(6, { duration: 60 }),
      withTiming(-4, { duration: 60 }),
      withTiming(4, { duration: 60 }),
      withTiming(0, { duration: 60 }),
    );

    // Both oversized hands spin out of control across the crew, then lock together pointing at the player!
    longHandDeg.value = withTiming(targetAngleDeg + 1080, {
      duration: 840,
      easing: Easing.out(Easing.exp),
    });
    shortHandDeg.value = withTiming(targetAngleDeg - 720, {
      duration: 840,
      easing: Easing.out(Easing.exp),
    });
  }, [lossTrigger, targetAngleDeg, longHandDeg, shortHandDeg, clockShake]);

  const longHandStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${longHandDeg.value}deg` }],
  }));

  const shortHandStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${shortHandDeg.value}deg` }],
  }));

  const containerAnimStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${clockShake.value}deg` }, { scale: dialPulse.value }],
  }));

  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const arcFraction =
    phase === 'grace'
      ? totalGraceMs > 0
        ? graceRemainingMs / totalGraceMs
        : 0
      : totalTurnMs > 0
        ? remainingMs / totalTurnMs
        : 0;
  const dashOffset = circumference * (1 - Math.max(0, Math.min(1, arcFraction)));

  const ringColor =
    phase === 'grace' || phase === 'expired'
      ? '#c53a27'
      : phase === 'urgent'
        ? '#d9482c'
        : phase === 'warning'
          ? '#d98a1c'
          : rimColor;

  const borderColor =
    phase === 'grace' || phase === 'urgent' ? COLORS.rarity.drawn_once : rimColor;

  // Oversized hands extend well past the brass dial for full-table reach!
  const handCanvasSize = size + 100;

  const pillText = isWaiting
    ? 'WAITING'
    : phase === 'grace'
      ? `GRACE ${(graceRemainingMs / 1000).toFixed(1)}s`
      : phase === 'expired'
        ? 'TIME UP!'
        : `${Math.ceil(remainingMs / 1000)}s${hasBonusTime ? ' +3' : ''}`;

  return (
    <Animated.View style={[styles.container, { width: size, height: size }, containerAnimStyle]}>
      {/* Spun-brass & enamel mechanical dial */}
      <View
        style={[
          styles.dial,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderColor,
            backgroundColor: dialBg,
          },
        ]}
      >
        <Svg width={size} height={size} viewBox="0 0 156 156">
          <Circle
            cx={78}
            cy={78}
            r={53}
            fill="none"
            stroke="rgba(142,100,25,0.2)"
            strokeWidth={2}
            strokeDasharray="4 4"
          />
          <Circle cx={78} cy={78} r={radius} fill="none" stroke="rgba(34,48,62,0.12)" strokeWidth={7} />
          <Circle
            cx={78}
            cy={78}
            r={radius}
            fill="none"
            stroke={ringColor}
            strokeWidth={7}
            strokeLinecap="round"
            strokeDasharray={`${circumference}`}
            strokeDashoffset={isWaiting ? 0 : dashOffset}
            rotation={-90}
            origin="78, 78"
          />
          {/* 12 classic ticks (12 o'clock bold finish marker for full 360 sweep) */}
          <G stroke={tickColor} strokeLinecap="round" opacity={0.75}>
            <Line x1={78} y1={11} x2={78} y2={24} stroke={COLORS.rarity.drawn_once} strokeWidth={3.4} />
            <Line x1={142} y1={78} x2={132} y2={78} strokeWidth={2.6} />
            <Line x1={78} y1={142} x2={78} y2={132} strokeWidth={2.6} />
            <Line x1={14} y1={78} x2={24} y2={78} strokeWidth={2.6} />
          </G>
        </Svg>
      </View>

      {/* Shorter Brass Timer Hand (completes full 0 -> 360° circle for turn time) */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.handOverlay,
          { width: handCanvasSize, height: handCanvasSize },
          shortHandStyle,
        ]}
      >
        <Svg width={handCanvasSize} height={handCanvasSize} viewBox="0 0 260 260">
          <Path
            d="M130 144 L130 50"
            stroke={phase === 'grace' || phase === 'urgent' ? '#c53a27' : '#a67218'}
            strokeWidth={6}
            strokeLinecap="round"
          />
          <Polygon
            points="130,36 122,55 138,55"
            fill={phase === 'grace' ? '#c53a27' : COLORS.brass}
            stroke={COLORS.ink}
            strokeWidth={1.5}
          />
        </Svg>
      </Animated.View>

      {/* Oversized Long Pointer Hand pointing directly at active crew member */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.handOverlay,
          { width: handCanvasSize, height: handCanvasSize },
          longHandStyle,
        ]}
      >
        <Svg width={handCanvasSize} height={handCanvasSize} viewBox="0 0 260 260">
          <Path d="M130 148 L130 18" stroke={COLORS.ink} strokeWidth={5.5} strokeLinecap="round" />
          <Polygon
            points="130,2 119,26 141,26"
            fill={COLORS.rarity.drawn_once}
            stroke={COLORS.ink}
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <Circle cx={130} cy={130} r={11} fill={COLORS.brass} stroke={COLORS.ink} strokeWidth={2.4} />
          <Circle cx={130} cy={130} r={4} fill={COLORS.ink} />
        </Svg>
      </Animated.View>

      {/* Live Status / Countdown / Grace Pill */}
      <View
        style={[
          styles.timerPill,
          phase === 'warning' && styles.pillWarn,
          (phase === 'urgent' || phase === 'grace' || phase === 'expired') && styles.pillDanger,
        ]}
      >
        <Text style={styles.timerText}>{pillText}</Text>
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
    backgroundColor: '#f8f1e2',
    borderWidth: 5.5,
    shadowColor: '#22303e',
    shadowOpacity: 0.28,
    shadowRadius: 14,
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
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 99,
    borderWidth: 2,
    borderColor: COLORS.boardPaper,
  },
  pillWarn: {
    backgroundColor: '#b97510',
  },
  pillDanger: {
    backgroundColor: COLORS.rarity.drawn_once,
  },
  timerText: {
    color: '#fffdf7',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
});
