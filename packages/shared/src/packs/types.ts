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

export type EnglishVerifyMode =
  | {
      kind: 'synonym';
      seed: string;
      pos?: 'adj' | 'v' | 'adv' | 'adj_or_adv';
      core: string[];
      antonyms: string[];
      stripPastTense?: boolean;
    }
  | {
      kind: 'word_pattern';
      pattern: 'starts_with_q' | 'ends_with_ous' | 'double_vowel' | 'palindrome';
    }
  | {
      kind: 'homophone_pair';
    }
  | {
      kind: 'silent_letter';
    }
  | {
      kind: 'wiktionary_category';
      categories: string[];
      requireAlsoCategories?: string[];
      excludeCategories?: string[];
      rejectProperNouns?: boolean;
      titleTransform?: 'raw' | 'lower' | 'prefix_dash' | 'suffix_dash' | 'affix_both' | 'acronym_case';
      minLen?: number;
      minWords?: number;
      fallbackCategories?: string[];
      fallbackMinWords?: number;
      fallbackToWikipedia?: boolean;
      suffixGuard?: string;
      blocklist?: string[];
    };

export interface QuestionVerifyRule {
  /** Whole-word signals (at least one must match page title + Wikidata description + Wikipedia categories) */
  requireAny: string[];
  /** Optional second OR-group: when present, at least one keyword must ALSO match (e.g. country/origin scope paired with topic requireAny) */
  requireAlsoAny?: string[];
  /** Optional whole-word signals that ALL must match */
  requireAll?: string[];
  /** Whole-word signals that immediately disqualify a candidate (e.g. 'fictional', 'superhero', 'cat breed') */
  excludeAny?: string[];
  /** Optional per-question Wikipedia Pass 2 disambiguation hint overriding the category default (e.g. 'speech', 'ship') */
  disambigHint?: string;
  /** Optional required trailing letter on normalized input and matched Wikipedia canonical title */
  endsWithLetter?: string;
  /** Optional maximum word count on raw input and stripped Wikipedia canonical title (e.g. 1 for one-word titles) */
  maxWords?: number;
  /** Optional minimum release/event year parsed from exact Wikipedia `<YYYY> films` categories or Wikidata description */
  minYear?: number;
  /** Optional maximum release/event year parsed from exact Wikipedia `<YYYY> films` categories or Wikidata description */
  maxYear?: number;
  /** Optional specialized zero-key English lexical/structural verification mode (Datamuse / Wiktionary) */
  englishMode?: EnglishVerifyMode;
}

export interface CuratedQuestion extends QuestionPrompt {
  answers: CuratedAnswer[];
  /** Original pack wording, used for judging; `text` is what players see. Absent on custom packs. */
  judgeText?: string;
  visualClue?: VisualClue;
  /** Optional structured taxonomy rules for Tier 2.5 non-AI verification */
  verifyRule?: QuestionVerifyRule;
}
