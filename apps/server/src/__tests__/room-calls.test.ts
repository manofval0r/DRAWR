import { describe, expect, it } from 'vitest';
import { ALL_QUESTION_PACKS } from '@deepcut/shared';
import { AnswerValidator, InMemoryDrawnOnceLedger } from '../validator';
import { CircleRoomEngine } from '../circle-room';

describe('calling the winner', () => {
  it('is open only to people not playing, on seated players', () => {
    const validator = new AnswerValidator(ALL_QUESTION_PACKS, { ledger: new InMemoryDrawnOnceLedger() });
    const room = new CircleRoomEngine({ code: 'CALL', title: 't', isPublic: false, minPlayers: 2, maxPlayers: 8, categories: ['countries'], mode: 'sequence', baseTurnDurationMs: 10_000 }, validator, ALL_QUESTION_PACKS);
    for (const id of ['p1', 'p2', 'p3']) room.join({ playerId: id, username: id, mascot: 'owl' });
    room.join({ playerId: 'fan', username: 'fan', mascot: 'owl', watch: true });
    expect(room.callWinner('fan', 'p1').ok).toBe(false); // nothing to call yet
    room.startMatch('p1');
    expect(room.callWinner('p1', 'p2').ok).toBe(false); // still playing
    expect(room.callWinner('fan', 'nobody').ok).toBe(false);
    expect(room.callWinner('fan', 'p2').ok).toBe(true);
    expect(room.getSnapshot().calls).toEqual({ fan: 'p2' });
  });
});
