import { describe, expect, it } from 'vitest';
import { TIER_ORDER } from '../far/tokens';
import { computeSky, dialAt, fitText, heroAt, kindOf, placeMarks, textWidth } from '../far/layout';

const PROMPTS = ['Animals that end in K', 'Famous people born in a country that no longer exists under the name it had on the day they were born', 'Pneumonoultramicroscopicsilicovolcanoconiosis'.repeat(2)];
const VIEWS = [[390, 844, 47, 0], [360, 640, 24, 0], [320, 568, 20, 0], [844, 390, 0, 47], [667, 375, 0, 0], [740, 360, 0, 24], [1440, 900, 0, 0], [768, 1024, 20, 0]] as const;
const marks = Array.from({ length: 14 }, (_, i) => ({ id: `${i}`, tier: TIER_ORDER[i % 5]!, word: i % 4 ? 'Springbok' : 'Lesser long-nosed springbok of the western Kalahari' }));

describe('Far Field layout', () => {
  it('checks height before width', () => {
    expect(kindOf(932, 430)).toBe('short');
    expect(kindOf(1440, 900)).toBe('wide');
    expect(kindOf(390, 844)).toBe('tall');
  });
  it.each(VIEWS)('keeps text, sun and answers apart at %ix%i', (W, H, top, side) => {
    for (const title of PROMPTS) for (const fs of [1, 1.3]) {
      const kind = kindOf(W, H), typing = kind === 'short';
      const s = computeSky({ W, H, insets: { top, right: side, bottom: 0, left: side }, fs, side: false, panel: 0, dock: typing ? 168 : kind === 'wide' ? 120 : 320, title, max: 84, share: typing ? 0.66 : 0.58, before: 0, after: 0, crowd: 0, crowdSlots: 0, duel: true, sun: true });
      expect(s.fit.width).toBeLessThanOrEqual(s.hw + 1);
      expect(s.oy - s.hh).toBeGreaterThanOrEqual(s.topB);
      expect(s.fit.height).toBeLessThanOrEqual(s.hh + 1);
      const [x, y] = dialAt(s), r = s.dial / 2;
      expect(Math.abs(x - W / 2)).toBeLessThan(1);
      if (H > 600) expect(y + r).toBeLessThanOrEqual(s.oy - s.hh + 1);
      const [ax] = heroAt(s, true), [bx, by] = heroAt(s, false);
      expect(ax).toBeGreaterThanOrEqual(side); expect(bx + s.hero).toBeLessThanOrEqual(W - side); expect(ax + s.hero).toBeLessThan(bx);
      if (s.wing) expect(s.text.x0).toBeGreaterThanOrEqual(ax + s.hero); else expect(by).toBeGreaterThanOrEqual(s.oy - s.row - 1);
      const p = placeMarks(s, marks), all = [...p.guides, ...p.marks];
      expect(p.marks.length + p.more).toBe(marks.length);
      all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y).toBe(false)));
    }
  });
  it('breaks a word only when it cannot fit, and always stays inside', () => {
    const f = fitText(PROMPTS[2]!, 200, 120, 84);
    for (const l of f.lines) expect(textWidth(l, f.font, f.size)).toBeLessThanOrEqual(200);
    expect(f.height).toBeLessThanOrEqual(120);
    expect(fitText('Duck', 300, 90, 84).lines).toEqual(['Duck']);
  });
});

it('lists most of the taken answers on a 320px phone, above the question', () => {
  const s = computeSky({ W: 320, H: 568, insets: { top: 0, right: 0, bottom: 0, left: 0 }, fs: 1, side: false, panel: 0, dock: 293, title: 'Name a country ending in the letter A.', max: 84, share: 0.62, before: 0, after: 0, crowd: 0, crowdSlots: 0, duel: true, sun: true, headroom: 56 });
  const marks = Array.from({ length: 9 }, (_, i) => ({ id: `${i}`, tier: 'common' as const, word: `Bosnia and Herzegovina ${i}` }));
  const p = placeMarks(s, marks);
  expect(p.marks.length).toBeGreaterThanOrEqual(5);
  expect(p.marks.length + p.more).toBe(9);
  for (const m of p.marks) expect(m.y + m.h).toBeLessThanOrEqual(s.oy - s.hh);
});

it('keeps a long message title to three lines on a phone', async () => {
  const { fitText } = await import('../far/layout');
  expect(fitText('No room with that code', 350, 300, 48).lines.length).toBeLessThanOrEqual(3);
});
