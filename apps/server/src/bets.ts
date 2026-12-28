/** Spectator bets in free chips. Rules: docs/specs/spectator-bets.md. Only the server calls these. */
export const STARTING_CHIPS = 1_000;
export const DAILY_CHIPS = 100;
const HOUSE_PERCENT = 5;
/** No match lasts this long; an older open bet was stranded by a restart. */
const STALE_AFTER_MS = 6 * 3_600_000;

export interface BetResult {
  playerId: string;
  outcome: 'won' | 'lost' | 'refunded';
  payout: number;
  balance: number;
}

interface BetRow {
  match_id: string;
  player_id: string;
  target_id: string;
  stake: number;
}

/** Grants a newcomer their chips and adds the daily top-up, then returns the balance. */
export async function balanceOf(db: D1Database, playerId: string, now = Date.now()): Promise<number> {
  const today = new Date(now).toISOString().slice(0, 10);
  await db
    .prepare('INSERT OR IGNORE INTO chips (player_id, balance, topped_up_on) VALUES (?, ?, ?)')
    .bind(playerId, STARTING_CHIPS, today)
    .run();
  await db
    .prepare('UPDATE chips SET balance = balance + ?, topped_up_on = ? WHERE player_id = ? AND topped_up_on < ?')
    .bind(DAILY_CHIPS, today, playerId, today)
    .run();
  const row = await db.prepare('SELECT balance FROM chips WHERE player_id = ?').bind(playerId).first<{ balance: number }>();
  return row?.balance ?? 0;
}

export async function placeBet(
  db: D1Database,
  bet: { matchId: string; roomCode: string; playerId: string; targetId: string; stake: number },
  now = Date.now(),
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!Number.isSafeInteger(bet.stake) || bet.stake < 1) return { ok: false, reason: 'Bet a whole number of chips.' };
  const balance = await balanceOf(db, bet.playerId, now);
  if (bet.stake > balance) return { ok: false, reason: 'Not enough chips.' };
  try {
    // One transaction: a second bet breaks the primary key and an overdraft breaks the CHECK, undoing both.
    await db.batch([
      db
        .prepare('INSERT INTO bets (match_id, player_id, room_code, target_id, stake, placed_at) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(bet.matchId, bet.playerId, bet.roomCode, bet.targetId, bet.stake, now),
      db.prepare('UPDATE chips SET balance = balance - ? WHERE player_id = ?').bind(bet.stake, bet.playerId),
    ]);
  } catch {
    return { ok: false, reason: 'You already have a bet on this match.' };
  }
  return { ok: true };
}

/** Closes every open bet in `rows`; each write is conditional on the bet still being open, so repeats pay nothing. */
async function close(db: D1Database, rows: Array<BetRow & Pick<BetResult, 'outcome' | 'payout'>>): Promise<BetResult[]> {
  if (rows.length === 0) return [];
  await db.batch(
    rows.flatMap((r) => [
      db
        .prepare(
          `UPDATE chips SET balance = balance + ? WHERE player_id = ?
           AND EXISTS (SELECT 1 FROM bets WHERE match_id = ? AND player_id = ? AND status = 'open')`,
        )
        .bind(r.payout, r.player_id, r.match_id, r.player_id),
      db
        .prepare("UPDATE bets SET status = ?, payout = ? WHERE match_id = ? AND player_id = ? AND status = 'open'")
        .bind(r.outcome, r.payout, r.match_id, r.player_id),
    ]),
  );
  return Promise.all(
    rows.map(async (r) => ({
      playerId: r.player_id,
      outcome: r.outcome,
      payout: r.payout,
      balance: (await db.prepare('SELECT balance FROM chips WHERE player_id = ?').bind(r.player_id).first<{ balance: number }>())!.balance,
    })),
  );
}

/** Parimutuel. A null winner (abandoned), or one nobody backed, refunds every stake. */
export async function settleMatch(db: D1Database, matchId: string, winnerId: string | null): Promise<BetResult[]> {
  const rows =
    (
      await db
        .prepare("SELECT match_id, player_id, target_id, stake FROM bets WHERE match_id = ? AND status = 'open'")
        .bind(matchId)
        .all!<BetRow>()
    ).results ?? [];
  const pool = rows.reduce((sum, r) => sum + r.stake, 0);
  const backed = rows.reduce((sum, r) => sum + (r.target_id === winnerId ? r.stake : 0), 0);
  const shared = Math.floor((pool * (100 - HOUSE_PERCENT)) / 100);
  return close(
    db,
    rows.map((r) => {
      if (backed === 0) return { ...r, outcome: 'refunded' as const, payout: r.stake };
      if (r.target_id !== winnerId) return { ...r, outcome: 'lost' as const, payout: 0 };
      return { ...r, outcome: 'won' as const, payout: Math.floor((shared * r.stake) / backed) };
    }),
  );
}

/** Returns stakes left open by a room that lost its match, or by any bet too old to still be running. */
export async function refundStale(
  db: D1Database,
  { roomCode = '', keepMatchId = '', now = Date.now() }: { roomCode?: string; keepMatchId?: string; now?: number },
): Promise<void> {
  const { results = [] } = await db
    .prepare(
      `SELECT match_id, player_id, target_id, stake FROM bets
       WHERE status = 'open' AND ((room_code = ? AND match_id != ?) OR placed_at < ?)`,
    )
    .bind(roomCode, keepMatchId, now - STALE_AFTER_MS)
    .all!<BetRow>();
  await close(db, results.map((r) => ({ ...r, outcome: 'refunded' as const, payout: r.stake })));
}
