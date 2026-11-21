import { getVpRank, VP_FLOOR, VP_RANKS, type VpRankMeta } from './ola';
import type { CategoryId } from './types';

export interface PlayerProgressStats {
  obscureOrRarerCount: number;
  drawnOnceCount: number;
  fourLeafBlooms: number;
  soloWavesCleared: number;
  bossWavesCleared: number;
  categoriesPlayed: CategoryId[];
}

export const EMPTY_PROGRESS_STATS: PlayerProgressStats = {
  obscureOrRarerCount: 0,
  drawnOnceCount: 0,
  fourLeafBlooms: 0,
  soloWavesCleared: 0,
  bossWavesCleared: 0,
  categoriesPlayed: [],
};

export interface AchievementProgress {
  id: string;
  title: string;
  description: string;
  current: number;
  target: number;
  unlocked: boolean;
  ratio: number;
}

export function evaluateAchievements(stats: PlayerProgressStats): AchievementProgress[] {
  const uniqueCats = new Set(stats.categoriesPlayed).size;
  const defs: Array<{
    id: string;
    title: string;
    description: string;
    current: number;
    target: number;
  }> = [
    {
      id: 'first_ink',
      title: 'First Ink',
      description: 'Land an Obscure, Phantom, or Drawn Once word.',
      current: stats.obscureOrRarerCount,
      target: 1,
    },
    {
      id: 'drawn_once_pioneer',
      title: 'Drawn Once Pioneer',
      description: 'Discover 3 ultra-rare Drawn Once answers.',
      current: stats.drawnOnceCount,
      target: 3,
    },
    {
      id: 'four_leaf_bloom',
      title: 'Four-Leaf Bloom',
      description: 'Grow a golden 4th clover leaf via streak or Boss Wave.',
      current: stats.fourLeafBlooms,
      target: 1,
    },
    {
      id: 'after_hours_regular',
      title: 'After Hours Regular',
      description: 'Clear 10 waves in Solo After Hours.',
      current: stats.soloWavesCleared,
      target: 10,
    },
    {
      id: 'boss_breaker',
      title: 'Boss Breaker',
      description: 'Clear a Boss Wave with Common words locked out.',
      current: stats.bossWavesCleared,
      target: 1,
    },
    {
      id: 'polymath',
      title: 'Table Polymath',
      description: 'Score valid answers across all 7 categories.',
      current: uniqueCats,
      target: 7,
    },
  ];

  return defs.map((d) => {
    const clamped = Math.min(d.target, Math.max(0, d.current));
    return {
      ...d,
      current: clamped,
      unlocked: clamped >= d.target,
      ratio: d.target > 0 ? clamped / d.target : 1,
    };
  });
}

export interface VpRankProgress {
  currentRank: VpRankMeta;
  nextRank: VpRankMeta | null;
  currentVp: number;
  currentOla: number;
  pointsToNext: number;
  ratio: number;
}

export type OlaRankProgress = VpRankProgress;

export function getVpRankProgress(vp: number): VpRankProgress {
  const safeVp = Math.max(VP_FLOOR, Math.floor(vp));
  const currentRank = getVpRank(safeVp);
  const idx = VP_RANKS.findIndex((r) => r.id === currentRank.id);
  const nextRank = idx >= 0 && idx < VP_RANKS.length - 1 ? VP_RANKS[idx + 1]! : null;

  if (!nextRank) {
    return {
      currentRank,
      nextRank: null,
      currentVp: safeVp,
      currentOla: safeVp,
      pointsToNext: 0,
      ratio: 1,
    };
  }

  const span = Math.max(1, nextRank.minVp - currentRank.minVp);
  const into = Math.max(0, safeVp - currentRank.minVp);
  return {
    currentRank,
    nextRank,
    currentVp: safeVp,
    currentOla: safeVp,
    pointsToNext: Math.max(0, nextRank.minVp - safeVp),
    ratio: Math.min(1, into / span),
  };
}

export const getOlaRankProgress = getVpRankProgress;
