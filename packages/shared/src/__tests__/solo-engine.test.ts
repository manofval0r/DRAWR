import { describe, expect, it } from 'vitest';
import { ALL_QUESTION_PACKS } from '../packs';
import {
  EMPTY_DAILY_STREAK,
  canAcceptSoloTier,
  computeBankedMs,
  computeSoloAnswerRefillMs,
  computeSoloOlaUpdate,
  formatDailyShareCard,
  getDailyChalkboardPrompts,
  getEffectiveDailyStreak,
  getGhostEventAtTime,
  getSoloWaveSpec,
  isSoloWaveCleared,
  grantStreakFreeze,
  pickBossRelicChoices,
  recordDailyCompletion,
  type SoloGhostRun,
} from '../solo-engine';

describe('Solo Mode ("After Hours") engine', () => {
  it('scales wave quotas and requires at least 5 answers per wave even on intense waves', () => {
    const w1 = getSoloWaveSpec(1, 0, 'open');
    const w5 = getSoloWaveSpec(5, 4_000, 'open');
    const w9 = getSoloWaveSpec(9, 4_000, 'open');
    const tightLate = getSoloWaveSpec(9, 0, 'tight');

    expect(w1.isBossWave).toBe(false);
    expect(w1.minAnswers).toBeGreaterThanOrEqual(5);
    expect(canAcceptSoloTier(w1, 'common')).toBe(true);

    expect(w5.isBossWave).toBe(true);
    expect(w5.commonLocked).toBe(true);
    expect(canAcceptSoloTier(w5, 'common')).toBe(false);
    expect(canAcceptSoloTier(w5, 'clever')).toBe(true);
    expect(w5.quotaPoints).toBeGreaterThan(w1.quotaPoints);
    expect(w5.minAnswers).toBeGreaterThan(w1.minAnswers);
    expect(w9.minAnswers).toBeGreaterThanOrEqual(11);
    expect(tightLate.minAnswers).toBeGreaterThanOrEqual(5);
    expect(tightLate.minAnswers).toBeLessThanOrEqual(w9.minAnswers);
  });

  it('refills solo turn clock proportionally by rarity tier and caps at totalTurnMs', () => {
    const commonRefill = computeSoloAnswerRefillMs({
      tier: 'common',
      isRescued: false,
      remainingMs: 8_000,
      totalTurnMs: 26_000,
    });
    const rareRefill = computeSoloAnswerRefillMs({
      tier: 'drawn_once',
      isRescued: false,
      remainingMs: 8_000,
      totalTurnMs: 26_000,
    });
    const rescuedRefill = computeSoloAnswerRefillMs({
      tier: 'drawn_once',
      isRescued: true,
      remainingMs: 8_000,
      totalTurnMs: 26_000,
    });
    const cappedRefill = computeSoloAnswerRefillMs({
      tier: 'drawn_once',
      isRescued: false,
      remainingMs: 25_200,
      totalTurnMs: 26_000,
    });

    expect(commonRefill.addedMs).toBeGreaterThan(0);
    expect(rareRefill.addedMs).toBeGreaterThan(commonRefill.addedMs);
    expect(rescuedRefill.addedMs).toBeLessThan(rareRefill.addedMs);
    expect(cappedRefill.nextRemainingMs).toBe(26_000);
  });

  it('banks half of remaining clock seconds up to an 8s cap', () => {
    expect(computeBankedMs(10_000)).toBe(5_000);
    expect(computeBankedMs(25_000)).toBe(8_000);
  });

  it('caps Solo Ola gains strictly at 1500 Ola', () => {
    const climbing = computeSoloOlaUpdate({ currentOla: 1000, wavesCleared: 3, drawnOnceCount: 1 });
    expect(climbing.nextOla).toBe(1018);
    expect(climbing.capped).toBe(false);

    const nearCap = computeSoloOlaUpdate({ currentOla: 1492, wavesCleared: 5, drawnOnceCount: 1 });
    expect(nearCap.nextOla).toBe(1500);
    expect(nearCap.capped).toBe(true);

    const alreadyAbove = computeSoloOlaUpdate({ currentOla: 1720, wavesCleared: 6, drawnOnceCount: 2 });
    expect(alreadyAbove.nextOla).toBe(1720);
    expect(alreadyAbove.delta).toBe(0);
  });

  it('gives an idle run no rating: a wave counts only when both quotas are met', () => {
    const wave = { quotaPoints: 10, minAnswers: 5 };
    expect(isSoloWaveCleared({ ...wave, points: 0, answers: 0 })).toBe(false);
    expect(isSoloWaveCleared({ ...wave, points: 40, answers: 4 })).toBe(false);
    expect(isSoloWaveCleared({ ...wave, points: 9, answers: 5 })).toBe(false);
    expect(isSoloWaveCleared({ ...wave, points: 10, answers: 5 })).toBe(true);
    expect(computeSoloOlaUpdate({ currentOla: 1000, wavesCleared: 0, drawnOnceCount: 0 }).delta).toBe(0);
  });

  it('replays Past-You Ghost Seat events accurately by wave and timestamp', () => {
    const ghost: SoloGhostRun = {
      bestScore: 46,
      bestWave: 2,
      recordedAt: 1,
      events: [
        { wave: 1, elapsedMs: 2500, word: 'Andorra', tier: 'drawn_once', points: 30 },
        { wave: 1, elapsedMs: 5200, word: 'Eritrea', tier: 'phantom', points: 16 },
      ],
    };

    expect(getGhostEventAtTime(ghost, 1, 1000)).toBeNull();
    expect(getGhostEventAtTime(ghost, 1, 3000)?.word).toBe('Andorra');
    expect(getGhostEventAtTime(ghost, 1, 6000)?.word).toBe('Eritrea');
  });

  it('picks deterministic 5-prompt Daily Chalkboards and formats share cards', () => {
    const a = getDailyChalkboardPrompts(ALL_QUESTION_PACKS, '2026-11-20');
    const b = getDailyChalkboardPrompts(ALL_QUESTION_PACKS, '2026-11-20');
    const c = getDailyChalkboardPrompts(ALL_QUESTION_PACKS, '2026-11-21');

    expect(a).toHaveLength(5);
    expect(a.map((q) => q.id)).toEqual(b.map((q) => q.id));
    expect(a.map((q) => q.id)).not.toEqual(c.map((q) => q.id));

    const card = formatDailyShareCard({
      dateKey: '2026-11-20',
      leavesLeft: 4,
      totalPoints: 118,
      drawnOnceCount: 1,
      phantomCount: 2,
    });
    expect(card).toContain('Waywarrd Daily Chalkboard');
    expect(card).toContain('2026-11-20');
    expect(card).toContain('118 pts');
  });

  it('tracks Daily Chalkboard streaks and spends a 4-Leaf Freeze shield on a 1-day miss', () => {
    const day1 = recordDailyCompletion(EMPTY_DAILY_STREAK, '2026-11-20');
    expect(day1.next.currentStreak).toBe(1);
    expect(day1.extended).toBe(true);

    // Same-day replay is idempotent
    const sameDay = recordDailyCompletion(day1.next, '2026-11-20');
    expect(sameDay.extended).toBe(false);
    expect(sameDay.next.currentStreak).toBe(1);

    // Consecutive day extends streak
    const day2 = recordDailyCompletion(day1.next, '2026-11-21');
    expect(day2.next.currentStreak).toBe(2);

    // Grant a 4-Leaf Freeze, skip Nov 22, play Nov 23 -> streak protected & freeze consumed
    const shielded = grantStreakFreeze(day2.next, 1);
    expect(getEffectiveDailyStreak(shielded, '2026-11-23')).toEqual({
      activeStreak: 2,
      protectedByFreeze: true,
      completedToday: false,
    });
    const day4 = recordDailyCompletion(shielded, '2026-11-23');
    expect(day4.usedFreeze).toBe(true);
    expect(day4.next.currentStreak).toBe(3);
    expect(day4.next.freezesAvailable).toBe(0);

    // Missing 2+ days with no freezes resets streak to 1 on next play
    const reset = recordDailyCompletion(day4.next, '2026-11-26');
    expect(reset.usedFreeze).toBe(false);
    expect(reset.next.currentStreak).toBe(1);
    expect(reset.next.bestStreak).toBe(3);
  });

  it('picks distinct Boss-Wave Desk Relics excluding already-owned passives', () => {
    const firstChoices = pickBossRelicChoices([], 5, 3);
    expect(firstChoices).toHaveLength(3);
    expect(new Set(firstChoices.map((r) => r.id)).size).toBe(3);

    const lateChoices = pickBossRelicChoices(
      ['brass_paperweight', 'wax_magnifier', 'secondhand_spring'],
      10,
      3,
    );
    expect(lateChoices.map((r) => r.id)).toEqual(['lucky_press']);
  });
});
