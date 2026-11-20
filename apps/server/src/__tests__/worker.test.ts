import { describe, expect, it } from 'vitest';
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
  it('returns /health with pack count including Korea', async () => {
    const { env } = createMockEnv();
    const res = await worker.fetch(new Request('https://drawr-server.drawr-edge.workers.dev/health'), env);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; runtime: string; packs: number };
    expect(body.ok).toBe(true);
    expect(body.runtime).toBe('cloudflare-workers');
    expect(body.packs).toBeGreaterThanOrEqual(23);
  });

  it('handles CORS preflight cleanly', async () => {
    const { env } = createMockEnv();
    const res = await worker.fetch(
      new Request('https://drawr-server.drawr-edge.workers.dev/circles', { method: 'OPTIONS' }),
      env,
    );
    expect(res.status).toBe(204);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
  });

  it('lists seeded public circles and creates a custom Korea circle forwarded to CircleRoomDO', async () => {
    const { env, rooms } = createMockEnv();

    const listBefore = await worker.fetch(
      new Request('https://drawr-server.drawr-edge.workers.dev/circles'),
      env,
    );
    expect(listBefore.status).toBe(200);
    const beforeData = (await listBefore.json()) as { circles: Array<{ code: string }> };
    expect(beforeData.circles.some((c) => c.code === 'S3O1')).toBe(true);

    const createRes = await worker.fetch(
      new Request('https://drawr-server.drawr-edge.workers.dev/circles', {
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
      new Request('https://drawr-server.drawr-edge.workers.dev/circles'),
      env,
    );
    const afterData = (await listAfter.json()) as { circles: Array<{ code: string }> };
    expect(afterData.circles.some((c) => c.code === 'KR99')).toBe(true);
  });
});
