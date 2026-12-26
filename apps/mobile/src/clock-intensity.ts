import { useEffect, useRef, useState } from 'react';
import { computeClockIntensityProfile } from '@deepcut/shared';
import { haptic } from './haptics';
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
  const isMyTurnRef = useRef(isMyTurn);
  isMyTurnRef.current = isMyTurn;
  const leftRef = useRef(remainingMs);
  leftRef.current = remainingMs;

  useEffect(() => {
    if (profile.level === 'idle' || profile.tickIntervalMs <= 0) {
      return;
    }

    /* Felt only in the last ten seconds, and harder in the last three. */
    const beatHaptic = (n: 1 | 2 | 3) => { if (leftRef.current <= 10_000) haptic(leftRef.current <= 3_000 ? 'beat3' : `beat${n}`); };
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
          beatHaptic(1);
          setBeatNonce((b) => b + 1);
        }
        return;
      }

      if (profile.level === 'adrenaline') {
        playSound(even ? 'urgentTick' : 'tock');
        if (even && isMyTurnRef.current) {
          playSound('heartbeat');
          beatHaptic(2);
          setBeatNonce((b) => b + 1);
        }
        return;
      }

      // grace: rapid frantic escapement + heavy pulse
      playSound('urgentTick');
      if (even && isMyTurnRef.current) {
        playSound('heartbeat');
        beatHaptic(3);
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
    };
  }, [profile.level, profile.tickIntervalMs]);

  return {
    level: profile.level,
    beatNonce,
    vignetteColor: isMyTurn ? profile.vignetteColor : 'transparent',
    vignetteMaxOpacity: isMyTurn ? profile.vignetteMaxOpacity : 0,
  };
}
