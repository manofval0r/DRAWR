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

export interface CuratedQuestion extends QuestionPrompt {
  answers: CuratedAnswer[];
  visualClue?: VisualClue;
}
