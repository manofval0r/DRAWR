import type { RarityTier } from './types';

export const RARITY_TIERS: readonly RarityTier[] = [
  'common',
  'clever',
  'obscure',
  'phantom',
  'drawn_once',
] as const;

export interface RarityMeta {
  tier: RarityTier;
  label: string;
  points: number;
  leavesInkMark: boolean;
}

const RARITY_TABLE: Record<RarityTier, RarityMeta> = {
  common: { tier: 'common', label: 'Common', points: 1, leavesInkMark: false },
  clever: { tier: 'clever', label: 'Clever', points: 3, leavesInkMark: false },
  obscure: { tier: 'obscure', label: 'Obscure', points: 8, leavesInkMark: false },
  phantom: { tier: 'phantom', label: 'Phantom', points: 16, leavesInkMark: true },
  drawn_once: { tier: 'drawn_once', label: 'Drawn Once', points: 30, leavesInkMark: true },
};

export const BUZZER_BEATER_THRESHOLD_MS = 1_500;

export function getRarityMeta(tier: RarityTier): RarityMeta {
  return RARITY_TABLE[tier];
}

export interface ResolveRarityInput {
  /** Normalized 0..1 rarity score (higher = rarer). */
  baseRarityScore: number;
  /** Number of times this canonical answer has been submitted globally in Deepcut. */
  globalDrawCount: number;
}

export function resolveRarityTier({
  baseRarityScore,
  globalDrawCount,
}: ResolveRarityInput): RarityTier {
  const clamped = Math.max(0, Math.min(1, baseRarityScore));
  if (clamped >= 0.9 && globalDrawCount === 0) {
    return 'drawn_once';
  }
  if (clamped >= 0.85) {
    return 'phantom';
  }
  if (clamped >= 0.65) {
    return 'obscure';
  }
  if (clamped >= 0.35) {
    return 'clever';
  }
  return 'common';
}

export interface ScoreAnswerInput extends ResolveRarityInput {
  remainingMs: number;
}

export interface ScoreAnswerResult {
  tier: RarityTier;
  label: string;
  points: number;
  isBuzzerBeater: boolean;
  leavesInkMark: boolean;
}

export function scoreAnswer(input: ScoreAnswerInput): ScoreAnswerResult {
  const tier = resolveRarityTier(input);
  const meta = getRarityMeta(tier);
  return {
    tier,
    label: meta.label,
    points: meta.points,
    isBuzzerBeater: input.remainingMs > 0 && input.remainingMs < BUZZER_BEATER_THRESHOLD_MS,
    leavesInkMark: meta.leavesInkMark,
  };
}
