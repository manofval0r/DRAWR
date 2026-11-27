import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Line, Path, Polygon } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import {
  computeClockSweepAngle,
  type ClockUrgencyPhase,
  type RarityTier,
} from '@deepcut/shared';
import { COLORS } from '../theme';

export interface ClockRarityStamp {
  id: string;
  tier: Exclude<RarityTier, 'common'>;
  word: string;
  points: number;
  subtitle?: string;
}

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
  /** Distinct non-common rarity stamp anchored right over the brass clock face */
  rarityStamp?: ClockRarityStamp | null;
  /** Incremented on each heartbeat pulse from useClockIntensity to sync dial throb & micro-tremor */
  beatNonce?: number;
}

function StampTierEmblem({ tier, size }: { tier: ClockRarityStamp['tier']; size: number }) {
  if (tier === 'clever') {
    return (
      <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
        <Path
          d="M10 1.5L12.1 7.9L18.5 10L12.1 12.1L10 18.5L7.9 12.1L1.5 10L7.9 7.9L10 1.5Z"
          fill="#1b5e3a"
        />
      </Svg>
    );
  }
  if (tier === 'obscure') {
    return (
      <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
        <Polygon points="10,2 17,10 10,18 3,10" stroke="#1e3a6e" strokeWidth={1.8} fill="#dbe7fb" />
        <Circle cx={10} cy={10} r={2.4} fill="#1e3a6e" />
      </Svg>
    );
  }
  if (tier === 'phantom') {
    return (
      <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
        <Ellipse
          cx={10}
          cy={10}
          rx={7.5}
          ry={3.4}
          transform="rotate(-24 10 10)"
          stroke="#d8b4fe"
          strokeWidth={1.6}
        />
        <Circle cx={10} cy={10} r={2.6} fill="#e9d5ff" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Circle cx={10} cy={10} r={7.2} stroke="#b82e1e" strokeWidth={1.8} strokeDasharray="3 2" fill="#fee8dc" />
      <Circle cx={10} cy={10} r={3.1} fill="#b82e1e" />
    </Svg>
  );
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
  rarityStamp = null,
  beatNonce = 0,
}: MechanicalClockProps) {
  const reduceMotion = useReducedMotion();
  const longHandDeg = useSharedValue(targetAngleDeg);
  const shortHandDeg = useSharedValue(0);
  const clockShake = useSharedValue(0);
  const dialPulse = useSharedValue(1);
  const stampOpacity = useSharedValue(0);
  const stampScale = useSharedValue(0.92);
  const lastUrgentSecRef = useRef<number | null>(null);
  const lastPhaseRef = useRef<ClockUrgencyPhase>('calm');

  useEffect(() => {
    if (!rarityStamp) {
      stampOpacity.value = 0;
      stampScale.value = 0.92;
      return;
    }
    if (reduceMotion) {
      stampOpacity.value = 1;
      stampScale.value = 1;
      return;
    }
    stampOpacity.value = 0;
    stampScale.value = 0.92;
    stampOpacity.value = withTiming(1, { duration: 160, easing: Easing.out(Easing.cubic) });
    stampScale.value = withTiming(1, { duration: 190, easing: Easing.out(Easing.cubic) });
  }, [rarityStamp?.id, reduceMotion, stampOpacity, stampScale]);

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

  // Sync dial throb & micro-tremor to heartbeat beats (respects reduceMotion)
  useEffect(() => {
    if (isWaiting || beatNonce <= 0 || reduceMotion) return;
    if (phase === 'urgent' || phase === 'grace') {
      dialPulse.value = withSequence(
        withTiming(1.06, { duration: 85 }),
        withTiming(1, { duration: 150 }),
      );
      clockShake.value = withSequence(
        withTiming(-1.8, { duration: 45 }),
        withTiming(1.8, { duration: 45 }),
        withTiming(0, { duration: 50 }),
      );
    } else if (phase === 'warning') {
      dialPulse.value = withSequence(
        withTiming(1.028, { duration: 95 }),
        withTiming(1, { duration: 180 }),
      );
    }
  }, [beatNonce, clockShake, dialPulse, isWaiting, phase, reduceMotion]);

  // Clear tactile warning cues BEFORE time expires (only fires haptics when external beatNonce is unused)
  useEffect(() => {
    if (isWaiting) return;

    if (phase === 'warning' && lastPhaseRef.current === 'calm' && beatNonce === 0) {
      void Haptics.selectionAsync();
    }

    if (phase === 'urgent') {
      const sec = Math.ceil(remainingMs / 1000);
      if (sec !== lastUrgentSecRef.current && sec > 0) {
        lastUrgentSecRef.current = sec;
        if (beatNonce === 0) {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        }
        if (!reduceMotion && beatNonce === 0) {
          dialPulse.value = withSequence(
            withTiming(1.04, { duration: 90 }),
            withTiming(1, { duration: 160 }),
          );
        }
      }
    } else {
      lastUrgentSecRef.current = null;
    }

    if (phase === 'grace' && lastPhaseRef.current !== 'grace') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      if (!reduceMotion) {
        dialPulse.value = withSequence(
          withTiming(1.07, { duration: 100 }),
          withTiming(1, { duration: 160 }),
        );
      }
    }

    lastPhaseRef.current = phase;
  }, [phase, remainingMs, isWaiting, dialPulse, beatNonce, reduceMotion]);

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

  const stampAnimStyle = useAnimatedStyle(() => ({
    opacity: stampOpacity.value,
    transform: [{ scale: stampScale.value }],
  }));

  const compactStamp = size < 112;
  const stampTilt =
    rarityStamp?.tier === 'clever'
      ? '-3deg'
      : rarityStamp?.tier === 'obscure'
        ? '-5deg'
        : rarityStamp?.tier === 'phantom'
          ? '4deg'
          : '-8deg';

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
      ? `LAST SEC ${(graceRemainingMs / 1000).toFixed(1)}s`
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
            originX={78}
            originY={78}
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

      {/* Bespoke On-Clock Rarity Stamp (anchored on upper rim so hands stay visible and words never clip) */}
      {rarityStamp && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.stampOverlay,
            { maxWidth: Math.max(176, size + 56) },
            stampAnimStyle,
          ]}
        >
          <View
            style={[
              styles.stampPlateBase,
              compactStamp && styles.stampPlateCompact,
              rarityStamp.tier === 'clever' && styles.stampCleverOuter,
              rarityStamp.tier === 'obscure' && styles.stampObscureOuter,
              rarityStamp.tier === 'phantom' && styles.stampPhantomOuter,
              rarityStamp.tier === 'drawn_once' && styles.stampDrawnOnceOuter,
              { transform: [{ rotate: stampTilt }] },
            ]}
          >
            <View
              style={[
                styles.stampInnerRule,
                compactStamp && styles.stampInnerCompact,
                rarityStamp.tier === 'clever' && styles.stampCleverInner,
                rarityStamp.tier === 'obscure' && styles.stampObscureInner,
                rarityStamp.tier === 'phantom' && styles.stampPhantomInner,
                rarityStamp.tier === 'drawn_once' && styles.stampDrawnOnceInner,
              ]}
            >
              <View style={styles.stampTierRow}>
                <StampTierEmblem tier={rarityStamp.tier} size={compactStamp ? 11 : 13} />
                <Text
                  style={[
                    styles.stampTierText,
                    compactStamp && styles.stampTierTextCompact,
                    rarityStamp.tier === 'clever' && styles.stampCleverLabel,
                    rarityStamp.tier === 'obscure' && styles.stampObscureLabel,
                    rarityStamp.tier === 'phantom' && styles.stampPhantomLabel,
                    rarityStamp.tier === 'drawn_once' && styles.stampDrawnOnceLabel,
                  ]}
                  maxFontSizeMultiplier={1.08}
                  numberOfLines={1}
                >
                  {rarityStamp.tier === 'drawn_once'
                    ? 'DRAWN ONCE'
                    : rarityStamp.tier.toUpperCase()}{' '}
                  · +{rarityStamp.points}
                </Text>
              </View>
              <Text
                style={[
                  styles.stampWordText,
                  compactStamp && styles.stampWordTextCompact,
                  rarityStamp.tier === 'clever' && styles.stampCleverWord,
                  rarityStamp.tier === 'obscure' && styles.stampObscureWord,
                  rarityStamp.tier === 'phantom' && styles.stampPhantomWord,
                  rarityStamp.tier === 'drawn_once' && styles.stampDrawnOnceWord,
                ]}
                maxFontSizeMultiplier={1.08}
                numberOfLines={1}
              >
                {rarityStamp.word}
              </Text>
              {rarityStamp.subtitle ? (
                <Text
                  style={[
                    styles.stampSubText,
                    rarityStamp.tier === 'phantom' && styles.stampPhantomSub,
                  ]}
                  maxFontSizeMultiplier={1.05}
                  numberOfLines={1}
                >
                  {rarityStamp.subtitle}
                </Text>
              ) : null}
            </View>
          </View>
        </Animated.View>
      )}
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
  stampOverlay: {
    position: 'absolute',
    top: -16,
    zIndex: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stampPlateBase: {
    padding: 2.5,
    shadowColor: '#160d06',
    shadowOpacity: 0.28,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 7,
  },
  stampPlateCompact: {
    padding: 2,
  },
  stampInnerRule: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    alignItems: 'center',
    gap: 1.5,
  },
  stampInnerCompact: {
    paddingHorizontal: 7,
    paddingVertical: 3.5,
  },
  stampTierRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  stampTierText: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  stampTierTextCompact: {
    fontSize: 8.2,
    letterSpacing: 0.6,
  },
  stampWordText: {
    fontSize: 12.5,
    fontWeight: '900',
  },
  stampWordTextCompact: {
    fontSize: 10.5,
  },
  stampSubText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#6b3e24',
  },
  // 1. CLEVER: Emerald Chalk Ribbon Tag
  stampCleverOuter: {
    backgroundColor: '#eef8f1',
    borderWidth: 2,
    borderColor: '#1b5e3a',
    borderRadius: 10,
  },
  stampCleverInner: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#6bb589',
    borderRadius: 7,
  },
  stampCleverLabel: {
    color: '#1b5e3a',
  },
  stampCleverWord: {
    color: '#143d26',
  },
  // 2. OBSCURE: Indigo Archival Ex-Libris Ticket
  stampObscureOuter: {
    backgroundColor: '#edf3fc',
    borderWidth: 2,
    borderColor: '#1e3a6e',
    borderRadius: 6,
  },
  stampObscureInner: {
    borderWidth: 1,
    borderColor: '#7e9fd6',
    borderRadius: 3.5,
  },
  stampObscureLabel: {
    color: '#1e3a6e',
  },
  stampObscureWord: {
    color: '#13264a',
  },
  // 3. PHANTOM: Obsidian Amethyst Luminous Crest
  stampPhantomOuter: {
    backgroundColor: '#1d1132',
    borderWidth: 2,
    borderColor: '#b774fc',
    borderRadius: 14,
    shadowColor: '#6d28d9',
    shadowOpacity: 0.42,
  },
  stampPhantomInner: {
    borderWidth: 1,
    borderColor: '#d8b4fe',
    borderRadius: 11,
  },
  stampPhantomLabel: {
    color: '#e9d5ff',
  },
  stampPhantomWord: {
    color: '#fdf4ff',
  },
  stampPhantomSub: {
    color: '#d8b4fe',
  },
  // 4. DRAWN ONCE: Classic Deepcut Crimson Wax & Ink Stamp
  stampDrawnOnceOuter: {
    backgroundColor: '#fff8ec',
    borderWidth: 2.5,
    borderColor: '#b82e1e',
    borderRadius: 8,
  },
  stampDrawnOnceInner: {
    borderWidth: 1.2,
    borderColor: '#d96254',
    borderRadius: 5,
  },
  stampDrawnOnceLabel: {
    color: '#b82e1e',
  },
  stampDrawnOnceWord: {
    color: '#4c140e',
  },
});
