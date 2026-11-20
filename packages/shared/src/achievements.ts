import { getOlaRank, OLA_RANKS, type OlaRankMeta } from './ola';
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

export interface OlaRankProgress {
  currentRank: OlaRankMeta;
  nextRank: OlaRankMeta | null;
  currentOla: number;
  pointsToNext: number;
  ratio: number;
}

export function getOlaRankProgress(ola: number): OlaRankProgress {
  const safeOla = Math.max(900, Math.floor(ola));
  const currentRank = getOlaRank(safeOla);
  const idx = OLA_RANKS.findIndex((r) => r.id === currentRank.id);
  const nextRank = idx >= 0 && idx < OLA_RANKS.length - 1 ? OLA_RANKS[idx + 1]! : null;

  if (!nextRank) {
    return {
      currentRank,
      nextRank: null,
      currentOla: safeOla,
      pointsToNext: 0,
      ratio: 1,
    };
  }

  const span = Math.max(1, nextRank.minOla - currentRank.minOla);
  const into = Math.max(0, safeOla - currentRank.minOla);
  return {
    currentRank,
    nextRank,
    currentOla: safeOla,
    pointsToNext: Math.max(0, nextRank.minOla - safeOla),
    ratio: Math.min(1, into / span),
  };
}
