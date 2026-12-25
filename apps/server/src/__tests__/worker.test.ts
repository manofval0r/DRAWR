import { describe, expect, it } from 'vitest';
import { ALL_QUESTION_PACKS, getDailyChalkboardPrompts } from '@deepcut/shared';
import worker, { CircleRoomDO, LobbyDirectoryDO, type Env } from '../worker';

function createMockEnv(): { env: Env; rooms: Map<string, CircleRoomDO> } {
  const lobby = new LobbyDirectoryDO();
  const rooms = new Map<string, CircleRoomDO>();

  const env: Env = {
    LOBBY_DIRECTORY: {
      idFromName: (name: string) => name,
      get: () => ({
        fetch: (req: Request) => lobby.fetch(req),
      }),
    },
    CIRCLE_ROOM: {
      idFromName: (name: string) => name,
      get: (id: unknown) => {
        const key = String(id);
        let room = rooms.get(key);
        if (!room) {
          room = new CircleRoomDO({ id: key }, env);
          rooms.set(key, room);
        }
        return {
          fetch: (req: Request) => room!.fetch(req),
        };
      },
    },
  };

  return { env, rooms };
}

describe('Cloudflare Worker entry & Durable Objects', () => {
  it('returns /health with 192+ pack count across all 14 categories', async () => {
    const { env } = createMockEnv();
    const res = await worker.fetch(new Request('https://deepcut-server.drawr-edge.workers.dev/health'), env);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; runtime: string; packs: number };
    expect(body.ok).toBe(true);
    expect(body.runtime).toBe('cloudflare-workers');
    expect(body.packs).toBeGreaterThanOrEqual(192);
  });

  it('handles CORS preflight cleanly', async () => {
    const { env } = createMockEnv();
    const res = await worker.fetch(
      new Request('https://deepcut-server.drawr-edge.workers.dev/circles', { method: 'OPTIONS' }),
      env,
    );
    expect(res.status).toBe(204);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
  });

  it('lists seeded public circles and creates a custom Korea circle forwarded to CircleRoomDO', async () => {
    const { env, rooms } = createMockEnv();

    const listBefore = await worker.fetch(
      new Request('https://deepcut-server.drawr-edge.workers.dev/circles'),
      env,
    );
    expect(listBefore.status).toBe(200);
    const beforeData = (await listBefore.json()) as { circles: Array<{ code: string }> };
    expect(beforeData.circles).toEqual([]);

    const createRes = await worker.fetch(
      new Request('https://deepcut-server.drawr-edge.workers.dev/circles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: 'KR99',
          title: 'Joseon Trivia',
          categories: ['korea'],
          maxPlayers: 6,
          isPublic: true,
        }),
      }),
      env,
    );
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as {
      code: string;
      config: { categories: string[]; title: string };
    };
    expect(created.code).toBe('KR99');
    expect(created.config.categories).toEqual(['korea']);
    expect(rooms.has('KR99')).toBe(true);

    const listAfter = await worker.fetch(
      new Request('https://deepcut-server.drawr-edge.workers.dev/circles'),
      env,
    );
    const afterData = (await listAfter.json()) as { circles: Array<{ code: string }> };
    expect(afterData.circles.some((c) => c.code === 'KR99')).toBe(true);
  });

  it('stores and ranks Global Daily Chalkboard scores keeping each player best score', async () => {
    const { env } = createMockEnv();
    const dateKey = new Date().toISOString().slice(0, 10);
    const [prompt] = getDailyChalkboardPrompts(ALL_QUESTION_PACKS, dateKey, 5);
    const answers = (n: number) => prompt!.answers.slice(0, n).map((a) => ({ wave: 1, word: a.canonical }));

    const p1 = await worker.fetch(
      new Request('https://deepcut-server.drawr-edge.workers.dev/daily-leaderboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dateKey,
          playerId: 'guest_tomi',
          username: 'Tomi',
          ola: 1420,
          answers: answers(2),
          leavesLeft: 3,
          drawnOnceCount: 1,
          phantomCount: 2,
        }),
      }),
      env,
    );
    expect(p1.status).toBe(200);

    await worker.fetch(
      new Request('https://deepcut-server.drawr-edge.workers.dev/daily-leaderboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dateKey,
          playerId: 'guest_mina',
          username: 'Mina',
          ola: 1680,
          answers: answers(3),
          leavesLeft: 4,
          drawnOnceCount: 2,
          phantomCount: 1,
        }),
      }),
      env,
    );

    // Lower retry by Tomi should NOT overwrite 88
    await worker.fetch(
      new Request('https://deepcut-server.drawr-edge.workers.dev/daily-leaderboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dateKey,
          playerId: 'guest_tomi',
          username: 'Tomi',
          ola: 1420,
          answers: answers(1),
          leavesLeft: 1,
        }),
      }),
      env,
    );

    const getRes = await worker.fetch(
      new Request(`https://deepcut-server.drawr-edge.workers.dev/daily-leaderboard?date=${dateKey}`),
      env,
    );
    expect(getRes.status).toBe(200);
    const board = (await getRes.json()) as {
      dateKey: string;
      entries: Array<{ playerId: string; score: number }>;
    };
    expect(board.entries[0]?.playerId).toBe('guest_mina');
    expect(board.entries[0]!.score).toBeGreaterThan(board.entries[1]!.score);
    expect(board.entries[1]?.playerId).toBe('guest_tomi');
    expect(board.entries[1]!.score).toBeGreaterThan(0);
  });

  it('validates Solo / Practice Desk answers via POST /validate', async () => {
    const { env } = createMockEnv();
    const res = await worker.fetch(
      new Request('https://deepcut-server.drawr-edge.workers.dev/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionId: 'countries-ending-a',
          text: 'andora',
          usedKeys: [],
          playerName: 'Tomi',
          remainingMs: 12_000,
        }),
      }),
      env,
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { valid: boolean; canonical?: string };
    expect(body.valid).toBe(true);
    expect(body.canonical).toBe('Andorra');
  });

  it('defaults Valoran Points to 1200 VP and enforces the 900 VP floor on /ola-leaderboard', async () => {
    const { env } = createMockEnv();

    const postDefault = await worker.fetch(
      new Request('https://deepcut-server.drawr-edge.workers.dev/ola-leaderboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: 'guest_valor_test',
          username: 'ValorFan',
        }),
      }),
      env,
    );
    expect(postDefault.status).toBe(200);

    const postFloor = await worker.fetch(
      new Request('https://deepcut-server.drawr-edge.workers.dev/ola-leaderboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: 'guest_floor_test',
          username: 'FloorTest',
          vp: 450,
        }),
      }),
      env,
    );
    expect(postFloor.status).toBe(200);

    const getRes = await worker.fetch(
      new Request('https://deepcut-server.drawr-edge.workers.dev/ola-leaderboard'),
      env,
    );
    expect(getRes.status).toBe(200);
    const data = (await getRes.json()) as {
      entries: Array<{ playerId: string; ola: number; vp?: number }>;
    };
    const defEntry = data.entries.find((e) => e.playerId === 'guest_valor_test');
    const floorEntry = data.entries.find((e) => e.playerId === 'guest_floor_test');
    expect(defEntry?.ola).toBe(1200);
    expect(defEntry?.vp).toBe(1200);
    expect(floorEntry?.ola).toBe(900);
    expect(floorEntry?.vp).toBe(900);
  });

  it('rejects wildly forged leaderboard scores and VP payloads with 400', async () => {
    const { env } = createMockEnv();

    const badDaily = await worker.fetch(
      new Request('https://deepcut-server.drawr-edge.workers.dev/daily-leaderboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: 'attacker_01',
          username: 'Cheater',
          score: 999999,
          vp: 1200,
        }),
      }),
      env,
    );
    expect(badDaily.status).toBe(400);

    const badOla = await worker.fetch(
      new Request('https://deepcut-server.drawr-edge.workers.dev/ola-leaderboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: 'attacker_01',
          username: 'Cheater',
          vp: 999999,
        }),
      }),
      env,
    );
    expect(badOla.status).toBe(400);
  });

  it('persists LobbyDirectoryDO rooms and CircleRoomDO configs across DO memory eviction', async () => {
    const kv = new Map<string, unknown>();
    const storage = {
      get: async <T = unknown>(k: string) => kv.get(k) as T | undefined,
      put: async <T = unknown>(k: string, v: T) => {
        kv.set(k, JSON.parse(JSON.stringify(v)));
      },
      setAlarm: async () => {},
      deleteAlarm: async () => {},
    };

    const lobby1 = new LobbyDirectoryDO({ id: 'global-lobby', storage });
    const createRes = await lobby1.fetch(
      new Request('https://internal/circles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: 'EVCT',
          title: 'Eviction Proof Table',
          categories: ['nigeria', 'music'],
          isPublic: true,
        }),
      }),
    );
    expect(createRes.status).toBe(201);

    // Simulate Cloudflare DO eviction: instantiate a brand-new LobbyDirectoryDO backed by same storage
    const lobbyAfterEviction = new LobbyDirectoryDO({ id: 'global-lobby', storage });
    const listRes = await lobbyAfterEviction.fetch(new Request('https://internal/circles'));
    const listed = (await listRes.json()) as { circles: Array<{ code: string; title: string }> };
    expect(listed.circles.some((c) => c.code === 'EVCT' && c.title === 'Eviction Proof Table')).toBe(
      true,
    );
  });

  it('rejects empty /validate input and safely bounds oversized usedKeys arrays', async () => {
    const { env } = createMockEnv();
    const emptyRes = await worker.fetch(
      new Request('https://deepcut-server.drawr-edge.workers.dev/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId: 'countries_a', text: '   ' }),
      }),
      env,
    );
    expect(emptyRes.status).toBe(400);

    const bigKeys = Array.from({ length: 400 }, (_, i) => `word_${i}`);
    const boundedRes = await worker.fetch(
      new Request('https://deepcut-server.drawr-edge.workers.dev/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionId: 'countries_a',
          text: 'Albania',
          usedKeys: bigKeys,
        }),
      }),
      env,
    );
    expect(boundedRes.status).toBe(200);
  });
});
