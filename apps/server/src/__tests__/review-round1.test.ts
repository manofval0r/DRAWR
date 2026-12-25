import { describe, expect, it } from 'vitest';
import { getDailyChalkboardPrompts, getSoloWaveSpec } from '@deepcut/shared';
import worker, { type Env } from '../worker';
import { CircleRoomEngine } from '../circle-room';
import { ALL_QUESTION_PACKS } from '../packs';
import { AnswerValidator } from '../validator';

const today = new Date().toISOString().slice(0, 10);
const deck = getDailyChalkboardPrompts(ALL_QUESTION_PACKS, today, 5);

async function dailyScore(playerId: string, answers: Array<{ wave: number; word: string }>) {
  const res = await worker.fetch(
    new Request('https://x/daily-leaderboard', {
      method: 'POST',
      body: JSON.stringify({ dateKey: today, playerId, answers }),
    }),
    {} as Env,
  );
  const body = (await res.json()) as { entries: Array<{ playerId: string; score: number }> };
  return body.entries.find((e) => e.playerId === playerId)!.score;
}
const words = (wave: number, n?: number) =>
  deck[wave - 1]!.answers
    .filter((a) => wave < 5 || a.baseRarityScore >= 0.35) // wave 5 is a boss: no common words
    .slice(0, n)
    .map((a) => ({ wave, word: a.canonical }));

describe('daily replay follows the wave rules', () => {
  it('stops counting a wave once it is cleared, and has only five waves', async () => {
    const flooded = await dailyScore('guest_flood', words(1));
    const spec = getSoloWaveSpec(1);
    // One answer can overshoot the quota by at most its own value (16).
    expect(flooded).toBeLessThanOrEqual(Math.max(spec.quotaPoints, spec.minAnswers * 16) + 16);
    expect(await dailyScore('guest_wave9', [{ wave: 9, word: deck[3]!.answers[0]!.canonical }])).toBe(0);
  });

  it('does not cut off a long honest run', async () => {
    const run = [1, 2, 3, 4, 5].flatMap((w) => words(w, getSoloWaveSpec(w).minAnswers));
    const first = await dailyScore('guest_long4', run.slice(0, -getSoloWaveSpec(5).minAnswers));
    expect(await dailyScore('guest_long5', run)).toBeGreaterThan(first);
  });
});

describe('lobby after a match or a reconnect', () => {
  const room = () =>
    new CircleRoomEngine(
      { code: 'K7M2', title: 't', isPublic: true, minPlayers: 2, maxPlayers: 6, categories: ['countries'], mode: 'sequence', baseTurnDurationMs: 10_000 },
      new AnswerValidator(ALL_QUESTION_PACKS),
      ALL_QUESTION_PACKS,
    );

  it('lets the host add a bot after a finished match', () => {
    const engine = room();
    engine.join({ playerId: 'p1', username: 'A', mascot: 'plane' });
    engine.addBot('p1');
    engine.startMatch('p1', 1);
    for (let i = 0; i < 20; i++) engine.handleTimeout(engine.getSnapshot().activePlayerId ?? '');
    expect(engine.getSnapshot().status).toBe('finished');
    expect(engine.addBot('p1').ok).toBe(true);
    // Otherwise the broadcast that follows puts the old winners podium back up.
    expect(engine.getSnapshot()).toMatchObject({ status: 'waiting', winners: null });
    expect(engine.kickPlayer('p1', 'bot_valor').ok).toBe(true);
  });

  it('gives a lone host their seat back', () => {
    const engine = room();
    engine.join({ playerId: 'p1', username: 'A', mascot: 'plane' });
    engine.addBot('p1');
    engine.disconnect('p1');
    engine.join({ playerId: 'p1', username: 'A', mascot: 'plane' });
    expect(engine.getSnapshot().hostId).toBe('p1');
  });
});
