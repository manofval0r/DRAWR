import { describe, expect, it } from 'vitest';
import { NO_BETS, onBetMessage, stakes, wouldPay } from '../bets';

describe('spectator bets on this device', () => {
  it('offers only stakes you can afford, always ending with everything', () => {
    expect(stakes(1000)).toEqual([25, 100, 250, 1000]);
    expect(stakes(100)).toEqual([25, 100]);
    expect(stakes(7)).toEqual([7]);
    expect(stakes(0)).toEqual([]);
  });
  it('shares the pool like the server: 5% off the top, split by stake', () => {
    const b = { pool: 300, byTarget: { ada: 100, tobi: 200 } };
    expect(wouldPay(b, 'ada', 100)).toBe(190); // 400 in the pool, 380 shared, half of Ada's 200
    expect(wouldPay(b, 'ada', 100, true)).toBe(285); // already in the pool
    expect(wouldPay({ pool: 0, byTarget: {} }, 'ada', 100)).toBe(95); // alone, you only lose the house's part
  });
  it('follows a bet from placing to settling', () => {
    let b = onBetMessage(NO_BETS, { type: 'bet_pool', open: true, pool: 50, byTarget: { ada: 50 }, bettors: 1 });
    b = onBetMessage({ ...b, sending: true }, { type: 'bet_rejected', reason: 'Not enough chips.' });
    expect(b).toMatchObject({ open: true, sending: false, refused: 'Not enough chips.' });
    b = onBetMessage({ ...b, sending: true }, { type: 'chips', balance: 900, bet: { targetId: 'ada', stake: 100 } });
    expect(b).toMatchObject({ balance: 900, mine: { stake: 100 }, sending: false, refused: null });
    b = onBetMessage(b, { type: 'bet_settled', outcome: 'won', payout: 190, balance: 1090 });
    expect(b).toMatchObject({ balance: 1090, mine: null, settled: { outcome: 'won', payout: 190 } });
  });
});
