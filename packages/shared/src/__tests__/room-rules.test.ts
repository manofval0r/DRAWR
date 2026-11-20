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

  it('picks an alive player in random mode using a deterministic seed', () => {
    const seats = [
      { playerId: 'p1', alive: false },
      { playerId: 'p2', alive: true },
      { playerId: 'p3', alive: true },
    ];

    const picked = pickNextTurnPlayer({ mode: 'random', seats, currentPlayerId: 'p2', seed: 123 });
    expect(['p2', 'p3']).toContain(picked);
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
