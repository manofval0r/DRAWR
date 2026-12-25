import { describe, expect, it } from 'vitest';
import { getDailyChalkboardPrompts, ALL_QUESTION_PACKS as SHARED_PACKS } from '@deepcut/shared';
import worker, { type Env } from '../worker';

const today = new Date().toISOString().slice(0, 10);
const post = (path: string, body: object, env: Partial<Env> = {}) =>
  worker.fetch(new Request(`https://x${path}`, { method: 'POST', body: JSON.stringify(body) }), env as Env);
// The deck exactly as the client builds it.
const deck = getDailyChalkboardPrompts(SHARED_PACKS, today, 5);

describe('unauthenticated writes', () => {
  it('POST /validate never writes the global draw ledger', async () => {
    const sql: string[] = [];
    const db = {
      prepare(q: string) {
        sql.push(q);
        const s = { bind: () => s, first: async () => null, run: async () => ({}), all: async () => ({ results: [] }) };
        return s;
      },
    } as unknown as D1Database;
    const res = await post('/validate', { questionId: 'countries-ending-a', text: 'Andorra' }, { DEEPCUT_DB: db });
    expect(((await res.json()) as { valid: boolean }).valid).toBe(true);
    expect(sql.filter((q) => /INSERT|UPDATE/i.test(q))).toEqual([]);
  });

  it('computes the daily score from the answers, not from the posted number', async () => {
    const word = deck[0]!.answers[0]!.canonical;
    const res = await post('/daily-leaderboard', {
      dateKey: today,
      playerId: 'guest_forger',
      username: 'F',
      score: 600,
      drawnOnceCount: 50,
      answers: [{ wave: 1, word }, { wave: 1, word }, { wave: 1, word: 'qqqq nonsense' }],
    });
    const body = (await res.json()) as { entries: Array<{ playerId: string; score: number; drawnOnceCount: number }> };
    const mine = body.entries.find((e) => e.playerId === 'guest_forger')!;
    expect(mine.score).toBeGreaterThan(0);
    expect(mine.score).toBeLessThanOrEqual(30);
    expect(mine.drawnOnceCount).toBeLessThanOrEqual(1);
  });

  it('refuses a daily post with no answers or for a long-past date', async () => {
    expect((await post('/daily-leaderboard', { dateKey: today, playerId: 'guest_x', score: 500 })).status).toBe(400);
    expect((await post('/daily-leaderboard', { dateKey: '2020-01-01', playerId: 'guest_x', answers: [] })).status).toBe(400);
  });

  it.each(['/daily-leaderboard', '/ola-leaderboard'])('%s: another device cannot write over a claimed player', async (path) => {
    const base = { dateKey: today, playerId: `guest_owner${path.length}`, username: 'Owner', answers: [] };
    expect((await post(path, { ...base, writeKey: 'owner-secret-0123456789' })).status).toBe(200);
    expect((await post(path, { ...base, username: 'Thief', writeKey: 'thief-secret-0123456789' })).status).toBe(403);
    expect((await post(path, { ...base, username: 'Thief' })).status).toBe(403);
  });
});
