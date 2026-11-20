import type { CategoryId } from '../types';
import type { CuratedQuestion } from './types';
import { COUNTRIES_PACK } from './countries';
import { SPORTS_PACK } from './sports';
import { MOVIES_PACK } from './movies';
import { FAMOUS_PEOPLE_PACK } from './famous-people';
import { MUSIC_PACK } from './music';
import { SUPERHEROES_PACK } from './superheroes';
import { KOREA_PACK } from './korea';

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
];

export function getQuestionsForCategories(categories: CategoryId[]): CuratedQuestion[] {
  const allowed = new Set<CategoryId>(categories);
  return ALL_QUESTION_PACKS.filter((q) => allowed.has(q.category));
}
