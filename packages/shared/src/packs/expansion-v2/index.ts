import type { CuratedQuestion } from '../types';
import { EXPANSION_V2_ANIMALS } from './animals';
import { EXPANSION_V2_NIGERIA } from './nigeria';
import { EXPANSION_V2_COMPUTER_HARDWARE } from './computer-hardware';
import { EXPANSION_V2_COMPUTER_SOFTWARE } from './computer-software';
import { EXPANSION_V2_ENGLISH } from './english';
import { EXPANSION_V2_HISTORY } from './history';

/**
 * Expansion v2 packs — modular per-category files scaling all 13 domain
 * categories to 50 curated, single-domain prompts each (+ bonus myth/science
 * grab-bag prompts for `random`).
 */
export const EXPANSION_V2_PACKS: CuratedQuestion[] = [
  ...EXPANSION_V2_ANIMALS,
  ...EXPANSION_V2_NIGERIA,
  ...EXPANSION_V2_COMPUTER_HARDWARE,
  ...EXPANSION_V2_COMPUTER_SOFTWARE,
  ...EXPANSION_V2_ENGLISH,
  ...EXPANSION_V2_HISTORY,
];
