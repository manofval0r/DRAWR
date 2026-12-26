import { BOT_MASCOTS, MASCOTS, PLAYER_MASCOTS } from '@deepcut/shared';
import { describe, expect, it } from 'vitest';
import { VISORS, visorOf, seatVisors } from '../far/visors';

describe('characters', () => {
  it('has one drawing per saved id, in the shared order', () => {
    expect(VISORS.map((b) => b.id)).toEqual([...MASCOTS]);
  });
  it('gives a pick to whoever joined first and never repeats a character', () => {
    const all = seatVisors(Array.from({ length: 10 }, (_, i) => ({ playerId: `p${i}`, mascot: i === 9 ? 'peacock' : 'plane' })));
    expect(all.get('p0')).toBe(visorOf('plane'));
    expect(all.get('p9')).toBe(visorOf('peacock'));
    expect(new Set(all.values()).size).toBe(10);
  });
  it('never lets a player look like the bot they face', () => {
    expect(PLAYER_MASCOTS.some((m) => BOT_MASCOTS.includes(m))).toBe(false);
    const all = seatVisors([...Array.from({ length: 7 }, (_, i) => ({ playerId: `p${i}`, mascot: 'plane' })), { playerId: 'bot_valor', mascot: 'owl' }]);
    expect(all.get('bot_valor')).toBe(visorOf('owl'));
    expect([...all].filter(([id]) => id !== 'bot_valor').some(([, i]) => i === visorOf('owl') || i === visorOf('mask'))).toBe(false);
  });
  it('copes with an unknown id from another version', () => {
    expect(seatVisors([{ playerId: 'a', mascot: '???' }]).get('a')).toBe(0);
  });
});
