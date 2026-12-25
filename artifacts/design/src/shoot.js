// node shoot.js <outdir> [filter]: every viewport and edge case, plus an overlap/overflow/target-size audit
const { chromium } = require('playwright'), path = require('path'), out = process.argv[2], filt = process.argv[3] || '';
const D = { desk: [1440, 900], port: [390, 844], land: [844, 390], se: [667, 375] };
const S = ['home', 'pick', 'lobby', 'turn', 'wait', 'reveal', 'once', 'over'];
const audit = () => {
  const a = document.querySelector('#app'), A = a.getBoundingClientRect(), bad = [];
  const vis = e => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1; }, n = e => (e.id || e.className || e.tagName) + ':' + (e.textContent || '').trim().slice(0, 18);
  const inPane = e => e.closest('.pane') && !e.closest('.foot');
  const els = [...a.querySelectorAll('.b,.ic,.life,.in,.k,.hill .big1,.hill p,.sum,.lane,.mk,#sun,.who,.now,.say')].filter(e => vis(e) && !inPane(e) && !e.closest('.sheet'));
  for (const e of els) { const r = e.getBoundingClientRect(); if (r.left < A.left - 1 || r.right > A.right + 1 || r.top < A.top - 1 || r.bottom > A.bottom + 1) bad.push('OUT ' + n(e)); }
  for (const e of a.querySelectorAll('.big1,.b,.tile span,.sum')) if (e.scrollWidth > e.clientWidth + 2 && vis(e) && getComputedStyle(e).display !== 'inline') bad.push('CLIP ' + n(e));
  for (const e of a.querySelectorAll('button,input')) { const w = e.offsetWidth, h = e.offsetHeight; if (h < 48 || (w < 48 && !e.classList.contains('k'))) bad.push(`SMALL ${n(e)} ${w}x${h}`); if (e.classList.contains('k') && w < 30) bad.push('KEY ' + w); }
  for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) { const p = els[i], q = els[j]; if (p.contains(q) || q.contains(p)) continue; const r = p.getBoundingClientRect(), s = q.getBoundingClientRect(), x = Math.min(r.right, s.right) - Math.max(r.left, s.left), y = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top); if (x > 3 && y > 3) bad.push(`OVER ${n(p)} x ${n(q)}`); }
  return bad;
};
(async () => {
  const b = await chromium.launch(); let fails = 0;
  const cases = []; for (const d in D) { for (const s of S) cases.push([d, s, 4, 0, 0]); for (const s of ['lobby', 'turn', 'wait', 'over']) cases.push([d, s, 10, 1, 0]); for (const s of ['home', 'pick', 'turn']) cases.push([d, s, 4, 0, 1]); cases.push([d, 'turn', 2, 1, 1]); cases.push([d, 'wait', 10, 0, 0], [d, 'late', 4, 0, 0], [d, 'join', 4, 0, 0], [d, 'taken', 4, 0, 0], [d, 'wrong', 4, 0, 0], [d, 'help', 4, 0, 0], [d, 'qr', 4, 0, 0]); }
  const run = async ([d, s, n, long, big]) => {
    const name = `${d}-${s}-${n}${long ? '-long' : ''}${big ? '-big' : ''}`; if (!name.includes(filt)) return;
    const p = await b.newPage({ viewport: { width: Math.max(D[d][0], 900), height: D[d][1] } }); p.on('pageerror', e => { fails++; console.log(name, 'ERR', e.message); });
    await p.goto('file://' + path.resolve(__dirname, '../demo.html'));
    await p.addStyleTag({ content: '#bar{display:none!important}#stage{left:0!important;top:0!important;transform:none!important;border-radius:0!important;box-shadow:none!important}' });
    await p.evaluate(([d, s, n, long, big]) => { demo.st.dev = d; demo.st.n = n; demo.st.long = !!long; demo.st.big = !!big; demo.size(); document.querySelector('#stage').dataset.scale = 1; demo.jump({ late: 'turn', wrong: 'turn', help: 'turn', qr: 'lobby', join: 'home', taken: 'turn' }[s] || s);
      if (s === 'late') demo.G.start -= 11500; if (s === 'wrong') demo.submit('Zebra'); if (['help', 'qr', 'join', 'taken'].includes(s)) { demo.G.sheet = s; demo.render(); } }, [d, s, n, long, big]);
    await p.waitForTimeout({ reveal: 2300, once: 3600 }[s] || 900);
    const bad = await p.evaluate(audit); if (bad.length) { fails += bad.length; console.log(name, [...new Set(bad)].slice(0, 8).join(' | ')); }
    await p.screenshot({ path: `${out}/${name}.png`, clip: { x: 0, y: 0, width: D[d][0], height: D[d][1] } }); await p.close();
  };
  await Promise.all([0, 1, 2, 3, 4, 5].map(async () => { while (cases.length) await run(cases.shift()); }));
  await b.close(); console.log(fails, 'problems');
})();
