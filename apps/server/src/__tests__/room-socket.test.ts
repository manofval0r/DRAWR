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
    const join = { type: 'join', create: true, playerId: 'guest_victim', username: 'V', mascot: 'owl' };

    const owner = await connect(room);
    await owner.say({ ...join, writeKey: 'owner-secret-0123456789' });
    expect(owner.sent.map((m) => m.type)).toContain('room_state'); // the bet pool follows it

    const otherRoom = new CircleRoomDO({ id: 'ZZZZ' }, env);
    const thief = await connect(otherRoom);
    await thief.say({ ...join, writeKey: 'thief-secret-0123456789' });
    expect(thief.sent.map((m) => m.type)).toEqual(['error']);
  });
});

describe('live typing', () => {
  it('relays only the active player, capped and rate limited', async () => {
    const room = new CircleRoomDO({ id: 'TYPE' }, env);
    const a = await connect(room);
    await a.say({ type: 'join', create: true, playerId: 'guest_typist_a', username: 'A', mascot: 'owl' });
    const b = await connect(room);
    await b.say({ type: 'join', create: true, playerId: 'guest_typist_b', username: 'B', mascot: 'owl' });
    await a.say({ type: 'start_game' });
    const state = [...b.sent].reverse().find((m) => m.type === 'room_state') as unknown as { snapshot: { activePlayerId: string } };
    const [active, idle] = state.snapshot.activePlayerId === 'guest_typist_a' ? [a, b] : [b, a];
    const typed = () => idle.sent.filter((m) => m.type === 'typing_update') as unknown as Array<{ text: string }>;

    await idle.say({ type: 'typing', text: 'not my turn' });
    expect(typed()).toEqual([]);
    for (let i = 0; i < 20; i++) await active.say({ type: 'typing', text: 'x'.repeat(200) });
    expect(typed()).toHaveLength(1);
    expect(typed()[0]!.text).toHaveLength(32);
    // Clearing the box is never dropped.
    await active.say({ type: 'typing', text: '' });
    expect(typed().at(-1)!.text).toBe('');
  });
});

describe('a code nobody hosts', () => {
  it('is refused until someone asks to create it', async () => {
    const room = new CircleRoomDO({ id: 'ZZQ7' }, env);
    const join = { type: 'join', playerId: 'guest_typo', username: 'T', mascot: 'owl' };
    const lost = await connect(room);
    await lost.say(join);
    await lost.say({ ...join, create: true, watch: true });
    expect(lost.sent.map((m) => m.message)).toEqual(['No room with that code.', 'No room with that code.']);

    const host = await connect(room);
    await host.say({ ...join, create: true });
    expect(host.sent[0]!.type).toBe('room_state');
    const friend = await connect(room);
    await friend.say({ ...join, playerId: 'guest_friend' });
    expect(friend.sent[0]!.type).toBe('room_state');
  });
});
