import { describe, expect, it } from 'vitest';
import { ALL_QUESTION_PACKS, findCuratedMatch, isSpellingFix } from '../packs';

const typed = (answer: string, text: string) => {
  const q = ALL_QUESTION_PACKS.find((p) => p.answers.some((a) => a.canonical === answer))!;
  const hit = findCuratedMatch(q, text);
  return hit && hit.confident !== false ? hit.answer.canonical : null;
};

describe('near-miss spellings', () => {
  it('forgives a dropped or swapped letter in a short name', () => {
    for (const [answer, text] of [['China', 'chna'], ['China', 'chin'], ['Chile', 'chle'], ['Peru', 'pru'], ['Venezuela', 'venezuele']]) {
      expect(typed(answer!, text!)).toBe(answer);
    }
  });
  it('does not forgive a different first letter or a changed one', () => {
    expect(typed('China', 'hina')).not.toBe('China');
    expect(typed('China', 'chia')).toBe('China');
    expect(typed('Peru', 'pert')).not.toBe('Peru');
  });
  it('flags typos as corrected, not other names', () => {
    expect(isSpellingFix('venezuele', 'Venezuela')).toBe(true);
    expect(isSpellingFix('uk', 'United Kingdom')).toBe(false);
  });
});
