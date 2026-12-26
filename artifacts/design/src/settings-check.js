// node settings-check.js <exported web dir built for localhost:8787> <outdir>: settings, avatars across two devices, drawers and music. Needs the local dev server.
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert'), { chromium } = require('playwright');
const [, , root, out] = process.argv, T = { '.js': 'text/javascript', '.html': 'text/html', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg' };
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, 'index.html'); r.setHeader('content-type', T[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r); }).listen(0, async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), base = `http://localhost:${srv.address().port}`, errs = []; fs.mkdirSync(out, { recursive: true });
  const device = async (w, h, touch) => { const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' }); await c.route((u) => u.hostname !== 'localhost', (r) => r.abort()); await c.routeWebSocket((u) => u.hostname !== 'localhost', (ws) => ws.close());
    await c.addInitScript(() => { window.loops = []; const s = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { if (this.loop) window.loops.push([this.buffer.duration, this.loopStart, this.loopEnd]); return s.apply(this, a); }; });
    const p = await c.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', (e) => errs.push(e.message)); return p; };
  const btn = (p, n) => p.getByRole('button', { name: n }).first(), store = (p, k) => p.evaluate((x) => JSON.parse(localStorage.getItem(x)), k);
  const set = async (p, bird, name) => { await p.goto(base + '/settings'); await p.getByRole('radio', { name: bird }).click(); await p.getByLabel('Your name').fill(name); await p.waitForTimeout(1100); };
  try {
    const a = await device(1440, 900, false), z = await device(390, 844, true);
    await set(a, 'Toucan', 'Ada'); await set(z, 'Flamingo', 'Tobi');
    assert.deepEqual([(await store(a, 'deepcut.guest_profile.v1')).mascot, (await store(a, 'deepcut.guest_profile.v1')).username], ['toucan', 'Ada']);
    const music = a.getByRole('switch', { name: 'Music' }); await music.click(); await music.click(); await a.waitForTimeout(900);
    await a.getByRole('radiogroup', { name: 'Track' }).getByRole('button', { name: 'Fast' }).click(); await a.waitForTimeout(900); console.log('loops', JSON.stringify(await a.evaluate(() => window.loops)));
    assert((await a.evaluate(() => window.loops.length)) >= 2, 'music never started');
    await a.getByRole('switch', { name: 'Reduce motion' }).click(); await a.waitForTimeout(200); assert.equal((await store(a, 'deepcut.settings.v1')).reduceMotion, true); await a.screenshot({ path: `${out}/settings.png` });
    await a.reload(); await a.waitForTimeout(900); assert.equal(await a.getByRole('switch', { name: 'Reduce motion' }).getAttribute('aria-checked'), 'true');
    await a.goto(base); await btn(a, 'Start a room').click(); await btn(a, 'Open the room').click(); await a.waitForURL(/circle\/(?!DESK)/); const code = a.url().match(/circle\/(\w+)/)[1];
    await z.goto(`${base}/c/${code}`); await btn(z, 'Join the room').click(); await a.getByText('Tobi').first().waitFor(); await z.getByText('Ada').first().waitFor(); await a.waitForTimeout(700);
    /* a bird is told apart by its first painted shape */
    const birds = (p) => p.evaluate(() => [...document.querySelectorAll('svg')].map((s) => s.querySelector('path[stroke-width="4"]:not([stroke-dasharray])')?.getAttribute('d')?.slice(0, 9)).filter(Boolean));
    for (const p of [a, z]) { const seen = await birds(p); assert(seen.includes('M12 98C8 ') && seen.includes('M14 98C16'), 'avatars missing: ' + seen); }
    await a.screenshot({ path: `${out}/lobby-desk.png` }); await z.screenshot({ path: `${out}/lobby-phone.png` });
    await btn(z, 'Show QR code').click(); await z.waitForTimeout(500); await z.screenshot({ path: `${out}/drawer.png` });
    const t = await z.getByText('Scan to join').boundingBox(); const cdp = await z.context().newCDPSession(z), touch = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y == null ? [] : [{ x: t.x + 60, y }] }); await touch('touchStart', t.y + 10); for (let d = 20; d < 260; d += 24) { await touch('touchMove', t.y + d); await z.waitForTimeout(16); } await touch('touchEnd'); await z.waitForTimeout(600); assert.equal(await z.getByText('Scan to join').count(), 0, 'drag did not close the drawer');
    await btn(a, 'Rules').click(); await a.waitForTimeout(400); await a.screenshot({ path: `${out}/rules.png` }); await a.keyboard.press('Escape'); await a.waitForTimeout(500); assert.equal(await a.getByText('Room rules').count(), 0, 'Escape did not close the drawer');
    await btn(a, /^Start with/).click(); await a.waitForTimeout(5000); await a.screenshot({ path: `${out}/turn-desk.png` }); await z.screenshot({ path: `${out}/turn-phone.png` });
    console.log('ok', errs);
  } catch (e) { console.log('FAIL', e.message, errs); }
  await b.close(); srv.close();
});
