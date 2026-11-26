import { describe, expect, it } from 'vitest';
import {
  pickNextTurnPlayer,
  transferHostFifo,
  validateCircleCapacity,
} from '../room-rules';

describe('Room rules: turn clock and FIFO host migration', () => {
  it('validates circle capacities within 2 to 10 players', () => {
    expect(validateCircleCapacity(2, 10)).toEqual({ valid: true });
    expect(validateCircleCapacity(4, 8)).toEqual({ valid: true });
    expect(validateCircleCapacity(1, 5).valid).toBe(false);
    expect(validateCircleCapacity(6, 4).valid).toBe(false);
    expect(validateCircleCapacity(2, 11).valid).toBe(false);
  });

  it('advances clockwise in sequence mode and skips eliminated players', () => {
    const seats = [
      { playerId: 'p1', alive: true },
      { playerId: 'p2', alive: false },
      { playerId: 'p3', alive: true },
      { playerId: 'p4', alive: true },
    ];

    expect(pickNextTurnPlayer({ mode: 'sequence', seats, currentPlayerId: 'p1' })).toBe('p3');
    expect(pickNextTurnPlayer({ mode: 'sequence', seats, currentPlayerId: 'p4' })).toBe('p1');
  });

  it('picks a different alive player in random mode and never gives back-to-back turns', () => {
    const twoAlive = [
      { playerId: 'p1', alive: false },
      { playerId: 'p2', alive: true },
      { playerId: 'p3', alive: true },
    ];

    for (let seed = 0; seed < 100; seed++) {
      expect(
        pickNextTurnPlayer({ mode: 'random', seats: twoAlive, currentPlayerId: 'p2', seed }),
      ).toBe('p3');
      expect(
        pickNextTurnPlayer({ mode: 'random', seats: twoAlive, currentPlayerId: 'p3', seed }),
      ).toBe('p2');
    }

    const threeAlive = [
      { playerId: 'p1', alive: true },
      { playerId: 'p2', alive: true },
      { playerId: 'p3', alive: true },
    ];
    const seen = new Set<string>();
    for (let seed = 0; seed < 100; seed++) {
      const next = pickNextTurnPlayer({
        mode: 'random',
        seats: threeAlive,
        currentPlayerId: 'p2',
        seed,
      });
      expect(next).not.toBe('p2');
      expect(['p1', 'p3']).toContain(next);
      if (next) seen.add(next);
    }
    expect(seen.size).toBe(2);

    // At match start (currentPlayerId === null), any alive player is eligible
    const first = pickNextTurnPlayer({
      mode: 'random',
      seats: twoAlive,
      currentPlayerId: null,
      seed: 123,
    });
    expect(['p2', 'p3']).toContain(first);
  });

  it('transfers host to the earliest-joined active player when creator leaves or is not ready', () => {
    const players = [
      { playerId: 'creator', joinedAt: 100, connected: false, readyForNext: false },
      { playerId: 'third', joinedAt: 300, connected: true, readyForNext: true },
      { playerId: 'second', joinedAt: 200, connected: true, readyForNext: true },
    ];

    expect(transferHostFifo(players, 'creator', { requireReady: false })).toBe('second');
  });

  it('skips connected players who did not ready up for the next game when migrating host', () => {
    const players = [
      { playerId: 'creator', joinedAt: 100, connected: true, readyForNext: false },
      { playerId: 'second', joinedAt: 200, connected: true, readyForNext: false },
      { playerId: 'third', joinedAt: 300, connected: true, readyForNext: true },
    ];

    expect(transferHostFifo(players, 'creator', { requireReady: true })).toBe('third');
  });
});
