import type { CuratedAnswer, CuratedQuestion } from './types';
import {
  NON_MUSIC_PARENTHETICAL_RE,
  NON_PERSON_PARENTHETICAL_RE,
  doubleMetaphoneToken,
  normalizeGuess,
  phoneticNormalize,
} from './phonetic';

export {
  NON_MUSIC_PARENTHETICAL_RE,
  NON_PERSON_PARENTHETICAL_RE,
  normalizeGuess,
  phoneticNormalize,
  doubleMetaphoneToken,
  phoneticPhraseSignature,
} from './phonetic';

const ROMAN_INSTALLMENT_MAP: Record<string, string> = {
  ii: '2',
  iii: '3',
  iv: '4',
  v: '5',
  vi: '6',
  vii: '7',
  viii: '8',
  ix: '9',
  x: '10',
  xi: '11',
  xii: '12',
  xiii: '13',
  xiv: '14',
  xv: '15',
  xvi: '16',
  xvii: '17',
  xviii: '18',
  xix: '19',
  xx: '20',
};

const ORDINAL_INSTALLMENT_MAP: Record<string, string> = {
  first: '1',
  second: '2',
  third: '3',
  fourth: '4',
  fifth: '5',
  sixth: '6',
  seventh: '7',
  eighth: '8',
  ninth: '9',
  tenth: '10',
};

const WORD_INSTALLMENT_MAP: Record<string, string> = {
  zero: '0',
  one: '1',
  two: '2',
  three: '3',
  four: '4',
  five: '5',
  six: '6',
  seven: '7',
  eight: '8',
  nine: '9',
  ten: '10',
  eleven: '11',
  twelve: '12',
  thirteen: '13',
  fourteen: '14',
  fifteen: '15',
  sixteen: '16',
  seventeen: '17',
  eighteen: '18',
  nineteen: '19',
  twenty: '20',
  thirty: '30',
  forty: '40',
  fifty: '50',
  hundred: '100',
};

const PART_PREFIX_TOKENS = new Set(['part', 'chapter', 'vol', 'volume', 'episode', 'act', 'phase', 'book', 'season']);
const PART_ONE_STRIP_TOKENS = new Set(['1', 'one', 'first', 'i', 'part', 'pt']);

const DISTINCT_GEO_NAMES: ReadonlySet<string> = new Set([
  'iceland', 'ireland', 'gambia', 'zambia', 'niger', 'nigeria', 'iran', 'iraq',
  'austria', 'australia', 'switzerland', 'spain', 'sweden', 'norway', 'france',
  'germany', 'italy', 'japan', 'china', 'india', 'brazil', 'canada', 'mexico',
  'russia', 'egypt', 'kenya', 'ghana', 'morocco', 'algeria', 'tunisia', 'libya',
  'sudan', 'mali', 'chad', 'togo', 'benin', 'gabon', 'congo', 'angola', 'namibia',
  'botswana', 'zimbabwe', 'malawi', 'mozambique', 'madagascar', 'cameroon',
  'senegal', 'guinea', 'liberia', 'mauritania', 'djibouti', 'eritrea', 'lesotho',
  'eswatini', 'comoros', 'mauritius', 'seychelles', 'ethiopia', 'uganda', 'rwanda',
  'burundi', 'tanzania', 'somalia', 'oman', 'yemen', 'syria', 'jordan', 'lebanon',
  'israel', 'palestine', 'kuwait', 'qatar', 'bahrain', 'turkey', 'cyprus', 'greece',
  'portugal', 'poland', 'finland', 'denmark', 'belgium', 'netherlands', 'luxembourg',
  'ukraine', 'belarus', 'moldova', 'romania', 'bulgaria', 'hungary', 'slovakia',
  'slovenia', 'croatia', 'serbia', 'albania', 'andorra', 'monaco', 'kosovo', 'malta',
  'latvia', 'estonia', 'lithuania', 'czechia', 'georgia', 'armenia', 'azerbaijan',
  'pakistan', 'nepal', 'bhutan', 'myanmar', 'thailand', 'vietnam', 'laos', 'cambodia',
  'malaysia', 'singapore', 'indonesia', 'philippines', 'brunei', 'mongolia',
  'kazakhstan', 'uzbekistan', 'turkmenistan', 'kyrgyzstan', 'tajikistan',
  'afghanistan', 'bangladesh', 'taiwan', 'peru', 'chile', 'cuba', 'haiti',
  'colombia', 'venezuela', 'ecuador', 'bolivia', 'paraguay', 'uruguay', 'argentina',
  'guyana', 'suriname', 'panama', 'guatemala', 'honduras', 'nicaragua', 'belize',
  'jamaica', 'bahamas', 'barbados', 'grenada', 'dominica', 'fiji', 'samoa', 'tonga',
  'palau', 'nauru', 'vanuatu', 'kiribati', 'tuvalu', 'micronesia', 'britain',
  'england', 'scotland', 'wales', 'africa', 'asia', 'europe', 'oceania', 'antarctica',
  'rhone', 'rhine', 'seine', 'loire', 'elbe', 'oder', 'tagus', 'danube',
]);

function isOrdinalInstallmentAt(tokens: string[], idx: number): boolean {
  const tok = tokens[idx]!;
  if (!(tok in ORDINAL_INSTALLMENT_MAP)) return false;
  return idx > 0 && PART_PREFIX_TOKENS.has(tokens[idx - 1]!);
}

/**
 * Extracts canonical installment/sequel numbers from a `normalizeGuess`-formatted string.
 * Maps Arabic digits ("12"), trailing attached digits ("shrek2" -> "2"), Roman numerals
 * ("iv" -> "4", "xii" -> "12", while ignoring pronoun "I" unless preceded by "part"/"chapter"),
 * English cardinals ("twelve" -> "12"), and trailing/part-prefixed ordinals ("Part Second" -> "2").
 */
export function extractInstallmentNumbers(normalized: string): string[] {
  if (!normalized) return [];
  const tokens = normalized.split(/\s+/).filter(Boolean);
  const nums: string[] = [];

  for (let idx = 0; idx < tokens.length; idx++) {
    const tok = tokens[idx]!;
    if (/^\d+$/.test(tok)) {
      nums.push(String(Number(tok)));
      continue;
    }
    const attached = tok.match(/^[a-z]{3,}(\d+)$/);
    if (attached?.[1]) {
      nums.push(String(Number(attached[1])));
      continue;
    }
    if (tok in ROMAN_INSTALLMENT_MAP) {
      nums.push(ROMAN_INSTALLMENT_MAP[tok]!);
      continue;
    }
    if (tok === 'i' && idx === tokens.length - 1 && idx > 0 && PART_PREFIX_TOKENS.has(tokens[idx - 1]!)) {
      nums.push('1');
      continue;
    }
    if (tok in WORD_INSTALLMENT_MAP) {
      nums.push(WORD_INSTALLMENT_MAP[tok]!);
      continue;
    }
    if (isOrdinalInstallmentAt(tokens, idx)) {
      nums.push(ORDINAL_INSTALLMENT_MAP[tok]!);
    }
  }
  return nums;
}

/**
 * Normalizes number words, Roman numerals, and attached sequel digits in a normalized
 * phrase into canonical Arabic numbers so "Ocean's 12" and "Ocean's Twelve" share a key.
 */
export function normalizeInstallmentTokens(normalized: string): string {
  if (!normalized) return '';
  const tokens = normalized.split(/\s+/).filter(Boolean);
  const out: string[] = [];

  for (let idx = 0; idx < tokens.length; idx++) {
    const tok = tokens[idx]!;
    if (/^\d+$/.test(tok)) {
      out.push(String(Number(tok)));
      continue;
    }
    const attached = tok.match(/^([a-z]{3,})(\d+)$/);
    if (attached?.[1] && attached[2]) {
      out.push(attached[1], String(Number(attached[2])));
      continue;
    }
    if (tok in ROMAN_INSTALLMENT_MAP) {
      out.push(ROMAN_INSTALLMENT_MAP[tok]!);
      continue;
    }
    if (tok === 'i' && idx === tokens.length - 1 && idx > 0 && PART_PREFIX_TOKENS.has(tokens[idx - 1]!)) {
      out.push('1');
      continue;
    }
    if (tok in WORD_INSTALLMENT_MAP) {
      out.push(WORD_INSTALLMENT_MAP[tok]!);
      continue;
    }
    if (isOrdinalInstallmentAt(tokens, idx)) {
      out.push(ORDINAL_INSTALLMENT_MAP[tok]!);
      continue;
    }
    out.push(tok);
  }
  return out.join(' ');
}

function stripPartOneQualifiers(normalized: string): string {
  return normalized
    .split(/\s+/)
    .filter((t) => Boolean(t) && !PART_ONE_STRIP_TOKENS.has(t))
    .join(' ');
}

function stripTrailingPartOne(normalized: string): string | null {
  const stripped = normalized.replace(/\s+(?:part\s+)?(?:1|one|first|i)$/, '').trim();
  if (!stripped || stripped === normalized || stripped.length < 2) return null;
  return stripped;
}

/**
 * Returns `true` when two titles carry incompatible sequel/installment numbers
 * (e.g. "Shrek 2" vs "Shrek", "Ocean's 12" vs "Ocean's 8", "Rocky IV" vs "Rocky II").
 * Allows explicit Part 1 equivalents ("Shrek 1" <-> "Shrek") and number-form
 * equivalents ("Ocean's 12" <-> "Ocean's Twelve", "Rocky II" <-> "Rocky 2").
 */
export function hasConflictingInstallmentNumber(normA: string, normB: string): boolean {
  const numsA = extractInstallmentNumbers(normA);
  const numsB = extractInstallmentNumbers(normB);

  if (numsA.length === 0 && numsB.length === 0) return false;
  if (numsA.length === numsB.length && numsA.every((n, i) => n === numsB[i])) {
    return false;
  }

  const oneVsEmpty =
    (numsA.length === 1 && numsA[0] === '1' && numsB.length === 0) ||
    (numsB.length === 1 && numsB[0] === '1' && numsA.length === 0);
  if (oneVsEmpty) {
    const baseA = stripPartOneQualifiers(normA);
    const baseB = stripPartOneQualifiers(normB);
    if (baseA && baseB && damerauLevenshtein(baseA, baseB) <= 1) {
      return false;
    }
  }

  // Allow a single 4-digit year within a 4-digit Wikipedia year span (e.g. "1770" inside "1770–1772")
  const singleNums = numsA.length === 1 ? numsA : numsB.length === 1 ? numsB : null;
  const spanNums = numsA.length === 2 ? numsA : numsB.length === 2 ? numsB : null;
  if (singleNums && spanNums && numsA.length !== numsB.length) {
    const y = Number(singleNums[0]);
    const y1 = Number(spanNums[0]);
    const y2 = Number(spanNums[1]);
    const isFourDigitYear = (n: number) => Number.isInteger(n) && n >= 1000 && n <= 2199;
    if (isFourDigitYear(y) && isFourDigitYear(y1) && isFourDigitYear(y2) && y1 < y2 && y >= y1 && y <= y2) {
      return false;
    }
  }

  return true;
}

const STOPWORDS = new Set([
  'the',
  'a',
  'an',
  'of',
  'and',
  'in',
  'on',
  'to',
  'for',
  'with',
  'at',
  'by',
  'from',
  'is',
  'it',
  'as',
  'or',
  'my',
  'you',
  'your',
  'our',
  'not',
  'be',
  'no',
  'into',
  'part',
  'movie',
  'film',
]);

/**
 * Optimal String Alignment (Damerau-Levenshtein) distance.
 * Counts adjacent character transpositions ("koera" -> "korea", "iwzard" -> "wizard")
 * as distance 1 instead of 2.
 */
export function damerauLevenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const d: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) d[i]![0] = i;
  for (let j = 0; j <= n; j++) d[0]![j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
      let val = Math.min(
        d[i - 1]![j]! + 1,
        d[i]![j - 1]! + 1,
        d[i - 1]![j - 1]! + cost,
      );
      if (
        i > 1 &&
        j > 1 &&
        a.charCodeAt(i - 1) === b.charCodeAt(j - 2) &&
        a.charCodeAt(i - 2) === b.charCodeAt(j - 1)
      ) {
        val = Math.min(val, d[i - 2]![j - 2]! + 1);
      }
      d[i]![j] = val;
    }
  }
  return d[m]![n]!;
}

/** `typed` is `key` with one letter dropped or one adjacent pair swapped. */
function isHurriedSlip(typed: string, key: string): boolean {
  if (key.includes(' ') || key[0] !== typed[0]) return false;
  if (key.length === typed.length + 1) {
    for (let i = 1; i < key.length; i++) if (key.slice(0, i) + key.slice(i + 1) === typed) return true;
    return false;
  }
  return key.length === typed.length && key !== typed && damerauLevenshtein(typed, key) === 1
    && [...key].sort().join('') === [...typed].sort().join('');
}

/** Accepted text differs from what was typed by a typo, not by being another name for it. */
export function isSpellingFix(typed: string, accepted: string): boolean {
  const a = normalizeGuess(typed), b = normalizeGuess(accepted);
  return a !== '' && a !== b && damerauLevenshtein(a, b) <= 2;
}

export function getMaxTypoDistance(length: number): number {
  if (length <= 3) return 0;
  if (length <= 9) return 1;
  if (length <= 13) return 2;
  return 3;
}

/**
 * Prevents multi-word inputs ("corn snake") from crossing unrelated words inside
 * whole-phrase edit-distance or phonetic fallback ("coral snake" / "coralsnake").
 */
function passesMultiWordBoundaryGuard(a: string, b: string): boolean {
  const aTokens = a.split(' ').filter(Boolean);
  if (aTokens.length < 2) return true;
  const bTokens = b.split(' ').filter(Boolean);
  if (bTokens.length === aTokens.length) {
    for (let i = 0; i < aTokens.length; i++) {
      const at = aTokens[i]!;
      const bt = bTokens[i]!;
      if (at === bt) continue;
      if (damerauLevenshtein(at, bt) > getMaxTypoDistance(Math.min(at.length, bt.length))) {
        return false;
      }
    }
    return true;
  }
  if (bTokens.length === 1) {
    return damerauLevenshtein(a.replace(/\s+/g, ''), b) <= 1;
  }
  return true;
}

interface IndexedAnswer {
  answer: CuratedAnswer;
  canonicalKey: string;
  keys: string[];
  /** Keys excluding space-stripped compact forms, for safe Step 5 prefix matching */
  prefixKeys: string[];
  /** CamelCase-split forms ("ChromeOS" -> "chrome os") so compound heads don't false-match */
  camelSplitKeys: string[];
  phoneticKeys: string[];
  salientTokens: string[];
  tokenMetaphones: Array<[string, string]>;
}

interface QuestionSearchIndex {
  items: IndexedAnswer[];
  exactMap: Map<string, IndexedAnswer>;
  /** Exact lookup normalized for installment numerals ("oceans 12" <-> "oceans twelve", "rocky 2" <-> "rocky ii") */
  installmentMap: Map<string, IndexedAnswer>;
  shorthandAliasMap: Map<string, IndexedAnswer>;
  /** SymSpell 1-delete dictionary for O(1) sub-millisecond typo rescue */
  deleteMap: Map<string, IndexedAnswer[]>;
  /** Stopword-filtered inverted token index */
  invertedTokens: Map<string, Set<IndexedAnswer>>;
  /** Generic high-DF tokens blocked from solo 1-word shorthand */
  genericTokens: Set<string>;
  /** Unique token vocabulary for fast token-level typo rescue */
  uniqueTokens: string[];
  tokenMetaphoneMap: Map<string, Set<string>>;
}

const INDEX_CACHE = new WeakMap<CuratedQuestion, QuestionSearchIndex>();

function extractSalientTokens(normalized: string): string[] {
  const raw = normalized.split(' ').filter(Boolean);
  const filtered = raw.filter((t) => !STOPWORDS.has(t));
  return filtered.length > 0 ? filtered : raw;
}

function generateDeletes(word: string): string[] {
  if (word.length <= 3 || word.length > 24) return [];
  const out: string[] = [];
  for (let i = 0; i < word.length; i++) {
    out.push(word.slice(0, i) + word.slice(i + 1));
  }
  return out;
}

function buildQuestionIndex(question: CuratedQuestion): QuestionSearchIndex {
  const exactMap = new Map<string, IndexedAnswer>();
  const installmentMap = new Map<string, IndexedAnswer>();
  const shorthandAliasMap = new Map<string, IndexedAnswer>();
  const deleteMap = new Map<string, IndexedAnswer[]>();
  const invertedTokens = new Map<string, Set<IndexedAnswer>>();
  const tokenMetaphoneMap = new Map<string, Set<string>>();
  const surnameCounts = new Map<string, IndexedAnswer[]>();
  const colonHeadCounts = new Map<string, IndexedAnswer[]>();
  const items: IndexedAnswer[] = [];

  const registerDelete = (key: string, entry: IndexedAnswer) => {
    for (const del of generateDeletes(key)) {
      let bucket = deleteMap.get(del);
      if (!bucket) {
        bucket = [];
        deleteMap.set(del, bucket);
      }
      if (!bucket.includes(entry)) bucket.push(entry);
    }
  };

  for (const ans of question.answers) {
    const canonicalKey = normalizeGuess(ans.canonical);
    if (!canonicalKey) continue;

    const keySet = new Set<string>([canonicalKey]);
    for (const alias of ans.aliases ?? []) {
      const ak = normalizeGuess(alias);
      if (ak) keySet.add(ak);
    }

    // Collect colon-head shorthands separately so subtitles ("The Grey") and colon heads
    // ("Parasyte: The Grey") register as exact/shorthand aliases without polluting fuzzy keys.
    const colonHead = ans.canonical.includes(':')
      ? normalizeGuess(ans.canonical.split(':')[0] ?? '')
      : '';

    const prefixKeys = Array.from(keySet);
    const camelSplitSet = new Set<string>();
    for (const rawForm of [ans.canonical, ...(ans.aliases ?? [])]) {
      const splitForm = normalizeGuess(rawForm.replace(/([a-z0-9])([A-Z])/g, '$1 $2'));
      if (splitForm) camelSplitSet.add(splitForm);
    }
    const camelSplitKeys = Array.from(camelSplitSet);

    // Compact space-stripped form for hyphenated / compound names ("spiderman", "kimbokjoo")
    const compact = canonicalKey.replace(/\s+/g, '');
    if (compact !== canonicalKey && compact.length >= 4) {
      keySet.add(compact);
    }

    const keys = Array.from(keySet);
    const phoneticKeys = keys.map(phoneticNormalize);
    const salientTokens = extractSalientTokens(canonicalKey);
    const tokenMetaphones = salientTokens.map(doubleMetaphoneToken);

    const entry: IndexedAnswer = {
      answer: ans,
      canonicalKey,
      keys,
      prefixKeys,
      camelSplitKeys,
      phoneticKeys,
      salientTokens,
      tokenMetaphones,
    };
    items.push(entry);

    for (const k of keys) {
      if (!exactMap.has(k)) exactMap.set(k, entry);
      const ik = normalizeInstallmentTokens(k);
      if (ik && !installmentMap.has(ik)) installmentMap.set(ik, entry);
      registerDelete(k, entry);
    }

    // Track acronyms for multi-word titles >= 3 tokens (e.g. "Lord of the Rings" -> "lotr")
    const fullTokens = canonicalKey.split(' ').filter(Boolean);
    if (fullTokens.length >= 3) {
      const acro = fullTokens.map((t) => t[0]).join('');
      if (acro.length >= 3 && acro.length <= 6 && !shorthandAliasMap.has(acro)) {
        shorthandAliasMap.set(acro, entry);
      }
    }

    // Track unique surnames (last token >= 4 chars on 2-3 word names); skipped on countries/random
    if (
      question.category !== 'countries' &&
      question.category !== 'random' &&
      fullTokens.length >= 2 &&
      fullTokens.length <= 3
    ) {
      const last = fullTokens[fullTokens.length - 1]!;
      if (last.length >= 4 && !STOPWORDS.has(last)) {
        const list = surnameCounts.get(last) ?? [];
        list.push(entry);
        surnameCounts.set(last, list);
      }
    }

    if (colonHead.length >= 4 && !hasConflictingInstallmentNumber(colonHead, canonicalKey)) {
      const list = colonHeadCounts.get(colonHead) ?? [];
      list.push(entry);
      colonHeadCounts.set(colonHead, list);
    }

    // Populate stopword-filtered inverted token index + token metaphone map from canonical tokens
    // (avoiding indexing modifier words inside aliases like "Peacock Flounder" -> "Peacock").
    for (const tok of salientTokens) {
      let set = invertedTokens.get(tok);
      if (!set) {
        set = new Set();
        invertedTokens.set(tok, set);
      }
      set.add(entry);

      const [mp1, mp2] = doubleMetaphoneToken(tok);
      for (const mp of [mp1, mp2]) {
        if (!mp) continue;
        let tokSet = tokenMetaphoneMap.get(mp);
        if (!tokSet) {
          tokSet = new Set();
          tokenMetaphoneMap.set(mp, tokSet);
        }
        tokSet.add(tok);
      }
    }
  }

  // IDF Generic-Word Guard: tokens appearing in > 15% of answers (min 3 answers)
  // OR echoed directly from the question prompt cannot win via 1-word shorthand/prefix.
  const genericTokens = new Set<string>();
  for (const pt of extractSalientTokens(normalizeGuess(question.judgeText ?? question.text))) {
    genericTokens.add(pt);
  }
  const total = items.length;
  for (const [tok, set] of invertedTokens.entries()) {
    if (
      (total >= 10 && set.size >= 3 && set.size / total > 0.15) ||
      (total >= 2 && set.size >= 2 && set.size / total >= 0.5)
    ) {
      genericTokens.add(tok);
    }
  }

  // Register unique non-generic surnames as 0ms shorthand aliases
  for (const [surname, list] of surnameCounts.entries()) {
    if (
      list.length === 1 &&
      !genericTokens.has(surname) &&
      !exactMap.has(surname) &&
      !shorthandAliasMap.has(surname)
    ) {
      shorthandAliasMap.set(surname, list[0]!);
    }
  }

  // Register unique non-generic colon-head shorthands ("Parasyte: The Grey" -> "parasyte")
  for (const [head, list] of colonHeadCounts.entries()) {
    if (
      list.length === 1 &&
      !genericTokens.has(head) &&
      !exactMap.has(head) &&
      !shorthandAliasMap.has(head)
    ) {
      shorthandAliasMap.set(head, list[0]!);
    }
  }

  return {
    items,
    exactMap,
    installmentMap,
    shorthandAliasMap,
    deleteMap,
    invertedTokens,
    genericTokens,
    uniqueTokens: Array.from(invertedTokens.keys()),
    tokenMetaphoneMap,
  };
}

export function prewarmQuestionIndex(question: CuratedQuestion): void {
  getIndex(question);
}

function getIndex(question: CuratedQuestion): QuestionSearchIndex {
  let cached = INDEX_CACHE.get(question);
  if (!cached) {
    cached = buildQuestionIndex(question);
    INDEX_CACHE.set(question, cached);
  }
  return cached;
}

export type MatchMethod = 'exact' | 'alias' | 'shorthand' | 'phonetic' | 'prefix' | 'typo';

export interface CuratedMatchResult {
  answer: CuratedAnswer;
  canonicalKey: string;
  exact: boolean;
  rescued: boolean;
  matchMethod: MatchMethod;
  /** False for a guess completed from a fragment: offer it as "Did you mean?", don't score it. */
  confident?: false;
}

function pickPreferred(
  candidates: IndexedAnswer[],
  usedKeys?: ReadonlySet<string>,
): IndexedAnswer | null {
  if (candidates.length === 0) return null;
  const unused = usedKeys
    ? candidates.filter((c) => !usedKeys.has(c.canonicalKey))
    : candidates;
  const pool = unused.length > 0 ? unused : candidates;
  // Prefer cleaner/shorter canonical or more common well-known entry on ties
  return [...pool].sort(
    (a, b) =>
      a.answer.baseRarityScore - b.answer.baseRarityScore ||
      a.canonicalKey.length - b.canonicalKey.length,
  )[0]!;
}

/**
 * Sub-millisecond Post-Submit Rescue & Curated Answer Matcher:
 * 1. Exact canonical & alias lookup (<0.1ms)
 * 2. Pre-computed shorthands (acronyms, subtitle splits, unique surnames)
 * 3. SymSpell O(1) delete-neighborhood + Damerau-Levenshtein typo/transposition rescue
 * 4. Phonetic & Double Metaphone sound-alike rescue ("kong" -> "Congo", "phrans" -> "France", "wisard" -> "The Wizard of Oz")
 * 5. Prefix & Stopword-Filtered Inverted Token Index with IDF/Collision Guard ("kore" -> "South Korea", "wizard" -> "The Wizard of Oz")
 */
let knownPacks: readonly CuratedQuestion[] = [];
const knownNames = new Map<string, Set<string>>();

/** Every pack's answers: a word that is a real answer somewhere is probably not a misspelling. */
export function registerKnownNames(packs: readonly CuratedQuestion[]): void {
  knownPacks = packs;
  knownNames.clear();
}

/** Within one category, lowercase only: the whole catalogue costs more CPU than a free Worker request has. */
function isKnownName(category: string, typed: string): boolean {
  let names = knownNames.get(category);
  if (!names) {
    names = new Set(
      knownPacks.filter((q) => q.category === category).flatMap((q) => q.answers.map((a) => a.canonical.toLowerCase())),
    );
    knownNames.set(category, names);
  }
  return names.has(typed);
}

export function findCuratedMatch(
  question: CuratedQuestion,
  rawInput: string,
  usedKeys?: ReadonlySet<string>,
): CuratedMatchResult | null {
  const match = matchWithin(question, rawInput, usedKeys);
  if (!match || match.exact || match.matchMethod === 'alias' || match.confident === false) return match;
  // "RedOne" is its own name, not a typo of "Redbone": ask instead of rewriting it. Very short
  // words are left alone (hurried slips), as is part of the same name ("aztec" for "Aztec Empire").
  const typed = normalizeGuess(rawInput);
  const partOfName = ` ${normalizeGuess(match.answer.canonical)} `.includes(` ${typed} `);
  return typed.length >= 5 && !partOfName && isKnownName(question.category, typed) ? { ...match, confident: false } : match;
}

function matchWithin(
  question: CuratedQuestion,
  rawInput: string,
  usedKeys?: ReadonlySet<string>,
): CuratedMatchResult | null {
  if (question.category === 'famous_people' && NON_PERSON_PARENTHETICAL_RE.test(rawInput.trim())) {
    return null;
  }
  if (question.category === 'music' && NON_MUSIC_PARENTHETICAL_RE.test(rawInput.trim())) {
    return null;
  }
  const norm = normalizeGuess(rawInput);
  if (!norm) return null;

  const leadingArticle = rawInput.trim().toLowerCase().match(/^(the|a|an)\s+/)?.[1] ?? null;
  const matchesLeadingArticlePrefix = (entry: IndexedAnswer, tok: string): boolean => {
    if (!leadingArticle) return true;
    const articleRe = new RegExp(
      `^${leadingArticle}\\s+${tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`,
      'i',
    );
    return [entry.answer.canonical, ...(entry.answer.aliases ?? [])].some((label) =>
      articleRe.test(label.trim()),
    );
  };

  const index = getIndex(question);

  // 1. Exact canonical / alias lookup (O(1)), plus installment-numeral & trailing Part-1 equivalence
  const exactHit = index.exactMap.get(norm);
  if (exactHit) {
    const isCanon = exactHit.canonicalKey === norm;
    return {
      answer: exactHit.answer,
      canonicalKey: exactHit.canonicalKey,
      exact: true,
      rescued: false,
      matchMethod: isCanon ? 'exact' : 'alias',
    };
  }

  const normInst = normalizeInstallmentTokens(norm);
  if (normInst) {
    const instHit = index.installmentMap.get(normInst);
    if (instHit) {
      return {
        answer: instHit.answer,
        canonicalKey: instHit.canonicalKey,
        exact: false,
        rescued: true,
        matchMethod: 'alias',
      };
    }
  }

  const partOneBase = stripTrailingPartOne(norm);
  if (partOneBase) {
    const partOneHit = index.exactMap.get(partOneBase) ?? index.installmentMap.get(partOneBase);
    if (partOneHit) {
      return {
        answer: partOneHit.answer,
        canonicalKey: partOneHit.canonicalKey,
        exact: false,
        rescued: true,
        matchMethod: 'alias',
      };
    }
  }

  // 2. Pre-computed shorthand alias (unique surname / acronym like "lotr", "cloy", "sejong")
  const shorthandHit = index.shorthandAliasMap.get(norm);
  if (
    shorthandHit &&
    !hasConflictingInstallmentNumber(norm, shorthandHit.canonicalKey) &&
    matchesLeadingArticlePrefix(shorthandHit, norm)
  ) {
    return {
      answer: shorthandHit.answer,
      canonicalKey: shorthandHit.canonicalKey,
      exact: false,
      rescued: true,
      matchMethod: 'shorthand',
    };
  }

  // Distinct real country/continent/river names that missed exact/alias lookup on geography
  // prompts must fall through to Tier 2.5 rather than fuzzy-rewriting into a different entity
  // (e.g. "Iceland" != "Ireland", "Gambia" != "Zambia", "Rhone" != "Rhine", "Japan" != "Sea of Japan").
  if (question.category === 'countries' && DISTINCT_GEO_NAMES.has(norm)) {
    return null;
  }

  // Lexical/structural englishMode prompts validate distinct English words accurately at Tier 2.5
  // instead of fuzzy/prefix/typo-rewriting unrelated words into neighboring curated entries.
  if (question.category === 'english' && Boolean(question.verifyRule?.englishMode)) {
    return null;
  }

  const pNorm = phoneticNormalize(norm);

  // 3. Exact phonetic match on full key ("kongo" == "congo", "phrans" == "france")
  if (norm.length >= 3) {
    const phoneticHits = index.items.filter(
      (it) =>
        !hasConflictingInstallmentNumber(norm, it.canonicalKey) &&
        it.phoneticKeys.includes(pNorm),
    );
    const chosen = pickPreferred(phoneticHits, usedKeys);
    if (chosen) {
      return {
        answer: chosen.answer,
        canonicalKey: chosen.canonicalKey,
        exact: false,
        rescued: true,
        matchMethod: 'phonetic',
      };
    }
  }

  // 4. SymSpell O(1) neighborhood + Damerau-Levenshtein transposition/typo rescue on full keys
  let deferredUsedTypo: IndexedAnswer | null = null;
  const maxDist = norm.length <= 4 && !norm.includes(' ') ? 0 : getMaxTypoDistance(norm.length);
  if (maxDist > 0) {
    const candidatePool = new Set<IndexedAnswer>();
    for (const del of [norm, ...generateDeletes(norm)]) {
      const list = index.deleteMap.get(del);
      if (list) {
        for (const item of list) candidatePool.add(item);
      }
    }
    // For longer words (maxDist >= 2), also check items within length band
    if (maxDist >= 2 || candidatePool.size === 0) {
      for (const item of index.items) {
        if (item.keys.some((k) => Math.abs(k.length - norm.length) <= maxDist)) {
          candidatePool.add(item);
        }
      }
    }

    let bestUnused: { item: IndexedAnswer; dist: number } | null = null;
    let bestUsed: { item: IndexedAnswer; dist: number } | null = null;

    for (const item of candidatePool) {
      if (hasConflictingInstallmentNumber(norm, item.canonicalKey)) continue;
      let minDist = 999;
      for (const k of item.keys) {
        if (hasConflictingInstallmentNumber(norm, k)) continue;
        if (Math.abs(k.length - norm.length) > maxDist) continue;
        if (!passesMultiWordBoundaryGuard(norm, k)) continue;
        const d = damerauLevenshtein(norm, k);
        if (d < minDist) minDist = d;
      }
      if (minDist <= maxDist) {
        const isUsed = Boolean(usedKeys?.has(item.canonicalKey));
        if (isUsed) {
          if (!bestUsed || minDist < bestUsed.dist) bestUsed = { item, dist: minDist };
        } else {
          if (!bestUnused || minDist < bestUnused.dist) bestUnused = { item, dist: minDist };
        }
      }
    }

    if (bestUnused) {
      return {
        answer: bestUnused.item.answer,
        canonicalKey: bestUnused.item.canonicalKey,
        exact: false,
        rescued: true,
        matchMethod: 'typo',
      };
    }
    // Defer `bestUsed` only on tight pools or exact token-count matches so open-pool
    // franchise variations/subtitles pass through cleanly to Tier 2.5 verification.
    if (
      bestUsed &&
      !hasConflictingInstallmentNumber(norm, bestUsed.item.canonicalKey) &&
      (question.poolSize === 'tight' ||
        norm.split(' ').filter(Boolean).length ===
          bestUsed.item.canonicalKey.split(' ').filter(Boolean).length)
    ) {
      deferredUsedTypo = bestUsed.item;
    }
  }

  // 4b. Short words get no edit-distance leeway above, so allow only the two slips of hurried
  // typing (a dropped letter, two letters swapped), same first letter, one possible answer.
  // Substitutions stay out: "chad"/"chat" are different words.
  if (maxDist === 0 && norm.length >= 3 && !norm.includes(' ') && question.category !== 'random') {
    // Names only, not aliases: "kore" is a letter off an alias of South Korea but could mean either Korea.
    const slips = index.items.filter((it) => isHurriedSlip(norm, it.canonicalKey));
    if (slips.length === 1) {
      const only = slips[0]!;
      return {
        answer: only.answer,
        canonicalKey: only.canonicalKey,
        exact: false,
        rescued: true,
        matchMethod: 'typo',
      };
    }
  }

  // 5. Prefix & Phonetic-Prefix Rescue ("kore" -> "South Korea", "kong" -> "Congo", "badlan" -> "Badlands")
  if (norm.length >= 4 && !index.genericTokens.has(norm)) {
    const directPrefixHits: IndexedAnswer[] = [];
    const phoneticPrefixHits: IndexedAnswer[] = [];

    for (const item of index.items) {
      if (hasConflictingInstallmentNumber(norm, item.canonicalKey)) continue;
      if (
        question.category === 'superheroes' &&
        item.keys.some((k) => k.startsWith(norm) && /^(?:ian|ians)$/.test(k.slice(norm.length)))
      ) {
        continue;
      }
      if (
        question.category === 'random' &&
        (norm.length < 6 ||
          item.canonicalKey.includes(' ') ||
          !item.prefixKeys.some(
            (k) => !k.includes(' ') && k.startsWith(norm) && norm.length / k.length >= 0.65,
          ))
      ) {
        continue;
      }
      // Block guesses stopping cleanly at a CamelCase word boundary ("Chrome" -> "ChromeOS", "Java" -> "JavaScript")
      const stopsAtCamelBoundary = item.camelSplitKeys.some(
        (ck) => ck.startsWith(`${norm} `) || ck.split(' ').includes(norm),
      );
      if (stopsAtCamelBoundary && !item.prefixKeys.includes(norm)) continue;

      const directMatch =
        item.prefixKeys.some(
          (k) =>
            !hasConflictingInstallmentNumber(norm, k) &&
            k.startsWith(norm) &&
            (k.length === norm.length || k[norm.length] !== ' '),
        ) ||
        item.salientTokens.some(
          (t) => !index.genericTokens.has(t) && t.length > norm.length && t.startsWith(norm),
        );
      if (directMatch) {
        directPrefixHits.push(item);
        continue;
      }
      if (pNorm.length >= 4) {
        const prefixPhonetics = item.prefixKeys.map(phoneticNormalize);
        const pMatch =
          prefixPhonetics.some(
            (pk) =>
              pk.startsWith(pNorm) &&
              (pk.length === pNorm.length || pk[pNorm.length] !== ' '),
          ) ||
          (!item.answer.canonical.includes(':') &&
            item.salientTokens.filter((s) => s.length >= 4).length <= 1 &&
            item.salientTokens.some((t) => {
              if (index.genericTokens.has(t)) return false;
              const pt = phoneticNormalize(t);
              return pt.length >= pNorm.length && pt.startsWith(pNorm);
            }));
        if (pMatch) phoneticPrefixHits.push(item);
      }
    }

    const chosenDirect = pickPreferred(directPrefixHits, usedKeys);
    if (chosenDirect && (!usedKeys?.has(chosenDirect.canonicalKey) || !deferredUsedTypo)) {
      return {
        answer: chosenDirect.answer,
        canonicalKey: chosenDirect.canonicalKey,
        exact: false,
        rescued: true,
        matchMethod: 'prefix',
        confident: false,
      };
    }

    const chosenPhonetic = pickPreferred(phoneticPrefixHits, usedKeys);
    if (chosenPhonetic && (!usedKeys?.has(chosenPhonetic.canonicalKey) || !deferredUsedTypo)) {
      return {
        answer: chosenPhonetic.answer,
        canonicalKey: chosenPhonetic.canonicalKey,
        exact: false,
        rescued: true,
        matchMethod: 'phonetic',
        confident: false,
      };
    }
  }

  // 6. Stopword-Filtered Inverted Token Index + Token-Level Typo & Metaphone Shorthand Rescue
  // Handles "wizard" or "wisard" -> "The Wizard of Oz", "wicked west" -> "Wicked Witch of the West"
  const inputTokens = extractSalientTokens(norm);
  if (
    inputTokens.length === 1 &&
    question.category !== 'countries' &&
    question.category !== 'random'
  ) {
    const tok = inputTokens[0]!;
    if (tok.length >= 4 && !index.genericTokens.has(tok)) {
      const matchedTokens = new Set<string>();
      if (index.invertedTokens.has(tok)) matchedTokens.add(tok);

      // Token-level Double Metaphone match ("wisard" -> "wizard")
      const [mp1, mp2] = doubleMetaphoneToken(tok);
      for (const mp of [mp1, mp2]) {
        if (!mp || mp.length < 3) continue;
        const metaToks = index.tokenMetaphoneMap.get(mp);
        if (metaToks) {
          for (const mt of metaToks) {
            if (!index.genericTokens.has(mt) && damerauLevenshtein(tok, mt) <= Math.max(1, getMaxTypoDistance(tok.length))) {
              matchedTokens.add(mt);
            }
          }
        }
      }

      // Token-level Damerau-Levenshtein (dist <= 1 for 5..9 chars, <= 2 for 10+)
      const tokMax = tok.length >= 10 ? 2 : tok.length >= 5 ? 1 : 0;
      if (matchedTokens.size === 0 && tokMax > 0) {
        for (const vocabTok of index.uniqueTokens) {
          if (index.genericTokens.has(vocabTok)) continue;
          if (Math.abs(vocabTok.length - tok.length) > tokMax) continue;
          if (damerauLevenshtein(tok, vocabTok) <= tokMax) {
            matchedTokens.add(vocabTok);
          }
        }
      }

      const rawCandidateSet = new Set<IndexedAnswer>();
      const candidateSet = new Set<IndexedAnswer>();
      for (const mt of matchedTokens) {
        const entries = index.invertedTokens.get(mt);
        if (entries) {
          const isExactTok = mt === tok;
          for (const e of entries) {
            if (
              !isExactTok &&
              e.salientTokens.filter((s) => s.length >= 4).length > 1 &&
              (e.answer.canonical.includes(':') || e.salientTokens[e.salientTokens.length - 1] !== mt)
            ) {
              continue;
            }
            if (!matchesLeadingArticlePrefix(e, mt)) continue;
            rawCandidateSet.add(e);
            if (!hasConflictingInstallmentNumber(norm, e.canonicalKey)) {
              candidateSet.add(e);
            }
          }
        }
      }

      if (rawCandidateSet.size < 3) {
        const unusedCands = Array.from(candidateSet).filter(
          (c) => !usedKeys?.has(c.canonicalKey),
        );
        // Collision Guard: accept immediately when 1 unused candidate matches, or <= 2 when exact salient token
        if (unusedCands.length === 1) {
          const only = unusedCands[0]!;
          return {
            answer: only.answer,
            canonicalKey: only.canonicalKey,
            exact: false,
            rescued: true,
            matchMethod: 'shorthand',
          };
        }
        if (unusedCands.length === 2 && candidateSet.size === 2 && index.invertedTokens.has(tok)) {
          const best = pickPreferred(unusedCands, usedKeys)!;
          return {
            answer: best.answer,
            canonicalKey: best.canonicalKey,
            exact: false,
            rescued: true,
            matchMethod: 'shorthand',
          };
        }
      }
    }
  } else if (inputTokens.length >= 2) {
    // Multi-token subset match (100% of player's salient tokens match candidate tokens with dist <= 1 or metaphone)
    const inputHasConjunction = /\band\b/i.test(norm);
    const omittedObjectHeadNouns = new Set([
      'armor',
      'suit',
      'shield',
      'hammer',
      'ring',
      'claws',
      'trident',
      'board',
      'glider',
      'tower',
      'mansion',
      'compound',
      'manor',
      'building',
      'city',
    ]);
    const subsetMatches: IndexedAnswer[] = [];
    for (const item of index.items) {
      if (hasConflictingInstallmentNumber(norm, item.canonicalKey)) continue;
      if (
        question.category === 'superheroes' &&
        item.salientTokens.length > inputTokens.length
      ) {
        const lastToken = item.salientTokens[item.salientTokens.length - 1];
        if (lastToken && omittedObjectHeadNouns.has(lastToken) && !inputTokens.includes(lastToken)) {
          continue;
        }
      }
      if (
        inputHasConjunction &&
        !/\band\b|&/i.test(item.answer.canonical) &&
        !item.keys.some((k) => /\band\b/i.test(k))
      ) {
        continue;
      }
      const allTokensMatched = inputTokens.every((itok) => {
        const [imp] = doubleMetaphoneToken(itok);
        return item.salientTokens.some((ctok, idx) => {
          if (ctok === itok) return true;
          if (itok.length >= 4 && ctok.startsWith(itok)) return true;
          const tMax = itok.length >= 5 ? 1 : 0;
          if (tMax > 0 && Math.abs(ctok.length - itok.length) <= tMax && damerauLevenshtein(itok, ctok) <= tMax) {
            return true;
          }
          const [cmp1, cmp2] = item.tokenMetaphones[idx] ?? ['', ''];
          return Boolean(imp && imp.length >= 3 && (imp === cmp1 || imp === cmp2) && damerauLevenshtein(itok, ctok) <= 2);
        });
      });
      if (allTokensMatched) subsetMatches.push(item);
    }

    const chosen = pickPreferred(subsetMatches, usedKeys);
    if (chosen) {
      return {
        answer: chosen.answer,
        canonicalKey: chosen.canonicalKey,
        exact: false,
        rescued: true,
        matchMethod: 'shorthand',
      };
    }
  }

  // 7. Final phonetic Damerau-Levenshtein fallback for tough foreign spellings ("swartzeneger", "gyongbokgung")
  if (pNorm.length >= 5) {
    const pMax = pNorm.length >= 9 ? 2 : 1;
    let bestPhon: { item: IndexedAnswer; dist: number } | null = null;
    for (const item of index.items) {
      if (hasConflictingInstallmentNumber(norm, item.canonicalKey)) continue;
      for (const pk of item.phoneticKeys) {
        if (Math.abs(pk.length - pNorm.length) > pMax) continue;
        if (!passesMultiWordBoundaryGuard(pNorm, pk)) continue;
        const d = damerauLevenshtein(pNorm, pk);
        if (d >= 2 && !pNorm.includes(' ') && !pk.includes(' ') && pNorm[0] !== pk[0]) continue;
        if (d <= pMax && (!bestPhon || d < bestPhon.dist)) {
          bestPhon = { item, dist: d };
        }
      }
    }
    if (bestPhon) {
      return {
        answer: bestPhon.item.answer,
        canonicalKey: bestPhon.item.canonicalKey,
        exact: false,
        rescued: true,
        matchMethod: 'phonetic',
      };
    }
  }

  if (deferredUsedTypo) {
    return {
      answer: deferredUsedTypo.answer,
      canonicalKey: deferredUsedTypo.canonicalKey,
      exact: false,
      rescued: true,
      matchMethod: 'typo',
    };
  }

  return null;
}

export interface AutocompleteSuggestion {
  canonical: string;
  canonicalKey: string;
}

/**
 * Optional Casual-Mode Hint Suggestions (NEVER spoils Obscure/Phantom/Drawn Once when
 * `maxRarityScore` is capped at 0.59, preserving Deepcut's competitive rarity integrity).
 */
export function getAutocompleteSuggestions(
  question: CuratedQuestion,
  rawInput: string,
  usedKeys?: ReadonlySet<string>,
  limit = 3,
  maxRarityScore = 0.59,
): AutocompleteSuggestion[] {
  const norm = normalizeGuess(rawInput);
  if (norm.length < 3) return [];
  const pNorm = phoneticNormalize(norm);
  const index = getIndex(question);

  const ranked: Array<{ canonical: string; canonicalKey: string; score: number }> = [];

  for (const item of index.items) {
    if (usedKeys?.has(item.canonicalKey)) continue;
    if (item.answer.baseRarityScore > maxRarityScore) continue;

    let bestScore = 999;
    for (const k of item.keys) {
      if (k === norm) bestScore = Math.min(bestScore, 0);
      else if (k.startsWith(norm)) bestScore = Math.min(bestScore, 2 + (k.length - norm.length) * 0.05);
      else if (item.salientTokens.some((t) => t.startsWith(norm))) bestScore = Math.min(bestScore, 3);
    }
    if (bestScore >= 999 && pNorm.length >= 3) {
      for (const pk of item.phoneticKeys) {
        if (pk === pNorm) bestScore = Math.min(bestScore, 1);
        else if (pk.startsWith(pNorm)) bestScore = Math.min(bestScore, 4 + (pk.length - pNorm.length) * 0.05);
      }
    }

    if (bestScore < 999) {
      ranked.push({
        canonical: item.answer.canonical,
        canonicalKey: item.canonicalKey,
        score: bestScore,
      });
    }
  }

  ranked.sort((a, b) => a.score - b.score || a.canonical.length - b.canonical.length);
  return ranked.slice(0, limit).map(({ canonical, canonicalKey }) => ({
    canonical,
    canonicalKey,
  }));
}
