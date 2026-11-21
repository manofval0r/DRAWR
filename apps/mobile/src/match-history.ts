import type { CategoryId } from '@deepcut/shared';
import type { StorageLike } from './profile';

export type MatchOutcomeBadge = 'double_crown' | 'rarity_crown' | 'last_clover' | 'completed';

export interface MatchHistoryRecord {
  id: string;
  playedAt: number;
  mode: 'circle' | 'solo_endless' | 'solo_daily';
  categories: CategoryId[];
  points: number;
  olaDelta: number;
  outcome: MatchOutcomeBadge;
  topWord?: string;
}

export interface StudentDossierSummary {
  totalMatches: number;
  wins: number;
  winRatePct: number;
  doubleCrowns: number;
  bestScore: number;
  favoriteCategory: CategoryId | null;
}

export const MATCH_HISTORY_KEY = 'deepcut.match_history.v1';

export async function loadMatchHistory(storage: StorageLike): Promise<MatchHistoryRecord[]> {
  try {
    const raw = await storage.getItem(MATCH_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MatchHistoryRecord[]) : [];
  } catch {
    return [];
  }
}

export async function recordMatchHistory(
  storage: StorageLike,
  entry: Omit<MatchHistoryRecord, 'id' | 'playedAt'>,
): Promise<MatchHistoryRecord[]> {
  const existing = await loadMatchHistory(storage);
  const next: MatchHistoryRecord = {
    ...entry,
    id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    playedAt: Date.now(),
  };
  const updated = [next, ...existing].slice(0, 30);
  await storage.setItem(MATCH_HISTORY_KEY, JSON.stringify(updated));
  return updated;
}

export function summarizeMatchHistory(records: MatchHistoryRecord[]): StudentDossierSummary {
  if (records.length === 0) {
    return {
      totalMatches: 0,
      wins: 0,
      winRatePct: 0,
      doubleCrowns: 0,
      bestScore: 0,
      favoriteCategory: null,
    };
  }

  let wins = 0;
  let doubleCrowns = 0;
  let bestScore = 0;
  const catCounts = new Map<CategoryId, number>();

  for (const r of records) {
    if (r.outcome === 'double_crown') {
      doubleCrowns += 1;
      wins += 1;
    } else if (r.outcome === 'rarity_crown' || r.outcome === 'last_clover') {
      wins += 1;
    }
    if (r.points > bestScore) bestScore = r.points;
    for (const c of r.categories) {
      catCounts.set(c, (catCounts.get(c) ?? 0) + 1);
    }
  }

  let favoriteCategory: CategoryId | null = null;
  let topCount = 0;
  for (const [cat, count] of catCounts.entries()) {
    if (count > topCount) {
      topCount = count;
      favoriteCategory = cat;
    }
  }

  return {
    totalMatches: records.length,
    wins,
    winRatePct: Math.round((wins / records.length) * 100),
    doubleCrowns,
    bestScore,
    favoriteCategory,
  };
}
