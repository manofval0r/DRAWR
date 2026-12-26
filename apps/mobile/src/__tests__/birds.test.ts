import { MASCOTS } from '@deepcut/shared';
import { describe, expect, it } from 'vitest';
import { BIRDS, birdOf, castBirds } from '../far/birds';

describe('characters', () => {
  it('has one drawing per saved id, in the shared order', () => {
    expect(BIRDS.map((b) => b.id)).toEqual([...MASCOTS]);
  });
  it('gives a pick to whoever joined first and never repeats a character', () => {
    const all = castBirds(Array.from({ length: 10 }, (_, i) => ({ playerId: `p${i}`, mascot: i === 9 ? 'peacock' : 'owl' })));
    expect(all.get('p0')).toBe(birdOf('owl'));
    expect(all.get('p9')).toBe(birdOf('peacock'));
    expect(new Set(all.values()).size).toBe(10);
  });
  it('copes with an unknown id from another version', () => {
    expect(castBirds([{ playerId: 'a', mascot: '???' }]).get('a')).toBe(0);
  });
});
