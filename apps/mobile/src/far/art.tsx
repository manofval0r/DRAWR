import React from 'react';
import Svg, { Circle, Ellipse, G, Path, Polygon, Rect } from 'react-native-svg';
import { View } from 'react-native';
import type { CategoryId, RarityTier } from '@deepcut/shared';
import { VISORS, type Layer, type Mood } from './visors';
import { C, CAT_COLOR } from './tokens';

const star = (n: number, r: number, cy = 16) => Array.from({ length: n * 2 }, (_, i) => {
  const a = (Math.PI * i) / n - Math.PI / 2, q = i % 2 ? r : 15;
  return `${(16 + q * Math.cos(a)).toFixed(1)},${(cy + q * Math.sin(a)).toFixed(1)}`;
}).join(' ');
const TRI = star(3, 6.5, 18), STAR = star(5, 7), BURST = star(12, 10);

/** The pointier the rarer: 0, 2, 3, 5 and 12 points. */
export const Mark = React.memo(function Mark({ tier, size = 22, inverse }: { tier: RarityTier; size?: number; inverse?: boolean }) {
  const p = { stroke: inverse ? C.paper : C.ink, strokeWidth: 2.6, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      {tier === 'common' ? <Circle cx={16} cy={16} r={9} fill="#FFFFFF" {...p} />
        : tier === 'clever' ? <Path d="M16 2c9 8 9 20 0 28C7 22 7 10 16 2z" fill="#7BE0B0" {...p} />
        : tier === 'obscure' ? <Polygon points={TRI} fill="#5B8CFF" {...p} />
        : tier === 'phantom' ? <Polygon points={STAR} fill="#FF8FD0" {...p} />
        : <Polygon points={BURST} fill="#FFD43A" {...p} />}
    </Svg>
  );
});

export const LEAF = 'M0 0C-9-3-10-13-4-14c2 0 4 1 4 3 0-2 2-3 4-3 6 1 5 11-4 14z';
/** Three leaves to start; earned ones (up to five) join the ring. */
export function Clover({ leaves, size = 34 }: { leaves: number; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="-17 -17 34 36">
      <Path d="M0 0c1 7 3 12 7 16" fill="none" stroke={C.ink} strokeWidth={2.6} strokeLinecap="round" />
      {Array.from({ length: Math.max(3, leaves) }, (_, i, n = Math.max(3, leaves)) => [(360 / n) * i, i, n > 3 ? 0.82 : 1] as const).map(([r, i, k]) => (
        <G key={r} transform={`rotate(${r}) scale(${k})`}>
          <Path d={LEAF} fill={i < leaves ? C.leaf : 'none'} stroke={C.ink} strokeWidth={2} strokeDasharray={i < leaves ? undefined : '2.5 2.5'} />
        </G>
      ))}
    </Svg>
  );
}

export type { Mood };
export { visorOf } from './visors';
/** Out of the game: every colour turns to pale grey. */
const grey = (hex: string) => { const n = parseInt(hex.slice(1), 16), l = Math.round(150 + (((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255) * 80); return `rgb(${l},${l + 2},${l + 8})`; };
const BOX = '-1 -6 102 102', face = (look: number) => (look < 0 ? { transform: [{ scaleX: -1 }] } : undefined);
/** A player: a mask with one lit slit. Lit from the left, or from the right when `look` is negative, so rivals mirror each other. */
export const Head = React.memo(function Head({ i, size, look = 0, out, ghost, mood = 'calm' }: { i: number; size: number; look?: number; out?: boolean; ghost?: boolean; mood?: Mood }) {
  const v = VISORS[i % VISORS.length]!;
  if (ghost) return <Svg width={size} height={size} viewBox={BOX}><Path d={v.shape} fill={C.ink} fillOpacity={0.1} /></Svg>;
  const layer = ([d, f]: Layer, k: number) => <Path key={k} d={d} fill={out ? grey(f) : f} />;
  return (
    <Svg width={size} height={size} viewBox={BOX} style={face(look)}>
      {v.body.map(layer)}
      {!out && mood === 'happy' ? <Path d={v.slit} fill={v.light} stroke={v.light} strokeWidth={5} strokeOpacity={0.35} strokeLinejoin="round" /> : null}
      <Path d={v.slit} fill={out ? '#5E6272' : v.light} fillOpacity={mood === 'worried' && !out ? 0.55 : 1} />
      {!out && mood === 'happy' ? <Path d={v.slit} fill="#FFFFFF" fillOpacity={0.6} /> : null}
      {v.over?.map(layer)}
    </Svg>
  );
});
/** Only the glow of the slit, to lay over a Head and animate. */
export const Glow = React.memo(function Glow({ i, size, look = 0 }: { i: number; size: number; look?: number }) {
  const v = VISORS[i % VISORS.length]!;
  return <Svg width={size} height={size} viewBox={BOX} style={face(look)}><Path d={v.slit} fill={v.light} stroke={v.light} strokeWidth={13} strokeOpacity={0.22} strokeLinejoin="round" /><Path d={v.slit} fill="#FFFFFF" stroke={v.light} strokeWidth={6} strokeOpacity={0.6} strokeLinejoin="round" /></Svg>;
});
/** A character on a patch of sky, for lists and choices. */
export const Portrait = ({ i, size, on, mood }: { i: number; size: number; on?: boolean; mood?: Mood }) => (
  <View style={{ width: size, height: size, borderRadius: size * 0.28, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end', backgroundColor: on ? C.sun : C.sky, borderWidth: on ? 3 : 0, borderColor: C.ink }}><Head i={i} size={size * 0.86} mood={on ? 'happy' : mood} /></View>
);

const ICONS = {
  back: 'M15 5l-7 7 7 7', menu: 'M4 7h16M4 12h16M4 17h16', help: 'M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 18v.1', sound: 'M4 9v6h4l5 4V5L8 9zM17 9c1.5 2 1.5 4 0 6', mute: 'M4 9v6h4l5 4V5L8 9zM17 10l4 4M21 10l-4 4',
  next: 'M9 5l7 7-7 7', scan: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 8h3v3H8zM13 8h3v3h-3zM8 13h3v3H8zM13 13h3v3h-3z', keyboard: 'M3 5h18v10H3zM7 8.5v.1M10.4 8.5v.1M13.8 8.5v.1M17 8.5v.1M8 12h8M9 19l3 3 3-3', down: 'M6 9l6 6 6-6', up: 'M6 15l6-6 6 6', tick: 'M5 12l5 5 9-10', del: 'M9 6h11v12H9l-6-6zM12.5 10l4 4M16.5 10l-4 4', tune: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', close: 'M6 6l12 12M18 6L6 18',
} as const;
export type IconName = keyof typeof ICONS;
export const Icon = ({ name, size = 26, color = C.ink }: { name: IconName; size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={ICONS[name]} fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" /></Svg>
);

const GLYPH: Record<CategoryId, React.ReactNode> = {
  countries: <><Circle cx={21} cy={21} r={14} /><Ellipse cx={21} cy={21} rx={6} ry={14} /><Path d="M7 21h28" /></>,
  sports: <><Circle cx={21} cy={21} r={14} /><Path d="M11 11c6 6 6 14 0 20M31 11c-6 6-6 14 0 20" /></>,
  movies: <><Rect x={7} y={17} width={28} height={18} rx={2} /><Path d="m7 16 27-8 1 5-27 8zM15 14l3 4M23 11l3 5" /></>,
  famous_people: <><Rect x={8} y={6} width={26} height={30} rx={2} /><Circle cx={21} cy={17} r={5} /><Path d="M12 32c1-6 4-8 9-8s8 2 9 8" /></>,
  music: <><Circle cx={13} cy={30} r={5} /><Circle cx={29} cy={27} r={5} /><Path d="M18 30V11l16-4v20" fill="none" /></>,
  superheroes: <><Path d="M7 14c6 3 9 0 14 3 5-3 8 0 14-3 0 10-4 15-14 14C11 29 7 24 7 14z" /><Path d="m12 20 5 2M30 20l-5 2" /></>,
  korea: <><Circle cx={21} cy={21} r={13} /><Path d="M8 21c0-7 13-7 13 0s13 7 13 0" fill="none" /></>,
  nigeria: <><Rect x={6} y={10} width={30} height={22} rx={2} /><Path d="M16 10v22M26 10v22" /></>,
  animals: <><Ellipse cx={21} cy={28} rx={8} ry={6} /><Circle cx={10} cy={20} r={3} /><Circle cx={17} cy={13} r={3.4} /><Circle cx={26} cy={13} r={3.4} /><Circle cx={32} cy={20} r={3} /></>,
  random: <><Rect x={8} y={8} width={26} height={26} rx={6} /><Circle cx={15} cy={15} r={1.5} /><Circle cx={27} cy={27} r={1.5} /><Circle cx={21} cy={21} r={1.5} /></>,
  computer_hardware: <><Rect x={12} y={12} width={18} height={18} rx={2} /><Path d="M16 12V6M26 12V6M16 36v-6M26 36v-6M12 16H6M12 26H6M36 16h-6M36 26h-6" /></>,
  computer_software: <><Rect x={6} y={9} width={30} height={24} rx={3} /><Path d="M6 16h30M13 22l4 3-4 3M21 28h7" fill="none" /></>,
  history: <><Path d="M7 15 21 7l14 8z" /><Path d="M11 15v15M21 15v15M31 15v15M7 34h28M9 30h24" /></>,
  english: <><Path d="m7 32 8-21 8 21M10 25h10" fill="none" /><Circle cx={29} cy={27} r={5} /><Path d="M34 21v11" /></>,
};
const PEN = { fill: '#FFFFFF', stroke: C.ink, strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
export const glyphGroup = (cat: CategoryId, transform: string) => <G key={cat} transform={transform} {...PEN}>{GLYPH[cat]}</G>;
export const Glyph = React.memo(function Glyph({ cat, size = 42 }: { cat: CategoryId; size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 42 42"><Circle cx={21} cy={21} r={20} fill={CAT_COLOR[cat]} />{glyphGroup(cat, 'translate(5.3 5.3) scale(0.75)')}</Svg>;
});
