export const OLA_FLOOR = 900;
export const OLA_START = 1000;
export const OLA_SOLO_CAP = 1500;
export const DRAWN_ONCE_OLA_BONUS = 6;

export type OlaRankId =
  | 'doodler'
  | 'front_row'
  | 'chalkhand'
  | 'clockmaker'
  | 'phantom'
  | 'drawn_once';

export interface OlaRankMeta {
  id: OlaRankId;
  label: string;
  minOla: number;
  accent: string;
  pinLabel: string;
}

export const OLA_RANKS: readonly OlaRankMeta[] = [
  { id: 'doodler', label: 'Doodler', minOla: 900, accent: '#d5a342', pinLabel: 'Pencil Stub' },
  { id: 'front_row', label: 'Front Row', minOla: 1100, accent: '#3d7ea6', pinLabel: 'Brass Clip' },
  { id: 'chalkhand', label: 'Chalkhand', minOla: 1300, accent: '#2f7a44', pinLabel: 'Chalk Slate' },
  { id: 'clockmaker', label: 'Clockmaker', minOla: 1550, accent: '#b97510', pinLabel: 'Watch Gear' },
  { id: 'phantom', label: 'Phantom', minOla: 1800, accent: '#793ea2', pinLabel: 'Gold Seal' },
  { id: 'drawn_once', label: 'Drawn Once', minOla: 2050, accent: '#c53a27', pinLabel: '4-Leaf Seal' },
] as const;

export function getOlaRank(ola: number): OlaRankMeta {
  const safe = Math.max(OLA_FLOOR, Math.floor(ola));
  let matched = OLA_RANKS[0]!;
  for (const rank of OLA_RANKS) {
    if (safe >= rank.minOla) {
      matched = rank;
    }
  }
  return matched;
}

export interface OlaMatchParticipant {
  playerId: string;
  currentOla: number;
  matchesPlayed: number;
  /** 1 = last standing */
  survivalRank: number;
  /** 1 = highest rarity points */
  rarityRank: number;
  drawnOnceCount: number;
}

export interface OlaDeltaResult {
  playerId: string;
  currentOla: number;
  delta: number;
  nextOla: number;
  rank: OlaRankMeta;
}

function getKFactor(currentOla: number, matchesPlayed: number): number {
  if (matchesPlayed < 10) return 40;
  if (currentOla >= 1800) return 16;
  return 24;
}

/**
 * Pairwise multiplayer Elo weighted 60% Rarity / 40% Survival,
 * clamped to the hard 900 Ola floor.
 */
export function computeMultiplayerOlaDeltas(
  participants: OlaMatchParticipant[],
): OlaDeltaResult[] {
  const n = participants.length;
  if (n < 2) {
    return participants.map((p) => ({
      playerId: p.playerId,
      currentOla: p.currentOla,
      delta: 0,
      nextOla: Math.max(OLA_FLOOR, p.currentOla),
      rank: getOlaRank(p.currentOla),
    }));
  }

  // Blended score: lower composite rank is better (60% rarity + 40% survival)
  const composite = new Map<string, number>();
  for (const p of participants) {
    composite.set(p.playerId, p.rarityRank * 0.6 + p.survivalRank * 0.4);
  }

  return participants.map((p) => {
    const k = getKFactor(p.currentOla, p.matchesPlayed);
    const myScore = composite.get(p.playerId) ?? n;
    let totalActual = 0;
    let totalExpected = 0;

    for (const opp of participants) {
      if (opp.playerId === p.playerId) continue;
      const oppScore = composite.get(opp.playerId) ?? n;
      const actual = myScore < oppScore ? 1 : myScore > oppScore ? 0 : 0.5;
      const expected = 1 / (1 + Math.pow(10, (opp.currentOla - p.currentOla) / 400));
      totalActual += actual;
      totalExpected += expected;
    }

    const avgDelta = (k / (n - 1)) * (totalActual - totalExpected);
    const bonus = p.drawnOnceCount * DRAWN_ONCE_OLA_BONUS;
    const rawNext = Math.round(p.currentOla + avgDelta + bonus);
    const nextOla = Math.max(OLA_FLOOR, rawNext);

    return {
      playerId: p.playerId,
      currentOla: p.currentOla,
      delta: nextOla - p.currentOla,
      nextOla,
      rank: getOlaRank(nextOla),
    };
  });
}
