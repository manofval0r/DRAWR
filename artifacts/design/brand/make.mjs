// from the repo root, apps/server/node_modules/.bin/tsx artifacts/design/brand/make.mjs: draws the app icons, splash, favicon and link preview from the app's own birds
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
import { BIRDS, INK, eyeLayers } from '../../../apps/mobile/src/far/birds.ts';
const { chromium } = createRequire(import.meta.url)('playwright'), here = import.meta.dirname, mobile = path.join(here, '../../../apps/mobile'), SUN = '#FFD43A', SKY = '#A5DAF7';
const p = ([d, f, w]) => `<path d="${d}" fill="${f}"${w ? ` stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"` : ''}/>`;
const bird = (id) => { const b = BIRDS.find((x) => x.id === id); return [...(b.under ?? []), [b.body, b.skin, 4], ...b.paint, ...eyeLayers(b, 'calm')].map(p).join(''); };
/** Bands of sky rising from the ground, as in the app. */
const bands = (cx, cy, r, step, n = 4) => Array.from({ length: n }, (_, i) => `<circle cx="${cx}" cy="${cy}" r="${r + step * (n - 1 - i)}" fill="#fff" fill-opacity=".26"/>`).join('');
/** 100 x 100 art. k scales the bird, which always runs off the bottom edge. */
const art = (id, k, x, bg, { back = true, front = true } = {}) => `${back ? `<path d="M0 0h100v100H0z" fill="${bg}"/>${bands(50, 104, 38, 17)}` : ''}${front ? `<g transform="translate(${x} ${100 - 97 * k}) scale(${k})">${bird(id)}</g>` : ''}`;
const svg = (inner, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"${extra}>${inner}</svg>`;
const b = await chromium.launch(), shot = async (file, w, h, html, clear) => { const g = await b.newPage({ viewport: { width: w, height: h } }); await g.setContent(`<style>*{margin:0}body{width:${w}px;height:${h}px;overflow:hidden}svg{display:block;width:100%;height:100%}</style>${html}`); await g.evaluate(() => document.fonts.ready); await g.screenshot({ path: file, omitBackground: Boolean(clear), ...(file.endsWith('.jpg') ? { type: 'jpeg', quality: 88 } : null) }); await g.close(); };
if (process.argv[2] === 'options') { await shot(process.argv[3], 1200, 420, `<div style="display:flex;gap:20px;padding:20px;flex-wrap:wrap">${[['kingfisher', SUN], ['toucan', SKY], ['toucan', SUN], ['eraser', SKY], ['peacock', SUN]].map(([i, c]) => `<div style="width:210px;height:210px;border-radius:48px;overflow:hidden">${svg(art(i, 0.94, 4, c))}</div>`).join('')}${[['kingfisher', SUN], ['toucan', SKY], ['toucan', SUN], ['eraser', SKY], ['peacock', SUN]].map(([i, c]) => `<div style="width:210px"><div style="width:48px;height:48px;border-radius:11px;overflow:hidden">${svg(art(i, 0.94, 4, c))}</div></div>`).join('')}</div>`); await b.close(); process.exit(); }
const MAIN = 'kingfisher', at = (k, x, base) => `<g transform="translate(${x} ${base - 97 * k}) scale(${k})">${bird(MAIN)}</g>`, full = `<path d="M0 0h100v100H0z" fill="${SUN}"/>${bands(50, 104, 38, 17)}`;
const A = path.join(mobile, 'assets'), P = path.join(mobile, 'public'), square = svg(full + at(0.88, 5.5, 101)), mask = svg(full + at(0.7, 14, 101));
await shot(path.join(A, 'icon.png'), 1024, 1024, square);
await shot(path.join(P, 'icon-512.png'), 512, 512, square); await shot(path.join(P, 'icon-192.png'), 192, 192, square); await shot(path.join(P, 'icon-maskable.png'), 512, 512, mask); await shot(path.join(P, 'apple-touch-icon.png'), 180, 180, square);
/* Android crops to the middle two thirds, so the bird sits there and its cut edge falls outside */
await shot(path.join(A, 'adaptive-icon.png'), 1024, 1024, svg(at(0.58, 20.5, 87)), true); await shot(path.join(A, 'adaptive-background.png'), 1024, 1024, svg(`<path d="M0 0h100v100H0z" fill="${SUN}"/>${bands(50, 88, 25, 12)}`));
/* splash: the same bird in a sun, on the app's sky; everything fits the circle Android 12 cuts */
await shot(path.join(A, 'splash-icon.png'), 1024, 1024, svg(`<defs><clipPath id="c"><circle cx="50" cy="50" r="31"/></clipPath></defs><circle cx="50" cy="50" r="31" fill="${SUN}"/><g clip-path="url(#c)">${bands(50, 84, 24, 11)}${at(0.56, 21, 83)}</g><circle cx="50" cy="50" r="31" fill="none" stroke="${INK}" stroke-width="2.4"/>`), true);
const fav = svg(`<defs><clipPath id="r"><rect width="100" height="100" rx="24"/></clipPath></defs><g clip-path="url(#r)"><path d="M0 0h100v100H0z" fill="${SUN}"/>${at(0.94, 3, 102)}</g>`);
fs.writeFileSync(path.join(P, 'favicon.svg'), fav); await shot(path.join(A, 'favicon.png'), 96, 96, fav, true);
/* link preview, 1200 x 630: two rivals, one question, the rarer answer higher */
const font = (n) => `@font-face{font-family:${n};src:url(data:font/ttf;base64,${fs.readFileSync(path.join(A, `fonts/${n}.ttf`)).toString('base64')})}`, one = (id, flip) => `<svg viewBox="-1 -6 102 102" style="width:360px;height:360px;${flip ? 'transform:scaleX(-1)' : ''}">${bird(id)}</svg>`;
await shot(path.join(P, 'og.jpg'), 1200, 630, `<style>${font('Anybody130')}${font('Anybody100')}${font('Instrument700')}body{background:${SUN};color:${INK};position:relative}.a{position:absolute}.t{left:0;right:0;text-align:center}</style>
<div class="a" style="inset:0">${`<svg viewBox="0 0 1200 630" preserveAspectRatio="none">${bands(600, 640, 330, 120, 5)}<ellipse cx="600" cy="640" rx="440" ry="330" fill="#fff" fill-opacity=".75"/></svg>`}</div>
<div class="a t" style="top:58px;font:128px/1 Anybody130">Waywarrd</div><div class="a t" style="top:206px;font:34px/1.2 Instrument700">The word game where rare answers win</div>
<div class="a t" style="top:318px;font:54px/1.12 Anybody100">Animals that<br>end in K?</div>
<div class="a" style="left:28px;bottom:14px">${one(MAIN)}</div><div class="a" style="right:28px;bottom:14px">${one('eraser', true)}</div>
<div class="a" style="left:404px;top:480px;background:#fff;border:4px solid ${INK};border-radius:22px;padding:6px 18px;font:30px Instrument700">Shark +1</div><div class="a" style="right:392px;top:480px;background:#FF8FD0;border:4px solid ${INK};border-radius:22px;padding:6px 18px;font:30px Instrument700">Dik-dik +16</div>
<div class="a" style="left:0;right:0;bottom:0;height:18px;background:#fff;border-top:5px solid ${INK}"></div>`);
await b.close();
