import { describe, expect, it } from 'vitest';
import {
  ALL_QUESTION_PACKS,
  findCuratedMatch,
  getAutocompleteSuggestions,
  shuffleQuestions,
} from '../packs';

describe('smart fuzzy, phonetic & prefix matcher', () => {
  const africaQ = ALL_QUESTION_PACKS.find((q) => q.id === 'countries-in-africa')!;
  const asiaQ = ALL_QUESTION_PACKS.find((q) => q.id === 'countries-in-asia')!;
  const moviesQ = ALL_QUESTION_PACKS.find((q) => q.id === 'movies-one-word-pre-2000')!;
  const europeQ = ALL_QUESTION_PACKS.find((q) => q.id === 'countries-in-europe')!;

  it('matches phonetic sound-alikes like "kong" -> Congo and "kore" -> South Korea', () => {
    const kong = findCuratedMatch(africaQ, 'kong');
    expect(kong?.answer.canonical).toBe('Congo');

    const kore = findCuratedMatch(asiaQ, 'kore');
    expect(kore?.answer.canonical).toBe('South Korea');

    // When South Korea is already used, "kore" resolves cleanly to unused North Korea
    const used = new Set(['south korea']);
    const nextKore = findCuratedMatch(asiaQ, 'kore', used);
    expect(nextKore?.answer.canonical).toBe('North Korea');

    const phrans = findCuratedMatch(europeQ, 'phrans');
    expect(phrans?.answer.canonical).toBe('France');
  });

  it('matches Badlands, Airport, Alien, Gladiator, Memento, and Snatch in one-word movies', () => {
    for (const title of ['badlands', 'airport', 'alien', 'gladiator', 'memento', 'snatch']) {
      const m = findCuratedMatch(moviesQ, title);
      expect(m, `Expected ${title} to match`).not.toBeNull();
    }
  });

  it('provides live autocomplete suggestions starting at 3 characters and skips used answers', () => {
    expect(getAutocompleteSuggestions(africaQ, 'ko')).toEqual([]);

    const kongSug = getAutocompleteSuggestions(africaQ, 'kong');
    expect(kongSug.some((s) => s.canonical === 'Congo')).toBe(true);

    const koreSug = getAutocompleteSuggestions(asiaQ, 'kore');
    expect(koreSug.some((s) => s.canonical === 'South Korea')).toBe(true);

    const filteredSug = getAutocompleteSuggestions(asiaQ, 'kore', new Set(['south korea']));
    expect(filteredSug.some((s) => s.canonical === 'South Korea')).toBe(false);
    expect(filteredSug.some((s) => s.canonical === 'North Korea')).toBe(true);
  });

  it('shuffles questions into non-repeating sequences and avoids back-to-back repeats', () => {
    expect(ALL_QUESTION_PACKS.length).toBeGreaterThanOrEqual(42);
    const first = ALL_QUESTION_PACKS[0]!;
    const shuffled = shuffleQuestions(ALL_QUESTION_PACKS, first.id);
    expect(shuffled.length).toBe(ALL_QUESTION_PACKS.length);
    expect(shuffled[0]?.id).not.toBe(first.id);
    expect(new Set(shuffled.map((q) => q.id)).size).toBe(ALL_QUESTION_PACKS.length);
  });
});
