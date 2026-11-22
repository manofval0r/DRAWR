import type { CuratedQuestion } from '../types';
import { EXPANSION_V2_ANIMALS } from './animals';
import { EXPANSION_V2_NIGERIA } from './nigeria';
import { EXPANSION_V2_COMPUTER_HARDWARE } from './computer-hardware';
import { EXPANSION_V2_COMPUTER_SOFTWARE } from './computer-software';
import { EXPANSION_V2_ENGLISH } from './english';
import { EXPANSION_V2_HISTORY } from './history';
import { EXPANSION_V2_KOREA } from './korea';
import { EXPANSION_V2_COUNTRIES } from './countries';
import { EXPANSION_V2_SPORTS } from './sports';
import { EXPANSION_V2_MOVIES } from './movies';
import { EXPANSION_V2_FAMOUS_PEOPLE } from './famous-people';
import { EXPANSION_V2_MUSIC } from './music';
import { EXPANSION_V2_SUPERHEROES } from './superheroes';
import { EXPANSION_V2_RANDOM } from './random';

/**
 * Expansion v2 packs — modular per-category files scaling all 13 domain
 * categories to 50 curated, single-domain prompts each (+ bonus myth/science
 * grab-bag prompts for `random`, which mixes all categories in random order).
 */
export const EXPANSION_V2_PACKS: CuratedQuestion[] = [
  ...EXPANSION_V2_ANIMALS,
  ...EXPANSION_V2_NIGERIA,
  ...EXPANSION_V2_COMPUTER_HARDWARE,
  ...EXPANSION_V2_COMPUTER_SOFTWARE,
  ...EXPANSION_V2_ENGLISH,
  ...EXPANSION_V2_HISTORY,
  ...EXPANSION_V2_KOREA,
  ...EXPANSION_V2_COUNTRIES,
  ...EXPANSION_V2_SPORTS,
  ...EXPANSION_V2_MOVIES,
  ...EXPANSION_V2_FAMOUS_PEOPLE,
  ...EXPANSION_V2_MUSIC,
  ...EXPANSION_V2_SUPERHEROES,
  ...EXPANSION_V2_RANDOM,
];
