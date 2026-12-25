import type { PoolSize } from './types';

export type ClockUrgencyPhase = 'calm' | 'warning' | 'urgent' | 'grace' | 'expired';

export interface TurnTimerInput {
  poolSize: PoolSize;
  validAnswersSoFar: number;
  maxAnswers?: number;
  alivePlayers: number;
  hasTop40Bonus: boolean;
}

export interface TurnTimerPlan {
  turnDurationMs: number;
  warningThresholdMs: number;
  urgentThresholdMs: number;
}

const BASE_MS_BY_POOL: Record<PoolSize, number> = {
  tight: 30_000,
  medium: 25_000,
  open: 20_000,
};

export const TOP_40_CLOCK_BONUS_MS = 3_000;
export const MIN_CLOCK_TURN_MS = 10_000;
export const MAX_CLOCK_TURN_MS = 35_000;

/**
 * Computes how long the active player gets for a full 360-degree sweep of the
 * shorter clock hand based on pool tightness, answers already taken, alive
 * player count, and Top 40% leaderboard bonus.
 */
export function computeTurnTimerPlan({
  poolSize,
  validAnswersSoFar,
  maxAnswers,
  alivePlayers,
  hasTop40Bonus,
}: TurnTimerInput): TurnTimerPlan {
  const base = BASE_MS_BY_POOL[poolSize];
  const progressRatio =
    maxAnswers && maxAnswers > 0
      ? Math.min(1.25, Math.max(0, validAnswersSoFar) / Math.max(5, maxAnswers))
      : Math.min(1.25, Math.max(0, validAnswersSoFar) / 14);
  const answerDecaySteps = Math.floor(progressRatio * 7);
  const crowdReliefMs = alivePlayers >= 8 ? 2_000 : 0;
  const decayed = Math.max(
    MIN_CLOCK_TURN_MS,
    base - answerDecaySteps * 1_500 + crowdReliefMs,
  );
  const withBonus = Math.min(
    MAX_CLOCK_TURN_MS,
    decayed + (hasTop40Bonus ? TOP_40_CLOCK_BONUS_MS : 0),
  );

  return {
    turnDurationMs: withBonus,
    warningThresholdMs: Math.round(withBonus * 0.25),
    urgentThresholdMs: 3_000,
  };
}

/**
 * Computes the grace period after the shorter hand completes its 360-degree
 * sweep so players get a clear last-chance window instead of an abrupt cutoff.
 */
export function computeGraceDurationMs(input: {
  leaves: number;
  hasTop40Bonus: boolean;
}): number {
  // The last leaf gets the same breathing room as the leaders: a visible hand up, not a handicap.
  if (input.hasTop40Bonus || input.leaves <= 1) return 3_000;
  return 2_200;
}

/**
 * Shorter hand angle in degrees (0 -> 360 full revolution = time up).
 */
export function computeClockSweepAngle(
  remainingMs: number,
  totalTurnMs: number,
): number {
  if (totalTurnMs <= 0) return 360;
  const clamped = Math.max(0, Math.min(totalTurnMs, remainingMs));
  const elapsedFraction = (totalTurnMs - clamped) / totalTurnMs;
  return Math.round(elapsedFraction * 360);
}

export function getClockUrgencyPhase(
  remainingMs: number,
  totalTurnMs: number,
  graceRemainingMs: number,
): ClockUrgencyPhase {
  if (remainingMs <= 0) {
    return graceRemainingMs > 0 ? 'grace' : 'expired';
  }
  if (remainingMs <= 3_000) return 'urgent';
  if (remainingMs <= totalTurnMs * 0.25) return 'warning';
  return 'calm';
}

export type ClockIntensityLevel = 'idle' | 'steady' | 'rising' | 'adrenaline' | 'grace';

export interface ClockIntensityProfile {
  level: ClockIntensityLevel;
  tickIntervalMs: number;
  heartbeatActive: boolean;
  vignetteColor: string;
  vignetteMaxOpacity: number;
}

/**
 * 4-phase psychoacoustic intensity curve mapped to remaining turn time:
 * steady (100%->50%, 1000ms) -> rising (50%->25%, 650ms + lub-dub)
 * -> adrenaline (<=25% or <=5s, 360ms + lub-dub + double haptic) -> grace (250ms).
 */
export function computeClockIntensityProfile(input: {
  active: boolean;
  remainingMs: number;
  totalTurnMs: number;
  graceRemainingMs: number;
}): ClockIntensityProfile {
  if (!input.active || input.totalTurnMs <= 0) {
    return {
      level: 'idle',
      tickIntervalMs: 0,
      heartbeatActive: false,
      vignetteColor: 'transparent',
      vignetteMaxOpacity: 0,
    };
  }

  if (input.remainingMs <= 0) {
    if (input.graceRemainingMs > 0) {
      return {
        level: 'grace',
        tickIntervalMs: 250,
        heartbeatActive: true,
        vignetteColor: '#c53a27',
        vignetteMaxOpacity: 0.48,
      };
    }
    return {
      level: 'idle',
      tickIntervalMs: 0,
      heartbeatActive: false,
      vignetteColor: 'transparent',
      vignetteMaxOpacity: 0,
    };
  }

  const ratio = Math.max(0, Math.min(1, input.remainingMs / input.totalTurnMs));

  if (ratio <= 0.25 || input.remainingMs <= 5_000) {
    return {
      level: 'adrenaline',
      tickIntervalMs: 360,
      heartbeatActive: true,
      vignetteColor: '#c53a27',
      vignetteMaxOpacity: 0.34,
    };
  }

  if (ratio <= 0.5) {
    return {
      level: 'rising',
      tickIntervalMs: 650,
      heartbeatActive: true,
      vignetteColor: '#d98a1c',
      vignetteMaxOpacity: 0.18,
    };
  }

  return {
    level: 'steady',
    tickIntervalMs: 1000,
    heartbeatActive: false,
    vignetteColor: 'transparent',
    vignetteMaxOpacity: 0,
  };
}
