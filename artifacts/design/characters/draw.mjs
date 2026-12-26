// node draw.mjs: writes directions.html, three ways to draw the players. A layer is [path, fill, stroke width (0 = no line)].
import { writeFileSync } from 'node:fs';
import { BIRDS } from '../../../apps/mobile/src/far/birds.ts';
const INK = '#1B1730', W = '#FFFFFF';
export const o = (x, y, r, ry = r) => `M${x - r} ${y}a${r} ${ry} 0 1 0 ${2 * r} 0a${r} ${ry} 0 1 0 ${-2 * r} 0z`;
const eye = (x, y, r, dx = 0.22) => [[o(x, y, r), W, 3], [o(x + r * dx, y, r * 0.56), INK, 0], [o(x + r * (dx + 0.2), y - r * 0.24, r * 0.18), W, 0]];

/* A. The Flock lives in the app: apps/mobile/src/far/birds.ts. Moods here match Head in art.tsx. */
const mood = (b, m) => b.eyes.flatMap(([x, y, r], n) => m === 'out' ? [[`M${x - 5} ${y - 5}l10 10M${x + 5} ${y - 5}l-10 10`, 'none', 4]]
  : m === 'happy' ? [[o(x, y, r), W, 3], [`M${x - r * 0.6} ${y + 2}q${r * 0.6} ${-r} ${r * 1.2} 0`, 'none', 4]]
  : [[o(x, y, r), W, 3], [o(x + r * 0.22, y, r * (m === 'worried' ? 0.36 : 0.56)), INK, 0], [o(x + r * 0.42, y - r * 0.24, r * 0.17), W, 0],
    ...(m === 'worried' ? (n ? [] : [[`M${x - r - 1} ${y - r * 1.05}l${r * 1.7} ${-r * 0.55}`, 'none', 4]]) : b.look === 'fierce' ? [[`M${x - r - 1} ${y - r * 1.15}L${x + r + 1} ${y - r * 0.35}`, 'none', 5]] : b.look === 'sleepy' ? [[`M${x - r} ${y - 1}A${r} ${r} 0 0 1 ${x + r} ${y - 1}z`, b.skin, 3]] : [])]);
const bird = (b, m = 'calm') => [...(b.under ?? []), [b.body, b.skin, 4], ...b.paint, ...mood(b, m)].map(([d, f, w]) => [d, m === 'out' && f !== 'none' && f !== INK && f !== W ? '#D5DAE6' : f, w]);
const birds = Object.fromEntries(BIRDS.map((b) => [b.name, bird(b)]));

/* B. Cut Shapes: faces built from half circles and squares, no outlines. */
const q = (x, y, w, h, r) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`;
const cut = {
  Moon: [[o(48, 52, 40), W, 0], ['M48 12a40 40 0 0 1 0 80z', '#CBD6EA', 0], ['M28 50a10 10 0 0 1 20 0z', INK, 0], ['M58 50a10 10 0 0 1 20 0z', INK, 0], ['M46 46v24h12z', '#FF8163', 0], ['M36 78h26a13 8 0 0 1-26 0z', INK, 0]],
  Brick: [[q(10, 14, 76, 82, 10), '#FF8163', 0], ['M48 14h28a10 10 0 0 1 10 10v72H48z', '#E2543A', 0], [o(30, 42, 11), W, 0], [o(66, 42, 11), W, 0], [o(33, 42, 6), INK, 0], [o(69, 42, 6), INK, 0], [q(26, 66, 44, 14, 3), W, 0], ['M37 66v14M48 66v14M59 66v14', 'none', 3], ['M10 26h76v-2a10 10 0 0 0-10-10H20a10 10 0 0 0-10 10z', '#FFD43A', 0]],
  Hill: [['M4 96a44 72 0 0 1 88 0z', '#7BE0B0', 0], ['M48 24a44 72 0 0 1 44 72H48z', '#3DB883', 0], ['M26 58a11 11 0 0 1 22 0z', W, 0], ['M50 58a11 11 0 0 1 22 0z', W, 0], [o(39, 54, 4), INK, 0], [o(63, 54, 4), INK, 0], ['M34 74q14 14 28 0z', INK, 0], ['M48 24c-12-2-14-12-12-20 10 2 14 10 12 20zM48 24c2-10 10-14 18-12 0 8-8 14-18 12z', '#FFD43A', 0]],
  Cat: [['M10 96V8l22 20h32L86 8v88z', '#5B8CFF', 0], ['M48 28h16L86 8v88H48z', '#3463DB', 0], [o(32, 50, 9, 12), '#FFD43A', 0], [o(66, 50, 9, 12), '#FFD43A', 0], [o(34, 50, 3, 10), INK, 0], [o(68, 50, 3, 10), INK, 0], ['M42 66h14l-7 8z', '#FF8FD0', 0]],
  Petal: [[[0, 60, 120, 180, 240, 300].map((a) => o(48 + 26 * Math.cos(a * Math.PI / 180), 50 + 26 * Math.sin(a * Math.PI / 180), 19)).join(''), '#FF8FD0', 0], [o(48, 50, 25), '#FFD43A', 0], [o(40, 46, 5), INK, 0], [o(57, 46, 5), INK, 0], ['M36 56h26a13 11 0 0 1-26 0z', '#C8321A', 0]],
};

/* C. The Expedition: people dressed for somewhere far away. */
const face = (skin, y = 50) => [[`M26 ${y}a22 24 0 0 1 44 0v6a22 22 0 0 1-44 0z`, skin, 4], ...eye(40, y, 6, 0.2), ...eye(58, y, 6, 0.2), [`M41 ${y + 14}q8 7 15 0`, 'none', 3.5]];
const coat = (c) => ['M8 98C8 82 22 76 48 76S88 82 88 98z', c, 4];
const crew = {
  Astronaut: [coat(W), [q(12, 8, 72, 72, 32), W, 4], [q(22, 24, 52, 46, 20), '#8B5A3C', 4], ...eye(38, 46, 6, 0.2), ...eye(58, 46, 6, 0.2), ['M40 58q8 7 16 0', 'none', 3.5], ['M28 34q8-8 20-8', 'none', 4], [q(5, 38, 10, 20, 4), '#FF8163', 4], [q(81, 38, 10, 20, 4), '#FF8163', 4]],
  Aviator: [coat('#C48F6A'), ['M18 44C18 20 30 10 48 10s30 10 30 34v24c0 6-6 8-10 4V48H28v24c-4 4-10 2-10-4z', '#A25B33', 4], ...face('#F2B98F', 54), [q(20, 24, 26, 18, 9), '#A5DAF7', 4], [q(50, 24, 26, 18, 9), '#A5DAF7', 4], ['M22 78q26 14 52 0l-4 14q-22 8-44 0z', W, 4]],
  Diver: [coat('#FFD43A'), [o(48, 44, 36), '#FFB13A', 4], [o(48, 44, 24), '#5A3825', 4], ...eye(39, 42, 6, 0.2), ...eye(58, 42, 6, 0.2), ['M41 55q8 6 15 0', 'none', 3.5], ['M14 78h68', 'none', 8], [o(48, 7, 5), '#FFD43A', 4]],
  Climber: [coat('#5B8CFF'), ...face('#F6D2B3', 56), ['M20 42C20 20 32 14 48 14s28 6 28 28z', '#FF8163', 4], [q(16, 36, 64, 13, 6), W, 4], [o(48, 11, 8), W, 4]],
  Sailor: [coat('#4FD1D9'), ...face('#6B4028', 52), ['M26 58c0 26 12 32 22 32s22-6 22-32c-6 8-12 6-22 6s-16 2-22-6z', '#FF8163', 4], ['M39 69q9 5 18 0', 'none', 3.5], [q(18, 16, 60, 20, 8), W, 4], ['M24 36q24-8 48 0', 'none', 4]],
};
export const svg = (layers, size, flip) => `<svg width="${size}" height="${size}" viewBox="-1 -6 102 102" style="${flip ? 'transform:scaleX(-1);' : ''}overflow:hidden">${layers.map(([d, f, w = 0]) => `<path d="${d}" fill="${f}" ${w ? `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"` : ''}/>`).join('')}</svg>`;
const row = (t, why, set, more = '') => { const all = Object.entries(set), [a, b] = all; return `<section><h2>${t}</h2><p>${why}</p><div class="r sky">${all.map(([n, l]) => `<figure>${svg(l, 100)}<figcaption>${n}</figcaption></figure>`).join('')}</div><div class="r"><div class="duel">${svg(a[1], 170)}<b>12 : 9</b>${svg(b[1], 170, true)}</div><div class="small">${all.map(([, l]) => svg(l, 52)).join('')}<br>${all.map(([, l]) => svg(l, 28)).join('')}</div></div>${more}</section>`; };
writeFileSync(new URL('directions.html', import.meta.url), `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Wayward characters, three directions</title><style>body{margin:0;padding:24px;background:#fff;color:${INK};font:16px/1.4 system-ui,sans-serif;max-width:1240px;margin:auto}h1,h2{margin:0}section{margin-top:28px}p{margin:4px 0 12px}.r{display:flex;flex-wrap:wrap;gap:14px;align-items:flex-end}.sky{background:#A5DAF7;border-radius:20px;padding:18px 18px 0;border-bottom:3px solid ${INK}}figure{margin:0;text-align:center}figure svg{display:block}figcaption{position:relative;top:26px;height:0;font-size:14px}.r+.r{margin-top:40px}.duel{background:#FFD43A;border-radius:20px;padding:18px 24px 0;display:flex;align-items:flex-end;gap:28px;border-bottom:3px solid ${INK}}.duel b{font-size:34px;padding-bottom:40px}.small svg{margin:4px}</style><h1>Wayward characters: three directions</h1>${row('A. The Flock', 'Birds in profile. Rivals face each other, and every beak and crest makes a different outline.', birds, `<div class="r sky" style="margin-top:20px">${[1, 5, 8].flatMap((i) => ['calm', 'happy', 'worried', 'out'].map((m) => svg(bird(BIRDS[i], m), 88))).join('')}</div>`)}${row('B. Cut Shapes', 'Faces cut from circles and blocks, with no outlines.', cut)}${row('C. The Expedition', 'People dressed for somewhere far away.', crew)}</html>`);
