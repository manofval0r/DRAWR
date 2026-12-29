// Plays real matches against `wrangler dev` and reports latency and anything odd.
// Usage: node scripts/play/play-local.mjs [http://127.0.0.1:8799]
const BASE = process.argv[2] ?? 'http://127.0.0.1:8799';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const problems = [];
const latency = [];
const run = Math.random().toString(36).slice(2, 6);

function client(code, name) {
  const id = `play_${run}_${code}_${name}`;
  const ws = new WebSocket(`${BASE.replace('http', 'ws')}/?code=${code}`);
  const c = { id, ws, log: [], snap: null, sentAt: 0, send: (m) => ws.send(JSON.stringify(m)) };
  c.last = (type) => [...c.log].reverse().find((m) => m.type === type);
  ws.onmessage = (e) => {
    if (e.data === 'pong') return;
    const m = JSON.parse(e.data);
    c.log.push(m);
    if (m.type === 'room_state') c.snap = m.snapshot;
    if (m.type === 'error') problems.push(`${code}/${name}: error "${m.message}"`);
    if (m.type === 'answer_result' && m.playerId === id && c.sentAt) {
      latency.push({ ms: Date.now() - c.sentAt, valid: m.valid });
      c.sentAt = 0;
    }
  };
  c.ready = new Promise((ok) => (ws.onopen = () => {
    c.send({ type: 'join', create: true, playerId: id, username: name, mascot: 'owl', writeKey: `key-${id}-0123456789` });
    ok();
  }));
  return c;
}

async function createRoom(config) {
  const res = await fetch(`${BASE}/circles`, { method: 'POST', body: JSON.stringify(config) });
  return (await res.json()).code;
}

const WORDS = {
  countries: ['China', 'India', 'Canada', 'Australia', 'France', 'Japan', 'Peru', 'Chile', 'Kenya', 'Ghana', 'Egypt', 'Nigeria', 'Brazil', 'Spain', 'Italy', 'Cuba', 'Mali', 'Chad', 'Iran', 'Iraq'],
};

async function play({ label, config, bots = 0, watchers = 0, humans = 3, answerEvery, maxMs = 240_000 }) {
  const code = await createRoom({ isPublic: false, categories: ['countries'], ...config });
  const players = [];
  for (let i = 0; i < humans; i++) {
    players.push(client(code, `p${i + 1}`));
    await players[i].ready;
    await sleep(150);
  }
  const host = players[0];
  for (let i = 0; i < bots; i++) host.send({ type: 'add_bot', level: ['rookie', 'valor', 'loki'][i % 3] });
  await sleep(200);
  host.send({ type: 'start_game' });
  await sleep(500);
  const audience = [];
  for (let i = 0; i < watchers; i++) {
    audience.push(client(code, `w${i + 1}`));
    await audience[i].ready;
  }
  await sleep(300);
  for (const w of audience) {
    const target = host.snap?.seats.find((s) => s.leaves > 0)?.playerId;
    w.send({ type: 'place_bet', targetId: target, stake: 100 });
  }

  const started = Date.now();
  let word = 0;
  let lastKey = '';
  while (host.snap?.status === 'playing' && Date.now() - started < maxMs) {
    const s = host.snap;
    const open = Date.now() >= (s.turnStartedAt ?? 0);
    const key = `${s.turnId}:${s.round?.number ?? ''}`;
    if (key !== lastKey && open) {
      lastKey = key;
      const turnBased = !s.round;
      const actors = turnBased ? players.filter((p) => p.id === s.activePlayerId) : players;
      for (const p of actors) {
        // p1 always answers; others miss often enough that someone gets knocked out.
        if (answerEvery && p !== host && Math.random() > answerEvery) continue;
        p.sentAt = Date.now();
        p.send({ type: 'submit_answer', text: WORDS.countries[word++ % WORDS.countries.length] });
      }
      for (const p of players) {
        const seat = s.seats.find((x) => x.playerId === p.id);
        if (seat && seat.leaves === 0) {
          const alive = s.seats.find((x) => x.leaves > 0);
          p.send({ type: 'predict', targetId: alive?.playerId });
          p.send({ type: 'vote_category', category: 'countries' });
        }
      }
    }
    await sleep(100);
  }

  const s = host.snap;
  if (s?.status !== 'finished') problems.push(`${label}: not finished after ${maxMs / 1000}s (status ${s?.status}, turn ${s?.turnId}, round ${s?.round?.number})`);
  else if (!s.winners?.winnerId) problems.push(`${label}: finished without a winner`);
  for (const w of audience) {
    const bet = w.last('chips');
    const settled = w.last('bet_settled');
    if (bet?.bet && s?.status === 'finished' && !settled) problems.push(`${label}: bet never settled`);
    if (!bet && !w.last('bet_rejected')) problems.push(`${label}: bet got no reply`);
    if (w.last('bet_rejected')) problems.push(`${label}: bet rejected: ${w.last('bet_rejected').reason}`);
  }
  for (const p of players) if (p.sentAt && Date.now() - p.sentAt > 8_000) problems.push(`${label}: ${p.id} never heard back about an answer`);
  console.log(`${label}: ${s?.status} in ${Math.round((Date.now() - started) / 1000)}s, points ${s?.seats.map((x) => x.points).join('/')}, leaves ${s?.seats.map((x) => x.leaves).join('/')}`);
  for (const c of [...players, ...audience]) c.ws.close();
}

await Promise.all([
  play({ label: 'sequence', config: { mode: 'sequence', difficulty: 'sharp' }, watchers: 2, answerEvery: 0.25 }),
  play({ label: 'random+bots', config: { mode: 'random', difficulty: 'sharp' }, humans: 2, bots: 2, watchers: 1, answerEvery: 0.25 }),
  play({ label: 'same_prompt', config: { mode: 'same_prompt', rounds: 3 }, bots: 1, answerEvery: 0.6 }),
]);

const t0 = Date.now();
const v = await fetch(`${BASE}/validate`, { method: 'POST', body: JSON.stringify({ questionId: 'countries-ending-a', text: 'Chna' }) }).then((r) => r.json());
console.log(`/validate typo: ${Date.now() - t0}ms ${JSON.stringify({ valid: v.valid, canonical: v.canonical, reason: v.reason })}`);

const ms = latency.map((l) => l.ms).sort((a, b) => a - b);
console.log(`answers ${ms.length}, p50 ${ms[ms.length >> 1]}ms, p95 ${ms[Math.floor(ms.length * 0.95)]}ms, max ${ms.at(-1)}ms`);
console.log(`problems: ${problems.length}\n${[...new Set(problems)].slice(0, 25).join('\n')}`);
process.exit(0);
