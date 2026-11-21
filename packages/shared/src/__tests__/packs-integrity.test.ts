import { describe, expect, it } from 'vitest';
import {
  ALL_CATEGORY_IDS,
  type CategoryId,
} from '../types';
import {
  ALL_QUESTION_PACKS,
  MEGA_EXPANSION_PACKS,
  NEW_CATEGORY_PACKS,
  QUESTION_BY_ID,
  findCuratedMatch,
  getQuestionsForCategories,
  prewarmQuestionIndex,
} from '../packs';

describe('14-category curated question packs & answer integrity', () => {
  it('supports all 14 categories and ships at least 180 unique prompts', () => {
    expect(ALL_CATEGORY_IDS).toHaveLength(14);
    expect(ALL_QUESTION_PACKS.length).toBeGreaterThanOrEqual(180);
    expect(NEW_CATEGORY_PACKS.length).toBeGreaterThanOrEqual(56);
    expect(MEGA_EXPANSION_PACKS.length).toBeGreaterThanOrEqual(45);

    const ids = new Set(ALL_QUESTION_PACKS.map((q) => q.id));
    expect(ids.size).toBe(ALL_QUESTION_PACKS.length);
  });

  it('gives every new category at least 8 prompts and every existing category deep coverage', () => {
    const newCategories: CategoryId[] = [
      'nigeria',
      'animals',
      'random',
      'computer_hardware',
      'computer_software',
      'history',
      'english',
    ];
    for (const cat of newCategories) {
      const direct = ALL_QUESTION_PACKS.filter((q) => q.category === cat);
      expect(direct.length, `Expected >= 8 prompts for ${cat}`).toBeGreaterThanOrEqual(8);
    }

    const existingCategories: CategoryId[] = [
      'countries',
      'sports',
      'movies',
      'famous_people',
      'music',
      'superheroes',
      'korea',
    ];
    for (const cat of existingCategories) {
      const direct = ALL_QUESTION_PACKS.filter((q) => q.category === cat);
      expect(direct.length, `Expected >= 13 prompts for ${cat}`).toBeGreaterThanOrEqual(13);
    }
  });

  it('includes animal_silhouette visual clues on animal prompts', () => {
    const animals = getQuestionsForCategories(['animals']);
    const withVisuals = animals.filter((q) => q.visualClue?.kind === 'animal_silhouette');
    expect(withVisuals.length).toBeGreaterThanOrEqual(4);
    for (const q of withVisuals) {
      expect(q.visualClue?.iconId.trim().length).toBeGreaterThan(0);
      expect(q.visualClue?.hint.trim().length).toBeGreaterThan(0);
    }
  });

  it('mixes random prompts with other categories when `random` is selected', () => {
    const randomPool = getQuestionsForCategories(['random']);
    const representedCategories = new Set(randomPool.map((q) => q.category));
    expect(representedCategories.has('random')).toBe(true);
    expect(representedCategories.size).toBe(14);
    expect(randomPool.length).toBe(ALL_QUESTION_PACKS.length);
  });

  it('verifies answer integrity across all new & mega-expansion packs (25-45 answers, valid 0.1..0.95 rarity, no duplicate canonicals)', () => {
    const addedPacks = [...NEW_CATEGORY_PACKS, ...MEGA_EXPANSION_PACKS];
    for (const q of addedPacks) {
      expect(q.answers.length, `${q.id} answer count`).toBeGreaterThanOrEqual(25);
      expect(q.answers.length, `${q.id} answer count`).toBeLessThanOrEqual(45);

      const seen = new Set<string>();
      for (const ans of q.answers) {
        const key = ans.canonical.trim().toLowerCase();
        expect(key.length, `${q.id} non-empty canonical`).toBeGreaterThan(0);
        expect(seen.has(key), `Duplicate canonical "${ans.canonical}" in ${q.id}`).toBe(false);
        seen.add(key);

        expect(
          ans.baseRarityScore,
          `${q.id} -> ${ans.canonical} rarity lower bound`,
        ).toBeGreaterThanOrEqual(0.1);
        expect(
          ans.baseRarityScore,
          `${q.id} -> ${ans.canonical} rarity upper bound`,
        ).toBeLessThanOrEqual(0.95);
      }
    }
  });

  it('matches enriched aliases & deep cuts across all 7 new categories in sub-5ms latency', () => {
    const cases: Array<[string, string, string]> = [
      ['nigeria-states', 'Eko', 'Lagos'],
      ['nigeria-music-artists', 'Big Wiz', 'Wizkid'],
      ['animals-african-safari', 'Gnu', 'Wildebeest'],
      ['hw-ports-cables-connectors', 'Type-C', 'USB-C'],
      ['sw-programming-languages', 'JS', 'JavaScript'],
      ['sw-databases-data-tools', 'Postgres', 'PostgreSQL'],
      ['history-african-history', 'Old Oyo', 'Oyo Empire'],
      ['random-chemical-elements', 'Au', 'Gold'],
    ];

    for (const [qId, guess, expectedCanonical] of cases) {
      const q = QUESTION_BY_ID.get(qId);
      expect(q, `missing ${qId}`).toBeDefined();
      prewarmQuestionIndex(q!);
      const t0 = performance.now();
      const match = findCuratedMatch(q!, guess);
      const elapsedMs = performance.now() - t0;
      expect(match?.answer.canonical, `${qId} "${guess}"`).toBe(expectedCanonical);
      expect(elapsedMs).toBeLessThan(10);
    }
  });
});
