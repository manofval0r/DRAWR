import { describe, expect, it } from 'vitest';
import {
  RARITY_TIERS,
  getRarityMeta,
  resolveRarityTier,
  scoreAnswer,
} from '../rarity';

describe('5-tier rarity system', () => {
  it('defines all five tiers in ascending order ending with Drawn Once', () => {
    expect(RARITY_TIERS).toEqual([
      'common',
      'clever',
      'obscure',
      'phantom',
      'drawn_once',
    ]);
  });

  it('assigns non-linear points so rare answers outweigh common farming', () => {
    expect(getRarityMeta('common').points).toBe(1);
    expect(getRarityMeta('clever').points).toBe(3);
    expect(getRarityMeta('obscure').points).toBe(8);
    expect(getRarityMeta('phantom').points).toBe(16);
    expect(getRarityMeta('drawn_once').points).toBe(30);
    expect(getRarityMeta('drawn_once').label).toBe('Drawn Once');
  });

  it('promotes an ultra-rare first-ever answer to drawn_once', () => {
    const tier = resolveRarityTier({ baseRarityScore: 0.96, globalDrawCount: 0 });
    expect(tier).toBe('drawn_once');
  });

  it('keeps an ultra-rare answer at phantom once it has already been drawn globally', () => {
    const tier = resolveRarityTier({ baseRarityScore: 0.96, globalDrawCount: 3 });
    expect(tier).toBe('phantom');
  });

  it('maps lower rarity scores to common, clever, and obscure', () => {
    expect(resolveRarityTier({ baseRarityScore: 0.15, globalDrawCount: 500 })).toBe('common');
    expect(resolveRarityTier({ baseRarityScore: 0.48, globalDrawCount: 80 })).toBe('clever');
    expect(resolveRarityTier({ baseRarityScore: 0.76, globalDrawCount: 12 })).toBe('obscure');
  });

  it('awards buzzer-beater flag when valid answer lands with under 1.5s left', () => {
    const result = scoreAnswer({
      baseRarityScore: 0.96,
      globalDrawCount: 0,
      remainingMs: 1200,
    });
    expect(result.tier).toBe('drawn_once');
    expect(result.points).toBe(30);
    expect(result.isBuzzerBeater).toBe(true);
    expect(result.leavesInkMark).toBe(true);
  });
});
