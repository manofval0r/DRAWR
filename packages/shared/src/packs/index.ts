import type { CategoryId } from '../types';
import type { CuratedQuestion } from './types';
import { COUNTRIES_PACK } from './countries';
import { SPORTS_PACK } from './sports';
import { MOVIES_PACK } from './movies';
import { FAMOUS_PEOPLE_PACK } from './famous-people';
import { MUSIC_PACK } from './music';
import { SUPERHEROES_PACK } from './superheroes';
import { KOREA_PACK } from './korea';
import { EXPANDED_QUESTION_PACKS } from './expanded-packs';

export * from './types';
export * from './matcher';

export const ALL_QUESTION_PACKS: CuratedQuestion[] = [
  ...COUNTRIES_PACK,
  ...SPORTS_PACK,
  ...MOVIES_PACK,
  ...FAMOUS_PEOPLE_PACK,
  ...MUSIC_PACK,
  ...SUPERHEROES_PACK,
  ...KOREA_PACK,
  ...EXPANDED_QUESTION_PACKS,
];

export function getQuestionsForCategories(categories: CategoryId[]): CuratedQuestion[] {
  const allowed = new Set<CategoryId>(categories);
  return ALL_QUESTION_PACKS.filter((q) => allowed.has(q.category));
}

/**
 * Fisher-Yates shuffle that produces a fresh non-repeating question order
 * every game, optionally avoiding starting with `avoidFirstId` on reshuffle.
 */
export function shuffleQuestions(
  pool: CuratedQuestion[],
  avoidFirstId?: string,
  rng: () => number = Math.random,
): CuratedQuestion[] {
  const deck = [...pool];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = deck[i]!;
    deck[i] = deck[j]!;
    deck[j] = tmp;
  }
  if (avoidFirstId && deck.length > 1 && deck[0]?.id === avoidFirstId) {
    const swapIdx = 1 + Math.floor(rng() * (deck.length - 1));
    const tmp = deck[0]!;
    deck[0] = deck[swapIdx]!;
    deck[swapIdx] = tmp;
  }
  return deck;
}
