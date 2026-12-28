import {
  findCuratedMatch,
  NON_MUSIC_PARENTHETICAL_RE,
  NON_PERSON_PARENTHETICAL_RE,
  normalizeGuess,
  prewarmQuestionIndex,
  scoreAnswer,
  type RarityTier,
} from '@deepcut/shared';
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
    canonicalLabel?: string,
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
  /** The source failed or throttled us, so "not valid" means nothing. */
  unavailable?: boolean;
  /** Pages a descriptive answer ("the witch's henchmen") may be talking about. */
  related?: string[];
}>;

export interface KnowledgeTierStore {
  lookup(input: {
    question: CuratedQuestion;
    normalizedInput: string;
    rawInput: string;
  }): Promise<{ canonical: string; baseRarityScore: number } | null>;
  save?(input: {
    questionId: string;
    category: string;
    normalizedInput?: string;
    canonicalKey: string;
    canonicalLabel: string;
    baseRarityScore: number;
  }): Promise<void>;
}

export interface ValidateAnswerInput {
  questionId: string;
  rawInput: string;
  playerName: string;
  usedCanonicalKeys: ReadonlySet<string>;
  remainingMs: number;
  /** False for bots: score the answer but leave the global draw ledger alone. */
  record?: boolean;
}

export type ValidateAnswerResult =
  | {
      valid: true;
      canonical: string;
      canonicalKey: string;
      baseRarityScore: number;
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
      reason: 'empty' | 'unknown_question' | 'duplicate' | 'invalid' | 'unavailable';
      /** A curated answer the typed fragment might have meant. */
      suggestion?: string;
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
  private questionsById = new Map<string, CuratedQuestion>();
  private indices = new Map<string, QuestionIndex>();
  private ledger: DrawnOnceLedger;
  private knowledgeTier?: KnowledgeTierStore;
  private fallback?: FallbackValidator;

  constructor(
    questions: CuratedQuestion[],
    options?: {
      ledger?: DrawnOnceLedger;
      knowledgeTier?: KnowledgeTierStore;
      fallback?: FallbackValidator;
    },
  ) {
    this.ledger = options?.ledger ?? new InMemoryDrawnOnceLedger();
    this.knowledgeTier = options?.knowledgeTier;
    this.fallback = options?.fallback;

    for (const q of questions) {
      this.questionsById.set(q.id, q);
    }
  }

  private getOrBuildIndex(questionId: string): QuestionIndex | undefined {
    const existing = this.indices.get(questionId);
    if (existing) return existing;
    const question = this.questionsById.get(questionId);
    if (!question) return undefined;

    const exactMap = new Map<string, IndexedEntry>();
    const allKeys: Array<{ key: string; entry: IndexedEntry }> = [];
    for (const ans of question.answers) {
      this.addEntryToIndex(exactMap, allKeys, ans);
    }
    const built: QuestionIndex = { question, exactMap, allKeys };
    this.indices.set(questionId, built);
    prewarmQuestionIndex(question);
    return built;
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

    const qIndex = this.getOrBuildIndex(input.questionId);
    if (!qIndex) {
      return { valid: false, reason: 'unknown_question' };
    }

    if (
      qIndex.question.category === 'famous_people' &&
      NON_PERSON_PARENTHETICAL_RE.test(input.rawInput.trim())
    ) {
      return { valid: false, reason: 'invalid' };
    }
    if (
      qIndex.question.category === 'music' &&
      NON_MUSIC_PARENTHETICAL_RE.test(input.rawInput.trim())
    ) {
      return { valid: false, reason: 'invalid' };
    }

    let matched: IndexedEntry | undefined = qIndex.exactMap.get(normalized);
    let source: 'exact' | 'fuzzy' | 'cache' | 'fallback' = 'exact';

    // Phonetic and typo-tolerant match; fragments ("kong" -> "Congo") only become a suggestion.
    let suggestion: string | undefined;
    if (!matched) {
      const smart = findCuratedMatch(qIndex.question, input.rawInput, input.usedCanonicalKeys);
      if (smart?.confident === false) {
        suggestion = smart.answer.canonical;
      } else if (smart) {
        matched = {
          canonical: smart.answer.canonical,
          canonicalKey: smart.canonicalKey,
          baseRarityScore: smart.answer.baseRarityScore,
        };
        source = smart.exact ? 'exact' : 'fuzzy';
      }
    }

    // Tier 2: Persistent D1 Knowledge Base / Write-Through Cache (<15ms)
    if (!matched && this.knowledgeTier) {
      const hit = await this.knowledgeTier
        .lookup({
          question: qIndex.question,
          normalizedInput: normalized,
          rawInput: input.rawInput,
        })
        .catch(() => null);
      if (hit?.canonical) {
        const added: CuratedAnswer = {
          canonical: hit.canonical,
          aliases: [input.rawInput],
          baseRarityScore: hit.baseRarityScore,
        };
        qIndex.question = {
          ...qIndex.question,
          answers: [...qIndex.question.answers, added],
        };
        matched = this.addEntryToIndex(qIndex.exactMap, qIndex.allKeys, added);
        source = 'cache';
      }
    }

    let unavailable = false;
    let related: string[] = [];
    // Tier 3: open-knowledge (Wikipedia) fallback on cache miss with persistent write-through caching
    if (!matched && this.fallback) {
      const fb = await this.fallback({
        question: qIndex.question,
        rawInput: input.rawInput,
      });
      unavailable = Boolean(fb.unavailable);
      related = fb.related ?? [];
      if (fb.valid && fb.canonical) {
        const rarity = fb.baseRarityScore ?? 0.7;
        const added: CuratedAnswer = {
          canonical: fb.canonical,
          aliases: [input.rawInput],
          baseRarityScore: rarity,
        };
        qIndex.question = {
          ...qIndex.question,
          answers: [...qIndex.question.answers, added],
        };
        matched = this.addEntryToIndex(qIndex.exactMap, qIndex.allKeys, added);
        source = 'fallback';
        if (this.knowledgeTier?.save) {
          await this.knowledgeTier
            .save({
              questionId: qIndex.question.id,
              category: qIndex.question.category,
              normalizedInput: normalized,
              canonicalKey: matched.canonicalKey,
              canonicalLabel: matched.canonical,
              baseRarityScore: rarity,
            })
            .catch(() => undefined);
        }
      }
    }

    // A description is offered back by name, never scored on its own: search results are loose.
    if (!matched && !suggestion) {
      for (const title of related) {
        const hit = findCuratedMatch(qIndex.question, title.replace(/\s*\(.*\)$/, ''), input.usedCanonicalKeys);
        if (hit?.exact && !input.usedCanonicalKeys.has(hit.canonicalKey)) {
          suggestion = hit.answer.canonical;
          break;
        }
      }
    }

    if (!matched) {
      return { valid: false, reason: unavailable ? 'unavailable' : 'invalid', ...(suggestion && { suggestion }) };
    }

    if (input.usedCanonicalKeys.has(matched.canonicalKey)) {
      return { valid: false, reason: 'duplicate' };
    }

    const { previousDrawCount, firstDrawnBy } =
      input.record === false
        ? { previousDrawCount: 1, firstDrawnBy: '' } // a bot never claims a first draw
        : await this.ledger
            .recordDraw(input.questionId, matched.canonicalKey, input.playerName, matched.canonical)
            // A full or unreachable database must not turn a right answer into an error.
            .catch(() => ({ previousDrawCount: 1, firstDrawnBy: '' }));

    const scored = scoreAnswer({
      baseRarityScore: matched.baseRarityScore,
      globalDrawCount: previousDrawCount,
      remainingMs: input.remainingMs,
    });

    return {
      valid: true,
      canonical: matched.canonical,
      canonicalKey: matched.canonicalKey,
      baseRarityScore: matched.baseRarityScore,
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
