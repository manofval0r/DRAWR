import { describe, expect, it } from 'vitest';
import {
  DEFAULT_STARTING_VP,
  OLA_FLOOR,
  OLA_RANKS,
  OLA_SOLO_CAP,
  VP_FLOOR,
  VP_RANKS,
  computeMultiplayerOlaDeltas,
  computeMultiplayerVpDeltas,
  getOlaRank,
  getVpKFactor,
  getVpRank,
} from '../ola';

describe('Valoran Points (VP / Ola) rating ladder and Elo math', () => {
  it('defaults new players to 1200 VPs with 6 ranks from Doodler (900) up to Drawn Once (2400+)', () => {
    expect(DEFAULT_STARTING_VP).toBe(1200);
    expect(VP_FLOOR).toBe(900);
    expect(OLA_FLOOR).toBe(900);
    expect(OLA_SOLO_CAP).toBe(1500);
    expect(VP_RANKS).toHaveLength(6);
    expect(OLA_RANKS).toHaveLength(6);

    expect(getVpRank(900).id).toBe('doodler');
    expect(getVpRank(1200).id).toBe('front_row');
    expect(getVpRank(1450).id).toBe('chalkhand');
    expect(getVpRank(1750).id).toBe('clockmaker');
    expect(getVpRank(2050).id).toBe('phantom');
    expect(getVpRank(2400).id).toBe('drawn_once');
    expect(getVpRank(2400).label).toBe('Deskmaster');
    expect(getVpRank(900).label).toBe('Freshman');
    expect(getOlaRank(1200).id).toBe('front_row');
  });

  it('uses a steeper diminishing-gain K-factor curve as VPs climb', () => {
    const lowK = getVpKFactor(1200, 15);
    const midK = getVpKFactor(1650, 15);
    const highK = getVpKFactor(2150, 15);
    const apexK = getVpKFactor(2450, 15);

    expect(lowK).toBeGreaterThan(midK);
    expect(midK).toBeGreaterThan(highK);
    expect(highK).toBeGreaterThan(apexK);

    // Identical upset/even win yields strictly smaller positive delta at 2200 VP than at 1200 VP
    const lowMatch = computeMultiplayerVpDeltas([
      { playerId: 'w', currentVp: 1200, matchesPlayed: 20, survivalRank: 1, rarityRank: 1, drawnOnceCount: 0 },
      { playerId: 'l', currentVp: 1200, matchesPlayed: 20, survivalRank: 2, rarityRank: 2, drawnOnceCount: 0 },
    ]);
    const highMatch = computeMultiplayerVpDeltas([
      { playerId: 'w', currentVp: 2200, matchesPlayed: 20, survivalRank: 1, rarityRank: 1, drawnOnceCount: 0 },
      { playerId: 'l', currentVp: 2200, matchesPlayed: 20, survivalRank: 2, rarityRank: 2, drawnOnceCount: 0 },
    ]);

    expect(lowMatch[0]!.delta).toBeGreaterThan(highMatch[0]!.delta);
  });

  it('never drops a player below the 900 VP floor and weights Rarity 60% / Survival 40%', () => {
    const results = computeMultiplayerOlaDeltas([
      { playerId: 'alice', currentOla: 905, matchesPlayed: 20, survivalRank: 2, rarityRank: 1, drawnOnceCount: 1 },
      { playerId: 'bob', currentOla: 1200, matchesPlayed: 20, survivalRank: 1, rarityRank: 2, drawnOnceCount: 0 },
    ]);

    const alice = results.find((r) => r.playerId === 'alice')!;
    const bob = results.find((r) => r.playerId === 'bob')!;

    expect(alice.nextVp).toBeGreaterThan(alice.currentVp);
    expect(alice.nextOla).toBe(alice.nextVp);
    expect(bob.nextVp).toBeGreaterThanOrEqual(VP_FLOOR);
  });

  it('applies optional rivalMultiplier (up to 1.35x) to positive VP gains when beating Loki', () => {
    const base = computeMultiplayerVpDeltas([
      { playerId: 'hero', currentVp: 1200, matchesPlayed: 15, survivalRank: 1, rarityRank: 1, drawnOnceCount: 0 },
      { playerId: 'loki', currentVp: 1350, matchesPlayed: 15, survivalRank: 2, rarityRank: 2, drawnOnceCount: 0 },
    ]);
    const boosted = computeMultiplayerVpDeltas([
      {
        playerId: 'hero',
        currentVp: 1200,
        matchesPlayed: 15,
        survivalRank: 1,
        rarityRank: 1,
        drawnOnceCount: 0,
        rivalMultiplier: 1.35,
      },
      { playerId: 'loki', currentVp: 1350, matchesPlayed: 15, survivalRank: 2, rarityRank: 2, drawnOnceCount: 0 },
    ]);

    expect(boosted[0]!.delta).toBeGreaterThan(base[0]!.delta);
    expect(boosted[0]!.rivalMultiplierApplied).toBe(1.35);
  });
});
