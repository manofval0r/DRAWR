import type { RarityTier } from '@deepcut/shared';
import { F, TIERS, TIER_ORDER, type Font } from './tokens';
import WIDTHS from './widths.json';

export interface Insets { top: number; right: number; bottom: number; left: number }
export type Kind = 'short' | 'wide' | 'tall';
export type Box = [x0: number, y0: number, x1: number, y1: number];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Height first: a phone on its side is short even in a wide browser window. */
export const kindOf = (w: number, h: number): Kind => (h <= 430 && w > h ? 'short' : w >= 900 ? 'wide' : 'tall');

/** Exact text width from the font's own advance table, so nothing has to be measured on screen. */
export function textWidth(text: string, font: Font, size: number): number {
  const table = (WIDTHS as Record<string, number[]>)[font]!;
  let units = 0;
  for (const ch of text) units += table[ch.charCodeAt(0) - 32] ?? (ch.charCodeAt(0) > 0x2e80 ? 1000 : 700);
  return (units * size) / 1000;
}

export function clip(text: string, font: Font, size: number, max: number): string {
  if (textWidth(text, font, size) <= max) return text;
  let s = text;
  while (s.length > 1 && textWidth(`${s}…`, font, size) > max) s = s.slice(0, -1);
  return `${s.trimEnd()}…`;
}

function wrap(words: string[], font: Font, size: number, max: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (line && textWidth(next, font, size) > max) { lines.push(line); line = w; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export interface Fitted { font: Font; size: number; lineHeight: number; lines: string[]; width: number; height: number }

/** The widest cut that fits: short questions go wide, long ones go narrow, words break only as a last resort. */
export function fitText(text: string, width: number, maxH: number, hi: number, maxLines = 6): Fitted {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const done = (font: Font, size: number, lines: string[]): Fitted => {
    const lineHeight = Math.round(size * 1.08);
    return { font, size, lineHeight, lines, width: Math.max(0, ...lines.map((l) => textWidth(l, font, size))), height: lines.length * lineHeight };
  };
  for (const [top, min, fonts] of [[hi, 22, [F.wide, F.reg, F.slim]], [30, 16, [F.thin]]] as Array<[number, number, Font[]]>) {
    for (let size = Math.min(hi, top); size >= min; size -= 2) for (const font of fonts) {
      if (words.some((w) => textWidth(w, font, size) > width)) continue;
      const lines = wrap(words, font, size, width);
      if (lines.length > maxLines || lines.length * Math.round(size * 1.08) > maxH) continue;
      let lo = width * 0.45, up = width; // balance the lines
      for (let i = 0; i < 7 && lines.length > 1; i++) {
        const mid = (lo + up) / 2, l = wrap(words, font, size, mid);
        if (l.length === lines.length && l.every((x) => textWidth(x, font, size) <= width)) up = mid; else lo = mid;
      }
      return done(font, size, lines.length > 1 ? wrap(words, font, size, up) : lines);
    }
  }
  const parts = words.flatMap((w) => {
    const out: string[] = []; let s = '';
    for (const ch of w) { if (textWidth(s + ch, F.thin, 16) > width) { out.push(s); s = ch; } else s += ch; }
    return [...out, s];
  });
  const keep = Math.max(1, Math.min(maxLines, Math.floor(maxH / 17))), all = wrap(parts, F.thin, 16, width);
  return done(F.thin, 16, all.length > keep ? [...all.slice(0, keep - 1), clip(`${all[keep - 1]}…`, F.thin, 16, width)] : all);
}

export interface SkyInput {
  W: number; H: number; insets: Insets; fs: number; side: boolean; panel: number; dock: number;
  title: string; max: number; share: number; before: number; after: number; crowd: number; crowdSlots: number; crowdRows?: number; sun: boolean; headroom?: number;
  /** You on the left, your rival on the right. */
  duel?: boolean;
}

export type Sky = ReturnType<typeof computeSky>;

/** Everything is laid out from the bottom up: dock, horizon, players, question, sun, then five bands share the rest. */
export function computeSky(p: SkyInput) {
  const kind = kindOf(p.W, p.H), FW = p.W - p.panel, il = p.insets.left, ir = p.side ? 0 : p.insets.right;
  const oy = p.H - p.dock, ox = il + (FW - il - ir) / 2, topB = p.insets.top + (kind === 'wide' ? 66 : 52) + (p.headroom ?? 0), sky = Math.max(60, oy - topB);
  const usable = FW - il - ir - 16, slot = p.crowdSlots ? Math.min(usable / p.crowdSlots, kind === 'wide' ? 150 : 108) : 0;
  const head = p.crowd ? Math.min(kind === 'wide' ? 140 : kind === 'short' ? 46 : 66, slot - 3, sky * 0.26) : 0;
  const tiny = kind === 'tall' && sky < 330;
  const dial = p.sun ? Math.round(kind === 'wide' ? Math.min(150, sky * 0.22) : kind === 'short' ? 54 : tiny ? 58 : 92) : 0, track = dial ? dial + 10 : 0;
  /* the two rivals: a row under the question when tall, a column each side otherwise */
  const hero = !p.duel ? 0 : Math.round(kind === 'wide' ? Math.min(190, sky * 0.3) : kind === 'short' ? 62 : tiny ? 50 : Math.min(74, FW * 0.19)), wing = !p.duel ? 0 : kind === 'wide' ? Math.max(230, FW * 0.19) : kind === 'short' ? 128 : 0, row = p.duel && kind === 'tall' ? hero + (tiny ? 8 : Math.max(38, 108 - hero)) : 0;
  const hw = Math.min(FW - il - ir - 32 - wing * 2, kind === 'wide' ? 860 : kind === 'short' ? 640 : 600);
  const rest = p.before + p.after + (row || (head ? (head + 24) * (p.crowdRows ?? 1) - 14 : 6));
  const fit = fitText(p.title, hw, Math.max(22, Math.min(sky - track - rest, sky * p.share - rest - (p.duel ? 0 : track * 0.5))), Math.min(p.max, kind === 'short' ? 44 : kind === 'tall' ? 76 : 180), kind === 'short' ? 4 : 6);
  const hh = Math.min(fit.height + rest, sky - track), ry0 = Math.min(hh + (kind === 'wide' ? 34 : 16), Math.max(hh, sky - track - 10)), rx0 = Math.max(hw * 0.5 + 30, FW * (kind === 'wide' ? 0.36 : 0.56));
  const step = Math.max(6, (sky - ry0 - track + (kind === 'wide' ? 40 : 16)) / 5), stepx = Math.max(step * 1.35, FW * 0.07);
  const wide = Math.max(fit.width, p.before ? hw : 0); // art above the question counts as part of it
  return { kind, slack: p.headroom ? 0 : 14, W: p.W, H: p.H, FW, il, ir, ox, oy, topB, slot, head, track, dial, hero, wing, row, sunR: dial / 2, fit, hw, hh, rx0, ry0, step, stepx, sun: p.sun, fs: p.fs,
    hill: [ox - hw / 2, oy - hh - 3, ox + hw / 2, oy] as Box, text: { x0: ox - wide / 2, x1: ox + wide / 2, y: oy - hh } };
}

export const lane = (s: Sky, i: number) => ({ rx: s.rx0 + s.track * 0.9 + (i + 0.5) * s.stepx, ry: s.ry0 + s.track + (i + 0.5) * s.step });

/** The clock sits still above the question, so the number is always in the same place. */
export const dialAt = (s: Sky): [number, number] => [s.ox, Math.max(s.topB + s.dial / 2, s.oy - s.hh - s.dial / 2 - 6)];

/** Where each rival stands: [left edge, top edge] of the character. */
export const heroAt = (s: Sky, mine: boolean): [number, number] => [mine ? s.il + (s.kind === 'wide' ? 34 : 10) : s.FW - s.ir - (s.kind === 'wide' ? 34 : 10) - s.hero, s.oy - s.hero * 0.94];

const hit = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
export interface SkyMark { id: string; tier: RarityTier; word: string; /** Whose answer: their character sits beside it. */ i?: number }
export interface Placed { word: string; i?: number; id: string; tier: RarityTier; label: string; x: number; y: number; w: number; h: number; mark: number; px: number }

/** Gives every answer a free, labelled spot in its band. What does not fit is counted in `more`, never dropped silently. */
export function placeMarks(s: Sky, marks: SkyMark[], ladder = true, extra: Box[] = []): { guides: Placed[]; marks: Placed[]; more: number } {
  const lo = s.il + 6, hi = s.FW - s.ir - 6, small = s.step < 25, wide = s.kind === 'wide', boxes: Box[] = [s.hill, ...extra];
  const guides: Placed[] = [], out: Placed[] = [];
  let more = 0;
  /* a narrow phone has no room for the arcs: newest first, in two columns that leave the middle to the clock */
  if (s.kind === 'tall' && s.dial && s.W < 360) {
    const rows = Math.max(0, Math.floor((s.oy - s.hh - s.topB) / 23)), slots = rows * 2, fits = marks.length <= slots ? marks.length : Math.max(0, slots - 1); // the last slot is for "+N more"
    [...marks].reverse().slice(0, fits).forEach((m, n) => {
      const label = clip(m.word, F.bold, 13, 76), w = 16 + 6 + textWidth(label, F.bold, 13);
      out.push({ word: m.word, id: m.id, tier: m.tier, label, x: n % 2 ? hi - w - 8 : lo + 5, y: s.topB + Math.floor(n / 2) * 23, w, h: 22, mark: 16, px: 13 });
    });
    return { guides, marks: out, more: marks.length - fits };
  }
  if (s.dial) { const [x, y] = dialAt(s), o = s.dial * 0.62; boxes.push([x - o, y - o, x + o, y + o]); }
  if (s.hero && s.wing) { const w = s.wing + 6, h = s.hero * 1.95; boxes.push([0, s.oy - h, s.il + w, s.oy], [s.FW - s.ir - w, s.kind === 'wide' ? 0 : s.oy - h, s.FW, s.oy]); }
  if (ladder && s.step >= 14) TIER_ORDER.forEach((tier, i) => {
    const { rx, ry } = lane(s, i), px = s.dial ? (wide ? 22 : small ? 14 : 16) : wide ? 17 : 13, mk = px + 3, label = `${TIERS[tier].label} +${TIERS[tier].pts}`, w = mk + 7 + textWidth(label, F.bold, px);
    const x = Math.max(wide ? lo + 18 : lo, s.ox - rx * 0.97), u = (x + w / 2 - s.ox) / rx;
    if (Math.abs(u) >= 1) return;
    const y = s.oy - ry * Math.sqrt(1 - u * u), b: Box = [x, y - 10, x + w + 4, y + 10];
    if (y > s.oy - 14 || b[1] < s.topB - 14 || boxes.some((o) => hit(b, o))) return;
    boxes.push(b); guides.push({ word: '', id: tier, tier, label, x, y: y - 9, w: w + 2, h: 18, mark: mk, px });
  });
  if (s.dial && s.kind !== 'short') boxes.push([hi - 86, s.topB - 2, hi + 6, s.topB + 28]); // room for "+N more"
  const mid = small && wide; // a desktop never drops to phone-size labels
  const px = mid ? 18 : small ? 14 : wide ? 20 : 15 * s.fs, bh = mid ? 15 : small ? 11 : wide ? 18 : 14, mk = mid ? 28 : small ? clamp(s.step, 18, 20) : wide ? 34 : 24;
  const who = (m: SkyMark) => (m.i == null ? 0 : mk + 4), rows = s.step > bh * 4 ? [-0.22, 0.22, 0] : mid ? [0, 0.45, -0.45] : [0], strip = s.kind === 'short' && s.dial > 0;
  let sx = lo + 8;
  [...marks].reverse().forEach((m, n) => {
    const label = `${clip(m.word, F.bold, px, wide ? 300 : 190)} +${TIERS[m.tier].pts}`, w = who(m) + mk + 7 + textWidth(label, F.bold, px) + 3;
    const put = (x: number, y: number) => out.push({ word: m.word, i: m.i, id: m.id, tier: m.tier, label, x, y: y - bh, w, h: bh * 2, mark: mk, px });
    if (strip && s.dial) { const [dx] = dialAt(s), half = s.dial * 0.75; if (sx + w > dx - half && sx < dx + half) sx = dx + half; } // step over the clock
    if (strip) { if (more || sx + w > hi - 76) more++; else { put(sx, s.topB + 9); sx += w + 14; } return; }
    const t = TIERS[m.tier].i, { rx } = lane(s, t), want = s.ox + (((n * 0.37 + t * 0.23) % 1) - 0.5) * (hi - lo) * 0.7;
    for (let d = 0; d < s.FW; d += 7) for (const sg of d ? [1, -1] : [1]) for (const jy of rows) {
      const x = want + d * sg - w / 2, u = (x + w / 2 - s.ox) / rx;
      if (Math.abs(u) >= 1) continue;
      const y = s.oy - lane(s, t + jy).ry * Math.sqrt(1 - u * u), b: Box = [x, y - bh, x + w, y + bh];
      if (x < lo || x + w > hi || b[1] < s.topB - s.slack || b[3] > s.oy - s.head - 6 || boxes.some((o) => hit(b, o))) continue;
      boxes.push([b[0] - 8, b[1] - 1, b[2] + 8, b[3] + 1]); put(x, y); return;
    }
    more++;
  });
  return { guides, marks: out, more };
}
