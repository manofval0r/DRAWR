import type { QuestionPrompt } from '@deepcut/shared';

export interface CuratedAnswer {
  canonical: string;
  aliases?: string[];
  /** 0..1 rarity score (0.10 = common, 0.45 = clever, 0.72 = obscure, 0.88 = phantom, 0.92+ = drawn_once eligible) */
  baseRarityScore: number;
}

export interface CuratedQuestion extends QuestionPrompt {
  answers: CuratedAnswer[];
}
