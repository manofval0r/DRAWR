import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CircleRoomDO, type Env } from '../worker';
import { fakeD1 } from './fake-d1';

type Msg = { type: string; [key: string]: any };

function fakeSocket() {
  const sent: Msg[] = [];
  let onMessage: (evt: { data: string }) => Promise<void>;
  let onClose: () => void;
  return {
    sent,
    accept() {},
    close() {},
    send: (raw: string) => sent.push(JSON.parse(raw) as Msg),
    addEventListener(type: string, fn: any) {
      if (type === 'message') onMessage = fn;
      if (type === 'close') onClose = fn;
    },
    say: (msg: object) => onMessage({ data: JSON.stringify(msg) }),
    drop: () => onClose(),
    last: (type: string) => [...sent].reverse().find((m) => m.type === type),
  };
}
type Socket = ReturnType<typeof fakeSocket>;

let server: Socket;
beforeAll(() => {
  vi.stubGlobal('WebSocketPair', class { 0 = fakeSocket(); 1 = (server = fakeSocket()); });
  const Real = Response;
  vi.stubGlobal('Response', class extends Real {
    constructor(body?: BodyInit | null, init?: ResponseInit) {
      super(body, init?.status === 101 ? { ...init, status: 200 } : init);
    }
  });
});
afterAll(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
beforeEach(() => vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-12-28T12:00:00Z') }));

/** Four players in a running match, plus helpers. `code` keeps each test's claimed ids apart. */
async function table(code: string) {
  const { db, sql } = fakeD1('0001_init.sql', '0004_ola_leaderboard.sql', '0006_player_keys.sql', '0008_chips.sql');
  const lobby = { idFromName: (n: string) => n, get: () => ({ fetch: async () => new Response('{}') }) };
  const room = new CircleRoomDO({ id: code }, { DEEPCUT_DB: db, LOBBY_DIRECTORY: lobby, CIRCLE_ROOM: lobby } as unknown as Env);
  const connect = async (id: string, writeKey: string | null = `key-of-${id}-0123456789`) => {
    await room.fetch(new Request(`https://x/ws?code=${code}`, { headers: { Upgrade: 'websocket' } }));
    const sock = server;
    await sock.say({ type: 'join', create: true, playerId: id, username: id, mascot: 'owl', ...(writeKey && { writeKey }) });
    return sock;
  };
  const players = new Map<string, Socket>();
  for (const n of [1, 2, 3, 4]) players.set(`${code}_p${n}`, await connect(`${code}_p${n}`));
  await players.get(`${code}_p1`)!.say({ type: 'start_game' });
  const snapshot = () => players.get(`${code}_p1`)!.last('room_state')!.snapshot as any;
  const living = () => snapshot().seats.filter((s: any) => s.leaves > 0).map((s: any) => s.playerId as string);
  const timeout = async () => {
    vi.setSystemTime(snapshot().graceEndsAt + 1_000);
    await room.alarm();
  };
  const playUntil = async (alive: number) => {
    for (let i = 0; i < 200 && living().length > alive; i++) await timeout();
  };
  const balance = (id: string) => (sql.prepare('SELECT balance FROM chips WHERE player_id = ?').get(id) as any)?.balance;
  return { room, db, sql, connect, players, snapshot, living, timeout, playUntil, balance };
}

describe('betting in a live room', () => {
  it('refuses anyone still playing, anyone without a key, and bad targets', async () => {
    const t = await table('AAAA');
    const [first] = [...t.players.values()];
    await first!.say({ type: 'place_bet', targetId: 'AAAA_p2', stake: 100 });
    expect(first!.last('bet_rejected')!.reason).toMatch(/still playing/i);

    const watcher = await t.connect('AAAA_watch');
    expect(watcher.last('bet_pool')).toMatchObject({ open: true, pool: 0 });
    await watcher.say({ type: 'place_bet', targetId: 'AAAA_watch', stake: 100 });
    await watcher.say({ type: 'place_bet', targetId: 'nobody', stake: 100 });
    expect(watcher.sent.filter((m) => m.type === 'bet_rejected')).toHaveLength(2);

    const anonymous = await t.connect('AAAA_anon', null);
    await anonymous.say({ type: 'place_bet', targetId: 'AAAA_p1', stake: 100 });
    expect(anonymous.last('bet_rejected')).toBeTruthy();
    expect(t.balance('AAAA_anon')).toBeUndefined();
  });

  it('takes a bet, shows the pool to everyone, and settles once with the survivor', async () => {
    const t = await table('BBBB');
    const watcher = await t.connect('BBBB_watch');
    const rival = await t.connect('BBBB_rival');
    await watcher.say({ type: 'place_bet', targetId: 'BBBB_p1', stake: 100 });
    await rival.say({ type: 'place_bet', targetId: 'BBBB_p2', stake: 100 });
    expect(watcher.last('chips')).toMatchObject({ balance: 900, bet: { targetId: 'BBBB_p1', stake: 100 } });
    expect(t.players.get('BBBB_p3')!.last('bet_pool')).toMatchObject({ pool: 200, bettors: 2, byTarget: { BBBB_p1: 100, BBBB_p2: 100 } });

    await t.playUntil(1);
    const winner = t.snapshot().winners.survivorWinnerId;
    const results = [watcher.last('bet_settled')!, rival.last('bet_settled')!];
    if (winner === 'BBBB_p1' || winner === 'BBBB_p2') {
      expect(results.map((r) => r.outcome).sort()).toEqual(['lost', 'won']);
      expect(t.balance('BBBB_watch') + t.balance('BBBB_rival')).toBe(900 + 900 + 190);
    } else {
      expect(results.map((r) => r.outcome)).toEqual(['refunded', 'refunded']);
      expect(t.balance('BBBB_watch')).toBe(1000);
    }
    const after = t.balance('BBBB_watch');
    await t.room.alarm(); // a stray alarm must not settle again
    expect(t.balance('BBBB_watch')).toBe(after);
    expect(watcher.sent.filter((m) => m.type === 'bet_settled')).toHaveLength(1);
  });

  it('closes betting when two players remain, and lets a knocked-out player bet before that', async () => {
    const t = await table('CCCC');
    await t.playUntil(3);
    const out = t.snapshot().seats.find((s: any) => s.leaves === 0).playerId;
    await t.players.get(out)!.say({ type: 'place_bet', targetId: t.living()[0], stake: 50 });
    expect(t.balance(out)).toBe(950);

    await t.playUntil(2);
    expect(t.players.get(out)!.last('bet_pool')!.open).toBe(false);
    const late = await t.connect('CCCC_late');
    await late.say({ type: 'place_bet', targetId: t.living()[0], stake: 50 });
    expect(late.last('bet_rejected')!.reason).toMatch(/closed/i);
  });

  it('refunds when every human has gone by the end', async () => {
    const t = await table('DDDD');
    const watcher = await t.connect('DDDD_watch');
    await watcher.say({ type: 'place_bet', targetId: 'DDDD_p1', stake: 100 });
    const graceAt = () => t.sql.prepare('SELECT status FROM bets').get() as any;
    for (const sock of [...t.players.values(), watcher]) sock.drop();
    for (let i = 0; i < 100 && graceAt().status === 'open'; i++) {
      vi.setSystemTime(Date.now() + 120_000);
      await t.room.alarm();
    }
    expect(graceAt().status).toBe('refunded');
    expect(t.balance('DDDD_watch')).toBe(1000);
  });
});
