import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CircleRoomDO, type Env } from '../worker';

type Sent = { type: string; message?: string };
let lastServer: ReturnType<typeof fakeSocket>;

function fakeSocket() {
  const sent: Sent[] = [];
  let onMessage: (evt: { data: string }) => Promise<void>;
  return {
    sent,
    accept() {},
    close() {},
    send: (raw: string) => sent.push(JSON.parse(raw) as Sent),
    addEventListener(type: string, fn: typeof onMessage) {
      if (type === 'message') onMessage = fn;
    },
    say: (msg: object) => onMessage({ data: JSON.stringify(msg) }),
  };
}

beforeAll(() => {
  vi.stubGlobal(
    'WebSocketPair',
    class {
      0 = fakeSocket();
      1 = (lastServer = fakeSocket());
    },
  );
  const Real = Response;
  vi.stubGlobal(
    'Response',
    class extends Real {
      constructor(body?: BodyInit | null, init?: ResponseInit) {
        super(body, init?.status === 101 ? { ...init, status: 200 } : init);
      }
    },
  );
});
afterAll(() => vi.unstubAllGlobals());

const lobby = { idFromName: (n: string) => n, get: () => ({ fetch: async () => new Response('{}') }) };
const env = { LOBBY_DIRECTORY: lobby, CIRCLE_ROOM: lobby } as unknown as Env;

async function connect(room: CircleRoomDO) {
  await room.fetch(new Request('https://x/ws?code=K7M2', { headers: { Upgrade: 'websocket' } }));
  return lastServer;
}

describe('live room identity', () => {
  it('refuses to seat someone as a player claimed by another device', async () => {
    const room = new CircleRoomDO({ id: 'K7M2' }, env);
    const join = { type: 'join', playerId: 'guest_victim', username: 'V', mascot: 'owl' };

    const owner = await connect(room);
    await owner.say({ ...join, writeKey: 'owner-secret-0123456789' });
    expect(owner.sent.at(-1)?.type).toBe('room_state');

    const otherRoom = new CircleRoomDO({ id: 'ZZZZ' }, env);
    const thief = await connect(otherRoom);
    await thief.say({ ...join, writeKey: 'thief-secret-0123456789' });
    expect(thief.sent.map((m) => m.type)).toEqual(['error']);
  });
});
