import type { CuratedAnswer, CuratedQuestion } from './types';

export function normalizeGuess(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[-_'’.,:!&/]/g, ' ')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(the|a|an)\s+/, '');
}

/**
 * Sound-alike phonetic normalization so intuitive spellings match cleanly:
 * e.g. "kong" / "kongo" -> "Congo", "kore" -> "Korea", "phrans" -> "France",
 * "jermany" -> "Germany", "tekwondo" -> "Taekwondo".
 */
export function phoneticNormalize(raw: string): string {
  return normalizeGuess(raw)
    .replace(/ph/g, 'f')
    .replace(/ck/g, 'k')
    .replace(/qu/g, 'k')
    .replace(/c(?=[eiy])/g, 's')
    .replace(/[cq]/g, 'k')
    .replace(/z/g, 's')
    .replace(/y/g, 'i')
    .replace(/w/g, 'v')
    .replace(/x/g, 'ks')
    .replace(/kn/g, 'n')
    .replace(/wr/g, 'r')
    .replace(/gh/g, 'g')
    .replace(/j/g, 'g')
    .replace(/([a-z0-9])\1+/g, '$1');
}

function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    const ai = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const cost = ai === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(
        (prev[j] ?? 0) + 1,
        (curr[j - 1] ?? 0) + 1,
        (prev[j - 1] ?? 0) + cost,
      );
    }
    [prev, curr] = [curr, prev];
  }
  return prev[n] ?? 0;
}

interface CandidateMatch {
  answer: CuratedAnswer;
  canonicalKey: string;
  exact: boolean;
  score: number;
  used: boolean;
}

function scoreKeyAgainstInput(
  norm: string,
  pNorm: string,
  key: string,
  pKey: string,
  allowShortPrefix: boolean,
): { matched: boolean; exact: boolean; score: number } {
  if (!key) return { matched: false, exact: false, score: 999 };

  // 1. Exact normalized match
  if (key === norm) {
    return { matched: true, exact: true, score: 0 };
  }

  // 2. Exact phonetic match (e.g. "kongo" == "congo", "phrans" == "france")
  if (pKey === pNorm && norm.length >= 3) {
    return { matched: true, exact: false, score: 1 };
  }

  const minPrefixLen = allowShortPrefix ? 3 : 4;

  // 3. Direct prefix or word-token prefix ("kore" -> "korea" / "south korea")
  if (norm.length >= minPrefixLen) {
    if (key.startsWith(norm)) {
      return { matched: true, exact: false, score: 2 + (key.length - norm.length) * 0.05 };
    }
    const tokens = key.split(' ');
    if (tokens.some((t) => t.length >= norm.length && t.startsWith(norm))) {
      return { matched: true, exact: false, score: 3 + (key.length - norm.length) * 0.05 };
    }
  }

  // 4. Phonetic prefix ("kong" -> "kongo" / "congo", "kore" -> "korea")
  if (pNorm.length >= minPrefixLen) {
    if (pKey.startsWith(pNorm)) {
      return { matched: true, exact: false, score: 4 + (pKey.length - pNorm.length) * 0.05 };
    }
    const pTokens = pKey.split(' ');
    if (pTokens.some((t) => t.length >= pNorm.length && t.startsWith(pNorm))) {
      return { matched: true, exact: false, score: 5 + (pKey.length - pNorm.length) * 0.05 };
    }
  }

  // 5. Fuzzy typo tolerance (standard + phonetic Levenshtein)
  if (norm.length >= 4) {
    const maxEdits = norm.length >= 11 ? 3 : norm.length >= 7 ? 2 : 1;

    if (Math.abs(key.length - norm.length) <= maxEdits) {
      const dist = editDistance(norm, key);
      if (dist <= maxEdits) {
        return { matched: true, exact: false, score: 10 + dist };
      }
    }

    if (Math.abs(pKey.length - pNorm.length) <= maxEdits) {
      const pDist = editDistance(pNorm, pKey);
      if (pDist <= maxEdits) {
        return { matched: true, exact: false, score: 14 + pDist };
      }
    }
  }

  return { matched: false, exact: false, score: 999 };
}

/**
 * Fast (<5ms) curated answer lookup with accent normalization, alias support,
 * phonetic sound-alike matching ("kong" -> "Congo"), prefix autocomplete
 * ("kore" -> "Korea" / "South Korea"), and typo tolerance.
 * When `usedKeys` is provided, prefers an unused valid match over a duplicate.
 */
export function findCuratedMatch(
  question: CuratedQuestion,
  rawInput: string,
  usedKeys?: ReadonlySet<string>,
): { answer: CuratedAnswer; canonicalKey: string; exact: boolean } | null {
  const norm = normalizeGuess(rawInput);
  if (!norm) return null;
  const pNorm = phoneticNormalize(rawInput);

  let bestUnused: CandidateMatch | null = null;
  let bestUsed: CandidateMatch | null = null;

  for (const ans of question.answers) {
    const canonicalKey = normalizeGuess(ans.canonical);
    const used = Boolean(usedKeys?.has(canonicalKey));
    const keys = [canonicalKey, ...(ans.aliases ?? []).map(normalizeGuess)];

    let bestKeyScore = 999;
    let isExact = false;

    for (const k of keys) {
      if (!k) continue;
      const pk = phoneticNormalize(k);
      const res = scoreKeyAgainstInput(norm, pNorm, k, pk, false);
      if (res.matched && res.score < bestKeyScore) {
        bestKeyScore = res.score;
        isExact = res.exact;
        if (res.score === 0) break;
      }
    }

    if (bestKeyScore < 999) {
      const cand: CandidateMatch = {
        answer: ans,
        canonicalKey,
        exact: isExact,
        score: bestKeyScore,
        used,
      };
      if (used) {
        if (!bestUsed || cand.score < bestUsed.score) bestUsed = cand;
      } else {
        if (!bestUnused || cand.score < bestUnused.score) bestUnused = cand;
      }
    }
  }

  // Exact duplicate should still report duplicate instead of snapping to an unrelated fuzzy guess
  if (bestUsed && bestUsed.exact) {
    return {
      answer: bestUsed.answer,
      canonicalKey: bestUsed.canonicalKey,
      exact: true,
    };
  }

  const chosen = bestUnused ?? bestUsed;
  return chosen
    ? {
        answer: chosen.answer,
        canonicalKey: chosen.canonicalKey,
        exact: chosen.exact,
      }
    : null;
}

export interface AutocompleteSuggestion {
  canonical: string;
  canonicalKey: string;
}

/**
 * Returns up to `limit` live autocomplete suggestions once the player has typed
 * at least 3 characters, skipping already-drawn answers.
 */
export function getAutocompleteSuggestions(
  question: CuratedQuestion,
  rawInput: string,
  usedKeys?: ReadonlySet<string>,
  limit = 3,
): AutocompleteSuggestion[] {
  const norm = normalizeGuess(rawInput);
  if (norm.length < 3) return [];
  const pNorm = phoneticNormalize(rawInput);

  const ranked: Array<{ canonical: string; canonicalKey: string; score: number }> = [];

  for (const ans of question.answers) {
    const canonicalKey = normalizeGuess(ans.canonical);
    if (usedKeys?.has(canonicalKey)) continue;

    const keys = [canonicalKey, ...(ans.aliases ?? []).map(normalizeGuess)];
    let bestScore = 999;

    for (const k of keys) {
      if (!k) continue;
      const pk = phoneticNormalize(k);
      const res = scoreKeyAgainstInput(norm, pNorm, k, pk, true);
      if (res.matched && res.score < bestScore) {
        bestScore = res.score;
      }
    }

    if (bestScore < 999) {
      ranked.push({
        canonical: ans.canonical,
        canonicalKey,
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
