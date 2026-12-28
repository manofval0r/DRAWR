// Question packs generated from Wikidata. Regenerate with scripts/questions/gen.mjs.
import type { CuratedQuestion } from '../types';
import { WIKIDATA_ANIMALS_PACK } from './animals';
import { WIKIDATA_COMPUTER_HARDWARE_PACK } from './computer_hardware';
import { WIKIDATA_COMPUTER_SOFTWARE_PACK } from './computer_software';
import { WIKIDATA_COUNTRIES_PACK } from './countries';
import { WIKIDATA_FAMOUS_PEOPLE_PACK } from './famous_people';
import { WIKIDATA_HISTORY_PACK } from './history';
import { WIKIDATA_KOREA_PACK } from './korea';
import { WIKIDATA_MOVIES_PACK } from './movies';
import { WIKIDATA_MUSIC_PACK } from './music';
import { WIKIDATA_NIGERIA_PACK } from './nigeria';
import { WIKIDATA_RANDOM_PACK } from './random';
import { WIKIDATA_SPORTS_PACK } from './sports';

export const WIKIDATA_PACKS: CuratedQuestion[] = [
  ...WIKIDATA_ANIMALS_PACK,
  ...WIKIDATA_COMPUTER_HARDWARE_PACK,
  ...WIKIDATA_COMPUTER_SOFTWARE_PACK,
  ...WIKIDATA_COUNTRIES_PACK,
  ...WIKIDATA_FAMOUS_PEOPLE_PACK,
  ...WIKIDATA_HISTORY_PACK,
  ...WIKIDATA_KOREA_PACK,
  ...WIKIDATA_MOVIES_PACK,
  ...WIKIDATA_MUSIC_PACK,
  ...WIKIDATA_NIGERIA_PACK,
  ...WIKIDATA_RANDOM_PACK,
  ...WIKIDATA_SPORTS_PACK,
];
