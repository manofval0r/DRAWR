import { describe, expect, it, vi } from 'vitest';
import { CircleRoomEngine } from '../circle-room';
import { ALL_QUESTION_PACKS } from '../packs';
import { AnswerValidator, InMemoryDrawnOnceLedger } from '../validator';

function room() {
  const ledger = new InMemoryDrawnOnceLedger();
  const engine = new CircleRoomEngine(
    { code: 'K7M2', title: 't', isPublic: true, minPlayers: 2, maxPlayers: 3, categories: ['countries'], mode: 'sequence', baseTurnDurationMs: 20_000 },
    new AnswerValidator(ALL_QUESTION_PACKS, { ledger }),
    ALL_QUESTION_PACKS,
  );
  engine.join({ playerId: 'p1', username: 'A', mascot: 'plane' }, 100);
  return { engine, ledger };
}

describe('server-side bots', () => {
  it('only the host seats bots, up to capacity, and a bot never becomes host', () => {
    const { engine } = room();
    expect(engine.addBot('nobody').ok).toBe(false);
    expect(engine.addBot('p1').ok).toBe(true);
    expect(engine.addBot('p1').ok).toBe(true);
    expect(engine.addBot('p1').ok).toBe(false);
    expect(new Set(engine.getSnapshot().seats.map((s) => s.playerId)).size).toBe(3);
    engine.disconnect('p1');
    expect(engine.getSnapshot().hostId?.startsWith('bot_') ?? false).toBe(false);
  });

  it('plays its turn through the normal answer path without writing the ledger', async () => {
    const { engine, ledger } = room();
    engine.addBot('p1');
    const record = vi.spyOn(ledger, 'recordDraw');
    engine.startMatch('p1', 1);
    if (!engine.getSnapshot().activePlayerId!.startsWith('bot_')) engine.handleTimeout('p1');
    const move = engine.planBotMove(() => 0.5)!;
    expect(move.delayMs).toBeGreaterThan(0);
    expect(move.delayMs).toBeLessThan(engine.getSnapshot().turnDurationMs);
    const res = await engine.submitAnswer(move.playerId, move.answer!, 5_000);
    expect(res.valid).toBe(true);
    expect(record).not.toHaveBeenCalled();
    expect(engine.planBotMove()).toBeNull(); // now the human's turn
  });
});
