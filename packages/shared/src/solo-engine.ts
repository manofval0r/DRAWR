import { OLA_FLOOR, OLA_SOLO_CAP } from './ola';
import type { CuratedQuestion } from './packs/types';
import type { PoolSize, RarityTier } from './types';

export interface SoloWaveSpec {
  wave: number;
  isBossWave: boolean;
  commonLocked: boolean;
  quotaPoints: number;
  minAnswers: number;
  baseDurationMs: number;
}

export interface GhostEvent {
  wave: number;
  elapsedMs: number;
  word: string;
  tier: RarityTier;
  points: number;
}

export interface SoloGhostRun {
  bestScore: number;
  bestWave: number;
  recordedAt: number;
  events: GhostEvent[];
}

export function isBossWave(wave: number): boolean {
  return wave > 0 && wave % 5 === 0;
}

export function getSoloWaveSpec(
  wave: number,
  bankedMs = 0,
  poolSize: PoolSize = 'open',
): SoloWaveSpec {
  const safeWave = Math.max(1, Math.floor(wave));
  const boss = isBossWave(safeWave);
  const quotaPoints = boss ? 16 + safeWave * 2 : 10 + (safeWave - 1) * 4;
  const rawMinAnswers =
    safeWave >= 11 ? 14 : 5 + Math.floor((safeWave - 1) / 2) * 2;
  const minAnswers =
    poolSize === 'tight'
      ? Math.min(rawMinAnswers, 7)
      : poolSize === 'medium'
        ? Math.min(rawMinAnswers, 10)
        : Math.min(rawMinAnswers, 14);
  const rawBase = Math.max(20_000, 28_000 - Math.floor((safeWave - 1) / 2) * 1_000);
  const carry = Math.min(8_000, Math.max(0, bankedMs));

  return {
    wave: safeWave,
    isBossWave: boss,
    commonLocked: boss,
    quotaPoints,
    minAnswers,
    baseDurationMs: rawBase + carry,
  };
}

const SOLO_REFILL_MS_BY_TIER: Record<RarityTier, number> = {
  common: 1_200,
  clever: 1_800,
  obscure: 2_400,
  phantom: 3_000,
  drawn_once: 3_200,
};

/**
 * Computes a fair per-answer mini clock refill during Solo waves so intense
 * 5-14 answer streaks stay exhilarating without stalling forever.
 */
export function computeSoloAnswerRefillMs(input: {
  tier: RarityTier;
  isRescued: boolean;
  remainingMs: number;
  totalTurnMs: number;
}): { addedMs: number; nextRemainingMs: number } {
  const baseBonus = SOLO_REFILL_MS_BY_TIER[input.tier] ?? 1_200;
  const scaled = input.isRescued ? Math.round(baseBonus * 0.5) : baseBonus;
  const current = Math.max(0, input.remainingMs);
  const nextRemainingMs = Math.min(Math.max(0, input.totalTurnMs), current + scaled);
  return {
    addedMs: Math.max(0, nextRemainingMs - current),
    nextRemainingMs,
  };
}

export function canAcceptSoloTier(spec: SoloWaveSpec, tier: RarityTier): boolean {
  if (spec.commonLocked && tier === 'common') return false;
  return true;
}

export function computeBankedMs(remainingMs: number): number {
  return Math.min(8_000, Math.max(0, Math.round(remainingMs * 0.5)));
}

/**
 * Awards Solo Ola progress capped strictly at OLA_SOLO_CAP (1500).
 * Players already at or above 1500 keep their rating unchanged in Solo.
 */
export function computeSoloOlaUpdate(input: {
  currentOla: number;
  wavesCleared: number;
  drawnOnceCount: number;
}): { nextOla: number; delta: number; capped: boolean } {
  const current = Math.max(OLA_FLOOR, Math.round(input.currentOla));
  if (current >= OLA_SOLO_CAP) {
    return { nextOla: current, delta: 0, capped: true };
  }
  const gain = Math.min(28, input.wavesCleared * 4 + input.drawnOnceCount * 6);
  const nextOla = Math.min(OLA_SOLO_CAP, current + gain);
  return {
    nextOla,
    delta: nextOla - current,
    capped: nextOla >= OLA_SOLO_CAP,
  };
}

export const computeSoloVpUpdate = computeSoloOlaUpdate;

/**
 * Returns the latest ghost word Past You typed on this wave up to `elapsedMs`.
 */
export function getGhostEventAtTime(
  ghost: SoloGhostRun | null,
  wave: number,
  elapsedMs: number,
): GhostEvent | null {
  if (!ghost) return null;
  let latest: GhostEvent | null = null;
  for (const evt of ghost.events) {
    if (evt.wave === wave && evt.elapsedMs <= elapsedMs) {
      latest = evt;
    }
  }
  return latest;
}

/**
 * Deterministic Daily Chalkboard picker: selects 5 prompts for a YYYY-MM-DD key.
 */
export function getDailyChalkboardPrompts(
  allPacks: CuratedQuestion[],
  dateKey: string,
  count = 5,
): CuratedQuestion[] {
  if (allPacks.length === 0) return [];
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const pool = [...allPacks];
  const picked: CuratedQuestion[] = [];
  const target = Math.min(count, pool.length);

  for (let i = 0; i < target; i++) {
    hash = Math.imul(hash ^ 0x9e3779b9, 0x85ebca6b);
    const idx = Math.abs(hash) % pool.length;
    const item = pool.splice(idx, 1)[0];
    if (item) picked.push(item);
  }

  return picked;
}

export function formatDailyShareCard(input: {
  dateKey: string;
  leavesLeft: number;
  totalPoints: number;
  drawnOnceCount: number;
  phantomCount: number;
}): string {
  const leafCount = Math.max(0, Math.min(5, input.leavesLeft));
  return [
    `Deepcut Daily Chalkboard | ${input.dateKey}`,
    `Clovers left: ${leafCount} | Score: ${input.totalPoints} pts`,
    `Drawn Once: ${input.drawnOnceCount} | Phantom: ${input.phantomCount}`,
    `Rare words beat safe ones.`,
  ].join('\n');
}
