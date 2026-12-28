import type { CategoryId } from '../types';
import type { CuratedQuestion } from './types';
import { registerKnownNames } from './matcher';
import { COUNTRIES_PACK } from './countries';
import { SPORTS_PACK } from './sports';
import { MOVIES_PACK } from './movies';
import { FAMOUS_PEOPLE_PACK } from './famous-people';
import { MUSIC_PACK } from './music';
import { SUPERHEROES_PACK } from './superheroes';
import { KOREA_PACK } from './korea';
import { EXPANDED_QUESTION_PACKS } from './expanded-packs';
import { NEW_CATEGORY_PACKS } from './new-categories';
import { applyPackEnrichments } from './new-categories-enrichment';
import { MEGA_EXPANSION_PACKS } from './mega-expansion';
import { EXPANSION_V2_PACKS } from './expansion-v2';
import { QUESTION_WORDING } from './wording';
import { WIKIDATA_PACKS } from './wikidata';

export * from './types';
export * from './matcher';
export { NEW_CATEGORY_PACKS } from './new-categories';
export { MEGA_EXPANSION_PACKS } from './mega-expansion';
export { EXPANSION_V2_PACKS } from './expansion-v2';

const ENRICHED_NEW_CATEGORY_PACKS = applyPackEnrichments(NEW_CATEGORY_PACKS);

const PACKS: CuratedQuestion[] = [
  ...COUNTRIES_PACK,
  ...SPORTS_PACK,
  ...MOVIES_PACK,
  ...FAMOUS_PEOPLE_PACK,
  ...MUSIC_PACK,
  ...SUPERHEROES_PACK,
  ...KOREA_PACK,
  ...EXPANDED_QUESTION_PACKS,
  ...ENRICHED_NEW_CATEGORY_PACKS,
  ...MEGA_EXPANSION_PACKS,
  ...EXPANSION_V2_PACKS,
  ...WIKIDATA_PACKS,
];

export const ALL_QUESTION_PACKS: CuratedQuestion[] = PACKS.map((q) => ({
  ...q,
  judgeText: q.text,
  text: QUESTION_WORDING[q.id] ?? q.text,
}));

registerKnownNames(ALL_QUESTION_PACKS);

/** O(1) lookup map by question ID for ultra-low-latency validation */
export const QUESTION_BY_ID: ReadonlyMap<string, CuratedQuestion> = new Map(
  ALL_QUESTION_PACKS.map((q) => [q.id, q]),
);

/**
 * Returns curated questions matching the selected categories.
 * When `random` is included, returns all `random` prompts PLUS a full cross-pack mix
 * from every other category so grab-bag sessions stay rich and non-repeating.
 */
export function getQuestionsForCategories(categories: CategoryId[]): CuratedQuestion[] {
  const allowed = new Set<CategoryId>(categories);
  if (allowed.has('random')) {
    return [...ALL_QUESTION_PACKS];
  }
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
  /** Ids already asked, oldest first. Unseen questions come first, then the longest-unseen. */
  recent: readonly string[] = [],
): CuratedQuestion[] {
  const deck = [...pool];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = deck[i]!;
    deck[i] = deck[j]!;
    deck[j] = tmp;
  }
  const age = new Map(recent.map((id, i) => [id, i + 1]));
  deck.sort((a, b) => (age.get(a.id) ?? 0) - (age.get(b.id) ?? 0));
  if (avoidFirstId && deck.length > 1 && deck[0]?.id === avoidFirstId) {
    const swapIdx = 1 + Math.floor(rng() * (deck.length - 1));
    const tmp = deck[0]!;
    deck[0] = deck[swapIdx]!;
    deck[swapIdx] = tmp;
  }
  return deck;
}
