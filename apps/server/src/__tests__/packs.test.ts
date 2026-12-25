import { describe, expect, it } from 'vitest';
import { ALL_CATEGORY_IDS, type CategoryId } from '@deepcut/shared';
import { ALL_QUESTION_PACKS, getQuestionsForCategories } from '../packs';

const REQUIRED_CATEGORIES: CategoryId[] = [
  'sports',
  'countries',
  'movies',
  'famous_people',
  'music',
  'superheroes',
  'korea',
  'nigeria',
  'animals',
  'random',
  'computer_hardware',
  'computer_software',
  'history',
  'english',
];

describe('Curated 14-category question packs', () => {
  it('covers all 14 categories with at least 8 non-trivial prompts each', () => {
    expect(REQUIRED_CATEGORIES).toHaveLength(14);
    expect(ALL_CATEGORY_IDS).toHaveLength(14);
    for (const cat of REQUIRED_CATEGORIES) {
      const qs = getQuestionsForCategories([cat]);
      expect(qs.length).toBeGreaterThanOrEqual(8);
    }
  });

  it('includes the signature Countries prompts across Tight, Medium, and Open pools', () => {
    const countries = getQuestionsForCategories(['countries']);
    const texts = countries.map((q) => (q.judgeText ?? q.text).toLowerCase());
    expect(texts.some((t) => t.includes('ending with') && t.includes('a'))).toBe(true);
    expect(texts.some((t) => t.includes('world war i') || t.includes('wwi'))).toBe(true);
    expect(texts.some((t) => t.includes('attack on titan'))).toBe(true);
  });

  it('includes SVG animal_silhouette visualClue prompts in Animals and mixes extra packs for Random', () => {
    const animals = getQuestionsForCategories(['animals']);
    const withClues = animals.filter((q) => q.visualClue?.kind === 'animal_silhouette');
    expect(withClues.length).toBeGreaterThanOrEqual(3);

    const randomPool = getQuestionsForCategories(['random']);
    const uniqueCats = new Set(randomPool.map((q) => q.category));
    expect(uniqueCats.has('random')).toBe(true);
    expect(uniqueCats.size).toBeGreaterThanOrEqual(2);
  });

  it('validates all 192+ packs have canonical labels and 0..1 rarity scores', () => {
    expect(ALL_QUESTION_PACKS.length).toBeGreaterThanOrEqual(192);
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
