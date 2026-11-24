import { describe, expect, it } from 'vitest';
import {
  computeClockSweepAngle,
  computeGraceDurationMs,
  computeTurnTimerPlan,
  getClockUrgencyPhase,
} from '../turn-timer';

describe('Dynamic full-circle clock timer and grace period', () => {
  it('gives longer base time for tighter/harder pools (30s tight, 25s medium, 20s open)', () => {
    const tight = computeTurnTimerPlan({
      poolSize: 'tight',
      validAnswersSoFar: 0,
      alivePlayers: 4,
      hasTop40Bonus: false,
    });
    const medium = computeTurnTimerPlan({
      poolSize: 'medium',
      validAnswersSoFar: 0,
      alivePlayers: 4,
      hasTop40Bonus: false,
    });
    const open = computeTurnTimerPlan({
      poolSize: 'open',
      validAnswersSoFar: 0,
      alivePlayers: 4,
      hasTop40Bonus: false,
    });

    expect(tight.turnDurationMs).toBe(30_000);
    expect(medium.turnDurationMs).toBe(25_000);
    expect(open.turnDurationMs).toBe(20_000);
  });

  it('tightens turn time as more answers are given while adding Top 40% bonus', () => {
    const early = computeTurnTimerPlan({
      poolSize: 'open',
      validAnswersSoFar: 0,
      alivePlayers: 6,
      hasTop40Bonus: false,
    });
    const late = computeTurnTimerPlan({
      poolSize: 'open',
      validAnswersSoFar: 8,
      alivePlayers: 6,
      hasTop40Bonus: false,
    });
    const lateBonus = computeTurnTimerPlan({
      poolSize: 'open',
      validAnswersSoFar: 8,
      alivePlayers: 6,
      hasTop40Bonus: true,
    });

    expect(late.turnDurationMs).toBeLessThan(early.turnDurationMs);
    expect(late.turnDurationMs).toBeGreaterThanOrEqual(10_000);
    expect(lateBonus.turnDurationMs).toBe(late.turnDurationMs + 3_000);

    // Extended large-pool question (e.g. maxAnswers: 30) paces decay across total progress
    const extendedEight = computeTurnTimerPlan({
      poolSize: 'open',
      validAnswersSoFar: 8,
      maxAnswers: 30,
      alivePlayers: 6,
      hasTop40Bonus: false,
    });
    expect(extendedEight.turnDurationMs).toBeGreaterThan(late.turnDurationMs);
  });

  it('sweeps the shorter hand from 0 to a full 360 degrees as turn time completes', () => {
    expect(computeClockSweepAngle(20_000, 20_000)).toBe(0);
    expect(computeClockSweepAngle(10_000, 20_000)).toBe(180);
    expect(computeClockSweepAngle(0, 20_000)).toBe(360);
  });

  it('transitions cleanly through calm -> warning -> urgent -> grace -> expired', () => {
    expect(getClockUrgencyPhase(18_000, 20_000, 2_500)).toBe('calm');
    expect(getClockUrgencyPhase(4_500, 20_000, 2_500)).toBe('warning');
    expect(getClockUrgencyPhase(2_200, 20_000, 2_500)).toBe('urgent');
    expect(getClockUrgencyPhase(0, 20_000, 1_500)).toBe('grace');
    expect(getClockUrgencyPhase(0, 20_000, 0)).toBe('expired');
  });

  it('scales grace period by player leaves and leaderboard status', () => {
    expect(computeGraceDurationMs({ leaves: 3, hasTop40Bonus: true })).toBe(3_000);
    expect(computeGraceDurationMs({ leaves: 2, hasTop40Bonus: false })).toBe(2_200);
    expect(computeGraceDurationMs({ leaves: 1, hasTop40Bonus: false })).toBe(1_500);
  });
});
