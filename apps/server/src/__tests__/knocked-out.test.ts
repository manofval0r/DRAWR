import { describe, expect, it } from 'vitest';
import { CircleRoomEngine } from '../circle-room';
import { ALL_QUESTION_PACKS } from '../packs';
import { AnswerValidator } from '../validator';

/** Four players, p1 already knocked out. */
function room() {
  const engine = new CircleRoomEngine(
    { code: 'K7M2', title: 't', isPublic: true, minPlayers: 2, maxPlayers: 4, categories: ['countries', 'animals', 'sports'], mode: 'sequence', baseTurnDurationMs: 20_000 },
    new AnswerValidator(ALL_QUESTION_PACKS),
    ALL_QUESTION_PACKS,
  );
  for (let i = 1; i <= 4; i++) engine.join({ playerId: `p${i}`, username: `P${i}`, mascot: 'owl' }, i);
  engine.startMatch('p1', 2);
  knockOut(engine, 'p1');
  return engine;
}
const seat = (e: CircleRoomEngine, id: string) => e.getSnapshot().seats.find((s) => s.playerId === id)!;
/** Runs turns, skipping others harmlessly, until `id` has lost every leaf. */
function knockOut(e: CircleRoomEngine, id: string) {
  while (seat(e, id).leaves > 0) {
    const active = e.getSnapshot().activePlayerId!;
    if (active === id) e.handleTimeout(active);
    else e.passTurnForTest();
  }
}

describe('things to do once knocked out', () => {
  it('lets only knocked-out players predict who goes next, scoring a side title', () => {
    const e = room();
    expect(e.predict('p2', 'p3').ok).toBe(false); // still playing
    expect(e.predict('p1', 'p1').ok).toBe(false); // already out
    expect(e.predict('p1', 'p3').ok).toBe(true);
    knockOut(e, 'p3');
    expect(e.getSnapshot().predictionScores).toEqual({ p1: 1 });
  });

  it('asks the next question from the category they voted for, without waiting', () => {
    const e = room();
    expect(e.voteCategory('p2', 'animals').ok).toBe(false);
    expect(e.voteCategory('p1', 'movies').ok).toBe(false); // not in this room
    for (const category of ['animals', 'sports', 'animals'] as const) {
      expect(e.voteCategory('p1', category).ok).toBe(true);
      e.expireQuestionForTest();
      expect(e.getSnapshot().currentQuestion!.category).toBe(category);
    }
  });
});
