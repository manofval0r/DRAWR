import type { ServerMessage } from '@deepcut/shared';

/** Spectator bets as this device knows them. The server holds the chips and settles; see docs/specs/spectator-bets.md. */
export interface Bets {
  open: boolean; pool: number; byTarget: Record<string, number>; bettors: number;
  balance: number | null; mine: { targetId: string; stake: number } | null;
  /** A bet is on its way to the server. */ sending: boolean;
  refused: string | null;
  settled: { outcome: 'won' | 'lost' | 'refunded'; payout: number; balance: number } | null;
}
export const NO_BETS: Bets = { open: false, pool: 0, byTarget: {}, bettors: 0, balance: null, mine: null, sending: false, refused: null, settled: null };

export function onBetMessage(b: Bets, m: ServerMessage): Bets {
  switch (m.type) {
    case 'bet_pool': return { ...b, open: m.open, pool: m.pool, byTarget: m.byTarget, bettors: m.bettors };
    case 'chips': return { ...b, balance: m.balance, mine: m.bet, sending: false, refused: null };
    case 'bet_rejected': return { ...b, sending: false, refused: m.reason };
    case 'bet_settled': return { ...b, balance: m.balance, mine: null, sending: false, settled: { outcome: m.outcome, payout: m.payout, balance: m.balance } };
    default: return b;
  }
}

/** Up to three round stakes you can afford, then everything you have. */
export function stakes(balance: number): number[] {
  return balance < 1 ? [] : [...[25, 100, 250].filter((n) => n < balance), balance];
}

/** What a bet pays if its player is the last one standing and nobody else bets. The house keeps 5%; the server does the real sum. */
export function wouldPay(b: Pick<Bets, 'pool' | 'byTarget'>, targetId: string, stake: number, placed = false): number {
  const add = placed ? 0 : stake, backed = (b.byTarget[targetId] ?? 0) + add;
  return backed ? Math.floor((Math.floor(((b.pool + add) * 95) / 100) * stake) / backed) : 0;
}
