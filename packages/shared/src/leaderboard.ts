export interface PerkThresholds {
  bonusTimeSlots: number;
  extraCloverSlots: number;
  rank1StreakNeeded: number;
  rank2StreakNeeded: number | null;
}

export const STARTING_CLOVER_LEAVES = 3;
export const MAX_CLOVER_LEAVES = 5;

export function getPerkThresholds(totalPlayers: number): PerkThresholds {
  const n = Math.max(2, Math.min(10, Math.floor(totalPlayers)));
  const bonusTimeSlots = Math.max(1, Math.floor(n * 0.4));
  const extraCloverSlots = n >= 6 ? 2 : 1;
  const rank1StreakNeeded = n <= 3 ? 4 : 5;
  const rank2StreakNeeded = extraCloverSlots >= 2 ? 8 : null;

  return {
    bonusTimeSlots,
    extraCloverSlots,
    rank1StreakNeeded,
    rank2StreakNeeded,
  };
}

export interface LeaderboardEntry {
  playerId: string;
  joinedAt: number;
  points: number;
  rank: number;
  rank1Streak: number;
  rank2Streak: number;
}

export class CachedLeaderboard {
  private entries = new Map<string, LeaderboardEntry>();
  private sortedCache: LeaderboardEntry[] = [];
  private dirty = true;
  private out = new Set<string>();

  constructor(initialPlayers: Array<{ playerId: string; joinedAt: number }>) {
    for (const p of initialPlayers) {
      this.entries.set(p.playerId, {
        playerId: p.playerId,
        joinedAt: p.joinedAt,
        points: 0,
        rank: 1,
        rank1Streak: 0,
        rank2Streak: 0,
      });
    }
    this.recompute();
  }

  addPlayer(playerId: string, joinedAt: number): void {
    if (this.entries.has(playerId)) return;
    this.entries.set(playerId, {
      playerId,
      joinedAt,
      points: 0,
      rank: this.entries.size + 1,
      rank1Streak: 0,
      rank2Streak: 0,
    });
    this.dirty = true;
  }

  addPoints(playerId: string, delta: number): LeaderboardEntry[] {
    const entry = this.entries.get(playerId);
    if (!entry) return this.getStandings();
    entry.points += delta;
    this.dirty = true;
    return this.getStandings();
  }

  getEntry(playerId: string): LeaderboardEntry | undefined {
    if (this.dirty) this.recompute();
    return this.entries.get(playerId);
  }

  getStandings(): LeaderboardEntry[] {
    if (this.dirty) this.recompute();
    return this.sortedCache;
  }

  /** A knocked-out player keeps their points but no longer holds perk places. */
  retire(playerId: string): void {
    this.out.add(playerId);
  }

  private contenders(): LeaderboardEntry[] {
    return this.getStandings().filter((e) => !this.out.has(e.playerId));
  }

  /** Extra seconds help whoever is behind, once there is something to be behind. */
  hasBonusTime(playerId: string): boolean {
    const standings = this.contenders();
    const { bonusTimeSlots } = getPerkThresholds(standings.length);
    const entry = this.entries.get(playerId);
    const place = entry ? standings.indexOf(entry) : -1;
    return Boolean(entry && place >= standings.length - bonusTimeSlots && entry.points < (standings[0]?.points ?? 0));
  }

  /**
   * Called when a question expires. Updates consecutive rank streaks for
   * Top 20% seats and returns playerIds who earned an extra clover leaf.
   */
  completeQuestionAndCheckStreaks(): string[] {
    const standings = this.contenders();
    const thresholds = getPerkThresholds(standings.length);
    const rewarded: string[] = [];

    const first = standings[0];
    const second = standings[1];

    for (const entry of standings) {
      if (first && entry.playerId === first.playerId && entry.points > 0) {
        entry.rank1Streak += 1;
        entry.rank2Streak = 0;
        if (entry.rank1Streak >= thresholds.rank1StreakNeeded) {
          rewarded.push(entry.playerId);
          entry.rank1Streak = 0;
        }
      } else if (
        second &&
        thresholds.rank2StreakNeeded !== null &&
        entry.playerId === second.playerId &&
        entry.points > 0
      ) {
        entry.rank2Streak += 1;
        entry.rank1Streak = 0;
        if (entry.rank2Streak >= thresholds.rank2StreakNeeded) {
          rewarded.push(entry.playerId);
          entry.rank2Streak = 0;
        }
      } else {
        entry.rank1Streak = 0;
        entry.rank2Streak = 0;
      }
    }

    return rewarded;
  }

  private recompute(): void {
    this.sortedCache = Array.from(this.entries.values()).sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      return a.joinedAt - b.joinedAt;
    });
    this.sortedCache.forEach((entry, index) => {
      entry.rank = index + 1;
    });
    this.dirty = false;
  }
}

/**
 * Adds a leaf to an active player's living clover (3 -> 4 -> 5, or 2 -> 3).
 * Eliminated players (0 leaves) stay at 0.
 */
export function applyCloverReward(currentLeaves: number): number {
  if (currentLeaves <= 0) return 0;
  return Math.min(MAX_CLOVER_LEAVES, currentLeaves + 1);
}

export interface MatchOutcomePlayer {
  playerId: string;
  leaves: number;
  points: number;
}

export interface MatchWinners {
  /** The match winner: most points (ties by leaves). `survivorWinnerId` is an award. */
  winnerId: string | null;
  survivorWinnerId: string | null;
  rarityWinnerId: string | null;
}

export function resolveMatchWinners(players: MatchOutcomePlayer[]): MatchWinners {
  const alive = players.filter((p) => p.leaves > 0);
  const survivorWinnerId =
    alive.length === 1
      ? (alive[0]?.playerId ?? null)
      : alive.sort((a, b) => b.leaves - a.leaves || b.points - a.points)[0]?.playerId ?? null;

  const byRarity = [...players].sort((a, b) => b.points - a.points || b.leaves - a.leaves);
  const rarityWinnerId = byRarity[0]?.playerId ?? null;

  return { winnerId: rarityWinnerId, survivorWinnerId, rarityWinnerId };
}
