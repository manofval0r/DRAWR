// node play.js: plays the demo end to end through real clicks and keys, on portrait and desktop
const { chromium } = require('playwright'), path = require('path'), assert = require('assert');
(async () => {
  const b = await chromium.launch();
  const go = async (w, h, dev) => {
    const p = await b.newPage({ viewport: { width: w, height: h } }), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + path.resolve(__dirname, '../demo.html')); await p.selectOption('#d-dev', dev);
    await p.click('[data-a=solo]'); await p.click('[data-c=music]'); await p.click('[data-a=go]');
    const phase = () => p.evaluate(() => [demo.G.phase, demo.G.turn, demo.G.players[0].pts, demo.G.players[0].lives]);
    if (dev === 'desk') { await p.keyboard.type('zebra'); await p.keyboard.press('Enter'); assert.match(await p.textContent('.say'), /list/); await p.fill('#ans', 'dik dik'); await p.keyboard.press('Enter'); }
    else { for (const k of 'zebra') await p.click(`[data-k=${k}]`); await p.click('[data-a=send]'); await p.click('[data-a=dispute]'); for (let i = 0; i < 5; i++) await p.click('[data-k=del]'); for (const k of 'dik-dik') await p.click(`[data-k="${k}"]`); await p.click('[data-a=send]'); }
    await p.waitForTimeout(1800); assert.equal((await phase())[2], 16);
    await p.waitForFunction(() => demo.G.phase === 'live' && demo.G.turn === 0, null, { timeout: 20000 });
    await p.evaluate(() => { demo.G.start -= 30000; }); await p.waitForTimeout(400); assert.deepEqual((await phase()).slice(0, 1), ['out']); assert.equal((await phase())[3], 2);
    await p.waitForFunction(() => demo.G.phase === 'live' && demo.G.turn === 0, null, { timeout: 20000 });
    await p.evaluate(() => { demo.G.players[1].lives = 1; demo.G.players[0].lives = 1; demo.G.start -= 30000; });
    await p.waitForFunction(() => demo.st.scr === 'over', null, { timeout: 5000 }); await p.click('[data-a=rematch]');
    await p.click('[data-a=home]'); await p.click('[data-a=room]'); await p.click('[data-a=go]'); await p.waitForFunction(() => demo.G.players.length === 4, null, { timeout: 8000 });
    await p.click('[data-a=start]'); assert.equal((await phase())[0], 'live'); assert.deepEqual(errs, []); console.log(dev, 'ok');
  };
  await Promise.all([go(1500, 1000, 'desk'), go(1000, 1000, 'port'), go(1000, 1000, 'land')]); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
