import { describe, expect, it } from 'vitest';
import { CircleRoomEngine } from '../circle-room';
import { ALL_QUESTION_PACKS } from '../packs';
import { AnswerValidator } from '../validator';
import { createWikipediaVerifier } from '../wikipedia-verifier';

const open = ALL_QUESTION_PACKS.find((q) => q.id === 'animals-dog-breeds') ?? ALL_QUESTION_PACKS.find((q) => q.poolSize === 'open' && q.category === 'animals')!;
const limited = createWikipediaVerifier({ fetchImpl: (async () => new Response('slow down', { status: 429 })) as typeof fetch });

describe('when the source cannot be reached', () => {
  it('says so instead of calling the answer wrong', async () => {
    expect(await limited({ question: open, rawInput: 'some rare creature' })).toEqual({ valid: false, unavailable: true });
  });

  it('costs no leaf when the turn then runs out', async () => {
    const engine = new CircleRoomEngine(
      { code: 'K7M2', title: 't', isPublic: true, minPlayers: 2, maxPlayers: 4, categories: ['animals'], mode: 'sequence', baseTurnDurationMs: 20_000 },
      new AnswerValidator(ALL_QUESTION_PACKS, { fallback: limited }),
      ALL_QUESTION_PACKS,
    );
    engine.join({ playerId: 'p1', username: 'A', mascot: 'owl' });
    engine.join({ playerId: 'p2', username: 'B', mascot: 'owl' });
    engine.startMatch('p1', 1);
    engine.forceQuestionForTest(open.id);
    const id = engine.getSnapshot().activePlayerId!;
    const res = await engine.submitAnswer(id, 'zyzzyva of nowhere', 5_000);
    expect(res).toMatchObject({ valid: false, reason: 'unavailable' });
    expect(engine.handleTimeout(id).remainingLeaves).toBe(3);
  });
});

describe('other ways a source fails', () => {
  it.each([
    ['a 403 block', new Response('no', { status: 403 })],
    ['an error body with status 200', Response.json({ error: { code: 'cirrussearch-too-busy-error' } })],
  ])('treats %s as unchecked, not wrong', async (_name, response) => {
    const verify = createWikipediaVerifier({ fetchImpl: (async () => response.clone()) as typeof fetch });
    expect(await verify({ question: open, rawInput: 'some rare creature' })).toEqual({ valid: false, unavailable: true });
  });
});
