import React from 'react';
import Svg, { Circle, Ellipse, G, Path, Polygon, Rect } from 'react-native-svg';
import type { CategoryId, RarityTier } from '@deepcut/shared';
import { C, CAT_COLOR, PLAYER_COLORS } from './tokens';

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

const LEAF = 'M0 0C-9-3-10-13-4-14c2 0 4 1 4 3 0-2 2-3 4-3 6 1 5 11-4 14z';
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

/* Ten rivals. Each has its own silhouette, eyes, mouth and one odd detail, so you know them without the colour. */
type Eyes = 'two' | 'one' | 'glasses' | 'sleepy' | 'wide' | 'three';
interface Cast { body: string; back?: string; front?: string; eyes: Eyes; y: number; mouth: string; teeth?: boolean; accent: string }
const CAST: Cast[] = [
  { body: 'M6 45V26a18 18 0 0 1 36 0v19c-4 0-4-3-8-3s-4 3-10 3-6-3-10-3-4 3-8 3z', front: 'M24 8c0-5-5-7-9-5 0 4 4 7 9 5zm0 0c0-4 4-7 9-6 0 5-4 8-9 6z', eyes: 'two', y: 24, mouth: 'M18 34q6 6 12 0', accent: '#2FA866' },
  { body: 'M7 45V18q0-6 6-6h22q6 0 6 6v27H28v-4h-8v4z', back: 'M24 12V4M24 5a2.5 2.5 0 1 0 .1 0', eyes: 'wide', y: 23, mouth: 'M15 33h18v5H15z', teeth: true, accent: '#FFD43A' },
  { body: 'M4 45C6 20 14 6 24 6s18 14 20 39q-5-4-10 0-5-4-10 0-5-4-10 0-5-4-10 0z', front: 'M17 13q7 5 14-1', eyes: 'sleepy', y: 25, mouth: 'M20 35q5-3 9 1', accent: '#1F7A53' },
  { body: 'M5 45V20L10 4l9 8h10l9-8 5 16v25z', front: 'M3 31l8 1M3 36l8-1M45 31l-8 1M45 36l-8-1', eyes: 'two', y: 23, mouth: 'M18 33q3 3 6 0 3 3 6 0', accent: '#FF8FD0' },
  { body: 'M6 45q-5-6 0-12-5-8 3-12 0-10 10-10 6-7 12-1 10-1 9 9 9 4 4 13 4 7-1 13z', front: 'M31 31q5 7 0 9-4-1-1-8', eyes: 'two', y: 24, mouth: 'M17 33q8 5 14-2', accent: '#C8321A' },
  { body: 'M6 45V28a18 18 0 0 1 36 0v17z', back: 'M11 18Q3 13 6 3q3 8 11 9zM37 18q8-5 5-15-3 8-11 9z', eyes: 'one', y: 25, mouth: 'M17 37q7 4 14 0l-3 4-3-3-3 3z', accent: '#FFFFFF' },
  { body: 'M8 45V14q16-8 32 0v31z', back: 'M10 14q-5-8 4-9 3-5 10-2 8-4 11 3 7 2 3 9z', eyes: 'glasses', y: 23, mouth: 'M19 35h10', accent: '#1B1730' },
  { body: 'M7 38V25a17 17 0 0 1 34 0v13q4 2 3 7-5 0-6-4-2 4-6 4-3 0-4-4-1 4-4 4t-4-4q-1 4-4 4-4 0-6-4-1 4-6 4-1-5 3-7z', eyes: 'three', y: 23, mouth: 'M21 33a3 3 0 1 0 6 0 3 3 0 1 0-6 0', accent: '#1B1730' },
  { body: 'M8 45V30a16 15 0 0 1 32 0v15z', back: 'M14 20Q7 4 13 2q7 2 7 15zM34 20q7-16 1-18-7 2-7 15z', eyes: 'two', y: 28, mouth: 'M20 36h8v6h-8z', teeth: true, accent: '#FF8FD0' },
  { body: 'M6 45V25a18 16 0 0 1 36 0v20z', back: 'M5 17a7 7 0 1 1 12-7zM43 17a7 7 0 1 0-12-7z', front: 'M15 34a9 7 0 1 0 18 0 9 7 0 1 0-18 0M21 31h6l-3 3z', eyes: 'sleepy', y: 22, mouth: 'M20 37q4 2 8 0', accent: '#F1D6BC' },
];
export type Mood = 'calm' | 'worried' | 'happy';
/** A player. Eyes follow whoever is up, brows show nerves, closed eyes mean out. */
export const Head = React.memo(function Head({ i, size, look = 0, up, out, ghost, mood = 'calm' }: { i: number; size: number; look?: number; up?: boolean; out?: boolean; ghost?: boolean; mood?: Mood }) {
  const c = CAST[i % 10]!, y = c.y, dx = look * 2.2, dy = up ? -1.8 : 0, pen = { stroke: C.ink, strokeWidth: 2.2, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }, skin = out ? C.out : PLAYER_COLORS[i % 10]!;
  if (ghost) return <Svg width={size} height={size} viewBox="0 0 48 48"><Path d={c.body} fill="#FFFFFF" fillOpacity={0.5} stroke={C.ink} strokeOpacity={0.55} strokeWidth={2} strokeDasharray="4 4" /></Svg>;
  const eye = (x: number, r: number) => (
    <G key={x}><Circle cx={x} cy={y} r={r} fill="#FFFFFF" {...pen} strokeWidth={1.7} /><Circle cx={x + dx} cy={y + dy} r={r * 0.52} fill={C.ink} /><Circle cx={x + dx + r * 0.18} cy={y + dy - r * 0.2} r={r * 0.17} fill="#FFFFFF" />
      {c.eyes === 'sleepy' && mood === 'calm' ? <Path d={`M${x - r} ${y}A${r} ${r} 0 0 1 ${x + r} ${y}z`} fill={skin} {...pen} strokeWidth={1.7} /> : null}</G>
  );
  const xs = c.eyes === 'one' ? [24] : c.eyes === 'three' ? [14, 24, 34] : [17, 31], r = c.eyes === 'one' ? 8.5 : c.eyes === 'three' ? 4.4 : c.eyes === 'wide' ? 6.6 : 5.8;
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      {c.back ? <Path d={c.back} fill={out ? C.out : i % 10 === 5 || i % 10 === 6 ? c.accent : skin} {...pen} /> : null}
      <Path d={c.body} fill={skin} {...pen} />
      {c.front ? <Path d={c.front} fill={i % 10 === 2 || i % 10 === 3 ? 'none' : out ? C.out : c.accent} {...pen} strokeWidth={1.8} /> : null}
      {out ? <Path d={xs.map((x) => `M${x - 4} ${y - 3}l8 6M${x + 4} ${y - 3}l-8 6`).join('')} fill="none" {...pen} /> : xs.map((x) => eye(x, r))}
      {c.eyes === 'glasses' && !out ? <Path d="M9 23a8 7.5 0 1 0 16 0 8 7.5 0 1 0-16 0M23 23a8 7.5 0 1 0 16 0 8 7.5 0 1 0-16 0" fill="none" {...pen} /> : null}
      {mood === 'worried' && !out ? <Path d={c.eyes === 'one' ? 'M16 13l6-3M32 13l-6-3' : `M12 ${y - 8}l7-4M36 ${y - 8}l-7-4`} fill="none" {...pen} strokeWidth={2.4} /> : null}
      {out ? <Path d="M19 36q5-4 10 0" fill="none" {...pen} /> : mood === 'worried' ? <Path d="M18 37q1.5-3 3 0t3 0 3 0 3 0" fill="none" {...pen} /> : mood === 'happy' ? <Path d="M16 32q8 12 16 0z" fill="#C8321A" {...pen} /> : <><Path d={c.mouth} fill={c.teeth ? '#FFFFFF' : i % 10 === 7 ? C.ink : i % 10 === 5 ? '#FFFFFF' : 'none'} {...pen} />{c.teeth ? <Path d={i % 10 === 1 ? 'M21 33v5M27 33v5' : 'M24 36v6'} fill="none" {...pen} strokeWidth={1.6} /> : null}</>}
    </Svg>
  );
});

const ICONS = {
  back: 'M15 5l-7 7 7 7', menu: 'M4 7h16M4 12h16M4 17h16', help: 'M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 18v.1', sound: 'M4 9v6h4l5 4V5L8 9zM17 9c1.5 2 1.5 4 0 6', mute: 'M4 9v6h4l5 4V5L8 9zM17 10l4 4M21 10l-4 4',
  down: 'M6 9l6 6 6-6', up: 'M6 15l6-6 6 6', tick: 'M5 12l5 5 9-10', del: 'M9 6h11v12H9l-6-6zM12.5 10l4 4M16.5 10l-4 4', tune: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', close: 'M6 6l12 12M18 6L6 18',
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
