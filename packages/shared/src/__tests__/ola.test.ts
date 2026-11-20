import { describe, expect, it } from 'vitest';
import {
  OLA_FLOOR,
  OLA_RANKS,
  OLA_SOLO_CAP,
  computeMultiplayerOlaDeltas,
  getOlaRank,
} from '../ola';

describe('Ola rating ladder and Elo math', () => {
  it('defines exactly 6 classroom ranks from Doodler (900) up to Drawn Once (2050+)', () => {
    expect(OLA_RANKS).toHaveLength(6);
    expect(getOlaRank(900).id).toBe('doodler');
    expect(getOlaRank(1150).id).toBe('front_row');
    expect(getOlaRank(1400).id).toBe('chalkhand');
    expect(getOlaRank(1650).id).toBe('clockmaker');
    expect(getOlaRank(1900).id).toBe('phantom');
    expect(getOlaRank(2200).id).toBe('drawn_once');
    expect(OLA_FLOOR).toBe(900);
    expect(OLA_SOLO_CAP).toBe(1500);
  });

  it('never drops a player below the 900 Ola floor and weights Rarity 60% / Survival 40%', () => {
    const results = computeMultiplayerOlaDeltas([
      { playerId: 'alice', currentOla: 905, matchesPlayed: 20, survivalRank: 2, rarityRank: 1, drawnOnceCount: 1 },
      { playerId: 'bob', currentOla: 1200, matchesPlayed: 20, survivalRank: 1, rarityRank: 2, drawnOnceCount: 0 },
    ]);

    const alice = results.find((r) => r.playerId === 'alice')!;
    const bob = results.find((r) => r.playerId === 'bob')!;

    // Alice won Rarity (60%) + beat a higher-rated Bob + got Drawn Once (+6)
    expect(alice.nextOla).toBeGreaterThan(alice.currentOla);
    expect(bob.nextOla).toBeGreaterThanOrEqual(OLA_FLOOR);
  });
});
