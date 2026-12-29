import { describe, expect, it } from 'vitest';
import { BOT_LEVELS, planBotAnswer } from '@deepcut/shared';
import { CircleRoomEngine } from '../circle-room';
import { ALL_QUESTION_PACKS } from '../packs';
import { AnswerValidator } from '../validator';

const question = ALL_QUESTION_PACKS.find((q) => q.id === 'countries-ending-a')!;
/** Deterministic spread of random numbers. */
const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const sample = (level: 'rookie' | 'valor' | 'loki') => {
  const random = seeded(7);
  const plans = Array.from({ length: 2000 }, () =>
    planBotAnswer({ level, answers: question.answers, usedKeys: new Set(['china']), turnDurationMs: 30_000, random }),
  );
  const found = plans.filter((p) => p.answer);
  const delays = plans.map((p) => p.delayMs).sort((a, b) => a - b);
  return {
    found: found.length / plans.length,
    fumbled: plans.filter((p) => p.fumble).length / plans.length,
    rarity: found.reduce((sum, p) => sum + p.answer!.baseRarityScore, 0) / found.length,
    median: delays[1000]!,
  };
};

describe('bot levels', () => {
  it('differ in how often they answer, how rare, how fast and how often they slip', () => {
    const [rookie, valor, loki] = [sample('rookie'), sample('valor'), sample('loki')];
    for (const [level, got] of [['rookie', rookie], ['valor', valor], ['loki', loki]] as const) {
      expect(got.found).toBeCloseTo(BOT_LEVELS[level].findRate, 1);
      expect(got.fumbled).toBeCloseTo(BOT_LEVELS[level].fumbleRate, 1);
      expect(Math.abs(got.median - BOT_LEVELS[level].medianMs)).toBeLessThan(700);
    }
    expect(rookie.rarity).toBeLessThan(valor.rarity);
    expect(valor.rarity).toBeLessThan(loki.rarity);
  });

  it('seats the level the host picked', () => {
    const engine = new CircleRoomEngine(
      { code: 'K7M2', title: 't', isPublic: true, minPlayers: 2, maxPlayers: 6, categories: ['countries'], mode: 'sequence', baseTurnDurationMs: 20_000 },
      new AnswerValidator(ALL_QUESTION_PACKS),
      ALL_QUESTION_PACKS,
    );
    engine.join({ playerId: 'p1', username: 'A', mascot: 'plane' });
    engine.addBot('p1', 'loki');
    engine.addBot('p1', 'rookie');
    engine.addBot('p1', 'rookie');
    expect(engine.getSnapshot().seats.slice(1).map((s) => s.playerId)).toEqual(['bot_loki', 'bot_rookie', 'bot_rookie_2']);
    expect(engine.addBot('p1', 'godmode' as never).ok).toBe(false);
  });
});

describe('streak perks in a live room', () => {
  it('gives the trailing player bonus time and, after enough questions on top, a clover', async () => {
    const validator = new AnswerValidator(ALL_QUESTION_PACKS);
    let n = 0;
    validator.validate = async ({ playerName }) => ({
      valid: true, canonical: `w${++n}`, canonicalKey: `w${n}`, baseRarityScore: 0.5, tier: 'clever',
      label: 'Clever', points: playerName === 'A' ? 10 : 1, isBuzzerBeater: false, leavesInkMark: false,
      firstDrawnBy: playerName, source: 'exact',
    });
    const engine = new CircleRoomEngine(
      { code: 'K7M2', title: 't', isPublic: true, minPlayers: 2, maxPlayers: 6, categories: ['countries'], mode: 'sequence', baseTurnDurationMs: 20_000 },
      validator,
      ALL_QUESTION_PACKS,
    );
    engine.join({ playerId: 'p1', username: 'A', mascot: 'plane' });
    engine.join({ playerId: 'p2', username: 'B', mascot: 'owl' });
    engine.startMatch('p1', 1);
    const leaves = () => engine.getSnapshot().seats[0]!.leaves;
    let longestLeaderTurn = 0;
    let longestOtherTurn = 0;
    for (let i = 0; i < 300 && leaves() === 3; i++) {
      const snap = engine.getSnapshot();
      if (i > 4) {
        if (snap.activePlayerId === 'p1') longestLeaderTurn = Math.max(longestLeaderTurn, snap.graceDurationMs);
        else longestOtherTurn = Math.max(longestOtherTurn, snap.graceDurationMs);
      }
      await engine.submitAnswer(snap.activePlayerId!, 'x', 5_000);
    }
    expect(leaves()).toBe(4);
    expect(longestOtherTurn).toBeGreaterThan(longestLeaderTurn);
  });
});
