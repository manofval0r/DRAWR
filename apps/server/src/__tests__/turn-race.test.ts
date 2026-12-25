import { describe, expect, it } from 'vitest';
import { CircleRoomEngine } from '../circle-room';
import { ALL_QUESTION_PACKS } from '../packs';
import { AnswerValidator } from '../validator';

function room() {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  const validator = new AnswerValidator(ALL_QUESTION_PACKS);
  const real = validator.validate.bind(validator);
  validator.validate = async (i) => { await gate; return real(i); };
  const engine = new CircleRoomEngine(
    { code: 'K7M2', title: 't', isPublic: true, minPlayers: 2, maxPlayers: 6, categories: ['countries'], mode: 'sequence', baseTurnDurationMs: 10_000 },
    validator,
    ALL_QUESTION_PACKS,
  );
  engine.join({ playerId: 'p1', username: 'A', mascot: 'plane' }, 100);
  engine.join({ playerId: 'p2', username: 'B', mascot: 'owl' }, 200);
  engine.startMatch('p1', 1, Date.now());
  engine.forceQuestionForTest(ALL_QUESTION_PACKS.find((q) => q.category === 'countries')!.id);
  const answer = ALL_QUESTION_PACKS.find((q) => q.id === engine.getSnapshot().currentQuestion!.id)!.answers[0]!.canonical;
  return { engine, release, answer, active: engine.getSnapshot().activePlayerId! };
}

describe('turn race', () => {
  it('holds the timeout while an in-time answer is being checked', async () => {
    const { engine, release, answer, active } = room();
    const pending = engine.submitAnswer(active, answer, 1_000);
    const t = engine.handleTimeout(active, engine.getSnapshot().graceEndsAt! + 400);
    expect(t.deferred).toBe(true);
    release();
    expect((await pending).valid).toBe(true);
    expect(engine.getSnapshot().seats.find((s) => s.playerId === active)!.leaves).toBe(3);
  });

  it('scores only one of two concurrent answers for the same turn', async () => {
    const { engine, release, answer, active } = room();
    const q = ALL_QUESTION_PACKS.find((x) => x.id === engine.getSnapshot().currentQuestion!.id)!;
    const a = engine.submitAnswer(active, answer, 1_000);
    const b = engine.submitAnswer(active, q.answers[1]!.canonical, 1_000);
    release();
    const [, second] = await Promise.all([a, b]);
    expect(second.stale).toBe(true);
    expect(engine.getSnapshot().turnId).toBe(2);
  });

  it('rejects an answer sent after the grace deadline', async () => {
    const { engine, release, answer, active } = room();
    release();
    const late = await engine.submitAnswer(active, answer, 0, engine.getSnapshot().graceEndsAt! + 1_000);
    expect(late.valid).toBe(false);
  });
});
