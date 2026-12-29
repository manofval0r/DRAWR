import { describe, expect, it } from 'vitest';
import {
  CachedLeaderboard,
  MAX_CLOVER_LEAVES,
  applyCloverReward,
  computeGraceDurationMs,
  resolveMatchWinners,
} from '@deepcut/shared';
import { CircleRoomEngine } from '../circle-room';
import { ALL_QUESTION_PACKS } from '../packs';
import { AnswerValidator } from '../validator';

function room(players: number, mode: 'sequence' | 'random' = 'sequence') {
  const engine = new CircleRoomEngine(
    { code: 'K7M2', title: 't', isPublic: true, minPlayers: 2, maxPlayers: 8, categories: ['countries'], mode, baseTurnDurationMs: 20_000 },
    new AnswerValidator(ALL_QUESTION_PACKS),
    ALL_QUESTION_PACKS,
  );
  for (let i = 1; i <= players; i++) engine.join({ playerId: `p${i}`, username: `P${i}`, mascot: 'owl' }, i);
  return engine;
}
const active = (e: CircleRoomEngine) => e.getSnapshot().activePlayerId!;
const leaves = (e: CircleRoomEngine, id: string) => e.getSnapshot().seats.find((s) => s.playerId === id)!.leaves;

describe('game rules', () => {
  it('knocked-out players hold no bonus slot and earn no streak', () => {
    const board = new CachedLeaderboard(['a', 'b', 'c'].map((playerId, joinedAt) => ({ playerId, joinedAt })));
    board.addPoints('a', 50);
    board.addPoints('b', 10);
    expect(board.hasBonusTime('c')).toBe(true);
    board.retire('a');
    expect(board.hasBonusTime('a')).toBe(false);
    expect(board.hasBonusTime('c')).toBe(true);
    expect(board.hasBonusTime('b')).toBe(false);
    for (let i = 0; i < 3; i++) board.completeQuestionAndCheckStreaks();
    expect(board.completeQuestionAndCheckStreaks()).toEqual(['b']);
    expect(board.getStandings()[0]!.playerId).toBe('a'); // points still count for the Rarity Crown
  });

  it('gives a last-leaf player the longer grace period', () => {
    expect(computeGraceDurationMs({ leaves: 1, hasTop40Bonus: false })).toBe(3_000);
    expect(computeGraceDurationMs({ leaves: 2, hasTop40Bonus: false })).toBe(2_200);
  });

  it('caps clover leaves', () => {
    expect(applyCloverReward(MAX_CLOVER_LEAVES)).toBe(MAX_CLOVER_LEAVES);
    expect(applyCloverReward(3)).toBe(4);
  });

  it('breaks a points tie for the Rarity Crown by leaves left', () => {
    const winners = resolveMatchWinners([
      { playerId: 'out', leaves: 0, points: 9 },
      { playerId: 'in', leaves: 2, points: 9 },
    ]);
    expect(winners.rarityWinnerId).toBe('in');
  });

  it('random order still gives everyone one turn per round', () => {
    const engine = room(4, 'random');
    engine.startMatch('p1', 99);
    const order: string[] = [];
    for (let i = 0; i < 8; i++) {
      order.push(active(engine));
      engine.handleTimeout(active(engine));
    }
    expect(new Set(order.slice(0, 4)).size).toBe(4);
    expect(new Set(order.slice(4)).size).toBe(4);
  });

  it('forgives one missed turn while disconnected, not two', () => {
    const engine = room(2);
    engine.startMatch('p1', 1);
    const dropped = active(engine);
    engine.disconnect(dropped);
    engine.handleTimeout(dropped);
    expect(leaves(engine, dropped)).toBe(3);
    engine.handleTimeout(active(engine));
    engine.handleTimeout(dropped);
    expect(leaves(engine, dropped)).toBe(2);
  });

  it('does not repeat a question in a rematch', () => {
    const engine = room(2);
    const first = new Set<string>();
    const play = (seen: Set<string>) => {
      engine.startMatch('p1', 5);
      while (engine.getSnapshot().status === 'playing') {
        seen.add(engine.getSnapshot().currentQuestion!.id);
        engine.handleTimeout(active(engine));
      }
    };
    play(first);
    const second = new Set<string>();
    play(second); // same seed: without memory it would replay the same prompts
    expect([...second].filter((id) => first.has(id))).toEqual([]);
  });
});

describe('avatar', () => {
  it('replaces a value that is not a known character before anyone sees it', () => {
    const engine = room(0);
    engine.join({ playerId: 'x', username: 'X', mascot: '<script>' as never });
    engine.join({ playerId: 'y', username: 'Y', mascot: 'kiwi' });
    expect(engine.getSnapshot().seats.map((s) => s.mascot)).toEqual(['plane', 'kiwi']);
  });
});
