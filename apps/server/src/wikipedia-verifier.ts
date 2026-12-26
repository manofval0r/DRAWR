import {
  NON_MUSIC_PARENTHETICAL_RE,
  NON_PERSON_PARENTHETICAL_RE,
  damerauLevenshtein,
  extractInstallmentNumbers,
  getMaxTypoDistance,
  hasConflictingInstallmentNumber,
  normalizeGuess,
  normalizeInstallmentTokens,
  phoneticNormalize,
  type QuestionVerifyRule,
} from '@deepcut/shared';
import { verifyEnglishAnswer } from './english-verifier';
import type { FallbackValidator } from './validator';

export interface WikipediaVerifierOptions {
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

interface WikiSearchHit {
  title?: string;
  snippet?: string;
}

interface WikiTaxonomyPage {
  index?: number;
  title?: string;
  description?: string;
  categories?: Array<string | { title?: string }>;
  extract?: string;
  pageviews?: Record<string, number | null>;
  length?: number;
}

interface WikiSearchResponse {
  query?: {
    search?: WikiSearchHit[];
    pages?: WikiTaxonomyPage[] | Record<string, WikiTaxonomyPage>;
    redirects?: Array<{ from?: string; to?: string }>;
    normalized?: Array<{ from?: string; to?: string }>;
  };
}

const CATEGORY_DISAMBIGUATION_HINT: Partial<Record<string, string>> = {
  movies: 'film',
  animals: 'animal',
  sports: 'sport',
  music: 'song album',
  superheroes: 'comics',
  computer_hardware: 'computer hardware',
  computer_software: 'software',
  countries: 'country',
  korea: 'Korea',
  nigeria: 'Nigeria',
  history: 'history',
  famous_people: 'biography',
};

function clampScore(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function interpLog(val: number, lowV: number, highV: number, lowScore: number, highScore: number): number {
  const ratio =
    (Math.log10(Math.max(1, val)) - Math.log10(lowV)) /
    (Math.log10(highV) - Math.log10(lowV));
  return clampScore(lowScore + (highScore - lowScore) * ratio, Math.min(lowScore, highScore), Math.max(lowScore, highScore));
}

function sumPageviews(pageviews?: Record<string, number | null>): { total: number; days: number } {
  if (!pageviews) return { total: 0, days: 0 };
  let total = 0;
  let days = 0;
  for (const val of Object.values(pageviews)) {
    if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
      total += val;
      days += 1;
    }
  }
  return { total, days };
}

/**
 * Maps real 14-day Wikipedia daily pageview readership (with article byte-length
 * fallback) to Deepcut's calibrated 0..1 base rarity scale so mainstream hits score
 * Common/Clever and true deep cuts earn Obscure, Phantom, or Drawn Once.
 */
export function computeWikipediaRarityScore(
  pageviews?: Record<string, number | null>,
  articleLength?: number,
): number {
  const { total, days } = sumPageviews(pageviews);
  if (days > 0) {
    const avg = total / days;
    let score: number;
    if (avg >= 3000) {
      score = clampScore(0.34 - Math.log10(avg / 3000) * 0.08, 0.22, 0.34);
    } else if (avg >= 700) {
      score = interpLog(avg, 700, 3000, 0.61, 0.42);
    } else if (avg >= 150) {
      score = interpLog(avg, 150, 700, 0.82, 0.66);
    } else if (avg >= 35) {
      score = interpLog(avg, 35, 150, 0.89, 0.85);
    } else {
      score = interpLog(Math.max(1, avg), 1, 35, 0.94, 0.91);
    }
    return Number(score.toFixed(2));
  }

  if (typeof articleLength === 'number' && Number.isFinite(articleLength) && articleLength > 0) {
    if (articleLength >= 90_000) return 0.34;
    if (articleLength >= 35_000) return 0.54;
    if (articleLength >= 12_000) return 0.74;
    if (articleLength >= 4_000) return 0.86;
    return 0.92;
  }

  return 0.86;
}

const STOP_WORDS = new Set([
  'name',
  'something',
  'someone',
  'that',
  'with',
  'from',
  'this',
  'your',
  'have',
  'into',
  'about',
  'used',
  'famous',
  'known',
  'world',
  'ever',
  'made',
  'best',
  'most',
  'type',
  'kind',
  'part',
  'found',
  'lives',
  'live',
]);

/**
 * Semantic domain guardrails per category so Wikipedia search confirms the
 * candidate genuinely belongs to the prompt's domain (rejecting off-topic hits
 * like "banana" on an ocean creatures prompt).
 */
const CATEGORY_DOMAIN_KEYWORDS: Record<string, string[]> = {
  animals: [
    'animal',
    'mammal',
    'bird',
    'fish',
    'reptile',
    'amphibian',
    'insect',
    'arachnid',
    'arthropod',
    'lepidoptera',
    'snake',
    'lizard',
    'shark',
    'whale',
    'dolphin',
    'crab',
    'squid',
    'octopus',
    'jellyfish',
    'coral',
    'mollusk',
    'mollusc',
    'crustacean',
    'cephalopod',
    'wildlife',
    'fauna',
    'predator',
    'carnivore',
    'herbivore',
    'omnivore',
    'venomous',
    'vertebrate',
    'invertebrate',
    'primate',
    'rodent',
    'marsupial',
    'feline',
    'canine',
    'beetle',
    'butterfly',
    'moth',
    'ant',
    'bee',
    'wasp',
    'hornet',
    'dragonfly',
    'damselfly',
    'mantis',
    'cicada',
    'cricket',
    'locust',
    'grasshopper',
    'termite',
    'cockroach',
    'scorpion',
    'tarantula',
    'spider',
    'centipede',
    'millipede',
    'caterpillar',
    'firefly',
    'ladybug',
    'weevil',
    'bug',
    'dog',
    'breed',
    'hound',
    'sighthound',
    'terrier',
    'retriever',
    'spaniel',
    'shepherd',
    'mastiff',
    'poodle',
    'spitz',
    'husky',
    'collie',
    'cat',
    'bear',
    'wolf',
    'fox',
    'deer',
    'antelope',
    'ape',
    'monkey',
    'lemur',
    'otter',
    'badger',
    'hyena',
    'lynx',
    'leopard',
    'tiger',
    'lion',
    'jaguar',
    'cheetah',
    'panther',
    'cougar',
    'elephant',
    'rhino',
    'hippo',
    'giraffe',
    'zebra',
    'camel',
    'bison',
    'buffalo',
    'moose',
    'elk',
    'rabbit',
    'hare',
    'squirrel',
    'beaver',
    'hedgehog',
    'sloth',
    'armadillo',
    'anteater',
    'horse',
    'equine',
    'pony',
    'dinosaur',
    'theropod',
    'sauropod',
    'ceratopsian',
    'pterosaur',
    'plesiosaur',
    'mosasaur',
    'trilobite',
    'fossil',
    'worm',
    'annelid',
    'polychaete',
    'cetacean',
    'bovid',
    'cervid',
    'canid',
    'felid',
    'monotreme',
    'pangolin',
    'platypus',
    'kangaroo',
    'koala',
    'eagle',
    'hawk',
    'falcon',
    'owl',
    'vulture',
    'parrot',
    'macaw',
    'crow',
    'raven',
    'sparrow',
    'finch',
    'hummingbird',
    'woodpecker',
    'kingfisher',
    'heron',
    'stork',
    'crane',
    'flamingo',
    'pelican',
    'albatross',
    'puffin',
    'duck',
    'goose',
    'swan',
    'ostrich',
    'emu',
    'kiwi',
    'raptor',
    'waterfowl',
    'songbird',
    'seabird',
    'crocodile',
    'alligator',
    'iguana',
    'gecko',
    'chameleon',
    'python',
    'boa',
    'viper',
    'cobra',
    'mamba',
    'rattlesnake',
    'frog',
    'toad',
    'newt',
    'axolotl',
    'salamander',
    'turtle',
    'tortoise',
    'eel',
    'stingray',
    'manta',
    'krait',
    'seahorse',
    'porpoise',
    'seal',
    'walrus',
    'penguin',
    'shrimp',
    'lobster',
    'starfish',
    'urchin',
    'anemone',
    'trout',
    'salmon',
    'tuna',
    'catfish',
    'piranha',
    'barracuda',
    'marlin',
    'swordfish',
    'manatee',
    'dugong',
    'narwhal',
    'beluga',
    'orca',
  ],
  nigeria: [
    'nigeria',
    'nigerian',
    'lagos',
    'abuja',
    'yoruba',
    'igbo',
    'hausa',
    'afrobeats',
    'nollywood',
    'west africa',
    'benin',
    'kano',
    'ibadan',
    'enugu',
    'port harcourt',
  ],
  countries: [
    'country',
    'sovereign',
    'nation',
    'republic',
    'kingdom',
    'capital',
    'island',
    'continent',
    'territory',
    'city',
    'mountain',
    'river',
    'sea',
    'lake',
    'loch',
    'desert',
    'waterfall',
    'strait',
    'canal',
    'peninsula',
    'ocean',
    'gulf',
    'bay',
    'volcano',
    'archipelago',
    'atoll',
    'state',
    'province',
  ],
  sports: [
    'sport',
    'athlete',
    'football',
    'soccer',
    'basketball',
    'tennis',
    'olympic',
    'championship',
    'league',
    'club',
    'player',
    'coach',
    'boxing',
    'cricket',
    'rugby',
    'golf',
    'racing',
    'formula',
    'mma',
    'ufc',
    'nba',
    'nfl',
    'fifa',
    'chess',
    'swimming',
    'swimmer',
    'athletics',
    'track and field',
    'cycling',
    'cyclist',
    'martial art',
    'martial arts',
    'combat',
    'grappling',
    'wrestling',
    'fencing',
    'gymnastics',
    'gymnast',
    'hockey',
    'baseball',
    'mlb',
    'nhl',
    'wnba',
    'stadium',
    'arena',
    'circuit',
    'racetrack',
    'motorsport',
    'skiing',
    'skating',
    'snowboarding',
    'surfing',
    'diving',
    'rowing',
    'sailing',
    'kayaking',
    'canoeing',
    'badminton',
    'squash',
    'pickleball',
    'padel',
    'racket',
    'racquet',
    'trophy',
    'cup',
    'derby',
    'rivalry',
    'sportswear',
    'sporting goods',
    'skateboard',
    'bmx',
    'parkour',
    'climbing',
    'boxer',
    'sprinter',
    'runner',
    'jumper',
    'thrower',
    'vaulter',
    'hurdler',
    'golfer',
    'cricketer',
    'manager',
    'quarterback',
    'goalkeeper',
    'striker',
    'midfielder',
    'defender',
    'tactic',
    'formation',
    'grand slam',
    'grand tour',
    'heavyweight',
    'extreme sport',
    'boardsport',
    'water sport',
    'winter sport',
    'ice sport',
  ],
  movies: [
    'film',
    'movie',
    'directed by',
    'cinema',
    'actor',
    'actress',
    'screenplay',
    'animated',
    'box office',
    'oscar',
    'academy award',
    'series',
    'television',
    'documentary',
    'thriller',
    'comedy',
    'drama',
    'cinematography',
    'filmmaking',
    'film festival',
    'film studio',
    'villain',
    'supervillain',
    'fictional character',
    'kaiju',
    'wuxia',
    'bollywood',
    'anime',
    'sequel',
  ],
  famous_people: [
    'born',
    'biography',
    'politician',
    'scientist',
    'writer',
    'author',
    'inventor',
    'artist',
    'musician',
    'actor',
    'president',
    'philosopher',
    'entrepreneur',
    'leader',
    'activist',
    'nobel',
  ],
  music: [
    'song',
    'album',
    'band',
    'singer',
    'rapper',
    'musician',
    'composer',
    'instrument',
    'genre',
    'record',
    'single',
    'orchestra',
    'vocalist',
    'guitar',
    'piano',
    'hip hop',
    'rock',
    'jazz',
    'pop',
  ],
  superheroes: [
    'superhero',
    'supervillain',
    'marvel',
    'dc comics',
    'image comics',
    'dark horse',
    'comic book',
    'comics',
    'fictional character',
    'fictional',
    'character',
    'hero',
    'heroine',
    'villain',
    'antihero',
    'vigilante',
    'superhuman',
    'avengers',
    'justice league',
    'x-men',
    'teen titans',
    'fantastic four',
    'spider-man',
    'batman',
    'superman',
    'gotham',
    'mutant',
    'manga',
    'anime',
    'shonen',
    'protagonist',
    'antagonist',
    'video game',
    'weapon',
    'artifact',
    'android',
    'automaton',
    'justice league',
    'teen titans',
    'dc comics',
    'marvel comics',
    'superheroine',
    'metahuman',
  ],
  korea: [
    'korea',
    'korean',
    'seoul',
    'busan',
    'k-pop',
    'kpop',
    'hangul',
    'joseon',
    'drama',
    'chaebol',
    'samsung',
    'hyundai',
    'kimchi',
    'bts',
  ],
  computer_hardware: [
    'hardware',
    'processor',
    'cpu',
    'gpu',
    'graphics',
    'memory',
    'ram',
    'ssd',
    'motherboard',
    'chip',
    'microprocessor',
    'semiconductor',
    'intel',
    'amd',
    'nvidia',
    'arm',
    'circuit',
    'computer',
    'peripheral',
    'storage',
    'connector',
    'port',
    'bus',
  ],
  computer_software: [
    'software',
    'programming',
    'language',
    'framework',
    'library',
    'operating system',
    'database',
    'compiler',
    'protocol',
    'algorithm',
    'open-source',
    'open source',
    'web',
    'browser',
    'kernel',
    'linux',
    'javascript',
    'python',
    'cloud',
    'api',
    'developer',
    'runtime',
    'data structure',
  ],
  history: [
    'history',
    'historical',
    'century',
    'empire',
    'dynasty',
    'war',
    'battle',
    'treaty',
    'revolution',
    'ancient',
    'medieval',
    'civilization',
    'kingdom',
    'emperor',
    'king',
    'queen',
    'pharaoh',
    'independence',
  ],
  english: [
    'word',
    'noun',
    'verb',
    'adjective',
    'adverb',
    'synonym',
    'antonym',
    'idiom',
    'figure of speech',
    'metaphor',
    'grammar',
    'linguistics',
    'literature',
    'english',
    'rhetoric',
    'oxymoron',
    'palindrome',
  ],
  random: [
    'is a',
    'was a',
    'refers to',
    'species',
    'brand',
    'company',
    'city',
    'country',
    'food',
    'drink',
    'object',
    'tool',
    'invention',
    'planet',
    'element',
    'sport',
    'game',
    'film',
    'book',
  ],
};

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#039;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function stripParenthetical(title: string): string {
  return title.replace(/\s*\([^)]*\)\s*$/g, '').trim();
}

function extractPromptKeywords(promptText: string): string[] {
  return normalizeGuess(promptText)
    .split(' ')
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
}

const INTRO_ALIAS_GENERIC_TERMS = new Set([
  'animal',
  'animals',
  'species',
  'mammal',
  'mammals',
  'bird',
  'birds',
  'fish',
  'fishes',
  'snake',
  'snakes',
  'shark',
  'sharks',
  'whale',
  'whales',
  'dolphin',
  'dolphins',
  'insect',
  'insects',
  'spider',
  'spiders',
  'horse',
  'horses',
  'dog',
  'dogs',
  'cat',
  'cats',
  'bear',
  'bears',
  'deer',
  'frog',
  'frogs',
  'toad',
  'toads',
  'turtle',
  'turtles',
  'tortoise',
  'tortoises',
  'dinosaur',
  'dinosaurs',
  'film',
  'movie',
  'song',
  'album',
  'country',
  'city',
  'player',
  'person',
  'band',
  'software',
  'language',
]);

function isSingleTitleMatch(normInput: string, rawTarget: string): boolean {
  const normFullTarget = normalizeGuess(rawTarget.replace(/[()]/g, ' '));
  if (normFullTarget && normInput === normFullTarget) return true;
  const normTarget = normalizeGuess(stripParenthetical(rawTarget));
  if (!normInput || !normTarget) return false;
  if (normInput === normTarget) return true;

  // Normalize sequel numerals/words ("oceans 12" <-> "oceans twelve", "rocky 2" <-> "rocky ii")
  const instInput = normalizeInstallmentTokens(normInput);
  const instTarget = normalizeInstallmentTokens(normTarget);
  if (instInput && instInput === instTarget) return true;

  // Normalize common title abbreviations ("Dr. Eggman" <-> "Doctor Eggman", "Mr. Freeze" <-> "Mister Freeze")
  const expandTitleAbbr = (s: string) => {
    let out = s.replace(/\bdr\b/g, 'doctor').replace(/\bmr\b/g, 'mister');
    if (out.includes(' ')) {
      out = out.replace(/\b(?:us|u s)\b/g, 'united states');
    }
    return out;
  };
  const abbrInput = expandTitleAbbr(instInput);
  const abbrTarget = expandTitleAbbr(instTarget);
  if (
    abbrInput &&
    (abbrInput === abbrTarget ||
      (abbrInput.replace(/^the\s+/, '').length >= 4 &&
        abbrInput.replace(/^the\s+/, '') === abbrTarget.replace(/^the\s+/, '')))
  ) {
    return true;
  }

  // Allow "&" <-> "and" conjunction equivalence ("Simon and Garfunkel" <-> "Simon & Garfunkel")
  if (
    (/\band\b/.test(instInput) && rawTarget.includes('&')) ||
    (/\band\b/i.test(stripParenthetical(rawTarget)) && !/\band\b/.test(instInput))
  ) {
    const noAndIn = instInput.replace(/\band\b/g, ' ').replace(/\s+/g, ' ').trim();
    const noAndTar = instTarget.replace(/\band\b/g, ' ').replace(/\s+/g, ' ').trim();
    if (noAndIn.length >= 4 && noAndIn === noAndTar) return true;
  }

  // Never allow conflicting sequel/installment numbers ("Shrek 2" must NOT match "Shrek" or "Shrek 3")
  if (hasConflictingInstallmentNumber(normInput, normTarget)) {
    return false;
  }

  // Allow optional leading "the " ("Punch" <-> "The Punch", "Figurine" <-> "The Figurine") when body >= 4 chars
  const inNoThe = instInput.replace(/^the\s+/, '');
  const tarNoThe = instTarget.replace(/^the\s+/, '');
  if (inNoThe.length >= 4 && inNoThe === tarNoThe) return true;

  // Allow royal/honorific prefixes stripped by Wikipedia article titles ("King Henry VIII" <-> "Henry VIII")
  const honorificRe =
    /^(?:king|queen|emperor|empress|tsar|czar|sultan|pharaoh|shah|caliph|duke|duchess|prince|princess|pope|saint|st|sir|lord|lady|general|president|chancellor|prime minister)\s+/;
  const inNoHonorific = inNoThe.replace(honorificRe, '');
  const tarNoHonorific = tarNoThe.replace(honorificRe, '');
  if (
    inNoHonorific !== inNoThe &&
    inNoHonorific.length >= 4 &&
    (inNoHonorific === tarNoThe || inNoHonorific === tarNoHonorific)
  ) {
    return true;
  }

  // Allow polity prefixes ("Kingdom of Makuria" <-> "Makuria", "Empire of Japan" <-> "Japan")
  const polityRe = /^(?:kingdom|empire|sultanate|caliphate|emirate|republic|duchy|principality)\s+of\s+/;
  const inNoPolity = inNoThe.replace(polityRe, '');
  const tarNoPolity = tarNoThe.replace(polityRe, '');
  if (
    (inNoPolity !== inNoThe || tarNoPolity !== tarNoThe) &&
    inNoPolity.length >= 4 &&
    inNoPolity === tarNoPolity
  ) {
    return true;
  }

  // Allow common sports club initialism suffixes ("Enyimba" <-> "Enyimba F.C.", "Remo Stars" <-> "Remo Stars F.C.")
  const targetStrippedClub = instTarget.replace(/\s+(?:f\s*c|s\s*c|a\s*f\s*c|c\s*f)$/, '');
  if (
    targetStrippedClub !== instTarget &&
    targetStrippedClub.length >= 4 &&
    (targetStrippedClub === instInput || targetStrippedClub.replace(/^the\s+/, '') === inNoThe)
  ) {
    return true;
  }

  // Compare space-stripped forms (e.g. "spiderman" <-> "spider man", "seacrait" <-> "sea krait")
  const compactInput = instInput.replace(/\s+/g, '');
  const compactTitle = instTarget.replace(/\s+/g, '');
  if (compactInput === compactTitle) return true;

  // Guard single-word inputs from fuzzy-matching distinct multi-word or CamelCase titles by deleting
  // trailing nouns (e.g. "Kangaroo" matching "Kangaroo rat" or "Chrome" matching "ChromeOS").
  const normSplitTarget = normalizeGuess(
    stripParenthetical(rawTarget).replace(/([a-z0-9])([A-Z])/g, '$1 $2'),
  );
  if (!instInput.includes(' ') && (instTarget.includes(' ') || normSplitTarget.includes(' '))) {
    return false;
  }

  const inWords = instInput.split(' ').filter(Boolean);
  const tarWords = instTarget.split(' ').filter(Boolean);
  let phraseBoundaryOk = true;
  if (inWords.length >= 2 && inWords.length === tarWords.length) {
    for (let i = 0; i < inWords.length; i++) {
      const at = inWords[i]!;
      const bt = tarWords[i]!;
      if (at === bt) continue;
      const distOk = damerauLevenshtein(at, bt) <= getMaxTypoDistance(Math.min(at.length, bt.length));
      const phoneticOk =
        Math.min(at.length, bt.length) >= 5 &&
        at[0] === bt[0] &&
        damerauLevenshtein(phoneticNormalize(at), phoneticNormalize(bt)) <= 1;
      if (!distOk && !phoneticOk) {
        phraseBoundaryOk = false;
        break;
      }
    }
  } else if (inWords.length >= 2 && tarWords.length >= 2) {
    // Differing word counts (e.g. "banded seacrait" vs "banded sea krait"): allow only a single
    // merged-space typo (dist <= 1) so multi-character words like "Lee" cannot be deleted wholesale.
    phraseBoundaryOk = damerauLevenshtein(compactInput, compactTitle) <= 1;
  }

  const maxLen = Math.max(compactInput.length, compactTitle.length);
  if (
    !instInput.includes(' ') &&
    !instTarget.includes(' ') &&
    maxLen <= 5 &&
    compactInput[0] !== compactTitle[0]
  ) {
    phraseBoundaryOk = false;
  }
  const maxDist = maxLen >= 11 ? 3 : maxLen >= 6 ? 2 : 1;
  if (phraseBoundaryOk && damerauLevenshtein(compactInput, compactTitle) <= maxDist) return true;
  if (phraseBoundaryOk && damerauLevenshtein(instInput, instTarget) <= maxDist) return true;

  // Multi-word salient token overlap (e.g. "sea krait" inside "banded sea krait")
  const inputTokens = instInput.split(' ').filter((t) => t.length >= 3);
  const titleTokens = instTarget.split(' ').filter((t) => t.length >= 3);
  if (inputTokens.length >= 2 && titleTokens.length >= 2) {
    let matched = 0;
    for (const it of inputTokens) {
      if (titleTokens.some((tt) => tt === it || damerauLevenshtein(it, tt) <= 1)) {
        matched += 1;
      }
    }
    if (
      matched === inputTokens.length &&
      matched >= 2 &&
      matched / Math.max(inputTokens.length, titleTokens.length) >= 0.65
    ) {
      return true;
    }
  }

  return false;
}

function isTitleMatch(
  rawInput: string,
  candidateTitle: string,
  redirectFromList: string[] = [],
): boolean {
  const normInput = normalizeGuess(rawInput);
  if (!normInput) return false;
  if (isSingleTitleMatch(normInput, candidateTitle)) return true;

  for (const rFrom of redirectFromList) {
    // When matching via a redirect (e.g. "Ocean's 12" -> "Ocean's Twelve"), still block if
    // the resolved canonical page itself carries a different sequel number!
    if (
      !hasConflictingInstallmentNumber(
        normInput,
        normalizeGuess(stripParenthetical(candidateTitle)),
      ) &&
      isSingleTitleMatch(normInput, rFrom)
    ) {
      return true;
    }
  }
  return false;
}

function hasWordMatch(haystack: string, keyword: string): boolean {
  const trimmed = keyword.trim();
  if (!trimmed) return false;
  let pattern: string;
  if (trimmed.length >= 4 && /[a-z]$/i.test(trimmed) && !/s$/i.test(trimmed)) {
    if (/[^aeiou]y$/i.test(trimmed)) {
      const stem = trimmed.slice(0, -1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      pattern = `${stem}(?:y|ies)`;
    } else {
      pattern = `${trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:e?s)?`;
    }
  } else {
    pattern = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`(?<![a-z0-9-])${pattern}(?![a-z0-9])`, 'i').test(haystack);
}

function matchesDomain(
  category: string,
  promptText: string,
  title: string,
  snippet: string,
): boolean {
  const haystack = `${title} ${stripHtml(snippet)}`.toLowerCase();
  if (haystack.includes('may refer to:') && haystack.length < 180) {
    return false;
  }

  const domainWords = CATEGORY_DOMAIN_KEYWORDS[category] ?? CATEGORY_DOMAIN_KEYWORDS.random ?? [];
  const promptWords = extractPromptKeywords(promptText);

  const hasDomainHit = domainWords.some((kw) => hasWordMatch(haystack, kw));
  const hasPromptHit = promptWords.some((kw) => hasWordMatch(haystack, kw));

  // For specific animal sub-prompts (ocean/marine, insects/arachnids, dog breeds),
  // require BOTH an animal-kingdom signal AND a whole-word sub-domain signal.
  if (category === 'animals') {
    const lowerPrompt = promptText.toLowerCase();
    if (lowerPrompt.includes('ocean') || lowerPrompt.includes('sea') || lowerPrompt.includes('marine')) {
      const marineSignals = [
        'sea',
        'seas',
        'ocean',
        'oceans',
        'marine',
        'aquatic',
        'reef',
        'coral',
        'coastal',
        'fish',
        'shark',
        'whale',
        'dolphin',
        'crab',
        'squid',
        'octopus',
        'jellyfish',
        'mollusk',
        'mollusc',
        'crustacean',
        'cephalopod',
        'krait',
        'turtle',
        'eel',
        'stingray',
        'pelagic',
        'pacific',
        'atlantic',
        'indian ocean',
      ];
      return hasDomainHit && marineSignals.some((sig) => hasWordMatch(haystack, sig));
    }
    if (lowerPrompt.includes('insect') || lowerPrompt.includes('arachnid') || lowerPrompt.includes('bug')) {
      const arthropodSignals = [
        'insect',
        'arachnid',
        'arthropod',
        'lepidoptera',
        'moth',
        'butterfly',
        'beetle',
        'ant',
        'bee',
        'wasp',
        'hornet',
        'spider',
        'scorpion',
        'tarantula',
        'mantis',
        'dragonfly',
        'damselfly',
        'cicada',
        'cricket',
        'locust',
        'grasshopper',
        'termite',
        'cockroach',
        'centipede',
        'millipede',
        'caterpillar',
        'firefly',
        'ladybug',
        'weevil',
        'fly',
        'mosquito',
        'bug',
      ];
      return hasDomainHit && arthropodSignals.some((sig) => hasWordMatch(haystack, sig));
    }
    if (lowerPrompt.includes('dog')) {
      const dogSignals = ['dog', 'breed', 'hound', 'sighthound', 'canine', 'terrier', 'retriever', 'spaniel', 'shepherd', 'mastiff', 'poodle', 'spitz', 'husky', 'collie'];
      return hasDomainHit && dogSignals.some((sig) => hasWordMatch(haystack, sig));
    }
    return hasDomainHit;
  }

  return hasDomainHit || hasPromptHit;
}

function checkVerifyRule(
  rule: QuestionVerifyRule,
  title: string,
  description: string,
  categories: string[],
  extract = '',
  category = '',
): { ok: boolean; explicitExcluded: boolean; yearExcluded?: boolean } {
  const structuredHaystack = `${title} | ${description} | ${categories.join(' | ')}`.toLowerCase();
  if (rule.excludeAny && rule.excludeAny.some((kw) => hasWordMatch(structuredHaystack, kw))) {
    return { ok: false, explicitExcluded: true };
  }
  if (rule.minYear !== undefined || rule.maxYear !== undefined) {
    let years: number[] = [];
    if (category === 'music') {
      const descYearMatch = /\b(?:song|single|album|ballad|track|mixtape|ep)\b/i.test(description)
        ? description.match(/\b(18\d{2}|19\d{2}|20\d{2})\b/)
        : null;
      if (descYearMatch?.[1]) {
        years = [Number(descYearMatch[1])];
      } else {
        const catYears: number[] = [];
        for (const cat of categories) {
          const m = cat
            .trim()
            .match(/^(\d{4})\s+(?:[\w'-]+\s+)*(?:songs|singles|albums|debut singles|debut albums|eps|mixtapes)$/i);
          if (m?.[1]) catYears.push(Number(m[1]));
        }
        if (catYears.length > 0) {
          years = [Math.min(...catYears)];
        }
      }
    } else {
      for (const cat of categories) {
        const m = cat.trim().match(/^(\d{4})\s+(?:[\w'-]+\s+)*films$/i);
        if (m?.[1]) years.push(Number(m[1]));
      }
      if (years.length === 0) {
        const dm = description.match(/\b(18\d{2}|19\d{2}|20\d{2})\b/);
        if (dm?.[1]) years.push(Number(dm[1]));
      }
    }
    if (years.length === 0) {
      return { ok: false, explicitExcluded: false };
    }
    const yearOk = years.some(
      (y) =>
        (rule.minYear === undefined || y >= rule.minYear) &&
        (rule.maxYear === undefined || y <= rule.maxYear),
    );
    if (!yearOk) {
      return { ok: false, explicitExcluded: false, yearExcluded: true };
    }
  }
  const matchHaystack = `${structuredHaystack} | ${extract}`.toLowerCase();
  if (rule.requireAll && rule.requireAll.some((kw) => !hasWordMatch(matchHaystack, kw))) {
    return { ok: false, explicitExcluded: false };
  }
  if (
    rule.requireAlsoAny &&
    rule.requireAlsoAny.length > 0 &&
    !rule.requireAlsoAny.some((kw) => hasWordMatch(matchHaystack, kw))
  ) {
    return { ok: false, explicitExcluded: false };
  }
  return {
    ok: rule.requireAny.some((kw) => hasWordMatch(matchHaystack, kw)),
    explicitExcluded: false,
  };
}

interface ExtractedCandidate {
  index: number;
  title: string;
  description: string;
  categories: string[];
  extract: string;
  redirectFrom: string[];
  pageviews?: Record<string, number | null>;
  length?: number;
}

function extractCandidates(data: WikiSearchResponse): ExtractedCandidate[] {
  const redirectMap = new Map<string, string[]>();
  const normalizedMap = new Map<string, string[]>();
  for (const n of data.query?.normalized ?? []) {
    if (n.from && n.to) {
      const list = normalizedMap.get(n.to) ?? [];
      list.push(n.from);
      normalizedMap.set(n.to, list);
    }
  }
  for (const r of data.query?.redirects ?? []) {
    if (r.from && r.to) {
      const list = redirectMap.get(r.to) ?? [];
      list.push(r.from);
      for (const orig of normalizedMap.get(r.from) ?? []) {
        list.push(orig);
      }
      redirectMap.set(r.to, list);
    }
  }

  const pagesRaw = data.query?.pages;
  if (pagesRaw) {
    const pages = Array.isArray(pagesRaw) ? pagesRaw : Object.values(pagesRaw);
    return pages
      .slice()
      .sort((a, b) => (a.index ?? 99) - (b.index ?? 99))
      .filter((p) => Boolean(p.title?.trim()))
      .map((p, idx) => {
        const title = p.title!.trim();
        return {
          index: p.index ?? idx + 1,
          title,
          description: p.description?.trim() ?? '',
          categories: (p.categories ?? [])
            .map((c) => (typeof c === 'string' ? c : c.title ?? '').replace(/^Category:/i, '').trim())
            .filter(Boolean),
          extract: p.extract?.trim() ?? '',
          redirectFrom: [...(redirectMap.get(title) ?? []), ...(normalizedMap.get(title) ?? [])],
          pageviews: p.pageviews,
          length: p.length,
        };
      });
  }
  // Backward-compatible fallback for legacy list=search responses/mocks
  const hits = data.query?.search ?? [];
  return hits
    .filter((h) => Boolean(h.title?.trim()))
    .map((h, idx) => ({
      index: idx + 1,
      title: h.title!.trim(),
      description: h.snippet ?? '',
      categories: [],
      extract: '',
      redirectFrom: [],
    }));
}

interface CfEdgeCache {
  match(req: Request): Promise<Response | undefined>;
  put(req: Request, res: Response): Promise<void>;
}

function getEdgeCache(): CfEdgeCache | null {
  try {
    const g = globalThis as unknown as { caches?: { default?: CfEdgeCache } };
    return g.caches?.default ?? null;
  } catch {
    return null;
  }
}

async function fetchWikiSearch(
  searchQuery: string,
  fetchFn: typeof fetch,
  signal: AbortSignal,
  useCustomFetch: boolean,
): Promise<WikiSearchResponse | null> {
  const url =
    'https://en.wikipedia.org/w/api.php' +
    `?action=query&generator=search&gsrsearch=${encodeURIComponent(searchQuery)}` +
    '&gsrlimit=5&prop=categories|description|pageviews|info|extracts&exintro=1&explaintext=1&exsentences=2&exlimit=5&cllimit=max&clshow=!hidden' +
    '&pvipdays=14&redirects=1&utf8=1&format=json&formatversion=2';

  const edgeCache = useCustomFetch ? null : getEdgeCache();
  const cacheKey = edgeCache ? new Request(url, { method: 'GET' }) : null;
  let data: WikiSearchResponse | null = null;

  if (edgeCache && cacheKey) {
    const cachedRes = await edgeCache.match(cacheKey).catch(() => undefined);
    if (cachedRes?.ok) {
      data = (await cachedRes.json().catch(() => null)) as WikiSearchResponse | null;
    }
  }

  if (!data) {
    const res = await fetchFn(url, {
      method: 'GET',
      signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'DeepcutTriviaBot/2.1 (https://deepcut.app)',
      },
    });

    if (!res.ok) return null;

    data = (await res.json()) as WikiSearchResponse;

    // Never cache an error body: it would poison the lookup for a day.
    if (edgeCache && cacheKey && !(data as { error?: unknown }).error) {
      const toCache = new Response(JSON.stringify(data), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'public, max-age=86400',
        },
      });
      void edgeCache.put(cacheKey, toCache).catch(() => {});
    }
  }

  return data;
}

const NON_ANIMAL_SUBJECT_SIGNALS = [
  'radar',
  'weapon',
  'missile',
  'publishing',
  'publisher',
  'imprint',
  'book series',
  'web forum',
  'video game',
  'software',
  'album',
  'television series',
  'sports team',
  'warship',
  'submarines',
  'demonym',
  'nickname',
  'slang',
  'surname',
  'given name',
];

const BIO_CATEGORY_RE =
  /^(?:living people|\d+(?:s)?(?:\s+bc)?\s+(?:births|deaths)|\d+(?:st|nd|rd|th)-(?:century|millennium)(?:\s+bc)?\s+(?:births|deaths|[\w\s'-]*people)|(?:year|date) of (?:birth|death)\s+(?:missing|unknown|uncertain)|possibly living people|sibling duos|filmmaking duos|comedy duos|magic duos)\b/i;

function passesCategoryBaseline(
  category: string,
  cand: ExtractedCandidate,
): boolean {
  if (category === 'famous_people') {
    if (
      cand.categories.some((c) => /^(?:fictional|mythological)\b|\bfictional characters\b|\bdeities\b/i.test(c)) ||
      /\bfictional\b/i.test(cand.description)
    ) {
      return false;
    }
    const hasBioCategory = cand.categories.some((c) => BIO_CATEGORY_RE.test(c));
    const isDuoBio =
      /\b(?:brothers|sisters)\b/i.test(cand.title) &&
      /\b(?:inventors?|pioneers?|filmmakers?|directors?|writers?|actors?|musicians?|magicians?)\b/i.test(
        cand.description,
      );
    return hasBioCategory || isDuoBio;
  }
  if (category === 'superheroes' || category === 'random') {
    if (cand.categories.some((c) => BIO_CATEGORY_RE.test(c))) {
      return false;
    }
    return true;
  }
  if (category !== 'animals') return true;
  const structured = `${cand.title} ${cand.description} ${cand.categories.join(' ')}`.toLowerCase();
  if (NON_ANIMAL_SUBJECT_SIGNALS.some((sig) => hasWordMatch(structured, sig))) {
    return false;
  }
  const full = `${structured} ${cand.extract}`.toLowerCase();
  const domainWords = CATEGORY_DOMAIN_KEYWORDS.animals ?? [];
  return domainWords.some((kw) => hasWordMatch(full, kw));
}

/**
 * Tier 2.5 Non-AI Structured Taxonomy Verifier powered by MediaWiki's single-request
 * `generator=search` + `prop=categories|description|pageviews|info` API (Wikidata short
 * description, non-hidden Wikipedia Categories, official redirects, and 14-day readership
 * rarity scoring), cached at the Cloudflare Edge (24h) and written through into Cloudflare D1.
 */
/** Like buildVerifier, but a failed or throttled lookup is reported as "couldn't check", not "wrong". */
export function createWikipediaVerifier(
  options?: WikipediaVerifierOptions,
): FallbackValidator {
  const real = options?.fetchImpl ?? fetch;
  return async (input) => {
    let unreachable = false;
    const watched = (async (url: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
      try {
        const res = await real(url, init);
        if (res.status === 403 || res.status === 429 || res.status >= 500) unreachable = true;
        // MediaWiki reports "too busy" and rate limits as 200 with an error body.
        else if (res.ok) {
          const body = (await res.clone().json().catch(() => ({ error: 'unreadable' }))) as { error?: unknown } | null;
          if (body?.error) unreachable = true;
        }
        return res;
      } catch (error) {
        unreachable = true;
        throw error;
      }
    }) as typeof fetch;
    const result = await buildVerifier(watched, options)(input);
    if (result.valid) return result;
    if (unreachable) return { valid: false, unavailable: true };
    const related = await relatedPages(input.question, input.rawInput, real, options);
    return related.length ? { ...result, related } : result;
  };
}

/** For descriptions of three words or more: search them beside the names in the question. */
async function relatedPages(
  question: Parameters<FallbackValidator>[0]['question'],
  rawInput: string,
  fetchFn: typeof fetch,
  options?: WikipediaVerifierOptions,
): Promise<string[]> {
  if (rawInput.trim().split(/\s+/).length < 3) return [];
  const topic = (question.judgeText ?? question.text).split(/\s+/).slice(1)
    .filter((word) => /^[A-Z]/.test(word) && word !== 'The').join(' ').replace(/[^\p{L}\p{N} ]/gu, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options?.timeoutMs ?? 3000);
  try {
    const data = await fetchWikiSearch(`${rawInput.trim()} ${topic}`.trim(), fetchFn, controller.signal, Boolean(options?.fetchImpl));
    const pages = data?.query?.pages ?? data?.query?.search ?? [];
    return Object.values(pages)
      .sort((a, b) => ((a as { index?: number }).index ?? 0) - ((b as { index?: number }).index ?? 0))
      .slice(0, 3)
      .map((page) => (page as { title?: string }).title ?? '')
      .filter(Boolean);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

function buildVerifier(fetchFn: typeof fetch, options?: WikipediaVerifierOptions): FallbackValidator {
  const timeoutMs = options?.timeoutMs ?? 3000;
  const useCustomFetch = Boolean(options?.fetchImpl);

  return async ({ question, rawInput }) => {
    // Only invoke open-knowledge lookup for open/medium pools; tight finite pools
    // (like exact country lists or 36 Nigerian states) are fully enumerated in Tier 1.
    if (question.poolSize === 'tight') {
      return { valid: false };
    }

    const cleaned = rawInput.trim();
    if (question.category === 'famous_people' && NON_PERSON_PARENTHETICAL_RE.test(cleaned)) {
      return { valid: false };
    }
    if (question.category === 'music' && NON_MUSIC_PARENTHETICAL_RE.test(cleaned)) {
      return { valid: false };
    }
    const norm = normalizeGuess(cleaned);
    const startedAt = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const englishMode = question.category === 'english' ? question.verifyRule?.englishMode : undefined;
      if (englishMode) {
        const englishResult = await verifyEnglishAnswer({
          question,
          rawInput,
          mode: englishMode,
          fetchFn,
          signal: controller.signal,
          useCustomFetch,
        });
        if (englishResult !== null) {
          return englishResult;
        }
      }

      if (norm.length < 3 || norm.length > 96) {
        return { valid: false };
      }
      const requiredEnding = question.verifyRule?.endsWithLetter?.toLowerCase();
      if (requiredEnding && !norm.endsWith(requiredEnding)) {
        return { valid: false };
      }
      const maxWords = question.verifyRule?.maxWords;
      if (typeof maxWords === 'number' && cleaned.split(/\s+/).filter(Boolean).length > maxWords) {
        return { valid: false };
      }

    const evaluateCandidates = (
      candidates: ExtractedCandidate[],
      dominantSubjectGuard?: { pageviews: number; length: number },
      priorExactYearExcluded = false,
      isPass2 = false,
      priorExactExcluded = false,
    ) => {
      const isDisambigCand = (c: ExtractedCandidate) => {
        const ld = c.description.toLowerCase();
        return (
          ld.includes('disambiguation') ||
          ld.includes('topics referred to by the same term') ||
          c.title.toLowerCase().includes('(disambiguation)') ||
          c.categories.some((cat) => cat.toLowerCase().includes('disambiguation'))
        );
      };
      const isMetaArticle = (title: string) =>
        /^(?:list|lists|career|history|timeline|index|outline|glossary|bibliography|filmography|discography|statistics|records|honours|honors|awards)\s+of\b/i.test(
          title,
        ) ||
        /\b(?:career statistics|in popular culture|discography|filmography|videography|bibliography)\s*$/i.test(
          title,
        );

      const hasExactPlaceRank1 =
        question.category === 'famous_people' &&
        candidates.some(
          (c) =>
            c.index === 1 &&
            !isDisambigCand(c) &&
            !passesCategoryBaseline('famous_people', c) &&
            normalizeGuess(stripParenthetical(c.title)) === norm &&
            /\b(?:city|capital|country|state|province|river|mountain|continent)\b/i.test(
              `${c.description} ${c.categories.join(' ')}`,
            ),
        );

      const hasRank1Article = candidates.some(
        (p) => p.index === 1 && !isDisambigCand(p) && !isMetaArticle(p.title),
      );
      let hasExactTitleExcluded = priorExactExcluded;
      let hasExactTitleYearExcluded = priorExactYearExcluded;
      if (question.verifyRule) {
        for (const c of candidates) {
          if (isDisambigCand(c) || isMetaArticle(c.title)) continue;
          if (
            question.category === 'random' &&
            hasRank1Article &&
            c.index > 1 &&
            /\([^)]+\)$/.test(c.title)
          ) {
            continue;
          }
          if (
            (question.category === 'famous_people' ||
              question.category === 'superheroes' ||
              question.category === 'random') &&
            !passesCategoryBaseline(question.category, c)
          ) {
            continue;
          }
          if (normalizeGuess(stripParenthetical(c.title)) !== norm) continue;
          const cCheck = checkVerifyRule(
            question.verifyRule,
            c.title,
            c.description,
            c.categories,
            c.extract,
            question.category,
          );
          if (cCheck.explicitExcluded) hasExactTitleExcluded = true;
          if (cCheck.yearExcluded) hasExactTitleYearExcluded = true;
        }
      }

      let hitExplicitExclude = false;
      let dominantRejectedSubject: { pageviews: number; length: number } | undefined;
      for (const cand of candidates) {
        if (isDisambigCand(cand) || isMetaArticle(cand.title)) continue;

        const normCandTitle = normalizeGuess(stripParenthetical(cand.title));
        const musicSuffixHit =
          question.category === 'music' &&
          cand.index <= 2 &&
          norm.length >= 4 &&
          !hasConflictingInstallmentNumber(norm, normCandTitle) &&
          normCandTitle.startsWith(`${norm} `) &&
          /^(?:music|festival|corporation|amplification|audio|guitars|pianos|drums)$/.test(
            normCandTitle.slice(norm.length + 1),
          );
        const superheroSuffixHit =
          question.category === 'superheroes' &&
          cand.index <= 2 &&
          norm.length >= 4 &&
          !hasConflictingInstallmentNumber(norm, normCandTitle) &&
          normCandTitle.startsWith(`${norm} `) &&
          /^(?:comics|publishing|entertainment|studios|media|press)$/.test(
            normCandTitle.slice(norm.length + 1),
          );
        const rawStrippedTitle = stripParenthetical(cand.title);
        const colonIdx = rawStrippedTitle.indexOf(':');
        const subNorm = colonIdx !== -1 ? normalizeGuess(rawStrippedTitle.slice(colonIdx + 1)) : '';
        const superheroSubtitleHit =
          question.category === 'superheroes' &&
          cand.index <= 2 &&
          subNorm.length >= 8 &&
          !hasConflictingInstallmentNumber(norm, normCandTitle) &&
          (subNorm === norm ||
            (norm.replace(/^the\s+/, '').length >= 6 &&
              subNorm.replace(/^the\s+/, '') === norm.replace(/^the\s+/, '')));
        const randomSuffixHit =
          question.category === 'random' &&
          cand.index <= 2 &&
          norm.length >= 4 &&
          norm !== 'coffee' &&
          norm !== 'tea' &&
          norm !== 'space' &&
          norm !== 'motor' &&
          !hasConflictingInstallmentNumber(norm, normCandTitle) &&
          normCandTitle.startsWith(`${norm} `) &&
          /^(?:cars|motor cars|motor company|motors|tea|coffee|space telescope|space shuttle|rover|space probe|spacecraft)$/.test(
            normCandTitle.slice(norm.length + 1),
          );
        const randomPrefixHit =
          question.category === 'random' &&
          cand.index <= 2 &&
          norm.length >= 5 &&
          !hasConflictingInstallmentNumber(norm, normCandTitle) &&
          normCandTitle.endsWith(` ${norm}`) &&
          /^(?:space shuttle|caffe|common)$/.test(
            normCandTitle.slice(0, normCandTitle.length - norm.length - 1),
          );
        if (
          hasExactTitleExcluded &&
          normCandTitle !== norm &&
          !musicSuffixHit &&
          !superheroSuffixHit &&
          !superheroSubtitleHit &&
          !randomSuffixHit &&
          !randomPrefixHit
        ) {
          hitExplicitExclude = true;
          continue;
        }
        if (hasExactTitleYearExcluded && normCandTitle !== norm) {
          continue;
        }
        if (
          requiredEnding &&
          !normCandTitle.endsWith(requiredEnding) &&
          !cand.redirectFrom.some((r) => normalizeGuess(stripParenthetical(r)).endsWith(requiredEnding))
        ) {
          continue;
        }
        if (
          typeof maxWords === 'number' &&
          stripParenthetical(cand.title).trim().split(/\s+/).filter(Boolean).length > maxWords
        ) {
          continue;
        }
        const normSplitTitle = normalizeGuess(
          stripParenthetical(cand.title).replace(/([a-z0-9])([A-Z])/g, '$1 $2'),
        );
        const introSlice = cand.extract.slice(0, 360);
        const normTokens = norm.split(' ').filter(Boolean);
        const escCleaned = cleaned.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const termPattern =
          normTokens.length >= 2
            ? normTokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s*')
            : escCleaned;

        const isAttributionMatch = new RegExp(
          `(?:written|created|developed|designed|founded|invented|authored|built|directed|composed|maintained|owned|published)\\s+by\\s+[^.;]{0,30}\\b${termPattern}\\b|\\bnamed\\s+after\\s+[^.;]{0,30}\\b${termPattern}\\b`,
          'i',
        ).test(introSlice);

        const copulaIdx = introSlice.search(/\s+(?:is|was|are|were)\s+(?:a|an|the|one\s+of)\b|\s+refers\s+to\b/i);
        const leadClause =
          copulaIdx !== -1 ? introSlice.slice(0, copulaIdx) : introSlice.slice(0, 140);

        const introSpaceOptionalHit =
          normTokens.length >= 2 &&
          new RegExp(`\\b${termPattern}(?:e?s)?\\b`, 'i').test(leadClause);
        const singleLeadRe = new RegExp(
          `^(?:(?:the|a|an)\\s+)?${escCleaned}(?:e?s)?(?=\\s|$|[,;(])|(?:,|\\bor)\\s+(?:the\\s+)?${escCleaned}(?:e?s)?(?=\\s*(?:$|[,;(]|\\bor\\b))|\\(\\s*["']?${escCleaned}(?:e?s)?["']?\\s*[;,)]`,
          'i',
        );
        const leadSubjectMatch =
          Boolean(leadClause) &&
          (normTokens.length === 1
            ? singleLeadRe.test(leadClause.trim())
            : hasWordMatch(leadClause, cleaned) || introSpaceOptionalHit);

        const explicitAliasMatch =
          Boolean(introSlice) &&
          new RegExp(
            `(?:(?:also|commonly|often|formerly|later|colloquially|known\\s+professionally|usually|typically)\\s+)?(?:(?:known|called|styled|referred\\s+to)(?:\\s+simply)?\\s+as|called(?:\\s+(?:the|a|an))?|common\\s+name|abbreviated(?:\\s+as)?|short\\s+for)\\s+["']?${termPattern}(?:e?s)?(?:\\s*(?=[(\\[),.;:"'])|\\s+(?:is|was|are|were|in|on|at|for|with|from|to|by|and|or)\\b|$)`,
            'i',
          ).test(introSlice);

        const allowEpithetBypass = explicitAliasMatch && extractInstallmentNumbers(norm).length === 0;
        const installmentOk = !hasConflictingInstallmentNumber(norm, normCandTitle) || allowEpithetBypass;
        const nestedInTitle = hasWordMatch(normCandTitle, norm) || hasWordMatch(normSplitTitle, norm);

        const introAliasHit =
          cand.index <= 2 &&
          norm.length >= 4 &&
          !INTRO_ALIAS_GENERIC_TERMS.has(norm) &&
          !isAttributionMatch &&
          installmentOk &&
          (explicitAliasMatch ||
            (leadSubjectMatch && !normCandTitle.startsWith(`${norm} `) && !nestedInTitle));

        const instNormInput = normalizeInstallmentTokens(norm);
        const realmMatch = instNormInput.match(/^(.+?\s+\d+)\s+of\s+([a-z][a-z\s]{2,})$/);
        const numeralRealmHit =
          Boolean(realmMatch?.[1] && realmMatch?.[2]) &&
          !hasConflictingInstallmentNumber(norm, normCandTitle) &&
          normalizeInstallmentTokens(normCandTitle) === realmMatch?.[1] &&
          hasWordMatch(`${cand.description} ${cand.extract}`, realmMatch?.[2] ?? '');

        const monumentMatch = instNormInput.match(
          /^([a-z][a-z\s]{3,})\s+(temple|palace|shrine|grotto|fortress|monastery)$/,
        );
        const monumentSuffixHit =
          Boolean(monumentMatch?.[1] && monumentMatch?.[2]) &&
          !hasConflictingInstallmentNumber(norm, normCandTitle) &&
          normalizeInstallmentTokens(normCandTitle) === monumentMatch?.[1] &&
          hasWordMatch(
            `${cand.description} ${cand.categories.join(' ')} ${leadClause}`,
            monumentMatch?.[2] ?? '',
          );

        const candWords = normCandTitle.split(' ').filter(Boolean);
        const lastTok = normTokens[normTokens.length - 1] ?? '';
        const escLast = lastTok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const maidenNameHit =
          cand.index <= 2 &&
          normTokens.length >= 2 &&
          candWords.length >= 2 &&
          lastTok.length >= 3 &&
          (normTokens[0] === candWords[0] ||
            (normTokens[0]!.length >= 4 && damerauLevenshtein(normTokens[0]!, candWords[0]!) <= 1)) &&
          new RegExp(`\\b(?:n[eé]e|born)\\s+[^.;)]{0,24}\\b${escLast}\\b`, 'i').test(introSlice);

        const surnameHit =
          !isPass2 &&
          question.category === 'famous_people' &&
          !hasExactPlaceRank1 &&
          !norm.includes(' ') &&
          norm.length >= 5 &&
          !/^(?:the|a|an)\s+/i.test(cleaned) &&
          cand.index <= 2 &&
          candWords.length >= 2 &&
          candWords[candWords.length - 1] === norm;

        if (
          !isTitleMatch(cleaned, cand.title, cand.redirectFrom) &&
          !introAliasHit &&
          !numeralRealmHit &&
          !monumentSuffixHit &&
          !maidenNameHit &&
          !surnameHit &&
          !musicSuffixHit &&
          !superheroSuffixHit &&
          !superheroSubtitleHit &&
          !randomSuffixHit &&
          !randomPrefixHit
        ) {
          continue;
        }

        if (!passesCategoryBaseline(question.category, cand)) {
          continue;
        }

        if (question.verifyRule) {
          const check = checkVerifyRule(
            question.verifyRule,
            cand.title,
            cand.description,
            cand.categories,
            cand.extract,
            question.category,
          );
          if (check.explicitExcluded || !check.ok) {
            if (
              !dominantSubjectGuard &&
              normCandTitle === norm &&
              ((question.category === 'movies' &&
                hasWordMatch(`${cand.description} ${cand.categories.join(' ')}`, 'film')) ||
                question.category === 'famous_people' ||
                (question.category === 'music' && Boolean(check.yearExcluded)))
            ) {
              const candViews = sumPageviews(cand.pageviews).total;
              if (!dominantRejectedSubject || candViews > dominantRejectedSubject.pageviews) {
                dominantRejectedSubject = { pageviews: candViews, length: cand.length ?? 0 };
              }
            }
          }
          if (check.explicitExcluded) {
            hitExplicitExclude = true;
            continue;
          }
          if (!check.ok) continue;
        } else {
          const domainOk = matchesDomain(
            question.category,
            question.judgeText ?? question.text,
            cand.title,
            `${cand.description} ${cand.categories.join(' ')}`,
          );
          if (!domainOk) continue;
        }

        if (dominantSubjectGuard && dominantSubjectGuard.pageviews >= 20_000) {
          const candViews = sumPageviews(cand.pageviews).total;
          const candLen = cand.length ?? 0;
          if (candViews > 0) {
            const viewsEclipsed =
              candViews < 10_000 && candViews * 8 <= dominantSubjectGuard.pageviews;
            const articleEclipsed =
              candLen > 0 &&
              dominantSubjectGuard.length >= 100_000 &&
              candLen * 4 <= dominantSubjectGuard.length &&
              candViews * 3 <= dominantSubjectGuard.pageviews;
            if (viewsEclipsed || articleEclipsed) {
              continue;
            }
          }
        }

        return {
          match: {
            valid: true as const,
            canonical: stripParenthetical(cand.title),
            baseRarityScore: computeWikipediaRarityScore(cand.pageviews, cand.length),
          },
          hitExplicitExclude,
          dominantRejectedSubject,
          hasExactTitleYearExcluded,
        };
      }
      return {
        match: null,
        hitExplicitExclude,
        dominantRejectedSubject,
        hasExactTitleYearExcluded,
        hasExactTitleExcluded,
      };
    };

      const data1 = await fetchWikiSearch(cleaned, fetchFn, controller.signal, useCustomFetch);
      if (!data1) return { valid: false };

      const res1 = evaluateCandidates(extractCandidates(data1));
      if (res1.match) return res1.match;

      // Smart disambiguated retry (max 1 extra call) when pass 1 didn't hit an explicit excludeAny
      const hint = question.verifyRule?.disambigHint ?? CATEGORY_DISAMBIGUATION_HINT[question.category];
      const elapsed = Date.now() - startedAt;
      if (
        (!res1.hitExplicitExclude ||
          (question.category === 'music' &&
            Boolean(question.verifyRule?.disambigHint) &&
            question.verifyRule?.disambigHint !== 'album') ||
          ((question.category === 'superheroes' ||
            question.category === 'random' ||
            question.category === 'movies') &&
            Boolean(question.verifyRule?.disambigHint))) &&
        hint &&
        !norm.includes(hint.toLowerCase()) &&
        timeoutMs - elapsed > 700
      ) {
        const data2 = await fetchWikiSearch(
          `${cleaned} ${hint}`,
          fetchFn,
          controller.signal,
          useCustomFetch,
        );
        if (data2) {
          const res2 = evaluateCandidates(
            extractCandidates(data2),
            res1.dominantRejectedSubject,
            res1.hasExactTitleYearExcluded,
            true,
            res1.hasExactTitleExcluded,
          );
          if (res2.match) return res2.match;
        }
      }

      return { valid: false };
    } catch {
      return { valid: false };
    } finally {
      clearTimeout(timer);
    }
  };
}
