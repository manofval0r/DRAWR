import {
  damerauLevenshtein,
  normalizeGuess,
  type QuestionVerifyRule,
} from '@deepcut/shared';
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
  categories?: Array<{ title?: string }>;
}

interface WikiSearchResponse {
  query?: {
    search?: WikiSearchHit[];
    pages?: WikiTaxonomyPage[] | Record<string, WikiTaxonomyPage>;
  };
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

function isTitleMatch(rawInput: string, candidateTitle: string): boolean {
  const normInput = normalizeGuess(rawInput);
  const normTitle = normalizeGuess(stripParenthetical(candidateTitle));
  if (!normInput || !normTitle) return false;
  if (normInput === normTitle) return true;

  // Compare space-stripped forms so "banded seacrait" <-> "banded sea krait" has edit distance 1!
  const compactInput = normInput.replace(/\s+/g, '');
  const compactTitle = normTitle.replace(/\s+/g, '');
  if (compactInput === compactTitle) return true;

  const maxLen = Math.max(compactInput.length, compactTitle.length);
  const maxDist = maxLen >= 11 ? 3 : maxLen >= 6 ? 2 : 1;
  if (damerauLevenshtein(compactInput, compactTitle) <= maxDist) return true;
  if (damerauLevenshtein(normInput, normTitle) <= maxDist) return true;

  // Multi-word salient token overlap (e.g. "sea krait" inside "banded sea krait")
  const inputTokens = normInput.split(' ').filter((t) => t.length >= 3);
  const titleTokens = normTitle.split(' ').filter((t) => t.length >= 3);
  if (inputTokens.length >= 2 && titleTokens.length >= 2) {
    let matched = 0;
    for (const it of inputTokens) {
      if (titleTokens.some((tt) => tt === it || damerauLevenshtein(it, tt) <= 1)) {
        matched += 1;
      }
    }
    if (matched >= 2 && matched / Math.max(inputTokens.length, titleTokens.length) >= 0.65) {
      return true;
    }
  }

  return false;
}

function hasWordMatch(haystack: string, keyword: string): boolean {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(haystack);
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

function matchesVerifyRule(
  rule: QuestionVerifyRule,
  title: string,
  description: string,
  categories: string[],
): boolean {
  const haystack = `${title} ${description} ${categories.join(' ')}`.toLowerCase();
  if (rule.excludeAny && rule.excludeAny.some((kw) => hasWordMatch(haystack, kw))) {
    return false;
  }
  if (rule.requireAll && rule.requireAll.some((kw) => !hasWordMatch(haystack, kw))) {
    return false;
  }
  return rule.requireAny.some((kw) => hasWordMatch(haystack, kw));
}

function extractCandidates(data: WikiSearchResponse): Array<{
  title: string;
  description: string;
  categories: string[];
}> {
  const pagesRaw = data.query?.pages;
  if (pagesRaw) {
    const pages = Array.isArray(pagesRaw) ? pagesRaw : Object.values(pagesRaw);
    return pages
      .slice()
      .sort((a, b) => (a.index ?? 99) - (b.index ?? 99))
      .filter((p) => Boolean(p.title?.trim()))
      .map((p) => ({
        title: p.title!.trim(),
        description: p.description?.trim() ?? '',
        categories: (p.categories ?? [])
          .map((c) => (c.title ?? '').replace(/^Category:/i, '').trim())
          .filter(Boolean),
      }));
  }
  // Backward-compatible fallback for legacy list=search responses/mocks
  const hits = data.query?.search ?? [];
  return hits
    .filter((h) => Boolean(h.title?.trim()))
    .map((h) => ({
      title: h.title!.trim(),
      description: h.snippet ?? '',
      categories: [],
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

/**
 * Tier 2.5 Non-AI Structured Taxonomy Verifier powered by MediaWiki's single-request
 * `generator=search` + `prop=categories|description` API (Wikidata short description
 * + non-hidden Wikipedia Categories), cached at the Cloudflare Edge (24h) and
 * written through into Cloudflare D1 `cached_fallback_answers` for sub-15ms repeats.
 */
export function createWikipediaVerifier(
  options?: WikipediaVerifierOptions,
): FallbackValidator {
  const timeoutMs = options?.timeoutMs ?? 1600;
  const fetchFn = options?.fetchImpl ?? fetch;
  const useCustomFetch = Boolean(options?.fetchImpl);

  return async ({ question, rawInput }) => {
    // Only invoke open-knowledge lookup for open/medium pools; tight finite pools
    // (like exact country lists or 36 Nigerian states) are fully enumerated in Tier 1.
    if (question.poolSize === 'tight') {
      return { valid: false };
    }

    const cleaned = rawInput.trim();
    const norm = normalizeGuess(cleaned);
    if (norm.length < 3 || norm.length > 56) {
      return { valid: false };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const url =
        'https://en.wikipedia.org/w/api.php' +
        `?action=query&generator=search&gsrsearch=${encodeURIComponent(cleaned)}` +
        '&gsrlimit=5&prop=categories|description&cllimit=25&clshow=!hidden' +
        '&redirects=1&utf8=1&format=json&formatversion=2';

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
          signal: controller.signal,
          headers: {
            Accept: 'application/json',
            'User-Agent': 'DeepcutTriviaBot/2.0 (https://deepcut.app)',
          },
        });

        if (!res.ok) return { valid: false };

        if (edgeCache && cacheKey) {
          const toCache = new Response(res.clone().body, {
            status: 200,
            headers: {
              'Content-Type': 'application/json',
              'Cache-Control': 'public, max-age=86400',
            },
          });
          void edgeCache.put(cacheKey, toCache).catch(() => {});
        }

        data = (await res.json()) as WikiSearchResponse;
      }

      const candidates = extractCandidates(data);

      for (const cand of candidates) {
        if (!isTitleMatch(cleaned, cand.title)) continue;

        const domainOk = question.verifyRule
          ? matchesVerifyRule(question.verifyRule, cand.title, cand.description, cand.categories)
          : matchesDomain(
              question.category,
              question.text,
              cand.title,
              `${cand.description} ${cand.categories.join(' ')}`,
            );

        if (!domainOk) continue;

        return {
          valid: true,
          canonical: stripParenthetical(cand.title),
          baseRarityScore: 0.86,
        };
      }

      return { valid: false };
    } catch {
      return { valid: false };
    } finally {
      clearTimeout(timer);
    }
  };
}
