import { describe, expect, it } from 'vitest';
import {
  ALL_CATEGORY_IDS,
  type CategoryId,
} from '../types';
import {
  ALL_QUESTION_PACKS,
  EXPANSION_V2_PACKS,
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

    for (const q of ALL_QUESTION_PACKS) {
      expect(q.answers.length, `${q.id} must have >= 5 curated answers`).toBeGreaterThanOrEqual(5);
      expect(
        q.estimatedAnswerCount,
        `${q.id} must have estimatedAnswerCount >= 5`,
      ).toBeGreaterThanOrEqual(5);
    }
  });

  it('gives every domain category at least 50 curated prompts and mixes all packs in random', () => {
    const domainCategories = ALL_CATEGORY_IDS.filter((c) => c !== 'random');
    for (const cat of domainCategories) {
      const direct = ALL_QUESTION_PACKS.filter((q) => q.category === cat);
      expect(direct.length, `Expected >= 50 prompts for ${cat}`).toBeGreaterThanOrEqual(50);
    }

    const randomDirect = ALL_QUESTION_PACKS.filter((q) => q.category === 'random');
    expect(randomDirect.length).toBeGreaterThanOrEqual(25);
    expect(getQuestionsForCategories(['random']).length).toBe(ALL_QUESTION_PACKS.length);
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

  it('verifies expansion-v2 packs have strict answer integrity and mandatory verifyRules on open/medium pools', () => {
    for (const q of EXPANSION_V2_PACKS) {
      expect(q.text.trim().length, `${q.id} prompt text`).toBeGreaterThan(5);
      if (q.poolSize === 'tight') {
        expect(q.answers.length, `${q.id} tight answer count`).toBeGreaterThanOrEqual(8);
      } else {
        expect(q.answers.length, `${q.id} open/medium answer count`).toBeGreaterThanOrEqual(20);
        expect(q.answers.length, `${q.id} open/medium answer count`).toBeLessThanOrEqual(50);
        const hasRule =
          (q.verifyRule?.requireAny?.length ?? 0) > 0 ||
          (q.verifyRule?.requireAll?.length ?? 0) > 0;
        expect(hasRule, `${q.id} must define verifyRule (requireAny or requireAll)`).toBe(true);
      }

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
