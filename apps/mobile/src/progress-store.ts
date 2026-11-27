import {
  EMPTY_DAILY_STREAK,
  EMPTY_PROGRESS_STATS,
  grantStreakFreeze,
  recordDailyCompletion,
  type CategoryId,
  type DailyStreakState,
  type PlayerProgressStats,
} from '@deepcut/shared';
import type { StorageLike } from './profile';

export const PROGRESS_STORAGE_KEY = 'deepcut.progress_stats.v1';
export const DAILY_STREAK_STORAGE_KEY = 'deepcut.daily_streak.v1';

export async function loadDailyStreak(storage: StorageLike): Promise<DailyStreakState> {
  try {
    const raw = await storage.getItem(DAILY_STREAK_STORAGE_KEY);
    if (!raw) return { ...EMPTY_DAILY_STREAK };
    const parsed = JSON.parse(raw) as Partial<DailyStreakState>;
    return {
      currentStreak: typeof parsed.currentStreak === 'number' ? Math.max(0, parsed.currentStreak) : 0,
      bestStreak: typeof parsed.bestStreak === 'number' ? Math.max(0, parsed.bestStreak) : 0,
      lastCompletedDateKey:
        typeof parsed.lastCompletedDateKey === 'string' ? parsed.lastCompletedDateKey : null,
      freezesAvailable:
        typeof parsed.freezesAvailable === 'number' ? Math.max(0, parsed.freezesAvailable) : 0,
      lastFreezeUsedDateKey:
        typeof parsed.lastFreezeUsedDateKey === 'string' ? parsed.lastFreezeUsedDateKey : null,
    };
  } catch {
    return { ...EMPTY_DAILY_STREAK };
  }
}

export async function recordDailyStreakRun(
  storage: StorageLike,
  dateKey: string,
): Promise<{ state: DailyStreakState; extended: boolean; usedFreeze: boolean }> {
  const curr = await loadDailyStreak(storage);
  const { next, extended, usedFreeze } = recordDailyCompletion(curr, dateKey);
  await storage.setItem(DAILY_STREAK_STORAGE_KEY, JSON.stringify(next));
  return { state: next, extended, usedFreeze };
}

export async function earnStreakFreezeFromClover(
  storage: StorageLike,
  count = 1,
): Promise<DailyStreakState> {
  const curr = await loadDailyStreak(storage);
  const next = grantStreakFreeze(curr, count);
  await storage.setItem(DAILY_STREAK_STORAGE_KEY, JSON.stringify(next));
  return next;
}

export async function loadProgressStats(
  storage: StorageLike,
): Promise<PlayerProgressStats> {
  try {
    const raw = await storage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return { ...EMPTY_PROGRESS_STATS, categoriesPlayed: [] };
    const parsed = JSON.parse(raw) as Partial<PlayerProgressStats>;
    return {
      obscureOrRarerCount: parsed.obscureOrRarerCount ?? 0,
      drawnOnceCount: parsed.drawnOnceCount ?? 0,
      fourLeafBlooms: parsed.fourLeafBlooms ?? 0,
      soloWavesCleared: parsed.soloWavesCleared ?? 0,
      bossWavesCleared: parsed.bossWavesCleared ?? 0,
      categoriesPlayed: Array.isArray(parsed.categoriesPlayed)
        ? parsed.categoriesPlayed
        : [],
    };
  } catch {
    return { ...EMPTY_PROGRESS_STATS, categoriesPlayed: [] };
  }
}

export async function recordProgressEvent(
  storage: StorageLike,
  delta: {
    obscureOrRarer?: number;
    drawnOnce?: number;
    fourLeafBloom?: number;
    soloWaveCleared?: number;
    bossWaveCleared?: number;
    categoryPlayed?: CategoryId;
  },
): Promise<PlayerProgressStats> {
  const curr = await loadProgressStats(storage);
  const cats = new Set<CategoryId>(curr.categoriesPlayed);
  if (delta.categoryPlayed) cats.add(delta.categoryPlayed);

  const next: PlayerProgressStats = {
    obscureOrRarerCount: curr.obscureOrRarerCount + (delta.obscureOrRarer ?? 0),
    drawnOnceCount: curr.drawnOnceCount + (delta.drawnOnce ?? 0),
    fourLeafBlooms: curr.fourLeafBlooms + (delta.fourLeafBloom ?? 0),
    soloWavesCleared: curr.soloWavesCleared + (delta.soloWaveCleared ?? 0),
    bossWavesCleared: curr.bossWavesCleared + (delta.bossWaveCleared ?? 0),
    categoriesPlayed: Array.from(cats),
  };

  await storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(next));
  if ((delta.fourLeafBloom ?? 0) > 0) {
    await earnStreakFreezeFromClover(storage, delta.fourLeafBloom);
  }
  return next;
}
