// node keyboard-check.js <exported web dir> <outdir>: switches to the phone's keyboard and back, with a stand-in keyboard covering the bottom of the screen
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert'), { chromium } = require('playwright');
const [, , root, out] = process.argv, T = { '.js': 'text/javascript', '.html': 'text/html', '.ttf': 'font/ttf' };
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, 'index.html'); r.setHeader('content-type', T[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r); }).listen(0, async () => {
  const b = await chromium.launch(), base = `http://localhost:${srv.address().port}`; fs.mkdirSync(out, { recursive: true }); let bad = 0;
  for (const [name, w, h, kb] of [['port', 390, 844, 336], ['small', 320, 568, 253], ['android', 360, 740, 300], ['land', 844, 390, 200], ['landsmall', 667, 375, 210]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, serviceWorkers: 'block' }); await c.route((u) => u.hostname !== 'localhost', (r) => r.abort()); await c.routeWebSocket(/.*/, (ws) => ws.close());
    await c.addInitScript(() => { window.kb = 0; window.buzz = []; navigator.vibrate = (p) => { window.buzz.push(p); return true; }; const v = window.visualViewport, real = Object.getOwnPropertyDescriptor(VisualViewport.prototype, 'height').get; Object.defineProperty(v, 'height', { get: () => real.call(v) - window.kb }); window.setKb = (n) => { window.kb = n; document.getElementById('fakekb')?.remove(); if (n) { const e = document.createElement('div'); e.id = 'fakekb'; e.style.cssText = `position:fixed;left:0;right:0;bottom:0;height:${n}px;background:#4b4f58;color:#fff;z-index:99;display:grid;place-items:center;font:16px sans-serif`; e.textContent = "the phone's own keyboard"; document.body.append(e); } v.dispatchEvent(new Event('resize')); }; });
    const p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(8000);
    const vis = async (l, limit) => { const r = await l.boundingBox(); return r && r.y >= -1 && r.y + r.height <= limit + 1; };
    try {
      await p.goto(`${base}/circle/DESK?practice=1&bot=valor&cats=countries`); await p.getByRole('button', { name: /^Start with/ }).click(); const f = p.getByLabel('Your answer'); await f.waitFor(); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/${name}-1.png` });
      assert.equal(await f.getAttribute('inputmode'), 'none'); await p.getByRole('button', { name: /phone’s keyboard/ }).tap(); await p.waitForTimeout(200);
      assert.notEqual(await f.getAttribute('inputmode'), 'none', 'still blocking the phone keyboard'); assert(await f.evaluate((e) => document.activeElement === e), 'field lost focus');
      assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('deepcut.settings.v1')).defaultSystemKeyboard), true, 'choice not saved');
      await p.evaluate((n) => window.setKb(n), kb); await p.waitForTimeout(500); await f.fill('madagas'); await p.waitForTimeout(150); await p.screenshot({ path: `${out}/${name}-2.png` });
      const top = h - kb; for (const [n, l] of [['field', f], ['send', p.getByRole('button', { name: 'Send' })], ['back key', p.getByRole('button', { name: /game’s keyboard/ })], ['clock', p.getByRole('timer')], ['question', p.getByRole('heading').first()]]) if (!(await vis(l, top))) { bad++; console.log(name, n, 'not fully visible', JSON.stringify(await l.boundingBox()), 'limit', top); }
      const px = await p.getByRole('heading').first().evaluate((e) => Math.max(...[e, ...e.querySelectorAll('*')].map((x) => (x.children.length ? 0 : parseFloat(getComputedStyle(x).fontSize))))); if (px < 20) { bad++; console.log(name, 'question only', px, 'px'); }
      if (/land/.test(name)) { await f.fill('zzqx'); await p.getByRole('button', { name: 'Send' }).tap(); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/${name}-3.png` }); assert(await f.evaluate((e) => document.activeElement === e), 'a wrong answer closed the keyboard'); }
      await p.reload(); await p.getByRole('button', { name: /^Start with/ }).click(); await f.waitFor(); assert.notEqual(await f.getAttribute('inputmode'), 'none', 'choice forgotten after reload');
      await p.evaluate(() => window.setKb(0)); await p.getByRole('button', { name: /game’s keyboard/ }).tap(); await p.waitForTimeout(250); assert.equal(await f.getAttribute('inputmode'), 'none'); await p.getByRole('button', { name: 'q', exact: true }).tap(); assert.equal(await f.inputValue(), 'q');
      if (name === 'port') console.log('vibrations', JSON.stringify(await p.evaluate(() => window.buzz)));
    } catch (e) { bad++; console.log(name, 'FAIL', e.message.slice(0, 200)); }
    if (errs.length) { bad++; console.log(name, errs); } await c.close();
  }
  console.log(bad ? `${bad} problems` : 'ok'); await b.close(); srv.close();
});
