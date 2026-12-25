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
  title: string; max: number; share: number; before: number; after: number; crowd: number; crowdSlots: number; sun: boolean; headroom?: number;
}

export type Sky = ReturnType<typeof computeSky>;

/** Everything is laid out from the bottom up: dock, horizon, players, question, sun, then five bands share the rest. */
export function computeSky(p: SkyInput) {
  const kind = kindOf(p.W, p.H), FW = p.W - p.panel, il = p.insets.left, ir = p.side ? 0 : p.insets.right;
  const oy = p.H - p.dock, ox = il + (FW - il - ir) / 2, topB = p.insets.top + (kind === 'wide' ? 66 : 52) + (p.headroom ?? 0), sky = Math.max(60, oy - topB);
  const usable = FW - il - ir - 16, slot = p.crowdSlots ? Math.min(usable / p.crowdSlots, kind === 'wide' ? 128 : 108) : 0;
  const head = p.crowd ? Math.min(kind === 'wide' ? 64 : kind === 'short' ? 40 : 46, slot - 3) : 0;
  const track = p.sun ? (kind === 'short' ? 46 : kind === 'wide' ? 84 : 58) : 0;
  const hw = Math.min(FW - il - ir - 32, kind === 'wide' ? 860 : kind === 'short' ? 640 : 600);
  const rest = p.before + p.after + (head ? head + 8 : 6);
  const fit = fitText(p.title, hw, Math.max(22, sky * p.share - rest - track * 0.5), Math.min(p.max, kind === 'short' ? 44 : kind === 'tall' ? 76 : 180), kind === 'short' ? 3 : 6);
  const hh = Math.min(fit.height + rest, sky - track), ry0 = Math.min(hh + (kind === 'wide' ? 34 : 16), Math.max(hh, sky - track - 10)), rx0 = Math.max(hw * 0.5 + 30, FW * (kind === 'wide' ? 0.36 : 0.56));
  const step = Math.max(6, (sky - ry0 - track + (kind === 'wide' ? 40 : 16)) / 5), stepx = Math.max(step * 1.35, FW * 0.07);
  const wide = Math.max(fit.width, p.before ? hw : 0); // art above the question counts as part of it
  return { kind, W: p.W, H: p.H, FW, il, ir, ox, oy, topB, slot, head, track, sunR: track * 0.44, fit, hw, hh, rx0, ry0, step, stepx, sun: p.sun, fs: p.fs,
    hill: [ox - hw / 2, oy - hh - 3, ox + hw / 2, oy] as Box, text: { x0: ox - wide / 2, x1: ox + wide / 2, y: oy - hh } };
}

export const lane = (s: Sky, i: number) => ({ rx: s.rx0 + s.track * 0.9 + (i + 0.5) * s.stepx, ry: s.ry0 + s.track + (i + 0.5) * s.step });

/** f runs 0 to 1. The path lifts over the question so the sun never covers it. */
export function sunAt(s: Sky, f: number): [number, number] {
  const r = s.sunR, a = s.rx0 + s.track * 0.45, b = s.ry0 + s.track * 0.5, x0 = s.il + r + 8, x1 = s.FW - s.ir - r - 8;
  const x = x0 + (x1 - x0) * clamp(f, 0, 1), u = clamp((x - s.ox) / a, -0.999, 0.999);
  const y = Math.min(s.oy - b * Math.sqrt(1 - u * u), s.oy - r - 6 - s.head, s.text.y - r - 5 + Math.max(0, s.text.x0 - x - r, x - r - s.text.x1) * 1.1);
  return [x, Math.max(s.topB + r, y)];
}

const hit = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
export interface SkyMark { id: string; tier: RarityTier; word: string }
export interface Placed { id: string; tier: RarityTier; label: string; x: number; y: number; w: number; h: number; mark: number; px: number }

/** Gives every answer a free, labelled spot in its band. What does not fit is counted in `more`, never dropped silently. */
export function placeMarks(s: Sky, marks: SkyMark[], extra: Box[] = []): { guides: Placed[]; marks: Placed[]; more: number } {
  const lo = s.il + 6, hi = s.FW - s.ir - 6, small = s.step < 25, wide = s.kind === 'wide', boxes: Box[] = [s.hill, ...extra];
  const guides: Placed[] = [], out: Placed[] = [];
  let more = 0;
  if (s.sun) for (let f = 0; f <= 1; f += 0.03) { const [x, y] = sunAt(s, f), o = s.sunR * 1.25; boxes.push([x - o, y - o, x + o, y + o]); }
  if (s.step >= 17) TIER_ORDER.forEach((tier, i) => {
    const { rx, ry } = lane(s, i), px = wide ? 15 : 13, mk = wide ? 18 : 14, label = `${TIERS[tier].label} +${TIERS[tier].pts}`, w = mk + 7 + textWidth(label, F.bold, px);
    const x = Math.max(wide ? lo + 18 : lo, s.ox - rx * 0.97), u = (x + w / 2 - s.ox) / rx;
    if (Math.abs(u) >= 1) return;
    const y = s.oy - ry * Math.sqrt(1 - u * u), b: Box = [x, y - 10, x + w + 4, y + 10];
    if (y > s.oy - 14 || b[1] < s.topB - 14 || boxes.some((o) => hit(b, o))) return;
    boxes.push(b); guides.push({ id: tier, tier, label, x, y: y - 9, w: w + 2, h: 18, mark: mk, px });
  });
  const px = small ? 13 : wide ? 16.5 : 14 * s.fs, bh = small ? 10 : wide ? 15 : 13, mk = small ? clamp(s.step, 16, 20) : wide ? 30 : 22;
  const rows = s.step > bh * 4 ? [-0.22, 0.22, 0] : [0], strip = s.kind === 'short' && s.step < 17;
  let sx = lo + 8;
  [...marks].reverse().forEach((m, n) => {
    const label = clip(m.word, F.bold, px, wide ? 280 : 170), w = mk + 7 + textWidth(label, F.bold, px) + 3;
    const put = (x: number, y: number) => out.push({ id: m.id, tier: m.tier, label, x, y: y - bh, w, h: bh * 2, mark: mk, px });
    if (strip) { if (more || sx + w > hi - 76) more++; else { put(sx, s.topB + 9); sx += w + 14; } return; }
    const t = TIERS[m.tier].i, { rx } = lane(s, t), want = s.ox + (((n * 0.37 + t * 0.23) % 1) - 0.5) * (hi - lo) * 0.7;
    for (let d = 0; d < s.FW; d += 7) for (const sg of d ? [1, -1] : [1]) for (const jy of rows) {
      const x = want + d * sg - w / 2, u = (x + w / 2 - s.ox) / rx;
      if (Math.abs(u) >= 1) continue;
      const y = s.oy - lane(s, t + jy).ry * Math.sqrt(1 - u * u), b: Box = [x, y - bh, x + w, y + bh];
      if (x < lo || x + w > hi || b[1] < s.topB - 14 || b[3] > s.oy - s.head - 6 || boxes.some((o) => hit(b, o))) continue;
      boxes.push([b[0] - 8, b[1] - 1, b[2] + 8, b[3] + 1]); put(x, y); return;
    }
    more++;
  });
  return { guides, marks: out, more };
}
