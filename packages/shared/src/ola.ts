export const VP_FLOOR = 900;
export const DEFAULT_STARTING_VP = 1200;
export const VP_SOLO_CAP = 1500;
export const DRAWN_ONCE_VP_BONUS = 6;
export const MAX_RIVAL_VP_MULTIPLIER = 1.35;

// Backward-compatible aliases (Ola -> Valoran Points / VPs)
export const OLA_FLOOR = VP_FLOOR;
export const OLA_START = DEFAULT_STARTING_VP;
export const OLA_SOLO_CAP = VP_SOLO_CAP;
export const DRAWN_ONCE_OLA_BONUS = DRAWN_ONCE_VP_BONUS;

export type VpRankId =
  | 'doodler'
  | 'front_row'
  | 'chalkhand'
  | 'clockmaker'
  | 'phantom'
  | 'drawn_once';

export type OlaRankId = VpRankId;

export interface VpRankMeta {
  id: VpRankId;
  label: string;
  minVp: number;
  /** Backward-compatible alias for minVp */
  minOla: number;
  accent: string;
  pinLabel: string;
}

export type OlaRankMeta = VpRankMeta;

export const VP_RANKS: readonly VpRankMeta[] = [
  { id: 'doodler', label: 'Freshman', minVp: 900, minOla: 900, accent: '#d5a342', pinLabel: 'Pencil Stub' },
  { id: 'front_row', label: 'Front Row', minVp: 1200, minOla: 1200, accent: '#3d7ea6', pinLabel: 'Brass Clip' },
  { id: 'chalkhand', label: 'Honor Roll', minVp: 1450, minOla: 1450, accent: '#2f7a44', pinLabel: 'Chalk Slate' },
  { id: 'clockmaker', label: "Dean's List", minVp: 1750, minOla: 1750, accent: '#b97510', pinLabel: 'Watch Gear' },
  { id: 'phantom', label: 'Valedictorian', minVp: 2050, minOla: 2050, accent: '#793ea2', pinLabel: 'Gold Seal' },
  { id: 'drawn_once', label: 'Deskmaster', minVp: 2400, minOla: 2400, accent: '#c53a27', pinLabel: '4-Leaf Seal' },
] as const;

export const OLA_RANKS: readonly OlaRankMeta[] = VP_RANKS;

export function getVpRank(vp: number): VpRankMeta {
  const safe = Math.max(VP_FLOOR, Math.floor(vp));
  let matched = VP_RANKS[0]!;
  for (const rank of VP_RANKS) {
    if (safe >= rank.minVp) {
      matched = rank;
    }
  }
  return matched;
}

export const getOlaRank = getVpRank;

/**
 * Steeper diminishing-gain K-factor curve as Valoran Points climb:
 * fresh desks calibrate quickly, while Phantom & Drawn Once seats fight for every point.
 */
export function getVpKFactor(currentVp: number, matchesPlayed: number): number {
  if (matchesPlayed < 8 && currentVp < 1450) return 38;
  if (currentVp < 1350) return 30;
  if (currentVp < 1600) return 24;
  if (currentVp < 1850) return 18;
  if (currentVp < 2100) return 13;
  if (currentVp < 2400) return 9;
  return 6;
}

/**
 * Additional positive-gain dampener at upper tiers so climbing gets genuinely harder
 * while losses still carry full competitive weight.
 */
export function getVpGainDampener(currentVp: number): number {
  if (currentVp < 1450) return 1.0;
  if (currentVp < 1750) return 0.9;
  if (currentVp < 2050) return 0.78;
  if (currentVp < 2400) return 0.65;
  return 0.5;
}

export interface VpMatchParticipant {
  playerId: string;
  currentVp?: number;
  /** Backward-compatible alias for currentVp */
  currentOla?: number;
  matchesPlayed: number;
  /** 1 = last standing */
  survivalRank: number;
  /** 1 = highest rarity points */
  rarityRank: number;
  drawnOnceCount: number;
  /** Optional bonus multiplier (1.0..1.35) applied to positive VP gains, e.g. beating Loki */
  rivalMultiplier?: number;
}

export interface OlaMatchParticipant {
  playerId: string;
  currentOla: number;
  currentVp?: number;
  matchesPlayed: number;
  /** 1 = last standing */
  survivalRank: number;
  /** 1 = highest rarity points */
  rarityRank: number;
  drawnOnceCount: number;
  rivalMultiplier?: number;
}

export interface VpDeltaResult {
  playerId: string;
  currentVp: number;
  currentOla: number;
  delta: number;
  nextVp: number;
  nextOla: number;
  rank: VpRankMeta;
  rivalMultiplierApplied: number;
}

export type OlaDeltaResult = VpDeltaResult;

function resolveParticipantVp(p: VpMatchParticipant | OlaMatchParticipant): number {
  if (typeof p.currentVp === 'number' && Number.isFinite(p.currentVp)) {
    return p.currentVp;
  }
  if (typeof p.currentOla === 'number' && Number.isFinite(p.currentOla)) {
    return p.currentOla;
  }
  return DEFAULT_STARTING_VP;
}

/**
 * Pairwise multiplayer Valoran Points (VP) Elo weighted 60% Rarity / 40% Survival,
 * clamped to the hard 900 VP floor, with steeper diminishing gains at higher VPs
 * and optional rivalMultiplier (up to 1.35x) for beating Loki.
 */
export function computeMultiplayerVpDeltas(
  participants: Array<VpMatchParticipant | OlaMatchParticipant>,
): VpDeltaResult[] {
  const n = participants.length;
  if (n < 2) {
    return participants.map((p) => {
      const current = resolveParticipantVp(p);
      const next = Math.max(VP_FLOOR, current);
      return {
        playerId: p.playerId,
        currentVp: current,
        currentOla: current,
        delta: 0,
        nextVp: next,
        nextOla: next,
        rank: getVpRank(next),
        rivalMultiplierApplied: 1,
      };
    });
  }

  // Blended score: lower composite rank is better (60% rarity + 40% survival)
  const composite = new Map<string, number>();
  const ratings = new Map<string, number>();
  for (const p of participants) {
    composite.set(p.playerId, p.rarityRank * 0.6 + p.survivalRank * 0.4);
    ratings.set(p.playerId, resolveParticipantVp(p));
  }

  return participants.map((p) => {
    const currentVp = ratings.get(p.playerId) ?? DEFAULT_STARTING_VP;
    const k = getVpKFactor(currentVp, p.matchesPlayed);
    const myScore = composite.get(p.playerId) ?? n;
    let totalActual = 0;
    let totalExpected = 0;

    for (const opp of participants) {
      if (opp.playerId === p.playerId) continue;
      const oppScore = composite.get(opp.playerId) ?? n;
      const oppVp = ratings.get(opp.playerId) ?? DEFAULT_STARTING_VP;
      const actual = myScore < oppScore ? 1 : myScore > oppScore ? 0 : 0.5;
      const expected = 1 / (1 + Math.pow(10, (oppVp - currentVp) / 400));
      totalActual += actual;
      totalExpected += expected;
    }

    let avgDelta = (k / (n - 1)) * (totalActual - totalExpected);
    if (avgDelta > 0) {
      avgDelta *= getVpGainDampener(currentVp);
    }

    const bonus = p.drawnOnceCount * DRAWN_ONCE_VP_BONUS;
    let rawDelta = avgDelta + bonus;

    const requestedMult =
      typeof p.rivalMultiplier === 'number' && Number.isFinite(p.rivalMultiplier)
        ? Math.min(MAX_RIVAL_VP_MULTIPLIER, Math.max(1, p.rivalMultiplier))
        : 1;

    const rivalMultiplierApplied = rawDelta > 0 ? requestedMult : 1;
    if (rawDelta > 0 && rivalMultiplierApplied > 1) {
      rawDelta *= rivalMultiplierApplied;
    }

    const rawNext = Math.round(currentVp + rawDelta);
    const nextVp = Math.max(VP_FLOOR, rawNext);

    return {
      playerId: p.playerId,
      currentVp,
      currentOla: currentVp,
      delta: nextVp - currentVp,
      nextVp,
      nextOla: nextVp,
      rank: getVpRank(nextVp),
      rivalMultiplierApplied,
    };
  });
}

export const computeMultiplayerOlaDeltas = computeMultiplayerVpDeltas;
