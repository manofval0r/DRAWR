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
  if (input.hasTop40Bonus) return 3_000;
  if (input.leaves >= 2) return 2_200;
  return 1_500;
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
