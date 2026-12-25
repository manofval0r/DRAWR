import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import Svg, { Ellipse, G, Line, Path, Polygon, Rect } from 'react-native-svg';
import type { CategoryId } from '@deepcut/shared';
import { Head, Mark, glyphGroup } from './art';
import { clip, computeSky, placeMarks, sunAt, type Placed, type Sky, type SkyMark } from './layout';
import { C, F } from './tokens';
import { T, useReducedMotion, useScreen } from './ui';

const native = Platform.OS !== 'web';
export interface Seat { id: string; name: string; i: number; lives: number; active?: boolean; me?: boolean }
export interface StageProps {
  hot?: boolean; dark?: boolean; title: string; max?: number; share?: number;
  before?: React.ReactNode; beforeH?: number; after?: React.ReactNode; afterH?: number;
  seats?: Seat[]; ghosts?: boolean; hideCrowd?: boolean; marks?: SkyMark[]; slices?: CategoryId[];
  /** Turn clock: 0 to 1, with whole seconds left. */
  clock?: { f: number; secs: number; beat: number; last: boolean } | null;
  /** A message is on screen, so the overflow count steps aside. */
  busy?: boolean;
  /** Hides the rarity guide where nothing is scored. */
  plain?: boolean; /** Extra space kept free under the top bar. */
  headroom?: number; dock: React.ReactNode; dockH: number; side?: boolean; panel?: number; top: React.ReactNode; over?: React.ReactNode;
}

/** The sky splits into one slice per picked topic. */
function Slices({ s, cats }: { s: Sky; cats: CategoryId[] }) {
  const n = cats.length, R = Math.hypot(s.W, s.H), fills = [C.sun, C.sunSpent, C.sky, '#7BE0B0'], r = (s.ry0 + (s.oy - s.topB)) / 2 + 4;
  const rx = Math.min(s.FW / 2 - 34, r * 1.35), size = Math.min(s.kind === 'wide' ? 150 : 66, ((Math.PI * r) / Math.max(1, n)) * 0.82, (s.oy - s.topB - s.ry0) * 0.8);
  return <>{cats.map((c, i) => {
    const a = Math.PI * (1 - i / n), b = Math.PI * (1 - (i + 1) / n), m = (a + b) / 2, p = (t: number) => `${s.ox + R * Math.cos(t)} ${s.oy - R * Math.sin(t)}`;
    const x = s.ox + rx * Math.cos(m), y = Math.min(s.oy - Math.max(r * Math.sin(m), size * 0.8), s.oy - s.ry0 * Math.sqrt(Math.max(0, 1 - ((rx * Math.cos(m)) / s.rx0) ** 2)) - size * 0.55);
    return <G key={c}><Path d={`M${s.ox} ${s.oy}L${p(a)}L${p(m)}L${p(b)}z`} fill={fills[i === n - 1 && n % 4 === 1 && n > 1 ? 1 : i % 4]} stroke={C.ink} strokeWidth={3} />{size > 15 ? glyphGroup(c, `translate(${x - size / 2} ${y - size / 2}) scale(${size / 42})`) : null}</G>;
  })}</>;
}

const Bands = React.memo(function Bands({ s, dark, cap }: { s: Sky; dark?: boolean; cap?: boolean }) {
  return <>{cap ? null : [4, 3, 2, 1, 0].map((i) => <Ellipse key={i} cx={s.ox} cy={s.oy} rx={s.rx0 + s.track * 0.9 + (i + 1) * s.stepx} ry={s.ry0 + s.track + (i + 1) * s.step} fill="#FFFFFF" fillOpacity={dark ? 0.05 : 0.17} />)}
    {s.track && !cap ? <Ellipse cx={s.ox} cy={s.oy} rx={s.rx0 + s.track * 0.9} ry={s.ry0 + s.track} fill="#FFFFFF" fillOpacity={dark ? 0.05 : 0.17} /> : null}
    <Ellipse cx={s.ox} cy={s.oy} rx={s.rx0} ry={s.ry0} fill="#FFFFFF" fillOpacity={cap ? 1 : dark ? 0.2 : 0.62} />
    <Rect x={0} y={s.oy} width={s.W} height={s.H} fill="#FFFFFF" /><Rect x={0} y={s.oy - 1.5} width={s.FW} height={3} fill={C.ink} /></>;
});

const Labels = React.memo(function Labels({ items, dark }: { items: Placed[]; dark?: boolean }) {
  return <>{items.map((m) => (
    <View key={m.id} style={{ position: 'absolute', left: m.x, top: m.y, width: m.w + 4, height: m.h, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Mark tier={m.tier} size={m.mark} inverse={dark} /><T s={m.px} f={F.bold} c={dark ? C.paper : C.ink} numberOfLines={1} style={{ flexShrink: 0 }}>{m.label}</T>
    </View>
  ))}</>;
});

function Player({ p, s, x, look, act }: { p: Seat; s: Sky; x: number; look: number; act: boolean }) {
  const hop = useRef(new Animated.Value(0)).current, still = useReducedMotion(), size = act ? Math.min(s.head * 1.12, s.slot) : s.head;
  useEffect(() => {
    if (!act || still) { hop.setValue(0); return; }
    const a = Animated.loop(Animated.sequence([Animated.timing(hop, { toValue: 1, duration: 230, easing: Easing.out(Easing.quad), useNativeDriver: native }), Animated.timing(hop, { toValue: 0, duration: 230, easing: Easing.in(Easing.quad), useNativeDriver: native }), Animated.delay(420)]));
    a.start(); return () => a.stop();
  }, [act, still, hop]);
  const first = s.slot >= 82 ? p.name : (p.name.split(/[ _-]/)[0] || p.name);
  return (
    <View style={{ position: 'absolute', left: x - s.slot / 2, top: s.oy - size * 0.95, width: s.slot, alignItems: 'center' }}>
      <Animated.View style={{ transform: [{ translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.16] }) }] }}><Head i={p.i} size={size} look={look} up={act} out={p.lives < 1} /></Animated.View>
      <T s={s.slot < 82 ? 13 : 14} lh={18} f={act ? F.bold : F.body} style={{ position: 'absolute', top: size * 0.95 + 4 }} numberOfLines={1}>{clip(p.me ? 'You' : first, act ? F.bold : F.body, s.slot < 82 ? 13 : 14, s.slot + (s.slot < 82 ? 2 : -4))}</T>
    </View>
  );
}

export function useSky(p: StageProps) {
  const { W, H, insets, fs, kind } = useScreen(), n = p.seats?.length ?? 0, crowd = p.hideCrowd ? 0 : n, clock = Boolean(p.clock);
  return useMemo(() => computeSky({ W, H, insets, fs, side: Boolean(p.side), panel: p.panel ?? 0, dock: p.dockH, title: p.title, max: p.max ?? 84, share: p.share ?? 0.72, before: p.beforeH ?? 0, after: p.afterH ?? 0, crowd, crowdSlots: p.ghosts && crowd ? 10 : crowd, sun: clock, headroom: p.headroom }),
    [W, H, insets.top, insets.left, insets.right, insets.bottom, fs, kind, p.side, p.panel, p.dockH, p.title, p.max, p.share, p.beforeH, p.afterH, crowd, p.ghosts, clock, p.headroom]);
}

export function Stage(p: StageProps) {
  const s = useSky(p), { hot, dark, clock } = p, still = useReducedMotion(), fg = dark ? C.paper : C.ink;
  const ground = dark ? C.ink : hot ? C.sun : C.sky, spent = dark ? C.ink : hot ? C.sunSpent : C.skySpent;
  const placed = useMemo(() => placeMarks(s, p.marks ?? []), [s, p.marks]);
  /* the new colour floods out from the hill */
  const was = useRef(ground), flood = useRef(new Animated.Value(1)).current, old = useRef(ground);
  if (was.current !== ground) { old.current = was.current; was.current = ground; flood.setValue(still ? 1 : 0); }
  useEffect(() => { if (!still) Animated.timing(flood, { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: native }).start(); }, [ground, still, flood]);
  const D = Math.hypot(s.W, s.H) * 2, pulse = useRef(new Animated.Value(0)).current, beat = clock?.beat ?? 0;
  useEffect(() => {
    if (!beat || still) return;
    pulse.setValue(0); Animated.sequence([Animated.timing(pulse, { toValue: 1, duration: 90, useNativeDriver: native }), Animated.timing(pulse, { toValue: 0, duration: 190, useNativeDriver: native })]).start();
  }, [beat, still, pulse]);
  const scale = (k: number) => ({ transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, k] }) }] });
  const heat = clock ? Math.min(1, Math.max(0, (clock.f - 0.4) / 0.6)) : 0;
  let sweep = '', sun: [number, number] | null = null, hand: [number, number] = [0, 0];
  if (clock) {
    sun = sunAt(s, clock.f); const an = Math.atan2(s.oy - sun[1], sun[0] - s.ox), R = s.W + s.H, hx = s.ox + R * Math.cos(an), hy = s.oy - R * Math.sin(an);
    sweep = `M${s.ox} ${s.oy}L${-R} ${s.oy}L${-R} ${-R}L${Math.max(hx, -R)} ${-R}L${hx} ${hy}z`; hand = [sun[0] + Math.cos(an) * s.sunR * 1.3, sun[1] - Math.sin(an) * s.sunR * 1.3];
  }
  const seats = p.hideCrowd ? [] : p.seats ?? [], slots = p.ghosts ? 10 : seats.length, x0 = s.ox - (s.slot * slots) / 2, act = seats.findIndex((q) => q.active);
  const ghostH = Math.min(s.oy - s.topB - s.hh, 460);
  return (
    <View style={{ flex: 1, backgroundColor: old.current, overflow: 'hidden' }}>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', width: D, height: D, borderRadius: D / 2, left: s.ox - D / 2, top: s.oy - D / 2, backgroundColor: ground, transform: [{ scale: flood }] }} />
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: s.W, height: s.H }, scale(1 + heat * 0.02)]}>
        <Svg width={s.W} height={s.H} viewBox={`0 0 ${s.W} ${s.H}`}>
          {sweep ? <Path d={sweep} fill={spent} /> : null}
          {p.slices?.length ? <Slices s={s} cats={p.slices} /> : null}
          <Bands s={s} dark={dark} cap={Boolean(p.slices)} />
          {sun && !dark ? <Line x1={sun[0]} y1={sun[1]} x2={hand[0]} y2={hand[1]} stroke={C.ink} strokeWidth={3} /> : null}
        </Svg>
      </Animated.View>
      {clock?.last ? <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, width: s.FW, top: s.topB, height: ghostH, alignItems: 'center', justifyContent: 'center', opacity: 0.13 }, scale(1.06)]}><T s={ghostH * 1.1} lh={ghostH * 1.1} f={F.wide}>{clock.secs}</T></Animated.View> : null}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: s.FW, height: s.oy }}>
        {p.slices || p.plain ? null : <Labels items={placed.guides} dark={dark} />}<Labels items={placed.marks} dark={dark} />
        {placed.more && p.clock && !p.busy ? <View style={{ position: 'absolute', right: s.ir + 8, top: s.topB + 2, backgroundColor: C.ink, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 3 }}><T s={13} f={F.bold} c={C.paper}>+{placed.more} more</T></View> : null}
      </View>
      <Animated.View pointerEvents="box-none" style={[{ position: 'absolute', left: s.ox - s.hw / 2, width: s.hw, top: s.oy - s.hh, alignItems: 'center' }, clock?.last && scale(1.035)]}>
        {p.before}
        <View accessible accessibilityRole="header" accessibilityLabel={p.title}>{s.fit.lines.map((l, i) => <T key={i} s={s.fit.size} lh={s.fit.lineHeight} f={s.fit.font} c={fg} style={{ textAlign: 'center' }} numberOfLines={1}>{l}</T>)}</View>
        {p.after}
      </Animated.View>
      {/* under the controls, so it never covers them */}
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, height: s.oy, borderWidth: 4 + heat * 10, borderColor: C.alarm, opacity: hot && clock ? pulse : 0 }} />
      {hot && clock?.last ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, height: s.oy, borderWidth: 5, borderBottomWidth: 0, borderColor: C.alarm }} /> : null}
      {p.dock}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
        {p.ghosts ? Array.from({ length: 10 - seats.length }, (_, k) => <View key={k} style={{ position: 'absolute', left: x0 + s.slot * (seats.length + k + 0.5) - s.head / 2, top: s.oy - s.head * 0.95 }}><Head i={seats.length + k} size={s.head} ghost /></View>) : null}
        {seats.map((q, i) => <Player key={q.id} p={q} s={s} x={x0 + s.slot * (i + 0.5)} act={i === act && q.lives > 0} look={act < 0 ? 0 : Math.sign(act - i)} />)}
        {sun && clock && !dark ? <Animated.View style={[{ position: 'absolute', left: sun[0] - s.sunR, top: sun[1] - s.sunR, width: s.sunR * 2, height: s.sunR * 2, borderRadius: s.sunR, backgroundColor: clock.last ? C.paper : C.ink, borderWidth: clock.last ? 4 : 0, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }, scale(1.12 + heat * 0.2)]}><T s={s.sunR * 0.9} f={F.reg} c={clock.last ? C.ink : C.paper}>{clock.secs}</T></Animated.View> : null}
      </View>
      {p.top}{p.over}
    </View>
  );
}

const STAR12 = Array.from({ length: 24 }, (_, i) => { const a = (Math.PI * i) / 12, r = i % 2 ? 9 : 16; return `${16 + r * Math.cos(a)},${16 + r * Math.sin(a)}`; }).join(' ');
export function Burst() {
  const { W, H } = useScreen(), v = useRef(new Animated.Value(0)).current, still = useReducedMotion(), d = Math.hypot(W, H) * 1.2;
  useEffect(() => { if (!still) Animated.timing(v, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start(); }, [v, still]);
  if (still) return null;
  return <Animated.View pointerEvents="none" style={{ position: 'absolute', left: (W - d) / 2, top: (H - d) / 2, opacity: v.interpolate({ inputRange: [0, 0.35, 1], outputRange: [1, 1, 0] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.05, 1.2] }) }, { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '50deg'] }) }] }}><Svg width={d} height={d} viewBox="0 0 32 32"><Polygon points={STAR12} fill={C.sun} /></Svg></Animated.View>;
}
