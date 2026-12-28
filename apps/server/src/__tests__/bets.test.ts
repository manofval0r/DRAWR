import { describe, expect, it } from 'vitest';
import { STARTING_CHIPS, DAILY_CHIPS, balanceOf, placeBet, refundStale, settleMatch } from '../bets';
import { fakeD1 } from './fake-d1';

const DAY = 86_400_000;
const NOW = Date.parse('2026-12-28T12:00:00Z');
const open = () => fakeD1('0008_chips.sql').db;
const bet = (db: D1Database, playerId: string, targetId: string, stake: number, matchId = 'm1') =>
  placeBet(db, { matchId, roomCode: 'K7M2', playerId, targetId, stake }, NOW);
const bal = (db: D1Database, id: string) => balanceOf(db, id, NOW);

describe('chips', () => {
  it('grants once, then tops up once per new day', async () => {
    const db = open();
    expect(await bal(db, 'a')).toBe(STARTING_CHIPS);
    expect(await bal(db, 'a')).toBe(STARTING_CHIPS);
    expect(await balanceOf(db, 'a', NOW + DAY)).toBe(STARTING_CHIPS + DAILY_CHIPS);
    expect(await balanceOf(db, 'a', NOW + DAY)).toBe(STARTING_CHIPS + DAILY_CHIPS);
    // A clock that runs backwards must not pay again.
    expect(await balanceOf(db, 'a', NOW)).toBe(STARTING_CHIPS + DAILY_CHIPS);
    expect(await balanceOf(db, 'a', NOW + DAY)).toBe(STARTING_CHIPS + DAILY_CHIPS);
  });
});

describe('placing', () => {
  it('takes the stake, once per match', async () => {
    const db = open();
    expect((await bet(db, 'a', 'x', 300)).ok).toBe(true);
    expect(await bal(db, 'a')).toBe(700);
    expect((await bet(db, 'a', 'y', 100)).ok).toBe(false);
    expect(await bal(db, 'a')).toBe(700);
  });

  it.each([0, -50, 1.5, Number.NaN, Infinity, 1001, '100'])('refuses a stake of %s', async (stake) => {
    const db = open();
    expect((await bet(db, 'a', 'x', stake as number)).ok).toBe(false);
    expect(await bal(db, 'a')).toBe(STARTING_CHIPS);
  });

  it('cannot spend the same chips twice at once', async () => {
    const db = open();
    const results = await Promise.all([bet(db, 'a', 'x', 800, 'm1'), bet(db, 'a', 'x', 800, 'm2')]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(await bal(db, 'a')).toBe(200);
  });
});

describe('settlement', () => {
  it('splits the pool between the winner’s backers, less 5%, rounding to the house', async () => {
    const db = open();
    await bet(db, 'a', 'x', 100);
    await bet(db, 'b', 'x', 200);
    await bet(db, 'c', 'y', 101);
    const results = await settleMatch(db, 'm1', 'x');
    // pool 401, 95% = 380; a gets floor(380/3)=126, b floor(760/3)=253
    expect(results).toEqual(
      expect.arrayContaining([
        { playerId: 'a', outcome: 'won', payout: 126, balance: 1026 },
        { playerId: 'b', outcome: 'won', payout: 253, balance: 1053 },
        { playerId: 'c', outcome: 'lost', payout: 0, balance: 899 },
      ]),
    );
  });

  it('pays only once, even if settled twice or concurrently', async () => {
    const db = open();
    await bet(db, 'a', 'x', 100);
    await bet(db, 'b', 'y', 100);
    await Promise.all([settleMatch(db, 'm1', 'x'), settleMatch(db, 'm1', 'x')]);
    expect(await settleMatch(db, 'm1', 'x')).toEqual([]);
    expect(await settleMatch(db, 'm1', null)).toEqual([]);
    expect(await bal(db, 'a')).toBe(1090);
    expect(await bal(db, 'b')).toBe(900);
  });

  it.each([['nobody backed the winner', 'z'], ['there is no winner', null]])('refunds everyone when %s', async (_n, winner) => {
    const db = open();
    await bet(db, 'a', 'x', 100);
    await bet(db, 'b', 'y', 250);
    const results = await settleMatch(db, 'm1', winner);
    expect(results.every((r) => r.outcome === 'refunded' && r.balance === STARTING_CHIPS)).toBe(true);
  });

  it('refunds bets stranded by a restarted room, but not the running match or fresh ones elsewhere', async () => {
    const db = open();
    await bet(db, 'a', 'x', 100, 'old');
    await bet(db, 'a', 'x', 100, 'live');
    await placeBet(db, { matchId: 'other', roomCode: 'ZZZZ', playerId: 'b', targetId: 'x', stake: 50 }, NOW);
    await refundStale(db, { roomCode: 'K7M2', keepMatchId: 'live', now: NOW });
    expect(await bal(db, 'a')).toBe(900);
    expect(await bal(db, 'b')).toBe(950);
    await refundStale(db, { now: NOW + 7 * 3_600_000 });
    expect(await balanceOf(db, 'b', NOW)).toBe(1000);
  });
});
