import React from 'react';
import Svg, { Circle, Ellipse, G, Path, Polygon, Rect } from 'react-native-svg';
import type { CategoryId, RarityTier } from '@deepcut/shared';
import { C, PLAYER_COLORS } from './tokens';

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

const BODY = ['M3 38V20a17 17 0 0 1 34 0v18z', 'M4 38V12a8 8 0 0 1 8-8h16a8 8 0 0 1 8 8v26z', 'M2 38C4 14 12 3 20 3s16 11 18 35z', 'M3 38V16l6-12 6 8h10l6-8 6 12v22z', 'M3 38V22c0-5 3-8 6-8 0-7 5-11 11-11s11 4 11 11c3 0 6 3 6 8v16z'];
/** A player. Eyes follow whoever is up; closed eyes mean out. */
export const Head = React.memo(function Head({ i, size, look = 0, up, out, ghost }: { i: number; size: number; look?: number; up?: boolean; out?: boolean; ghost?: boolean }) {
  const dx = look * 2, dy = up ? -2 : 0;
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Path d={BODY[i % 5]!} fill={ghost ? '#FFFFFF' : out ? C.out : PLAYER_COLORS[i % 10]!} fillOpacity={ghost ? 0.5 : 1} stroke={C.ink} strokeOpacity={ghost ? 0.55 : 1} strokeWidth={ghost ? 2 : 2.4} strokeLinejoin="round" strokeDasharray={ghost ? '4 4' : undefined} />
      {ghost ? null : out ? <Path d="M10 20h7M23 20h7" stroke={C.ink} strokeWidth={2.6} strokeLinecap="round" /> : (
        <G>
          <Circle cx={14} cy={19} r={5} fill="#FFFFFF" stroke={C.ink} strokeWidth={1.6} /><Circle cx={26} cy={19} r={5} fill="#FFFFFF" stroke={C.ink} strokeWidth={1.6} />
          <Circle cx={14 + dx} cy={19 + dy} r={2.5} fill={C.ink} /><Circle cx={26 + dx} cy={19 + dy} r={2.5} fill={C.ink} />
        </G>
      )}
    </Svg>
  );
});

const ICONS = {
  back: 'M15 5l-7 7 7 7', menu: 'M4 7h16M4 12h16M4 17h16', help: 'M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 18v.1', sound: 'M4 9v6h4l5 4V5L8 9zM17 9c1.5 2 1.5 4 0 6', mute: 'M4 9v6h4l5 4V5L8 9zM17 10l4 4M21 10l-4 4',
  down: 'M6 9l6 6 6-6', tick: 'M5 12l5 5 9-10', del: 'M9 6h11v12H9l-6-6zM12.5 10l4 4M16.5 10l-4 4', tune: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', close: 'M6 6l12 12M18 6L6 18',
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
  return <Svg width={size} height={size} viewBox="0 0 42 42"><Circle cx={21} cy={21} r={20} fill={C.sun} />{glyphGroup(cat, 'translate(5.3 5.3) scale(0.75)')}</Svg>;
});
