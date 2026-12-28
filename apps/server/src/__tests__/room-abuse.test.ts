import { describe, expect, it } from 'vitest';
import { CircleRoomEngine } from '../circle-room';
import { ALL_QUESTION_PACKS } from '../packs';
import { AnswerValidator } from '../validator';

function room(mode: 'sequence' | 'same_prompt' = 'sequence', ledger?: ConstructorParameters<typeof AnswerValidator>[1]) {
  const engine = new CircleRoomEngine(
    { code: 'K7M2', title: 't', isPublic: true, minPlayers: 2, maxPlayers: 4, categories: ['countries'], mode, rounds: 3, baseTurnDurationMs: 20_000 },
    new AnswerValidator(ALL_QUESTION_PACKS, ledger),
    ALL_QUESTION_PACKS,
  );
  engine.join({ playerId: 'p1', username: 'A', mascot: 'owl' }, 1);
  engine.join({ playerId: 'p2', username: 'B', mascot: 'owl' }, 2);
  return engine;
}

describe('a crafted or flaky client cannot break a room', () => {
  it('keeps a watcher watching when the table is full at the rematch', () => {
    const e = room();
    e.join({ playerId: 'p3', username: 'C', mascot: 'owl' }, 3);
    e.join({ playerId: 'p4', username: 'D', mascot: 'owl' }, 4);
    e.startMatch('p1');
    e.join({ playerId: 'p5', username: 'E', mascot: 'owl' }, 5);
    (e as unknown as { status: string }).status = 'finished';
    expect(e.startMatch('p1').ok).toBe(true);
    expect(e.getSnapshot().spectators.map((s) => s.playerId)).toEqual(['p5']);
  });

  it('only takes well-formed settings, never the room code, and never mid-match', () => {
    const e = room();
    for (const bad of [{ rounds: 'x' }, { categories: 'countries' }, { categories: [] }, { mode: 'chaos' }, { baseTurnDurationMs: -1 }]) {
      expect(e.updateConfig('p1', bad as never).ok, JSON.stringify(bad)).toBe(false);
    }
    e.updateConfig('p1', { code: 'ZZZZ' } as never);
    expect(e.getSnapshot().config.code).toBe('K7M2');
    e.startMatch('p1');
    expect(e.updateConfig('p1', { mode: 'same_prompt' }).ok).toBe(false);
  });

  it('cannot be restarted mid-match, and leaves absent players out of the next one', () => {
    const e = room();
    e.join({ playerId: 'p3', username: 'C', mascot: 'owl' }, 3);
    e.disconnect('p3');
    expect(e.startMatch('p1').ok).toBe(true);
    expect(e.getSnapshot().seats.map((s) => s.playerId)).toEqual(['p1', 'p2']);
    expect(e.startMatch('p1').ok).toBe(false);
  });

  it('seats spectators in the next match and forgets the ones who left', () => {
    const e = room();
    e.startMatch('p1');
    e.join({ playerId: 'p3', username: 'C', mascot: 'plane' });
    e.join({ playerId: 'p4', username: 'D', mascot: 'owl' });
    e.disconnect('p4');
    expect(e.getSnapshot().spectators.map((s) => s.playerId)).toEqual(['p3']);
    for (let i = 0; i < 20; i++) e.handleTimeout(e.getSnapshot().activePlayerId ?? '');
    e.startMatch('p1');
    expect(e.getSnapshot().seats.map((s) => s.playerId)).toEqual(['p1', 'p2', 'p3']);
    expect(e.getSnapshot().spectators).toEqual([]);
  });

  it('never seats someone who only came to watch, until they ask to play', () => {
    const e = room();
    expect(e.join({ playerId: 'tv', username: 'TV', mascot: 'owl', watch: true }).role).toBe('spectator');
    e.startMatch('p1');
    expect(e.getSnapshot().seats.map((s) => s.playerId)).toEqual(['p1', 'p2']);
    expect(e.getSnapshot().spectators.map((s) => s.playerId)).toEqual(['tv']);
    for (let i = 0; i < 20; i++) e.handleTimeout(e.getSnapshot().activePlayerId ?? '');
    expect(e.join({ playerId: 'tv', username: 'TV', mascot: 'owl' }).role).toBe('player');
    expect(e.getSnapshot().spectators).toEqual([]);
  });

  it('checks one answer per player at a time', async () => {
    const e = room('same_prompt');
    e.startMatch('p1', 1, 1_000);
    const results = await Promise.all([1, 2, 3].map(() => e.submitAnswer('p1', 'qqqq', 0, 2_000)));
    expect(results.filter((r) => 'stale' in r && r.stale)).toHaveLength(2);
  });

  it('still scores a right answer when the draw ledger is down', async () => {
    const e = room('same_prompt', { ledger: { recordDraw: async () => Promise.reject(new Error('quota')) } });
    e.startMatch('p1', 1, 1_000);
    e.forceQuestionForTest('countries-ending-a', 1_000);
    expect((await e.submitAnswer('p1', 'China', 0, 2_000)).valid).toBe(true);
  });
});
