import { describe, expect, it } from 'vitest';
import type { CuratedQuestion, EnglishVerifyMode } from '../packs/types';
import {
  computeWordFrequencyRarity,
  verifyEnglishAnswer,
} from '../english-verifier';
import { createWikipediaVerifier } from '../wikipedia-verifier';

function makeEnglishQuestion(
  id: string,
  text: string,
  englishMode: EnglishVerifyMode,
  extra?: Partial<CuratedQuestion>,
): CuratedQuestion {
  return {
    id,
    category: 'english',
    text,
    poolSize: 'open',
    estimatedAnswerCount: 120,
    answers: [],
    verifyRule: {
      requireAny: ['english'],
      englishMode,
    },
    ...extra,
  };
}

function makeRouterFetch(routes: Record<string, unknown>): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input.toString();
    for (const [needle, payload] of Object.entries(routes)) {
      if (url.includes(needle)) {
        return new Response(JSON.stringify(payload), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    }
    return new Response(JSON.stringify({ query: { pages: [] } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as unknown as typeof fetch;
}

describe('computeWordFrequencyRarity', () => {
  it('maps Datamuse Zipf/per-million frequency to calibrated 0..1 rarity tiers', () => {
    expect(computeWordFrequencyRarity(120)).toBeLessThanOrEqual(0.36);
    expect(computeWordFrequencyRarity(12)).toBeGreaterThanOrEqual(0.42);
    expect(computeWordFrequencyRarity(12)).toBeLessThanOrEqual(0.60);
    expect(computeWordFrequencyRarity(2.5)).toBeGreaterThanOrEqual(0.64);
    expect(computeWordFrequencyRarity(2.5)).toBeLessThanOrEqual(0.79);
    expect(computeWordFrequencyRarity(0.4)).toBeGreaterThanOrEqual(0.82);
    expect(computeWordFrequencyRarity(0.4)).toBeLessThanOrEqual(0.90);
    expect(computeWordFrequencyRarity(0.03)).toBeGreaterThanOrEqual(0.92);
    expect(computeWordFrequencyRarity(undefined)).toBe(0.78);
  });
});

describe('verifyEnglishAnswer (zero-key Datamuse & Wiktionary verifier)', () => {
  it('accepts genuine uncurated synonyms via bidirectional Datamuse ml + POS validation', async () => {
    const q = makeEnglishQuestion('english-v2-synonyms-angry', 'Name a synonym for "angry"', {
      kind: 'synonym',
      seed: 'angry',
      pos: 'adj',
      core: ['mad', 'furious', 'irate', 'irritated', 'annoyed', 'enraged', 'outraged'],
      antonyms: ['happy', 'calm', 'cheerful', 'pleased'],
    });

    const fetchImpl = makeRouterFetch({
      'sp=chuffed': [{ word: 'chuffed', score: 100, tags: ['adj', 'f:0.35'] }],
      'sp=miffed': [{ word: 'miffed', score: 100, tags: ['adj', 'f:0.42'] }],
      'ml=miffed': [
        { word: 'annoyed', tags: ['syn', 'adj'] },
        { word: 'irritated', tags: ['syn', 'adj'] },
        { word: 'displeased', tags: ['adj'] },
      ],
      'sp=table': [{ word: 'table', score: 5000, tags: ['n', 'v', 'f:190.2'] }],
      'sp=calm': [{ word: 'calm', score: 3000, tags: ['adj', 'n', 'v', 'f:42.0'] }],
      'sp=cheerful': [{ word: 'cheerful', score: 2000, tags: ['adj', 'f:14.0'] }],
      'ml=cheerful': [
        { word: 'happy', tags: ['syn', 'adj'] },
        { word: 'jolly', tags: ['adj'] },
      ],
    });

    const validRes = await verifyEnglishAnswer({
      question: q,
      rawInput: 'miffed',
      mode: q.verifyRule!.englishMode!,
      fetchFn: fetchImpl,
      signal: new AbortController().signal,
      useCustomFetch: true,
    });
    expect(validRes?.valid).toBe(true);
    if (validRes?.valid) {
      expect(validRes.canonical).toBe('Miffed');
      expect(validRes.baseRarityScore).toBeGreaterThanOrEqual(0.8);
    }

    const antonymRes = await verifyEnglishAnswer({
      question: q,
      rawInput: 'cheerful',
      mode: q.verifyRule!.englishMode!,
      fetchFn: fetchImpl,
      signal: new AbortController().signal,
      useCustomFetch: true,
    });
    expect(antonymRes).toEqual({ valid: false });

    const wrongPosRes = await verifyEnglishAnswer({
      question: q,
      rawInput: 'table',
      mode: q.verifyRule!.englishMode!,
      fetchFn: fetchImpl,
      signal: new AbortController().signal,
      useCustomFetch: true,
    });
    expect(wrongPosRes).toEqual({ valid: false });

    const seedRes = await verifyEnglishAnswer({
      question: q,
      rawInput: 'angry',
      mode: q.verifyRule!.englishMode!,
      fetchFn: fetchImpl,
      signal: new AbortController().signal,
      useCustomFetch: true,
    });
    expect(seedRes).toEqual({ valid: false });
  });

  it('strips past tense when matching speech synonyms for "said"', async () => {
    const q = makeEnglishQuestion('english-v2-synonyms-said', 'Name a vivid synonym for "said"', {
      kind: 'synonym',
      seed: 'say',
      pos: 'v',
      core: ['shout', 'yell', 'whisper', 'speak', 'utter', 'declare', 'reply', 'ask'],
      antonyms: ['walk', 'sleep'],
      stripPastTense: true,
    });

    const fetchImpl = makeRouterFetch({
      'sp=hollered': [{ word: 'hollered', tags: ['v', 'f:0.4'] }],
      'sp=holler': [{ word: 'holler', tags: ['v', 'n', 'f:1.8'] }],
      'ml=holler': [
        { word: 'shout', tags: ['syn', 'v'] },
        { word: 'yell', tags: ['v'] },
      ],
    });

    const res = await verifyEnglishAnswer({
      question: q,
      rawInput: 'hollered',
      mode: q.verifyRule!.englishMode!,
      fetchFn: fetchImpl,
      signal: new AbortController().signal,
      useCustomFetch: true,
    });
    expect(res?.valid).toBe(true);
    if (res?.valid) {
      expect(res.canonical).toBe('Hollered');
    }
  });

  it('enforces word_pattern rules with Datamuse dictionary confirmation and rejects gibberish', async () => {
    const qStart = makeEnglishQuestion('english-v2-words-starting-q', 'Word starting with Q', {
      kind: 'word_pattern',
      pattern: 'starts_with_q',
    });
    const qPal = makeEnglishQuestion('english-rare-evocative-words', 'English palindromes', {
      kind: 'word_pattern',
      pattern: 'palindrome',
    });

    const fetchImpl = makeRouterFetch({
      'sp=quash': [{ word: 'quash', tags: ['v', 'f:1.1'] }],
      'sp=apple': [{ word: 'apple', tags: ['n', 'f:20.0'] }],
      'sp=qxzpt': [],
      'sp=taco': [{ word: 'taco', tags: ['n', 'f:2.4'] }],
      'sp=cat': [{ word: 'cat', tags: ['n', 'f:25.0'] }],
      'sp=abcba': [],
    });

    const qRes = await verifyEnglishAnswer({
      question: qStart,
      rawInput: 'quash',
      mode: qStart.verifyRule!.englishMode!,
      fetchFn: fetchImpl,
      signal: new AbortController().signal,
      useCustomFetch: true,
    });
    expect(qRes?.valid).toBe(true);

    const nonQRes = await verifyEnglishAnswer({
      question: qStart,
      rawInput: 'apple',
      mode: qStart.verifyRule!.englishMode!,
      fetchFn: fetchImpl,
      signal: new AbortController().signal,
      useCustomFetch: true,
    });
    expect(nonQRes).toEqual({ valid: false });

    const multiPal = await verifyEnglishAnswer({
      question: qPal,
      rawInput: 'taco cat',
      mode: qPal.verifyRule!.englishMode!,
      fetchFn: fetchImpl,
      signal: new AbortController().signal,
      useCustomFetch: true,
    });
    expect(multiPal?.valid).toBe(true);

    const fakePal = await verifyEnglishAnswer({
      question: qPal,
      rawInput: 'abcba',
      mode: qPal.verifyRule!.englishMode!,
      fetchFn: fetchImpl,
      signal: new AbortController().signal,
      useCustomFetch: true,
    });
    expect(fakePal).toEqual({ valid: false });
  });

  it('verifies homophone pairs via Datamuse rel_hom and rejects non-homophone pairs', async () => {
    const q = makeEnglishQuestion('english-v2-homophones', 'Name an English homophone pair', {
      kind: 'homophone_pair',
    });

    const fetchImpl = makeRouterFetch({
      'rel_hom=blue': [{ word: 'blew' }],
      'sp=blue': [{ word: 'blue', tags: ['adj', 'n', 'f:95.0'] }],
    });

    const good = await verifyEnglishAnswer({
      question: q,
      rawInput: 'blue / blew',
      mode: q.verifyRule!.englishMode!,
      fetchFn: fetchImpl,
      signal: new AbortController().signal,
      useCustomFetch: true,
    });
    expect(good).toEqual({ valid: true, canonical: 'Blue / Blew', baseRarityScore: expect.any(Number) });

    const bad = await verifyEnglishAnswer({
      question: q,
      rawInput: 'blue / red',
      mode: q.verifyRule!.englishMode!,
      fetchFn: fetchImpl,
      signal: new AbortController().signal,
      useCustomFetch: true,
    });
    expect(bad).toEqual({ valid: false });
  });

  it('verifies silent-letter words deterministically after dictionary check', async () => {
    const q = makeEnglishQuestion('english-v2-silent-letters', 'Word with a silent letter', {
      kind: 'silent_letter',
    });

    const fetchImpl = makeRouterFetch({
      'sp=autumn': [{ word: 'autumn', tags: ['n', 'f:18.0'] }],
      'sp=banana': [{ word: 'banana', tags: ['n', 'f:8.0'] }],
    });

    const ok = await verifyEnglishAnswer({
      question: q,
      rawInput: 'autumn',
      mode: q.verifyRule!.englishMode!,
      fetchFn: fetchImpl,
      signal: new AbortController().signal,
      useCustomFetch: true,
    });
    expect(ok?.valid).toBe(true);

    const no = await verifyEnglishAnswer({
      question: q,
      rawInput: 'banana',
      mode: q.verifyRule!.englishMode!,
      fetchFn: fetchImpl,
      signal: new AbortController().signal,
      useCustomFetch: true,
    });
    expect(no).toEqual({ valid: false });
  });

  it('routes Wiktionary categories cleanly, allows 2-char affixes, and blocks non-discipline -ology nouns', async () => {
    const ologyQuestion = makeEnglishQuestion(
      'english-v2-ologies',
      'Name an English "-ology" field of study',
      {
        kind: 'wiktionary_category',
        categories: ['Category:English terms suffixed with -ology'],
        suffixGuard: 'ology',
        blocklist: ['apology', 'trilogy', 'anthology'],
        fallbackToWikipedia: true,
      },
    );
    const prefixQuestion = makeEnglishQuestion(
      'english-v2-prefixes',
      'Name a common English prefix',
      {
        kind: 'wiktionary_category',
        categories: ['Category:English prefixes', 'Category:English combining forms'],
        titleTransform: 'prefix_dash',
        minLen: 2,
      },
    );

    const verifier = createWikipediaVerifier({
      fetchImpl: makeRouterFetch({
        'en.wiktionary.org': {
          query: {
            pages: [
              {
                title: 'ex-',
                categories: [{ title: 'Category:English prefixes' }],
              },
            ],
          },
        },
        'en.wikipedia.org': {
          query: {
            pages: [
              {
                index: 1,
                title: 'Apology',
                description: 'Expression of regret',
                categories: ['Category:Human communication'],
                extract: 'An apology is a voluntary expression of regret.',
              },
            ],
          },
        },
      }),
    });

    const blockedApology = await verifier({ question: ologyQuestion, rawInput: 'apology' });
    expect(blockedApology).toEqual({ valid: false });

    const twoCharPrefix = await verifier({ question: prefixQuestion, rawInput: 'ex' });
    expect(twoCharPrefix.valid).toBe(true);
    expect(twoCharPrefix.canonical).toBe('ex-');
  });

  it('handles prop+adj synonyms like Canny, -ed participials like Heartened, common-word acronym guard, and loanword proper-noun exclusions', async () => {
    const smartQ = makeEnglishQuestion('english-v2-synonyms-smart', 'Name a synonym for "smart"', {
      kind: 'synonym',
      seed: 'smart',
      pos: 'adj',
      core: ['intelligent', 'clever', 'sharp', 'wise', 'shrewd'],
      antonyms: ['dumb', 'stupid'],
    });
    const happyQ = makeEnglishQuestion('english-synonyms-bright-quick', 'Synonyms for "happy"', {
      kind: 'synonym',
      seed: 'happy',
      pos: 'adj',
      core: ['joyful', 'cheerful', 'glad', 'cheer'],
      antonyms: ['sad', 'unhappy'],
    });
    const acronymQ = makeEnglishQuestion('english-v2-acronyms', 'Acronym', {
      kind: 'wiktionary_category',
      categories: ['Category:English acronyms', 'Category:English initialisms'],
      titleTransform: 'acronym_case',
      minLen: 2,
      fallbackToWikipedia: true,
    });
    const jpQ = makeEnglishQuestion('english-v2-japanese-loanwords', 'Japanese loanword', {
      kind: 'wiktionary_category',
      categories: ['Category:English terms borrowed from Japanese'],
      excludeCategories: ['Category:English proper nouns'],
      rejectProperNouns: true,
    });

    const fetchImpl = makeRouterFetch({
      'sp=canny': [{ word: 'canny', tags: ['adj', 'n', 'prop', 'f:0.41'] }],
      'ml=canny': [
        { word: 'clever', tags: ['syn', 'adj'] },
        { word: 'shrewd', tags: ['adj'] },
      ],
      'sp=heartened': [{ word: 'heartened', tags: ['v', 'f:0.25'] }],
      'ml=heartened': [
        { word: 'cheer', tags: ['syn', 'v'] },
        { word: 'glad', tags: ['adj'] },
      ],
      'sp=cat': [{ word: 'cat', tags: ['n', 'f:32.0'] }],
      'titles=cat': {
        query: {
          pages: [{ title: 'cat', categories: [{ title: 'Category:English nouns' }] }],
        },
      },
      'titles=CAT': {
        query: {
          pages: [{ title: 'CAT', categories: [{ title: 'Category:English acronyms' }] }],
        },
      },
      'titles=tokyo': {
        query: {
          pages: [
            {
              title: 'Tokyo',
              categories: [
                { title: 'Category:English terms borrowed from Japanese' },
                { title: 'Category:English proper nouns' },
              ],
            },
          ],
        },
      },
    });

    const cannyRes = await verifyEnglishAnswer({
      question: smartQ,
      rawInput: 'Canny',
      mode: smartQ.verifyRule!.englishMode!,
      fetchFn: fetchImpl,
      signal: new AbortController().signal,
      useCustomFetch: true,
    });
    expect(cannyRes?.valid).toBe(true);

    const heartenedRes = await verifyEnglishAnswer({
      question: happyQ,
      rawInput: 'Heartened',
      mode: happyQ.verifyRule!.englishMode!,
      fetchFn: fetchImpl,
      signal: new AbortController().signal,
      useCustomFetch: true,
    });
    expect(heartenedRes?.valid).toBe(true);

    const catAcronym = await verifyEnglishAnswer({
      question: acronymQ,
      rawInput: 'Cat',
      mode: acronymQ.verifyRule!.englishMode!,
      fetchFn: fetchImpl,
      signal: new AbortController().signal,
      useCustomFetch: true,
    });
    expect(catAcronym).toEqual({ valid: false });

    const tokyoLoan = await verifyEnglishAnswer({
      question: jpQ,
      rawInput: 'Tokyo',
      mode: jpQ.verifyRule!.englishMode!,
      fetchFn: fetchImpl,
      signal: new AbortController().signal,
      useCustomFetch: true,
    });
    expect(tokyoLoan).toEqual({ valid: false });
  });
});
