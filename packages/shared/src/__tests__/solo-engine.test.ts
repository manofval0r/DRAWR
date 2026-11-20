import { describe, expect, it } from 'vitest';
import { ALL_QUESTION_PACKS } from '../packs';
import {
  canAcceptSoloTier,
  computeBankedMs,
  computeSoloOlaUpdate,
  formatDailyShareCard,
  getDailyChalkboardPrompts,
  getGhostEventAtTime,
  getSoloWaveSpec,
  type SoloGhostRun,
} from '../solo-engine';

describe('Solo Mode ("After Hours") engine', () => {
  it('scales wave quotas and locks out Common answers on Boss Waves (every 5th wave)', () => {
    const w1 = getSoloWaveSpec(1, 0);
    const w5 = getSoloWaveSpec(5, 4_000);

    expect(w1.isBossWave).toBe(false);
    expect(canAcceptSoloTier(w1, 'common')).toBe(true);

    expect(w5.isBossWave).toBe(true);
    expect(w5.commonLocked).toBe(true);
    expect(canAcceptSoloTier(w5, 'common')).toBe(false);
    expect(canAcceptSoloTier(w5, 'clever')).toBe(true);
    expect(w5.quotaPoints).toBeGreaterThan(w1.quotaPoints);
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
    expect(card).toContain('Deepcut Daily Chalkboard');
    expect(card).toContain('2026-11-20');
    expect(card).toContain('118 pts');
  });
});
