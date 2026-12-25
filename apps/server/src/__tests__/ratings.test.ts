import { describe, expect, it } from 'vitest';
import worker, { type Env } from '../worker';
import { rateMatch } from '../ratings';

function fakeDb(rows: Record<string, { ola: number; matches_played: number }>) {
  const writes: unknown[][] = [];
  const db = {
    prepare(sql: string) {
      let args: unknown[] = [];
      const s = {
        bind: (...a: unknown[]) => ((args = a), s),
        first: async () => rows[args[0] as string] ?? null,
        run: async () => (/ola_rankings/.test(sql) && writes.push(args), {}),
        all: async () => ({ results: [] }),
      };
      return s;
    },
  } as unknown as D1Database;
  return { db, writes };
}

const seat = (playerId: string, points: number, leaves: number) => ({ playerId, username: playerId, points, leaves });

describe('server-owned rating', () => {
  it('ignores any rating or record a client posts', async () => {
    const env = {} as Env;
    await worker.fetch(
      new Request('https://x/ola-leaderboard', {
        method: 'POST',
        body: JSON.stringify({ playerId: 'guest_cheat', username: 'C', ola: 4000, matchesPlayed: 900 }),
      }),
      env,
    );
    const board = (await (await worker.fetch(new Request('https://x/ola-leaderboard'), env)).json()) as {
      entries: unknown[];
    };
    expect(board.entries).toEqual([]);
  });

  it('rates people from their stored rating and match count, leaving bots out', async () => {
    const { db, writes } = fakeDb({ vet: { ola: 1300, matches_played: 40 } });
    const deltas = await rateMatch(db, {
      seats: [seat('vet', 30, 2), seat('new', 5, 0), seat('bot_valor', 99, 3)],
      inkMarks: [],
      winners: { winnerId: 'vet', survivorWinnerId: 'vet', rarityWinnerId: 'vet' },
    });
    expect(deltas.map((d) => d.playerId)).toEqual(['vet', 'new']);
    expect(deltas[0]!.currentVp).toBe(1300);
    // Placement K for the newcomer is larger than the veteran's.
    expect(Math.abs(deltas[1]!.delta)).toBeGreaterThan(Math.abs(deltas[0]!.delta));
    expect(writes).toHaveLength(2);
  });

  it('does not rate a match against bots only', async () => {
    const { db, writes } = fakeDb({});
    expect(await rateMatch(db, { seats: [seat('solo', 9, 1), seat('bot_valor', 1, 0)], inkMarks: [], winners: null })).toEqual([]);
    expect(writes).toHaveLength(0);
  });
});
