import type { CuratedQuestion, EnglishVerifyMode } from '@deepcut/shared';

export interface EnglishVerifyParams {
  question: CuratedQuestion;
  rawInput: string;
  mode: EnglishVerifyMode;
  fetchFn: typeof fetch;
  signal: AbortSignal;
  useCustomFetch: boolean;
}

export type EnglishVerifyResult =
  | { valid: true; canonical: string; baseRarityScore: number }
  | { valid: false }
  | null;

interface CfEdgeCache {
  match(req: Request): Promise<Response | undefined>;
  put(req: Request, res: Response): Promise<void>;
}

interface DatamuseWordEntry {
  word?: string;
  score?: number;
  tags?: string[];
}

interface WiktionaryCategoryResponse {
  query?: {
    pages?: Array<{
      title?: string;
      missing?: boolean;
      categories?: Array<string | { title?: string }>;
    }>;
  };
}

const USER_AGENT = 'DeepcutTriviaBot/2.1 (https://deepcut.app)';

function clampScore(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function interpLog(
  val: number,
  lowV: number,
  highV: number,
  lowScore: number,
  highScore: number,
): number {
  const ratio =
    (Math.log10(Math.max(0.001, val)) - Math.log10(lowV)) /
    (Math.log10(highV) - Math.log10(lowV));
  return clampScore(
    lowScore + (highScore - lowScore) * ratio,
    Math.min(lowScore, highScore),
    Math.max(lowScore, highScore),
  );
}

/**
 * Maps Datamuse per-million corpus word frequency (`f:<num>` tag) into Deepcut's
 * calibrated 0..1 base rarity scale so everyday words score Common/Clever and rare
 * lexical cuts earn Obscure, Phantom, or Drawn Once.
 */
export function computeWordFrequencyRarity(freqPerMillion?: number): number {
  if (typeof freqPerMillion !== 'number' || !Number.isFinite(freqPerMillion) || freqPerMillion <= 0) {
    return 0.78;
  }

  let score: number;
  if (freqPerMillion >= 30) {
    score = clampScore(0.36 - Math.log10(freqPerMillion / 30) * 0.08, 0.24, 0.36);
  } else if (freqPerMillion >= 6) {
    score = interpLog(freqPerMillion, 6, 30, 0.60, 0.42);
  } else if (freqPerMillion >= 1) {
    score = interpLog(freqPerMillion, 1, 6, 0.79, 0.64);
  } else if (freqPerMillion >= 0.15) {
    score = interpLog(freqPerMillion, 0.15, 1, 0.90, 0.82);
  } else {
    score = clampScore(interpLog(Math.max(0.01, freqPerMillion), 0.01, 0.15, 0.95, 0.92), 0.92, 0.95);
  }

  return Number(score.toFixed(2));
}

function getEdgeCache(): CfEdgeCache | null {
  try {
    const g = globalThis as unknown as { caches?: { default?: CfEdgeCache } };
    return g.caches?.default ?? null;
  } catch {
    return null;
  }
}

async function fetchJsonCached<T>(
  url: string,
  fetchFn: typeof fetch,
  signal: AbortSignal,
  useCustomFetch: boolean,
): Promise<T | null> {
  const edgeCache = useCustomFetch ? null : getEdgeCache();
  const cacheKey = edgeCache ? new Request(url, { method: 'GET' }) : null;

  if (edgeCache && cacheKey) {
    const cachedRes = await edgeCache.match(cacheKey).catch(() => undefined);
    if (cachedRes?.ok) {
      return (await cachedRes.json().catch(() => null)) as T | null;
    }
  }

  const res = await fetchFn(url, {
    method: 'GET',
    signal,
    headers: {
      Accept: 'application/json',
      'User-Agent': USER_AGENT,
    },
  });
  if (!res.ok) return null;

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

  return (await res.json().catch(() => null)) as T | null;
}

function cleanInput(rawInput: string): string {
  return rawInput
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function capitalizeFirst(value: string): string {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

interface ParsedDatamuseEntry {
  word: string;
  tags: Set<string>;
  freq?: number;
}

function parseDatamuseEntry(raw?: DatamuseWordEntry): ParsedDatamuseEntry | null {
  if (!raw?.word) return null;
  const tags = new Set(raw.tags ?? []);
  let freq: number | undefined;
  for (const tag of raw.tags ?? []) {
    if (tag.startsWith('f:')) {
      const n = Number(tag.slice(2));
      if (Number.isFinite(n)) freq = n;
    }
  }
  return { word: raw.word.toLowerCase(), tags, freq };
}

async function lookupDatamuseExact(
  term: string,
  fetchFn: typeof fetch,
  signal: AbortSignal,
  useCustomFetch: boolean,
): Promise<ParsedDatamuseEntry | null> {
  const target = term.trim().toLowerCase();
  if (!target) return null;
  const url = `https://api.datamuse.com/words?sp=${encodeURIComponent(target)}&md=pf&max=3`;
  const data = await fetchJsonCached<DatamuseWordEntry[]>(url, fetchFn, signal, useCustomFetch);
  if (!Array.isArray(data)) return null;
  for (const row of data) {
    const parsed = parseDatamuseEntry(row);
    if (parsed && parsed.word === target) {
      return parsed;
    }
  }
  return null;
}

function isRealNonProperEnglishWord(entry: ParsedDatamuseEntry | null): boolean {
  if (!entry) return false;
  if (entry.tags.has('prop')) return false;
  return (
    entry.tags.has('n') ||
    entry.tags.has('v') ||
    entry.tags.has('adj') ||
    entry.tags.has('adv') ||
    entry.tags.has('u')
  );
}

function matchesExpectedPos(
  entry: ParsedDatamuseEntry,
  pos?: 'adj' | 'v' | 'adv' | 'adj_or_adv',
): boolean {
  if (!pos) return true;
  if (pos === 'adj') return entry.tags.has('adj');
  if (pos === 'v') return entry.tags.has('v');
  if (pos === 'adv') return entry.tags.has('adv');
  return entry.tags.has('adj') || entry.tags.has('adv');
}

function isAllowedSynonymLemma(
  entry: ParsedDatamuseEntry | null,
  pos?: 'adj' | 'v' | 'adv' | 'adj_or_adv',
  allowEdPastParticiple = false,
): boolean {
  if (!entry) return false;
  if (matchesExpectedPos(entry, pos)) return true;
  if (!entry.tags.has('prop') && allowEdPastParticiple && entry.tags.has('v')) {
    return true;
  }
  return false;
}

function derivePastTenseLemmas(word: string): string[] {
  const candidates: string[] = [];
  if (word.endsWith('ed') && word.length >= 4) {
    if (word.endsWith('ied') && word.length >= 5) {
      candidates.push(`${word.slice(0, -3)}y`);
    }
    if (/([bcdfghjklmnpqrstvwxyz])\1ed$/.test(word) && word.length >= 6) {
      candidates.push(word.slice(0, -3));
    }
    candidates.push(word.slice(0, -2));
    candidates.push(word.slice(0, -1));
  }
  candidates.push(word);
  return [...new Set(candidates)];
}

async function verifySynonym(
  rawInput: string,
  mode: Extract<EnglishVerifyMode, { kind: 'synonym' }>,
  fetchFn: typeof fetch,
  signal: AbortSignal,
  useCustomFetch: boolean,
): Promise<EnglishVerifyResult> {
  const cleaned = cleanInput(rawInput).toLowerCase();
  if (!cleaned || !/^[a-z]+(?:[- ][a-z]+){0,2}$/.test(cleaned)) {
    return { valid: false };
  }
  const seedLower = mode.seed.toLowerCase();
  const antonyms = new Set(mode.antonyms.map((a) => a.toLowerCase()));
  if (cleaned === seedLower || antonyms.has(cleaned)) {
    return { valid: false };
  }

  const lemmaCandidates = mode.stripPastTense && !cleaned.includes(' ') && !cleaned.includes('-')
    ? derivePastTenseLemmas(cleaned)
    : [cleaned];
  const allowEdParticiple = mode.pos === 'adj' && cleaned.endsWith('ed');

  let originalEntry: ParsedDatamuseEntry | null = null;
  let resolvedLemma = cleaned;
  let resolvedEntry: ParsedDatamuseEntry | null = null;

  for (const cand of lemmaCandidates) {
    const entry = await lookupDatamuseExact(cand, fetchFn, signal, useCustomFetch);
    if (cand === cleaned) originalEntry = entry;
    if (entry && isAllowedSynonymLemma(entry, mode.pos, allowEdParticiple)) {
      resolvedEntry = entry;
      resolvedLemma = cand;
      break;
    }
  }

  if (!resolvedEntry) {
    return { valid: false };
  }
  if (antonyms.has(resolvedLemma)) {
    return { valid: false };
  }

  const mlUrl = `https://api.datamuse.com/words?ml=${encodeURIComponent(resolvedLemma)}&md=pf&max=60`;
  const mlList = await fetchJsonCached<DatamuseWordEntry[]>(mlUrl, fetchFn, signal, useCustomFetch);
  if (!Array.isArray(mlList) || mlList.length === 0) {
    return { valid: false };
  }

  for (let i = 0; i < Math.min(20, mlList.length); i++) {
    const w = mlList[i]?.word?.toLowerCase();
    if (w && antonyms.has(w)) {
      return { valid: false };
    }
  }

  const coreSet = new Set(mode.core.map((c) => c.toLowerCase()));
  const matchedCore = new Set<string>();
  let hitSeed = false;
  let hitDirectSyn = false;

  for (const item of mlList) {
    const w = item.word?.toLowerCase();
    if (!w) continue;
    const isSyn = Array.isArray(item.tags) && item.tags.includes('syn');
    if (w === seedLower) {
      hitSeed = true;
      if (isSyn) hitDirectSyn = true;
    }
    if (coreSet.has(w)) {
      matchedCore.add(w);
      if (isSyn) hitDirectSyn = true;
    }
  }

  if (!hitSeed && !hitDirectSyn && matchedCore.size < 2) {
    return { valid: false };
  }

  const freq = resolvedEntry.freq ?? originalEntry?.freq;
  return {
    valid: true,
    canonical: capitalizeFirst(cleaned),
    baseRarityScore: computeWordFrequencyRarity(freq),
  };
}

async function hasWiktionaryCategory(
  titles: string[],
  categories: string[],
  fetchFn: typeof fetch,
  signal: AbortSignal,
  useCustomFetch: boolean,
): Promise<{
  pageTitle: string;
  matchedCats: Set<string>;
} | null> {
  const normCats = categories.map((c) => (c.startsWith('Category:') ? c : `Category:${c}`));
  const url =
    'https://en.wiktionary.org/w/api.php' +
    `?action=query&titles=${encodeURIComponent(titles.join('|'))}` +
    `&prop=categories&clcategories=${encodeURIComponent(normCats.join('|'))}` +
    '&format=json&formatversion=2';
  const data = await fetchJsonCached<WiktionaryCategoryResponse>(url, fetchFn, signal, useCustomFetch);
  const pages = data?.query?.pages ?? [];
  for (const page of pages) {
    if (page.missing || !page.title) continue;
    const matchedCats = new Set(
      (page.categories ?? [])
        .map((c) => (typeof c === 'string' ? c : c.title ?? ''))
        .map((t) => (t.startsWith('Category:') ? t : `Category:${t}`))
        .filter(Boolean),
    );
    if (matchedCats.size > 0) {
      return { pageTitle: page.title, matchedCats };
    }
  }
  return null;
}

async function verifyWordPattern(
  rawInput: string,
  pattern: Extract<EnglishVerifyMode, { kind: 'word_pattern' }>['pattern'],
  fetchFn: typeof fetch,
  signal: AbortSignal,
  useCustomFetch: boolean,
): Promise<EnglishVerifyResult> {
  const cleaned = cleanInput(rawInput).toLowerCase();
  if (!cleaned) return { valid: false };

  if (pattern === 'starts_with_q') {
    if (!/^q[a-z]{1,}$/.test(cleaned)) return { valid: false };
    const entry = await lookupDatamuseExact(cleaned, fetchFn, signal, useCustomFetch);
    if (!entry || !isRealNonProperEnglishWord(entry)) return { valid: false };
    return {
      valid: true,
      canonical: capitalizeFirst(cleaned),
      baseRarityScore: computeWordFrequencyRarity(entry.freq),
    };
  }

  if (pattern === 'ends_with_ous') {
    if (!/^[a-z]{2,}ous$/.test(cleaned)) return { valid: false };
    const entry = await lookupDatamuseExact(cleaned, fetchFn, signal, useCustomFetch);
    if (!entry || !isRealNonProperEnglishWord(entry)) return { valid: false };
    return {
      valid: true,
      canonical: capitalizeFirst(cleaned),
      baseRarityScore: computeWordFrequencyRarity(entry.freq),
    };
  }

  if (pattern === 'double_vowel') {
    if (!/^[a-z]{3,}$/.test(cleaned) || !/(aa|ee|ii|oo|uu)/.test(cleaned)) {
      return { valid: false };
    }
    const entry = await lookupDatamuseExact(cleaned, fetchFn, signal, useCustomFetch);
    if (!entry || !isRealNonProperEnglishWord(entry)) return { valid: false };
    return {
      valid: true,
      canonical: capitalizeFirst(cleaned),
      baseRarityScore: computeWordFrequencyRarity(entry.freq),
    };
  }

  // Palindrome: strips punctuation/spaces when validating single words or multi-word phrases
  const letters = cleaned.replace(/[^a-z]/g, '');
  if (letters.length < 3 || letters !== letters.split('').reverse().join('')) {
    return { valid: false };
  }

  const tokens = cleaned.split(/\s+/).filter(Boolean);
  if (tokens.length === 1 && /^[a-z]+$/.test(tokens[0]!)) {
    const entry = await lookupDatamuseExact(tokens[0]!, fetchFn, signal, useCustomFetch);
    if (entry && (isRealNonProperEnglishWord(entry) || (entry.freq ?? 0) > 0.05)) {
      return {
        valid: true,
        canonical: capitalizeFirst(tokens[0]!),
        baseRarityScore: computeWordFrequencyRarity(entry.freq),
      };
    }
    const wkHit = await hasWiktionaryCategory(
      [tokens[0]!, capitalizeFirst(tokens[0]!)],
      ['Category:English palindromes'],
      fetchFn,
      signal,
      useCustomFetch,
    );
    if (wkHit) {
      return {
        valid: true,
        canonical: capitalizeFirst(wkHit.pageTitle),
        baseRarityScore: 0.88,
      };
    }
    return { valid: false };
  }

  if (tokens.length >= 2 && tokens.length <= 6 && tokens.every((t) => /^[a-z']+$/.test(t))) {
    const freqs: number[] = [];
    for (const tok of tokens) {
      const entry = await lookupDatamuseExact(tok, fetchFn, signal, useCustomFetch);
      const validTok = Boolean(
        entry &&
          (isRealNonProperEnglishWord(entry) || (typeof entry.freq === 'number' && entry.freq > 0.05)),
      );
      if (!validTok) return { valid: false };
      if (typeof entry?.freq === 'number') freqs.push(entry.freq);
    }
    const minFreq = freqs.length > 0 ? Math.min(...freqs) : undefined;
    return {
      valid: true,
      canonical: capitalizeFirst(cleaned),
      baseRarityScore: freqs.length > 0 ? Math.max(0.68, computeWordFrequencyRarity(minFreq)) : 0.78,
    };
  }

  return { valid: false };
}

async function verifyHomophonePair(
  rawInput: string,
  fetchFn: typeof fetch,
  signal: AbortSignal,
  useCustomFetch: boolean,
): Promise<EnglishVerifyResult> {
  const cleaned = cleanInput(rawInput).toLowerCase();
  const normalizedSeparators = cleaned
    .replace(/\s*(?:\/|,|&|\band\b|\bor\b)\s*/g, '|')
    .replace(/\s*-\s*/g, '|')
    .replace(/\s+/g, '|');
  const parts = normalizedSeparators.split('|').filter(Boolean);
  if (parts.length !== 2) return { valid: false };

  const [w1, w2] = parts as [string, string];
  if (
    w1 === w2 ||
    w1.length < 2 ||
    w2.length < 2 ||
    !/^[a-z']+$/.test(w1) ||
    !/^[a-z']+$/.test(w2)
  ) {
    return { valid: false };
  }

  const homUrl = `https://api.datamuse.com/words?rel_hom=${encodeURIComponent(w1)}&md=pf&max=30`;
  const [homList, entry1] = await Promise.all([
    fetchJsonCached<DatamuseWordEntry[]>(homUrl, fetchFn, signal, useCustomFetch),
    lookupDatamuseExact(w1, fetchFn, signal, useCustomFetch),
  ]);
  if (!Array.isArray(homList)) return { valid: false };

  const match = homList.find((item) => item.word?.toLowerCase() === w2);
  if (!match) return { valid: false };

  const parsedMatch = parseDatamuseEntry(match);
  const freq = entry1?.freq ?? parsedMatch?.freq;
  return {
    valid: true,
    canonical: `${capitalizeFirst(w1)} / ${capitalizeFirst(w2)}`,
    baseRarityScore: computeWordFrequencyRarity(freq),
  };
}

const SILENT_LETTER_PATTERNS: RegExp[] = [
  /^(?:kn|wr|gn|ps|pn|pt|mn|bd|rh|gh)[aeiouy]/,
  /^who(?!a)/,
  /(?:mb|bt|mn)$/,
  /^subtle/,
  /[aeiou]gn$/,
  /^(?:champagne|cologne|lasagna)$/,
  /(?:stle|sten)$/,
  /^(?:often|soften|mortgage|christmas|whistle|castle|listen|fasten|glisten|moisten)$/,
  /(?<!^)gh(?:t|$)/,
  /^(?:walk|talk|chalk|stalk|balk|calm|palm|balm|psalm|almond|salmon|half|calf|folk|yolk|could|would|should)(?:s|ed|ing)?$/,
  /^(?:sc|asc|desc|cresc|fasc|obsc|musc)[eiy]/,
  /^(?:heir|honest|honor|honour|hour|herb|exhaust|exhibit|vehicle|vehement|annihilate|rhythm|rhyme)/,
  /^(?:ballet|beret|bouquet|buffet|cabaret|chalet|crochet|debut|depot|gourmet|rapport|ricochet|sorbet|valet|sachet)$/,
  /^(?:receipt|cupboard|raspberry|corps|coup|sword|answer|two|island|aisle|isle|debris|viscount|bourgeois|rendezvous|indict|phlegm|diaphragm|paradigm|yacht|wednesday|handkerchief|colonel|bridge|fridge|edge|badge|judge|knowledge|lodge|pledge|ridge|wedge|match|watch|catch|witch|stitch|pitch|ditch|kitchen|butcher)$/,
];

async function verifySilentLetter(
  rawInput: string,
  fetchFn: typeof fetch,
  signal: AbortSignal,
  useCustomFetch: boolean,
): Promise<EnglishVerifyResult> {
  const cleaned = cleanInput(rawInput).toLowerCase();
  if (!/^[a-z]{3,}$/.test(cleaned)) return { valid: false };
  if (!SILENT_LETTER_PATTERNS.some((re) => re.test(cleaned))) {
    return { valid: false };
  }
  const entry = await lookupDatamuseExact(cleaned, fetchFn, signal, useCustomFetch);
  if (!entry || !isRealNonProperEnglishWord(entry)) return { valid: false };
  return {
    valid: true,
    canonical: capitalizeFirst(cleaned),
    baseRarityScore: computeWordFrequencyRarity(entry.freq),
  };
}

function buildWiktionaryTitleCandidates(
  cleaned: string,
  transform: NonNullable<Extract<EnglishVerifyMode, { kind: 'wiktionary_category' }>['titleTransform']>,
): string[] {
  const lower = cleaned.toLowerCase();
  if (transform === 'prefix_dash') {
    const core = lower.replace(/^-+|-+$/g, '');
    return [`${core}-`];
  }
  if (transform === 'suffix_dash') {
    const core = lower.replace(/^-+|-+$/g, '');
    return [`-${core}`];
  }
  if (transform === 'affix_both') {
    const core = lower.replace(/^-+|-+$/g, '');
    return [...new Set([`${core}-`, `-${core}`, core])];
  }
  if (transform === 'acronym_case') {
    return [...new Set([cleaned.toUpperCase(), lower, capitalizeFirst(lower)])];
  }
  if (transform === 'lower') {
    return [lower];
  }
  // 'raw': normalize lowercase first, also include "I'..." uppercase forms for contractions/idioms
  const iFixed = lower.replace(/^i(?=')/, 'I');
  return [...new Set([lower, iFixed, cleaned, capitalizeFirst(lower)])];
}

async function verifyWiktionaryCategory(
  rawInput: string,
  mode: Extract<EnglishVerifyMode, { kind: 'wiktionary_category' }>,
  fetchFn: typeof fetch,
  signal: AbortSignal,
  useCustomFetch: boolean,
): Promise<EnglishVerifyResult> {
  const cleaned = cleanInput(rawInput);
  if (!cleaned) return { valid: false };

  const lower = cleaned.toLowerCase();
  const compactCheck = lower.replace(/[^a-z']/g, '');
  const minLen = mode.minLen ?? 3;
  const minWords = mode.minWords ?? 1;
  const wordCount = cleaned.split(/\s+/).filter(Boolean).length;

  if (compactCheck.length < minLen || cleaned.length > 96 || wordCount < minWords) {
    return { valid: false };
  }
  if (mode.suffixGuard && !lower.replace(/-+$/g, '').endsWith(mode.suffixGuard.toLowerCase())) {
    return { valid: false };
  }
  if (mode.blocklist?.some((b) => b.toLowerCase() === lower)) {
    return { valid: false };
  }

  const allowFallbackCats =
    Boolean(mode.fallbackCategories?.length) && wordCount >= (mode.fallbackMinWords ?? 4);
  const queryCats = [
    ...new Set([
      ...mode.categories,
      ...(allowFallbackCats ? mode.fallbackCategories! : []),
      ...(mode.requireAlsoCategories ?? []),
      ...(mode.excludeCategories ?? []),
    ]),
  ];

  const transform = mode.titleTransform ?? 'raw';
  let titles = buildWiktionaryTitleCandidates(cleaned, transform);
  let blockAcronymWikiFallback = false;

  if (transform === 'acronym_case' && cleaned !== cleaned.toUpperCase() && /^[a-z]+$/.test(lower)) {
    const commonCheck = await lookupDatamuseExact(lower, fetchFn, signal, useCustomFetch);
    if (commonCheck && !commonCheck.tags.has('prop') && (commonCheck.freq ?? 0) >= 5) {
      titles = [lower];
      blockAcronymWikiFallback = true;
    }
  }

  const hit = await hasWiktionaryCategory(titles, queryCats, fetchFn, signal, useCustomFetch);

  if (hit) {
    const normExclude = new Set(
      (mode.excludeCategories ?? []).map((c) => (c.startsWith('Category:') ? c : `Category:${c}`)),
    );
    if (normExclude.size > 0 && [...hit.matchedCats].some((c) => normExclude.has(c))) {
      return { valid: false };
    }

    const normPrimary = new Set(
      mode.categories.map((c) => (c.startsWith('Category:') ? c : `Category:${c}`)),
    );
    const normFallback = new Set(
      (allowFallbackCats ? mode.fallbackCategories ?? [] : []).map((c) =>
        c.startsWith('Category:') ? c : `Category:${c}`,
      ),
    );
    const hasPrimary = [...hit.matchedCats].some((c) => normPrimary.has(c) || normFallback.has(c));

    let hasAlso = true;
    if (mode.requireAlsoCategories && mode.requireAlsoCategories.length > 0) {
      const normAlso = new Set(
        mode.requireAlsoCategories.map((c) => (c.startsWith('Category:') ? c : `Category:${c}`)),
      );
      hasAlso = [...hit.matchedCats].some((c) => normAlso.has(c));
    }

    if (hasPrimary && hasAlso) {
      let canonical: string;
      if (transform === 'prefix_dash' || transform === 'suffix_dash' || transform === 'affix_both') {
        canonical = hit.pageTitle;
      } else if (transform === 'acronym_case') {
        canonical = hit.pageTitle;
      } else {
        canonical = capitalizeFirst(hit.pageTitle);
      }

      let baseRarityScore = 0.78;
      const singleWordAlpha = /^[a-z]+$/.test(hit.pageTitle.toLowerCase());
      if (singleWordAlpha) {
        const dmEntry = await lookupDatamuseExact(hit.pageTitle, fetchFn, signal, useCustomFetch);
        if (
          mode.rejectProperNouns &&
          dmEntry?.tags.has('prop') &&
          !dmEntry.tags.has('adj') &&
          !dmEntry.tags.has('v') &&
          !dmEntry.tags.has('adv')
        ) {
          return { valid: false };
        }
        baseRarityScore = computeWordFrequencyRarity(dmEntry?.freq);
      }

      return {
        valid: true,
        canonical,
        baseRarityScore,
      };
    }
  }

  if (blockAcronymWikiFallback) {
    return { valid: false };
  }

  return mode.fallbackToWikipedia ? null : { valid: false };
}

export async function verifyEnglishAnswer(params: EnglishVerifyParams): Promise<EnglishVerifyResult> {
  const { rawInput, mode, fetchFn, signal, useCustomFetch } = params;
  if (mode.kind === 'synonym') {
    return verifySynonym(rawInput, mode, fetchFn, signal, useCustomFetch);
  }
  if (mode.kind === 'word_pattern') {
    return verifyWordPattern(rawInput, mode.pattern, fetchFn, signal, useCustomFetch);
  }
  if (mode.kind === 'homophone_pair') {
    return verifyHomophonePair(rawInput, fetchFn, signal, useCustomFetch);
  }
  if (mode.kind === 'silent_letter') {
    return verifySilentLetter(rawInput, fetchFn, signal, useCustomFetch);
  }
  return verifyWiktionaryCategory(rawInput, mode, fetchFn, signal, useCustomFetch);
}
