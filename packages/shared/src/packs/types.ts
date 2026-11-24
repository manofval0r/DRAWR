import type { QuestionPrompt } from '../types';

export interface CuratedAnswer {
  canonical: string;
  aliases?: string[];
  /** 0..1 rarity score (0.10 = common, 0.45 = clever, 0.72 = obscure, 0.88 = phantom, 0.92+ = drawn_once eligible) */
  baseRarityScore: number;
}

export interface AnimalSilhouetteClue {
  kind: 'animal_silhouette';
  iconId: string;
  hint: string;
}

export type VisualClue = AnimalSilhouetteClue;

export interface QuestionVerifyRule {
  /** Whole-word signals (at least one must match page title + Wikidata description + Wikipedia categories) */
  requireAny: string[];
  /** Optional second OR-group: when present, at least one keyword must ALSO match (e.g. country/origin scope paired with topic requireAny) */
  requireAlsoAny?: string[];
  /** Optional whole-word signals that ALL must match */
  requireAll?: string[];
  /** Whole-word signals that immediately disqualify a candidate (e.g. 'fictional', 'superhero', 'cat breed') */
  excludeAny?: string[];
}

export interface CuratedQuestion extends QuestionPrompt {
  answers: CuratedAnswer[];
  visualClue?: VisualClue;
  /** Optional structured taxonomy rules for Tier 2.5 non-AI verification */
  verifyRule?: QuestionVerifyRule;
}
