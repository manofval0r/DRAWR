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

/** A wave counts only when both quotas are met; losing a leaf moves on without counting. */
export function isSoloWaveCleared(input: {
  points: number;
  answers: number;
  quotaPoints: number;
  minAnswers: number;
}): boolean {
  return input.points >= input.quotaPoints && input.answers >= input.minAnswers;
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
    `Waywarrd Daily Chalkboard | ${input.dateKey}`,
    `Clovers left: ${leafCount} | Score: ${input.totalPoints} pts`,
    `Drawn Once: ${input.drawnOnceCount} | Phantom: ${input.phantomCount}`,
    `Rare words beat safe ones.`,
  ].join('\n');
}

// --- Daily Chalkboard Streak & 4-Leaf Clover Freeze ---
export const MAX_STREAK_FREEZES = 3;

export interface DailyStreakState {
  currentStreak: number;
  bestStreak: number;
  lastCompletedDateKey: string | null;
  freezesAvailable: number;
  lastFreezeUsedDateKey?: string | null;
}

export const EMPTY_DAILY_STREAK: DailyStreakState = {
  currentStreak: 0,
  bestStreak: 0,
  lastCompletedDateKey: null,
  freezesAvailable: 0,
  lastFreezeUsedDateKey: null,
};

function parseUtcDateKeyMs(dateKey: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return null;
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return null;
  return Date.UTC(y, m - 1, d);
}

export function diffUtcCalendarDays(earlierDateKey: string, laterDateKey: string): number {
  const a = parseUtcDateKeyMs(earlierDateKey);
  const b = parseUtcDateKeyMs(laterDateKey);
  if (a === null || b === null) return 999;
  return Math.round((b - a) / 86_400_000);
}

export function grantStreakFreeze(state: DailyStreakState, count = 1): DailyStreakState {
  const add = Math.max(0, Math.floor(count));
  return {
    ...state,
    freezesAvailable: Math.min(MAX_STREAK_FREEZES, Math.max(0, state.freezesAvailable) + add),
  };
}

export function recordDailyCompletion(
  state: DailyStreakState,
  dateKey: string,
): { next: DailyStreakState; extended: boolean; usedFreeze: boolean } {
  const prevDate = state.lastCompletedDateKey;
  if (!prevDate) {
    const next: DailyStreakState = {
      ...state,
      currentStreak: 1,
      bestStreak: Math.max(state.bestStreak, 1),
      lastCompletedDateKey: dateKey,
    };
    return { next, extended: true, usedFreeze: false };
  }

  const gap = diffUtcCalendarDays(prevDate, dateKey);
  if (gap <= 0) {
    return { next: state, extended: false, usedFreeze: false };
  }
  if (gap === 1) {
    const nextStreak = Math.max(1, state.currentStreak) + 1;
    const next: DailyStreakState = {
      ...state,
      currentStreak: nextStreak,
      bestStreak: Math.max(state.bestStreak, nextStreak),
      lastCompletedDateKey: dateKey,
    };
    return { next, extended: true, usedFreeze: false };
  }
  if (gap === 2 && state.freezesAvailable > 0 && state.currentStreak > 0) {
    const nextStreak = state.currentStreak + 1;
    const next: DailyStreakState = {
      ...state,
      currentStreak: nextStreak,
      bestStreak: Math.max(state.bestStreak, nextStreak),
      lastCompletedDateKey: dateKey,
      freezesAvailable: Math.max(0, state.freezesAvailable - 1),
      lastFreezeUsedDateKey: dateKey,
    };
    return { next, extended: true, usedFreeze: true };
  }

  const next: DailyStreakState = {
    ...state,
    currentStreak: 1,
    bestStreak: Math.max(state.bestStreak, 1),
    lastCompletedDateKey: dateKey,
  };
  return { next, extended: true, usedFreeze: false };
}

export function getEffectiveDailyStreak(
  state: DailyStreakState,
  todayDateKey: string,
): { activeStreak: number; protectedByFreeze: boolean; completedToday: boolean } {
  if (!state.lastCompletedDateKey || state.currentStreak <= 0) {
    return { activeStreak: 0, protectedByFreeze: false, completedToday: false };
  }
  const gap = diffUtcCalendarDays(state.lastCompletedDateKey, todayDateKey);
  if (gap <= 0) {
    return { activeStreak: state.currentStreak, protectedByFreeze: false, completedToday: true };
  }
  if (gap === 1) {
    return { activeStreak: state.currentStreak, protectedByFreeze: false, completedToday: false };
  }
  if (gap === 2 && state.freezesAvailable > 0) {
    return { activeStreak: state.currentStreak, protectedByFreeze: true, completedToday: false };
  }
  return { activeStreak: 0, protectedByFreeze: false, completedToday: false };
}

// --- Boss-Wave Desk Relics (Solo Endless Meta-Juice) ---
export type SoloDeskRelicId =
  | 'brass_paperweight'
  | 'wax_magnifier'
  | 'secondhand_spring'
  | 'lucky_press';

export interface SoloDeskRelic {
  id: SoloDeskRelicId;
  name: string;
  tag: string;
  description: string;
  repeatable?: boolean;
}

export const SOLO_DESK_RELICS: readonly SoloDeskRelic[] = [
  {
    id: 'brass_paperweight',
    name: 'Brass Paperweight',
    tag: '+2s GRACE',
    description: 'Extends every wave buzzer grace window by +2 seconds.',
  },
  {
    id: 'wax_magnifier',
    name: 'Wax Magnifier',
    tag: '+25% RARE',
    description: 'Boosts Obscure, Phantom & Drawn Once points by +25%.',
  },
  {
    id: 'secondhand_spring',
    name: 'Secondhand Spring',
    tag: '+2.5s BANK',
    description: 'Adds +2.5s extra banked time whenever you clear a wave.',
  },
  {
    id: 'lucky_press',
    name: 'Lucky Press',
    tag: '+1 CLOVER',
    description: 'Instantly blooms +1 Clover Leaf (up to 4-Leaf Gold).',
    repeatable: true,
  },
] as const;

export function pickBossRelicChoices(
  ownedPassiveRelics: readonly SoloDeskRelicId[],
  seed = 1,
  count = 3,
): SoloDeskRelic[] {
  const owned = new Set(ownedPassiveRelics);
  const available = SOLO_DESK_RELICS.filter((r) => r.repeatable || !owned.has(r.id));
  if (available.length <= count) return [...available];

  const pool = [...available];
  const picked: SoloDeskRelic[] = [];
  let h = Math.abs(Math.floor(seed)) + 17;
  while (picked.length < count && pool.length > 0) {
    h = Math.imul(h ^ 0x9e3779b9, 0x85ebca6b);
    const idx = Math.abs(h) % pool.length;
    const item = pool.splice(idx, 1)[0];
    if (item) picked.push(item);
  }
  return picked;
}
