import {
  findCuratedMatch,
  normalizeGuess,
  scoreAnswer,
  type RarityTier,
} from '@drawr/shared';
import type { CuratedAnswer, CuratedQuestion } from './packs/types';

export function normalizeAnswer(raw: string): string {
  return normalizeGuess(raw);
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

    // Smart phonetic, prefix-autocomplete, and typo-tolerant match ("kong" -> "Congo", "kore" -> "South Korea")
    if (!matched) {
      const smart = findCuratedMatch(qIndex.question, input.rawInput, input.usedCanonicalKeys);
      if (smart) {
        matched = {
          canonical: smart.answer.canonical,
          canonicalKey: smart.canonicalKey,
          baseRarityScore: smart.answer.baseRarityScore,
        };
        source = smart.exact ? 'exact' : 'fuzzy';
      }
    }

    // Optional LLM fallback on cache miss with write-through caching
    if (!matched && this.fallback) {
      const fb = await this.fallback({
        question: qIndex.question,
        rawInput: input.rawInput,
      });
      if (fb.valid && fb.canonical) {
        const added: CuratedAnswer = {
          canonical: fb.canonical,
          aliases: [input.rawInput],
          baseRarityScore: fb.baseRarityScore ?? 0.7,
        };
        qIndex.question = {
          ...qIndex.question,
          answers: [...qIndex.question.answers, added],
        };
        matched = this.addEntryToIndex(qIndex.exactMap, qIndex.allKeys, added);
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
