import { describe, expect, it } from 'vitest';
import { CircleRoomEngine, ROUND_REVEAL_MS } from '../circle-room';
import { ALL_QUESTION_PACKS } from '../packs';
import { AnswerValidator } from '../validator';

function room(players = 3) {
  const engine = new CircleRoomEngine(
    { code: 'K7M2', title: 't', isPublic: true, minPlayers: 2, maxPlayers: 10, categories: ['countries'], mode: 'same_prompt', rounds: 3, baseTurnDurationMs: 20_000 },
    new AnswerValidator(ALL_QUESTION_PACKS),
    ALL_QUESTION_PACKS,
  );
  for (let i = 1; i <= players; i++) engine.join({ playerId: `p${i}`, username: `P${i}`, mascot: 'owl' }, i);
  engine.startMatch('p1', 1, 1_000);
  engine.forceQuestionForTest('countries-ending-a', 1_000);
  return engine;
}
const points = (e: CircleRoomEngine, id: string) => e.getSnapshot().seats.find((s) => s.playerId === id)!.points;
const say = (e: CircleRoomEngine, id: string, word: string, at: number) => e.submitAnswer(id, word, 0, at);

describe('Same Prompt', () => {
  it('lets everyone answer at once and hides the words until the round closes', async () => {
    const e = room();
    expect(e.getSnapshot().activePlayerId).toBeNull();
    await say(e, 'p2', 'China', 2_000);
    const mid = e.getSnapshot();
    expect(mid.round).toMatchObject({ number: 1, of: 3, locked: ['p2'], reveal: null });
    expect(JSON.stringify(mid)).not.toContain('China');
    expect(points(e, 'p2')).toBeGreaterThan(0);
    expect((await say(e, 'p2', 'India', 2_100)).valid).toBe(false); // one locked answer
  });

  it('allows retries, scores speed and rarity, and pays a shared answer less', async () => {
    const e = room();
    expect((await say(e, 'p1', 'qqqq', 1_500)).retryAllowed).toBe(true);
    await say(e, 'p1', 'China', 2_000); // fast, shared
    await say(e, 'p2', 'China', 15_000); // slow, shared
    await say(e, 'p3', 'India', 15_000); // slow, unique
    const s = e.getSnapshot();
    expect(s.round!.reveal!.map((r) => [r.playerId, r.word, r.shared])).toEqual(
      expect.arrayContaining([['p1', 'China', true], ['p3', 'India', false]]),
    );
    expect(s.round!.number).toBe(2);
    expect(points(e, 'p1')).toBeGreaterThan(points(e, 'p2'));
    expect(points(e, 'p3')).toBeGreaterThan(points(e, 'p2'));
    expect(s.seats.every((x) => x.leaves === 3)).toBe(true);
  });

  it('closes on the server clock, ignores late and early answers, and ends after the set rounds', async () => {
    const e = room(2);
    const first = e.getSnapshot().turnEndsAt!;
    expect((await say(e, 'p1', 'China', first + 1_000)).valid).toBe(false);
    await e.tick(first + 1_000);
    expect(e.getSnapshot().round!.number).toBe(2);
    expect((await say(e, 'p1', 'China', first + 1_100)).valid).toBe(false); // still showing the reveal
    await e.tick(e.getSnapshot().turnEndsAt! + 1_000);
    await e.tick(e.getSnapshot().turnEndsAt! + 1_000);
    await e.tick(e.nextWakeAt()!);
    expect(e.getSnapshot().status).toBe('finished');
    expect(ROUND_REVEAL_MS).toBeGreaterThan(0);
  });

  it('shows the last round\u2019s answers before the match ends', async () => {
    const e = room(2);
    for (let round = 1; round <= 3; round++) {
      const at = e.getSnapshot().turnStartedAt! + 500;
      await say(e, 'p1', 'qqqq', at);
      await e.tick(e.getSnapshot().turnEndsAt! + 1_000);
    }
    const held = e.getSnapshot(e.nextWakeAt()! - ROUND_REVEAL_MS);
    expect(held.status).toBe('playing');
    expect(held.round).toMatchObject({ number: 3, of: 3, locked: [], reveal: [] });
    // The app shows the reveal while more time is left than a turn lasts.
    expect(held.turnEndsAt! - held.serverNow).toBeGreaterThan(held.turnDurationMs);
    expect((await say(e, 'p1', 'China', held.serverNow)).valid).toBe(false);
    await e.tick(e.nextWakeAt()!);
    expect(e.getSnapshot().status).toBe('finished');
  });

  it('does not wait for someone who disconnected, and bots answer by themselves', async () => {
    const e = room(2);
    e.disconnect('p2', 1_500);
    await say(e, 'p1', 'China', 2_000);
    expect(e.getSnapshot().round!.number).toBe(1); // a blip is waited out...
    await e.tick(e.nextWakeAt()!);
    expect(e.getSnapshot().round!.number).toBe(2); // ...but not for long


    const b = new CircleRoomEngine(
      { code: 'K7M2', title: 't', isPublic: true, minPlayers: 2, maxPlayers: 4, categories: ['countries'], mode: 'same_prompt', baseTurnDurationMs: 20_000 },
      new AnswerValidator(ALL_QUESTION_PACKS),
      ALL_QUESTION_PACKS,
    );
    b.join({ playerId: 'p1', username: 'A', mascot: 'owl' });
    b.addBot('p1', 'loki');
    b.startMatch('p1', 3, 1_000);
    let guard = 0;
    while (b.getSnapshot().status === 'playing' && guard++ < 100) await b.tick(b.nextWakeAt()!);
    expect(b.getSnapshot().status).toBe('finished');
    expect(points(b, 'bot_loki')).toBeGreaterThan(0);
  });
});
