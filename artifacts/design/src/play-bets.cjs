// node play-bets.cjs <web dir built with EXPO_PUBLIC_SERVER_HOST=localhost:8787> <outdir>: a real match against `wrangler dev --local --port 8787` (local D1 migrated).
// Three scripted players; a spectator in the browser bets on the only one who answers, and a second spectator bets against them.
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert'), { chromium } = require('playwright'), [, , root, out] = process.argv, T = { '.js': 'text/javascript', '.html': 'text/html', '.ttf': 'font/ttf' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), HOST = 'localhost:8787', WORDS = ['China', 'India', 'Canada', 'Australia', 'France', 'Japan', 'Peru', 'Chile', 'Kenya', 'Ghana', 'Egypt', 'Nigeria', 'Brazil', 'Spain', 'Italy', 'Cuba', 'Mali', 'Chad', 'Iran', 'Iraq'];
const client = async (code, name) => { const id = `bet_${Math.random().toString(36).slice(2)}_${name}`, ws = new WebSocket(`ws://${HOST}/?code=${code}`), c = { id, name, got: {}, send: (m) => ws.send(JSON.stringify(m)), ws }; ws.onmessage = (e) => { if (e.data === 'pong') return; const m = JSON.parse(e.data); c.got[m.type] = m; }; await new Promise((ok) => (ws.onopen = ok)); c.send({ type: 'join', playerId: id, username: name, mascot: 'owl', writeKey: `key-${id}-0123456789` }); await sleep(200); return c; };
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, 'index.html'); r.setHeader('content-type', T[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r); }).listen(0, async () => {
  fs.mkdirSync(out, { recursive: true }); const local = ['localhost', '127.0.0.1'], errs = [], b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.route((u) => !local.includes(u.hostname), (r) => r.abort()); await c.routeWebSocket((u) => !local.includes(u.hostname), (ws) => ws.close());
  await c.addInitScript((h) => localStorage.setItem('deepcut.settings.v1', JSON.stringify({ serverHost: h, soundEnabled: false, bgmEnabled: false })), HOST);
  const code = (await (await fetch(`http://${HOST}/circles`, { method: 'POST', body: JSON.stringify({ isPublic: false, categories: ['countries'], mode: 'sequence', difficulty: 'sharp' }) })).json()).code;
  const players = []; for (const n of ['Ada', 'Tobi', 'Mina']) players.push(await client(code, n));
  const [ada, tobi] = players, snap = () => ada.got.room_state.snapshot; ada.send({ type: 'start_game' }); await sleep(600);
  const other = await client(code, 'Zed'); other.send({ type: 'place_bet', targetId: tobi.id, stake: 200 });
  const p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(9000); await p.goto(`http://localhost:${srv.address().port}/circle/${code}?spectate=1`);
  let w = 0, key = ''; const drive = setInterval(() => { const s = snap(); if (s.status !== 'playing' || s.activePlayerId !== ada.id || s.turnId + s.prompt?.id === key) return; ada.send({ type: 'submit_answer', text: WORDS[w++ % WORDS.length] }); }, 900);
  const shot = (n) => p.screenshot({ path: `${out}/${n}.png` }), btn = (n) => p.getByRole('button', { name: n }).first();
  await btn(/^Bet on who survives/).waitFor(); await shot('1-watching'); await btn(/^Bet on who survives/).click(); await btn(/^Ada\./).click(); await p.waitForTimeout(400); await shot('2-pick');
  assert(await p.getByText('1,000 chips').count(), 'a newcomer starts with 1,000 chips'); await btn(/^Bet 100 on Ada/).click(); await p.getByText('900 chips').waitFor(); await shot('3-placed'); await btn('Close').click(); await p.waitForTimeout(400);
  assert(await btn(/^Your bet: 100 on Ada/).count()); await p.reload(); await btn(/^Your bet: 100 on Ada/).waitFor(); console.log('bet survives a reload');
  const t0 = Date.now(); while (snap().status === 'playing' && Date.now() - t0 < 300000) await sleep(300);
  clearInterval(drive); await p.waitForTimeout(2500); await shot('4-over'); const win = snap().winners?.survivorWinnerId, text = await p.getByLabel(/^Your bet/).first().getAttribute('aria-label').catch(() => 'none');
  console.log('survivor', players.find((x) => x.id === win)?.name, '|', text, '| other:', JSON.stringify(other.got.bet_settled)); assert.equal(win, ada.id); assert.match(text, /won 285 chips\. You have 1,185/); // 300 less 5%
  console.log('ok', errs); await b.close(); srv.close(); for (const x of [...players, other]) x.ws.close(); process.exit(0);
});
