import {
  EMPTY_PROGRESS_STATS,
  type CategoryId,
  type PlayerProgressStats,
} from '@deepcut/shared';
import type { StorageLike } from './profile';

export const PROGRESS_STORAGE_KEY = 'deepcut.progress_stats.v1';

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
  return next;
}
