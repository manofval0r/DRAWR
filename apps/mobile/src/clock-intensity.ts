import { useEffect, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import { computeClockIntensityProfile } from '@deepcut/shared';
import { hapticImpact } from './haptics';
import { playSound } from './sound';

/**
 * Shared clock-driven audio + haptic "pump-pump" engine for Solo and Circle matches.
 * Fires alternating tick/tock escapement clicks, layered lub-dub heartbeat pulses,
 * double-tap haptics in adrenaline/grace, and emits beatNonce for visual vignette sync.
 */
export function useClockIntensity(params: {
  active: boolean;
  isMyTurn: boolean;
  remainingMs: number;
  totalTurnMs: number;
  graceRemainingMs: number;
  isPaused?: boolean;
}) {
  const { active, isMyTurn, remainingMs, totalTurnMs, graceRemainingMs, isPaused = false } = params;
  const profile = computeClockIntensityProfile({
    active: active && !isPaused,
    remainingMs,
    totalTurnMs,
    graceRemainingMs,
  });

  const [beatNonce, setBeatNonce] = useState(0);
  const beatCountRef = useRef(0);
  const dubTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMyTurnRef = useRef(isMyTurn);
  isMyTurnRef.current = isMyTurn;

  useEffect(() => {
    if (profile.level === 'idle' || profile.tickIntervalMs <= 0) {
      return;
    }

    const fireBeat = () => {
      const n = beatCountRef.current++;
      const even = n % 2 === 0;

      if (profile.level === 'steady') {
        playSound(even ? 'tick' : 'tock');
        return;
      }

      if (profile.level === 'rising') {
        playSound(even ? 'tick' : 'tock');
        if (even && isMyTurnRef.current) {
          playSound('heartbeat');
          hapticImpact(Haptics.ImpactFeedbackStyle.Light);
          setBeatNonce((b) => b + 1);
        }
        return;
      }

      if (profile.level === 'adrenaline') {
        playSound(even ? 'urgentTick' : 'tock');
        if (even && isMyTurnRef.current) {
          playSound('heartbeat');
          hapticImpact(Haptics.ImpactFeedbackStyle.Medium);
          setBeatNonce((b) => b + 1);
          if (dubTimerRef.current) clearTimeout(dubTimerRef.current);
          dubTimerRef.current = setTimeout(() => {
            hapticImpact(Haptics.ImpactFeedbackStyle.Light);
          }, 135);
        }
        return;
      }

      // grace: rapid frantic escapement + heavy pulse
      playSound('urgentTick');
      if (even && isMyTurnRef.current) {
        playSound('heartbeat');
        hapticImpact(Haptics.ImpactFeedbackStyle.Heavy);
        setBeatNonce((b) => b + 1);
      }
    };

    // Fire immediately on entering rising/adrenaline/grace so escalation is felt on frame 1
    if (profile.level !== 'steady') {
      fireBeat();
    }

    const timer = setInterval(fireBeat, profile.tickIntervalMs);
    return () => {
      clearInterval(timer);
      if (dubTimerRef.current) {
        clearTimeout(dubTimerRef.current);
        dubTimerRef.current = null;
      }
    };
  }, [profile.level, profile.tickIntervalMs]);

  return {
    level: profile.level,
    beatNonce,
    vignetteColor: isMyTurn ? profile.vignetteColor : 'transparent',
    vignetteMaxOpacity: isMyTurn ? profile.vignetteMaxOpacity : 0,
  };
}
