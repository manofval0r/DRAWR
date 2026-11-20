import { describe, expect, it } from 'vitest';
import type { CategoryId } from '@deepcut/shared';
import { ALL_QUESTION_PACKS, getQuestionsForCategories } from '../packs';

const REQUIRED_CATEGORIES: CategoryId[] = [
  'sports',
  'countries',
  'movies',
  'famous_people',
  'music',
  'superheroes',
  'korea',
];

describe('Curated 6-category question packs', () => {
  it('covers all 6 starter categories with multiple non-trivial prompts each', () => {
    for (const cat of REQUIRED_CATEGORIES) {
      const qs = getQuestionsForCategories([cat]);
      expect(qs.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('includes the signature Countries prompts across Tight, Medium, and Open pools', () => {
    const countries = getQuestionsForCategories(['countries']);
    const texts = countries.map((q) => q.text.toLowerCase());
    expect(texts.some((t) => t.includes('ending with') && t.includes('a'))).toBe(true);
    expect(texts.some((t) => t.includes('world war i') || t.includes('wwi'))).toBe(true);
    expect(texts.some((t) => t.includes('attack on titan'))).toBe(true);
  });

  it('validates every answer entry has a canonical label and 0..1 rarity score', () => {
    expect(ALL_QUESTION_PACKS.length).toBeGreaterThanOrEqual(18);
    for (const q of ALL_QUESTION_PACKS) {
      expect(q.answers.length).toBeGreaterThanOrEqual(4);
      for (const a of q.answers) {
        expect(a.canonical.trim().length).toBeGreaterThan(0);
        expect(a.baseRarityScore).toBeGreaterThanOrEqual(0);
        expect(a.baseRarityScore).toBeLessThanOrEqual(1);
      }
    }
  });
});
