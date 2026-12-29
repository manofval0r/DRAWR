import { describe, expect, it } from 'vitest';
import {
  CachedLeaderboard,
  applyCloverReward,
  getPerkThresholds,
  resolveMatchWinners,
} from '../leaderboard';

describe('CachedLeaderboard, perks, and living clovers', () => {
  it('computes Top 40% and Top 20% thresholds cleanly from 2 to 10 players', () => {
    expect(getPerkThresholds(2)).toEqual({ bonusTimeSlots: 1, extraCloverSlots: 1, rank1StreakNeeded: 4, rank2StreakNeeded: null });
    expect(getPerkThresholds(5)).toEqual({ bonusTimeSlots: 2, extraCloverSlots: 1, rank1StreakNeeded: 5, rank2StreakNeeded: null });
    expect(getPerkThresholds(6)).toEqual({ bonusTimeSlots: 2, extraCloverSlots: 2, rank1StreakNeeded: 5, rank2StreakNeeded: 8 });
    expect(getPerkThresholds(10)).toEqual({ bonusTimeSlots: 4, extraCloverSlots: 2, rank1StreakNeeded: 5, rank2StreakNeeded: 8 });
  });

  it('maintains a cached sorted ranking updated incrementally on each answer', () => {
    const lb = new CachedLeaderboard([
      { playerId: 'alice', joinedAt: 1 },
      { playerId: 'bob', joinedAt: 2 },
      { playerId: 'kofi', joinedAt: 3 },
      { playerId: 'sam', joinedAt: 4 },
      { playerId: 'nadia', joinedAt: 5 },
      { playerId: 'bola', joinedAt: 6 },
    ]);

    lb.addPoints('bob', 3);
    lb.addPoints('alice', 30);
    lb.addPoints('kofi', 16);

    const standings = lb.getStandings();
    expect(standings.map((s) => s.playerId).slice(0, 3)).toEqual(['alice', 'kofi', 'bob']);
    // Extra time goes to the two furthest behind, not the leaders.
    expect(lb.hasBonusTime('nadia')).toBe(true);
    expect(lb.hasBonusTime('bola')).toBe(true);
    expect(lb.hasBonusTime('alice')).toBe(false);
    expect(lb.hasBonusTime('bob')).toBe(false);
  });

  it('awards an extra clover leaf after holding #1 for 5 consecutive questions', () => {
    const lb = new CachedLeaderboard([
      { playerId: 'alice', joinedAt: 1 },
      { playerId: 'bob', joinedAt: 2 },
      { playerId: 'kofi', joinedAt: 3 },
      { playerId: 'sam', joinedAt: 4 },
    ]);
    lb.addPoints('alice', 16);

    let granted: string[] = [];
    for (let q = 1; q <= 5; q++) {
      granted = lb.completeQuestionAndCheckStreaks();
    }
    expect(granted).toEqual(['alice']);
    // Streak resets after granting so they must hold it again for a 5th leaf
    expect(lb.getEntry('alice')?.rank1Streak).toBe(0);
  });

  it('grows a 3-leaf clover to 4 leaves, and regrows a 2-leaf clover back to 3', () => {
    expect(applyCloverReward(3)).toBe(4);
    expect(applyCloverReward(4)).toBe(5);
    expect(applyCloverReward(2)).toBe(3);
    expect(applyCloverReward(0)).toBe(0); // eliminated players cannot regrow leaves
  });

  it('crowns separate Survivor and Rarity winners when the rarity leader was eliminated earlier', () => {
    const winners = resolveMatchWinners([
      { playerId: 'alice', leaves: 0, points: 92 },
      { playerId: 'bob', leaves: 2, points: 14 },
      { playerId: 'kofi', leaves: 0, points: 35 },
    ]);

    expect(winners.survivorWinnerId).toBe('bob');
    expect(winners.rarityWinnerId).toBe('alice');
  });
});
