import { describe, expect, it } from 'vitest';
import {
  ALL_QUESTION_PACKS,
  damerauLevenshtein,
  findCuratedMatch,
  getAutocompleteSuggestions,
  shuffleQuestions,
  type CuratedQuestion,
} from '../packs';

describe('docs/research Post-Submit Rescue, Damerau-Levenshtein, Phonetic & Shorthand Engine', () => {
  const africaQ = ALL_QUESTION_PACKS.find((q) => q.id === 'countries-in-africa')!;
  const asiaQ = ALL_QUESTION_PACKS.find((q) => q.id === 'countries-in-asia')!;
  const moviesQ = ALL_QUESTION_PACKS.find((q) => q.id === 'movies-one-word-pre-2000')!;
  const europeQ = ALL_QUESTION_PACKS.find((q) => q.id === 'countries-in-europe')!;
  const countriesA = ALL_QUESTION_PACKS.find((q) => q.id === 'countries-ending-a')!;
  const koreaDramas = ALL_QUESTION_PACKS.find((q) => q.id === 'korea-kdramas')!;
  const koreaLandmarks = ALL_QUESTION_PACKS.find((q) => q.id === 'korea-landmarks-palaces')!;

  it('treats adjacent thumb-swaps as distance 1 via Damerau-Levenshtein', () => {
    expect(damerauLevenshtein('iwzard', 'wizard')).toBe(1);
    expect(damerauLevenshtein('koera', 'korea')).toBe(1);

    expect(findCuratedMatch(asiaQ, 'koera')?.answer.canonical).toBe('South Korea');
    expect(findCuratedMatch(moviesQ, 'alien')?.answer.canonical).toBe('Alien');
    expect(findCuratedMatch(moviesQ, 'alieb')?.answer.canonical).toBe('Alien');
  });

  it('rescues phonetic & prefix inputs ("kong" -> Congo, "kore" -> South Korea, "phrans" -> France, "gyongbokgung")', () => {
    const kong = findCuratedMatch(africaQ, 'kong');
    expect(kong?.answer.canonical).toBe('Congo');
    expect(kong?.rescued).toBe(true);

    const kore = findCuratedMatch(asiaQ, 'kore');
    expect(kore?.answer.canonical).toBe('South Korea');

    // When South Korea is already drawn, "kore" resolves cleanly to unused North Korea
    const nextKore = findCuratedMatch(asiaQ, 'kore', new Set(['south korea']));
    expect(nextKore?.answer.canonical).toBe('North Korea');

    expect(findCuratedMatch(europeQ, 'phrans')?.answer.canonical).toBe('France');
    expect(findCuratedMatch(koreaLandmarks, 'gyongbokgung')?.answer.canonical).toBe('Gyeongbokgung');
  });

  it('handles shorthand partial answers ("wizard"/"wisard" -> The Wizard of Oz, acronyms, multi-token subsets) while guarding generic words', () => {
    const fantasyQ: CuratedQuestion = {
      id: 'test-fantasy',
      category: 'movies',
      text: 'Classic fantasy films',
      poolSize: 'medium',
      estimatedAnswerCount: 15,
      answers: [
        { canonical: 'The Wizard of Oz', baseRarityScore: 0.2 },
        { canonical: 'The Lord of the Rings', baseRarityScore: 0.15 },
        { canonical: 'The Lion King', baseRarityScore: 0.12 },
        { canonical: 'King Arthur', baseRarityScore: 0.45 },
        { canonical: 'King Kong', baseRarityScore: 0.3 },
        { canonical: 'The Return of the King', baseRarityScore: 0.35 },
        { canonical: 'Pan\'s Labyrinth', baseRarityScore: 0.6 },
        { canonical: 'The NeverEnding Story', baseRarityScore: 0.5 },
        { canonical: 'Stardust', baseRarityScore: 0.65 },
        { canonical: 'Willow', baseRarityScore: 0.7 },
      ],
    };

    expect(findCuratedMatch(fantasyQ, 'wizard')?.answer.canonical).toBe('The Wizard of Oz');
    expect(findCuratedMatch(fantasyQ, 'wisard')?.answer.canonical).toBe('The Wizard of Oz');
    expect(findCuratedMatch(fantasyQ, 'lotr')?.answer.canonical).toBe('The Lord of the Rings');

    // Generic token "king" appears in 40% of answers -> blocked from ambiguous 1-word shorthand!
    expect(findCuratedMatch(fantasyQ, 'king')).toBeNull();

    // Multi-token subset rescue on real K-Drama pack
    expect(findCuratedMatch(koreaDramas, 'scarlet ryeo')?.answer.canonical).toBe(
      'Moon Lovers: Scarlet Heart Ryeo',
    );
  });

  it('matches Badlands, Airport, Alien, Gladiator, Memento, and Snatch in one-word movies', () => {
    for (const title of ['badlands', 'airport', 'alien', 'gladiator', 'memento', 'snatch']) {
      expect(findCuratedMatch(moviesQ, title), `Expected ${title} to match`).not.toBeNull();
    }
  });

  it('never spoils Obscure/Phantom/Drawn Once answers in casual autocomplete hints', () => {
    // "Andorra" has baseRarityScore 0.95 (Drawn Once) -> must NOT leak when typing "and"!
    const andSug = getAutocompleteSuggestions(countriesA, 'and');
    expect(andSug.some((s) => s.canonical === 'Andorra')).toBe(false);

    // Common/Clever answers still appear when hints are enabled
    const kongSug = getAutocompleteSuggestions(africaQ, 'kong');
    expect(kongSug.some((s) => s.canonical === 'Congo')).toBe(true);

    const koreSug = getAutocompleteSuggestions(asiaQ, 'kore');
    expect(koreSug.some((s) => s.canonical === 'South Korea')).toBe(true);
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
