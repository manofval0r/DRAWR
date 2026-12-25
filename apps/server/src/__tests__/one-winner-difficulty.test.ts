import { describe, expect, it } from 'vitest';
import { resolveMatchWinners } from '@deepcut/shared';
import { CircleRoomEngine } from '../circle-room';
import { ALL_QUESTION_PACKS } from '../packs';
import { AnswerValidator } from '../validator';

const start = (difficulty?: 'relaxed' | 'standard' | 'sharp') => {
  const engine = new CircleRoomEngine(
    { code: 'K7M2', title: 't', isPublic: true, minPlayers: 2, maxPlayers: 4, categories: ['countries'], mode: 'sequence', baseTurnDurationMs: 20_000, difficulty },
    new AnswerValidator(ALL_QUESTION_PACKS),
    ALL_QUESTION_PACKS,
  );
  engine.join({ playerId: 'p1', username: 'A', mascot: 'owl' });
  engine.join({ playerId: 'p2', username: 'B', mascot: 'owl' });
  engine.startMatch('p1', 1);
  return engine;
};

describe('one winner and visible difficulty', () => {
  it('the match winner is the player with the most points', () => {
    const w = resolveMatchWinners([
      { playerId: 'survivor', leaves: 3, points: 5 },
      { playerId: 'scorer', leaves: 0, points: 40 },
    ]);
    expect(w).toMatchObject({ winnerId: 'scorer', survivorWinnerId: 'survivor' });
  });

  it('difficulty changes the clock, and only known values are accepted', () => {
    const ms = (d?: 'relaxed' | 'standard' | 'sharp') => start(d).getSnapshot().turnDurationMs;
    expect(ms('relaxed')).toBeGreaterThan(ms('standard'));
    expect(ms('sharp')).toBeLessThan(ms());
    const engine = start();
    expect(engine.updateConfig('p1', { difficulty: 'impossible' as never }).ok).toBe(false);
  });
});
