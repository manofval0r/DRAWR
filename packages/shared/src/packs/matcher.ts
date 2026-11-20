import type { CuratedAnswer, CuratedQuestion } from './types';

export function normalizeGuess(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[-_]/g, ' ')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(the|a|an)\s+/, '');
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

/**
 * Fast (<5ms) curated answer lookup with accent normalization, alias support,
 * and typo tolerance (1 edit for 4..7 chars, 2 edits for 8+ chars).
 */
export function findCuratedMatch(
  question: CuratedQuestion,
  rawInput: string,
): { answer: CuratedAnswer; canonicalKey: string; exact: boolean } | null {
  const norm = normalizeGuess(rawInput);
  if (!norm) return null;

  // Pass 1: exact canonical or alias match
  for (const ans of question.answers) {
    const canonicalKey = normalizeGuess(ans.canonical);
    if (canonicalKey === norm) {
      return { answer: ans, canonicalKey, exact: true };
    }
    for (const alias of ans.aliases ?? []) {
      if (normalizeGuess(alias) === norm) {
        return { answer: ans, canonicalKey, exact: true };
      }
    }
  }

  // Pass 2: fuzzy typo match
  if (norm.length < 4) return null;
  const maxEdits = norm.length >= 8 ? 2 : 1;
  let best: { answer: CuratedAnswer; canonicalKey: string; dist: number } | null = null;

  for (const ans of question.answers) {
    const canonicalKey = normalizeGuess(ans.canonical);
    const keys = [canonicalKey, ...(ans.aliases ?? []).map(normalizeGuess)];
    for (const k of keys) {
      if (!k || Math.abs(k.length - norm.length) > maxEdits) continue;
      const dist = editDistance(norm, k);
      if (dist <= maxEdits && (!best || dist < best.dist)) {
        best = { answer: ans, canonicalKey, dist };
      }
    }
  }

  return best ? { answer: best.answer, canonicalKey: best.canonicalKey, exact: false } : null;
}
