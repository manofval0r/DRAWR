import { BOT_MASCOTS, MASCOTS, PLAYER_MASCOTS } from '@deepcut/shared';
import { describe, expect, it } from 'vitest';
import { BIRDS, birdOf, castBirds } from '../far/birds';

describe('characters', () => {
  it('has one drawing per saved id, in the shared order', () => {
    expect(BIRDS.map((b) => b.id)).toEqual([...MASCOTS]);
  });
  it('gives a pick to whoever joined first and never repeats a character', () => {
    const all = castBirds(Array.from({ length: 10 }, (_, i) => ({ playerId: `p${i}`, mascot: i === 9 ? 'peacock' : 'plane' })));
    expect(all.get('p0')).toBe(birdOf('plane'));
    expect(all.get('p9')).toBe(birdOf('peacock'));
    expect(new Set(all.values()).size).toBe(10);
  });
  it('never lets a player look like the bot they face', () => {
    expect(PLAYER_MASCOTS.some((m) => BOT_MASCOTS.includes(m))).toBe(false);
    const all = castBirds([...Array.from({ length: 7 }, (_, i) => ({ playerId: `p${i}`, mascot: 'plane' })), { playerId: 'bot_valor', mascot: 'owl' }]);
    expect(all.get('bot_valor')).toBe(birdOf('owl'));
    expect([...all].filter(([id]) => id !== 'bot_valor').some(([, i]) => i === birdOf('owl') || i === birdOf('mask'))).toBe(false);
  });
  it('copes with an unknown id from another version', () => {
    expect(castBirds([{ playerId: 'a', mascot: '???' }]).get('a')).toBe(0);
  });
});
