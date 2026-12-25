import { DEFAULT_STARTING_VP, computeMultiplayerVpDeltas, type PlayerSeat, type VpDeltaResult } from '@deepcut/shared';
import { isBotId, type RoomSnapshot } from './circle-room';

type RatedMatch = {
  seats: Array<Pick<PlayerSeat, 'playerId' | 'username' | 'points' | 'leaves'>>;
  inkMarks: RoomSnapshot['inkMarks'];
  winners: RoomSnapshot['winners'];
};

/** Rates a finished live match from stored ratings. Bots don't count; needs two people and a database. */
export async function rateMatch(db: D1Database | undefined, match: RatedMatch): Promise<VpDeltaResult[]> {
  const people = match.seats.filter((s) => !isBotId(s.playerId));
  if (!db || people.length < 2) return [];

  const byRarity = [...people].sort((a, b) => b.points - a.points);
  const bySurvival = [...people].sort((a, b) => b.leaves - a.leaves || b.points - a.points);
  const stored = await Promise.all(
    people.map((s) =>
      db
        .prepare('SELECT ola, matches_played FROM ola_rankings WHERE player_id = ?')
        .bind(s.playerId)
        .first<{ ola: number; matches_played: number }>(),
    ),
  );
  const drawnOnce = (username: string) =>
    match.inkMarks.filter((m) => m.tier === 'drawn_once' && m.playerName === username).length;

  const deltas = computeMultiplayerVpDeltas(
    people.map((s, i) => ({
      playerId: s.playerId,
      currentVp: stored[i]?.ola ?? DEFAULT_STARTING_VP,
      matchesPlayed: stored[i]?.matches_played ?? 0,
      rarityRank: byRarity.indexOf(s) + 1,
      survivalRank: bySurvival.indexOf(s) + 1,
      drawnOnceCount: drawnOnce(s.username),
    })),
  );

  for (const [i, s] of people.entries()) {
    const doubleCrown =
      match.winners?.survivorWinnerId === s.playerId && match.winners?.rarityWinnerId === s.playerId ? 1 : 0;
    await db
      .prepare(
        `INSERT INTO ola_rankings (player_id, username, ola, matches_played, double_crowns, drawn_once_total, updated_at)
         VALUES (?, ?, ?, 1, ?, ?, ?)
         ON CONFLICT(player_id) DO UPDATE SET
           username = excluded.username,
           ola = excluded.ola,
           matches_played = ola_rankings.matches_played + 1,
           double_crowns = ola_rankings.double_crowns + excluded.double_crowns,
           drawn_once_total = ola_rankings.drawn_once_total + excluded.drawn_once_total,
           updated_at = excluded.updated_at`,
      )
      .bind(s.playerId, s.username, deltas[i]!.nextVp, doubleCrown, drawnOnce(s.username), Date.now())
      .run();
  }
  return deltas;
}
