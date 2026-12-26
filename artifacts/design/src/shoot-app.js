// node shoot-app.js <exported web dir> <outdir> [filter]: the real app at every size, all outside network blocked
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const [, , root, out, filt = ''] = process.argv, T = { '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.ttf': 'font/ttf', '.json': 'application/json' };
const D = { desk: [1440, 900], port: [390, 844], small: [320, 568], land: [844, 390], se: [667, 375] };
const by = (p, n) => p.getByRole('button', { name: n }).first();
const play = async (p) => { await by(p, /^Start with|^Start$/).click(); };
const mine = async (p) => { for (let i = 0; i < 80; i++) { if (await p.getByLabel('Your answer').count()) return; await p.waitForTimeout(200); } };
const S = {
  home: ['/'], room: ['/', async (p) => by(p, 'Start a room').click()], options: ['/', async (p) => { await by(p, 'Start a room').click(); await by(p, 'Options').click(); }], join: ['/', async (p) => by(p, 'Join with a code').click()],
  menu: ['/', async (p) => by(p, 'Menu').click()], settings: ['/settings'], settings2: ['/settings', async (p) => { await p.getByRole('switch', { name: 'Reduce motion' }).scrollIntoViewIfNeeded(); }], foe: ['/', async (p) => { await by(p, 'Play solo').click(); await by(p, 'Choose your opponent').click(); }], leave: ['/circle/DESK?practice=1&bot=valor&cats=countries', async (p) => { await play(p); await mine(p); await by(p, 'Leave').click(); }], players: ['/circle/DESK?practice=1&bot=valor&cats=countries', async (p) => by(p, 'Players').click()], score: ['/', async (p) => by(p, 'How to play').click()],
  lobby: ['/circle/DESK?practice=1&bot=valor&cats=countries,animals'], lobby10: ['/circle/DESK?practice=1&bot=valor&cats=countries,animals', async (p) => { for (let i = 0; i < 8; i++) { const b = by(p, 'Add a bot'); if (!(await b.count()) || await b.isDisabled()) break; await b.click(); } }],
  duel: ['/circle/DESK?practice=1&bot=valor&cats=countries', async (p) => { await play(p); await mine(p); await p.waitForTimeout(700); }],
  duel10: ['/circle/DESK?practice=1&bot=valor&cats=countries', async (p) => { for (let i = 0; i < 8; i++) { const b = by(p, 'Add a bot'); if (!(await b.count()) || await b.isDisabled()) break; await b.click(); } await play(p); await p.waitForTimeout(9000); }],
  solo: ['/solo?cats=animals', async (p) => { await by(p, 'Start the run').click(); await mine(p); await p.waitForTimeout(500); }],
  wrong: ['/solo?cats=animals', async (p) => { await by(p, 'Start the run').click(); await mine(p); await p.getByLabel('Your answer').fill('zzqqx'); await by(p, 'Send').click(); await p.waitForTimeout(700); }],
  late: ['/solo?cats=countries', async (p) => { await by(p, 'Start the run').click(); await mine(p); for (let i = 0; i < 300; i++) { const n = await p.evaluate(() => [...document.querySelectorAll('div')].some((e) => e.children.length === 0 && /^[1-3]$/.test(e.textContent) && parseFloat(getComputedStyle(e).fontSize) > 100)); if (n) break; await p.waitForTimeout(150); } }],
  daily: ['/solo?mode=daily'], categories: ['/categories'], profile: ['/profile'], progress: ['/progress'], ledger: ['/ledger'], daily2: ['/daily-leaderboard'], pack: ['/create-pack'], packfull: ['/create-pack', async (p) => { await p.locator('textarea').fill('Jollof rice, Suya, Egusi, Akara, Moi moi, Puff puff, Fufu, Kilishi, Ofada'); }],
  record: ['/profile', async (p) => { await p.evaluate((h) => localStorage.setItem('deepcut.match_history.v1', JSON.stringify(h)), ['Brazil', 'Peru', 'Laos', 'Bhutan', 'Eritrea'].map((topWord, i) => ({ id: String(i), playedAt: i + 1, mode: 'circle', categories: ['countries'], points: 12 + i, olaDelta: 6, outcome: 'completed', topWord }))); await p.reload(); await p.waitForTimeout(900); }], gate: ['/c/WYR4K'], offline: ['/circle/WYR4K'],
};
const audit = () => { const bad = []; if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('PAGE WIDER'); for (const e of document.querySelectorAll('[role=button],[role=checkbox],button,input')) { const r = e.getBoundingClientRect(); if (r.width < 2 || r.bottom < 0 || r.top > innerHeight) continue; const n = (e.getAttribute('aria-label') || e.textContent || '').slice(0, 24); if (r.left < -1 || r.right > innerWidth + 1) bad.push('OUT ' + n); if (r.height < 47.5 || (r.width < 47.5 && !/^.$|Delete|Switch/.test(n))) bad.push(`SMALL ${n} ${Math.round(r.width)}x${Math.round(r.height)}`); } return [...new Set(bad)].slice(0, 6); };
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, 'index.html'); r.setHeader('content-type', T[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r); }).listen(0, async () => {
  const b = await chromium.launch(), jobs = [], port = srv.address().port; fs.mkdirSync(out, { recursive: true });
  for (const d in D) for (const s in S) if (`${d}-${s}`.match(filt)) jobs.push([d, s]);
  await Promise.all([0, 1, 2, 3, 4, 5].map(async () => { while (jobs.length) {
    const [d, s] = jobs.shift(), [w, h] = D[d], c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: d !== 'desk', isMobile: d !== 'desk', serviceWorkers: 'block' });
    await c.route((u) => u.hostname !== 'localhost', (r) => r.abort()); await c.routeWebSocket(/.*/, (ws) => ws.close());
    const p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 160))); p.setDefaultTimeout(8000);
    try { await p.goto(`http://localhost:${port}${S[s][0]}`); await p.waitForTimeout(1100); await S[s][1]?.(p); await p.waitForTimeout(600); } catch (e) { errs.push('STEP ' + e.message.slice(0, 160)); }
    const bad = await p.evaluate(audit); if (errs.length || bad.length) console.log(`${d}-${s}`, errs.join(' | '), bad.join(' | ')); await p.screenshot({ path: `${out}/${d}-${s}.png` }); await c.close();
  } }));
  await b.close(); srv.close(); console.log('done');
});
