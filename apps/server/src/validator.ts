import { scoreAnswer, type RarityTier } from '@drawr/shared';
import type { CuratedAnswer, CuratedQuestion } from './packs/types';

export function normalizeAnswer(raw: string): string {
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

function levenshtein(a: string, b: string): number {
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

export interface DrawnRecord {
  drawCount: number;
  firstDrawnBy: string;
}

export interface DrawnOnceLedger {
  recordDraw(
    questionId: string,
    canonicalKey: string,
    playerName: string,
  ): Promise<{ previousDrawCount: number; firstDrawnBy: string }>;
}

export class InMemoryDrawnOnceLedger implements DrawnOnceLedger {
  private records = new Map<string, DrawnRecord>();

  async recordDraw(
    questionId: string,
    canonicalKey: string,
    playerName: string,
  ): Promise<{ previousDrawCount: number; firstDrawnBy: string }> {
    const key = `${questionId}::${canonicalKey}`;
    const existing = this.records.get(key);
    if (!existing) {
      this.records.set(key, { drawCount: 1, firstDrawnBy: playerName });
      return { previousDrawCount: 0, firstDrawnBy: playerName };
    }
    const previousDrawCount = existing.drawCount;
    existing.drawCount += 1;
    return { previousDrawCount, firstDrawnBy: existing.firstDrawnBy };
  }
}

export type FallbackValidator = (input: {
  question: CuratedQuestion;
  rawInput: string;
}) => Promise<{
  valid: boolean;
  canonical?: string;
  baseRarityScore?: number;
}>;

export interface ValidateAnswerInput {
  questionId: string;
  rawInput: string;
  playerName: string;
  usedCanonicalKeys: ReadonlySet<string>;
  remainingMs: number;
}

export type ValidateAnswerResult =
  | {
      valid: true;
      canonical: string;
      canonicalKey: string;
      tier: RarityTier;
      label: string;
      points: number;
      isBuzzerBeater: boolean;
      leavesInkMark: boolean;
      firstDrawnBy: string;
      source: 'exact' | 'fuzzy' | 'cache' | 'fallback';
    }
  | {
      valid: false;
      reason: 'empty' | 'unknown_question' | 'duplicate' | 'invalid';
    };

interface IndexedEntry {
  canonical: string;
  canonicalKey: string;
  baseRarityScore: number;
}

interface QuestionIndex {
  question: CuratedQuestion;
  exactMap: Map<string, IndexedEntry>;
  allKeys: Array<{ key: string; entry: IndexedEntry }>;
}

export class AnswerValidator {
  private indices = new Map<string, QuestionIndex>();
  private ledger: DrawnOnceLedger;
  private fallback?: FallbackValidator;

  constructor(
    questions: CuratedQuestion[],
    options?: {
      ledger?: DrawnOnceLedger;
      fallback?: FallbackValidator;
    },
  ) {
    this.ledger = options?.ledger ?? new InMemoryDrawnOnceLedger();
    this.fallback = options?.fallback;

    for (const q of questions) {
      this.indexQuestion(q);
    }
  }

  private indexQuestion(question: CuratedQuestion): void {
    const exactMap = new Map<string, IndexedEntry>();
    const allKeys: Array<{ key: string; entry: IndexedEntry }> = [];

    for (const ans of question.answers) {
      this.addEntryToIndex(exactMap, allKeys, ans);
    }

    this.indices.set(question.id, { question, exactMap, allKeys });
  }

  private addEntryToIndex(
    exactMap: Map<string, IndexedEntry>,
    allKeys: Array<{ key: string; entry: IndexedEntry }>,
    ans: CuratedAnswer,
  ): IndexedEntry {
    const canonicalKey = normalizeAnswer(ans.canonical);
    const entry: IndexedEntry = {
      canonical: ans.canonical,
      canonicalKey,
      baseRarityScore: ans.baseRarityScore,
    };

    const keys = [canonicalKey, ...(ans.aliases ?? []).map(normalizeAnswer)];
    for (const k of keys) {
      if (!k) continue;
      if (!exactMap.has(k)) {
        exactMap.set(k, entry);
        allKeys.push({ key: k, entry });
      }
    }
    return entry;
  }

  async validate(input: ValidateAnswerInput): Promise<ValidateAnswerResult> {
    const normalized = normalizeAnswer(input.rawInput);
    if (!normalized) {
      return { valid: false, reason: 'empty' };
    }

    const qIndex = this.indices.get(input.questionId);
    if (!qIndex) {
      return { valid: false, reason: 'unknown_question' };
    }

    let matched: IndexedEntry | undefined = qIndex.exactMap.get(normalized);
    let source: 'exact' | 'fuzzy' | 'cache' | 'fallback' = 'exact';

    // Fuzzy typo match (<=1 edit for 4..7 chars, <=2 edits for 8+ chars)
    if (!matched && normalized.length >= 4) {
      const maxEdits = normalized.length >= 8 ? 2 : 1;
      let bestDist = maxEdits + 1;
      for (const candidate of qIndex.allKeys) {
        if (Math.abs(candidate.key.length - normalized.length) > maxEdits) continue;
        const dist = levenshtein(normalized, candidate.key);
        if (dist < bestDist) {
          bestDist = dist;
          matched = candidate.entry;
          source = 'fuzzy';
          if (dist === 1) break;
        }
      }
    }

    // Optional LLM fallback on cache miss with write-through caching
    if (!matched && this.fallback) {
      const fb = await this.fallback({
        question: qIndex.question,
        rawInput: input.rawInput,
      });
      if (fb.valid && fb.canonical) {
        matched = this.addEntryToIndex(qIndex.exactMap, qIndex.allKeys, {
          canonical: fb.canonical,
          aliases: [input.rawInput],
          baseRarityScore: fb.baseRarityScore ?? 0.7,
        });
        source = 'fallback';
      }
    }

    if (!matched) {
      return { valid: false, reason: 'invalid' };
    }

    if (input.usedCanonicalKeys.has(matched.canonicalKey)) {
      return { valid: false, reason: 'duplicate' };
    }

    const { previousDrawCount, firstDrawnBy } = await this.ledger.recordDraw(
      input.questionId,
      matched.canonicalKey,
      input.playerName,
    );

    const scored = scoreAnswer({
      baseRarityScore: matched.baseRarityScore,
      globalDrawCount: previousDrawCount,
      remainingMs: input.remainingMs,
    });

    return {
      valid: true,
      canonical: matched.canonical,
      canonicalKey: matched.canonicalKey,
      tier: scored.tier,
      label: scored.label,
      points: scored.points,
      isBuzzerBeater: scored.isBuzzerBeater,
      leavesInkMark: scored.leavesInkMark,
      firstDrawnBy,
      source,
    };
  }
}
