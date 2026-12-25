import { describe, expect, it } from 'vitest';
import {
  EMPTY_PROGRESS_STATS,
  evaluateAchievements,
  getOlaRankProgress,
} from '../achievements';
import { getQuestionsForCategories } from '../packs';

describe('Korea category pack and visual achievements / Ola progress', () => {
  it('ships rich Korea prompts covering K-Dramas, dynasties/titles, actors, and culture', () => {
    const korea = getQuestionsForCategories(['korea']);
    expect(korea.length).toBeGreaterThanOrEqual(6);
    const texts = korea.map((q) => (q.judgeText ?? q.text).toLowerCase());
    expect(texts.some((t) => t.includes('k-drama'))).toBe(true);
    expect(texts.some((t) => t.includes('dynasties'))).toBe(true);
    expect(texts.some((t) => t.includes('actors'))).toBe(true);
    expect(texts.some((t) => t.includes('dishes'))).toBe(true);
  });

  it('tracks achievement progress and unlocks milestones accurately', () => {
    const base = evaluateAchievements(EMPTY_PROGRESS_STATS);
    expect(base).toHaveLength(6);
    expect(base.every((a) => !a.unlocked)).toBe(true);

    const updated = evaluateAchievements({
      obscureOrRarerCount: 2,
      drawnOnceCount: 3,
      fourLeafBlooms: 1,
      soloWavesCleared: 5,
      bossWavesCleared: 1,
      categoriesPlayed: [
        'sports',
        'countries',
        'movies',
        'famous_people',
        'music',
        'superheroes',
        'korea',
      ],
    });

    expect(updated.find((a) => a.id === 'first_ink')?.unlocked).toBe(true);
    expect(updated.find((a) => a.id === 'drawn_once_pioneer')?.unlocked).toBe(true);
    expect(updated.find((a) => a.id === 'polymath')?.unlocked).toBe(true);
    expect(updated.find((a) => a.id === 'after_hours_regular')?.ratio).toBe(0.5);
  });

  it('computes exact VP / Ola progress ratio toward the next classroom rank', () => {
    const p1 = getOlaRankProgress(1050);
    expect(p1.currentRank.id).toBe('doodler');
    expect(p1.nextRank?.id).toBe('front_row');
    expect(p1.pointsToNext).toBe(150);
    expect(p1.ratio).toBe(0.5);

    const p2 = getOlaRankProgress(1200);
    expect(p2.currentRank.id).toBe('front_row');
    expect(p2.nextRank?.id).toBe('chalkhand');
    expect(p2.pointsToNext).toBe(250);

    const maxRank = getOlaRankProgress(2500);
    expect(maxRank.nextRank).toBeNull();
    expect(maxRank.ratio).toBe(1);
  });
});
