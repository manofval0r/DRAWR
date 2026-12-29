import React, { useEffect, useMemo, useReducer, useRef } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import Svg, { Ellipse, G, Path, Polygon, Rect } from 'react-native-svg';
import type { CategoryId, RarityTier } from '@deepcut/shared';
import { Head, Mark, glyphGroup } from './art';
import { Count, Shock } from './Count';
import { Others, RivalSide, type Rival } from './Rival';
import { clip, computeSky, placeMarks, type Placed, type Sky, type SkyMark } from './layout';
import { Glows, Hits, Rings, Sweep, useJolt, type Charge, type SkyAct } from './Sky';
import { C, CAT_COLOR, CAT_ORDER, F, TIERS } from './tokens';
import { T, useReducedMotion, useScreen } from './ui';

const native = Platform.OS !== 'web';
export interface Seat { id: string; name: string; i: number; lives: number; active?: boolean; me?: boolean }
export interface StageProps {
  hot?: boolean; dark?: boolean; title: string; max?: number; share?: number;
  before?: React.ReactNode; beforeH?: number; after?: React.ReactNode; afterH?: number;
  seats?: Seat[]; ghosts?: boolean; hideCrowd?: boolean; marks?: SkyMark[]; slices?: CategoryId[];
  /** Turn clock: 0 to 1, with whole seconds left. */
  clock?: { /** Time spent, 0 to 1. */ f: number; /** The same, live, for the turning sky. */ turn: Animated.Value; secs: number; beat: number; last: boolean } | null;
  /** What just happened, and how far each side has typed: the sky reacts to both. */
  act?: SkyAct | null; charge?: { me: Charge | null; foe: Charge | null }; /** The answer in flight. */ flying?: { reach: number; tier: RarityTier } | null;
  /** You are out: the colour drains from your sky. */
  drained?: boolean;
  /** The match, seen as opposing sides. Rivals beyond the one you face line up apart. */
  duel?: { me?: Rival; foe?: Rival; others: Rival[] };
  /** An answer just scored: the whole sky takes its colour and the ladder shows where it landed. */
  flash?: RarityTier | null;
  /** Stands in for everything but the ground and the dock, when there is no height for more. The dock stays mounted, so the keyboard stays open. */
  strip?: React.ReactNode;
  /** A message is on screen, so the overflow count steps aside. */
  busy?: boolean;
  /** Hides the rarity guide where nothing is scored. */
  plain?: boolean; /** Extra space kept free under the top bar. */
  headroom?: number; dock: React.ReactNode; dockH: number; side?: boolean; panel?: number; top: React.ReactNode; over?: React.ReactNode;
}

/** The sky splits into one slice per picked topic, each in that topic's own colour. Slices open and close like a fan. */
function Slices({ s, cats }: { s: Sky; cats: CategoryId[] }) {
  const still = useReducedMotion(), share = useRef<Partial<Record<CategoryId, number>>>(Object.fromEntries(cats.map((c) => [c, 1]))), [, tick] = useReducer((n: number) => n + 1, 0), key = cats.join();
  useEffect(() => {
    let raf = 0; const want = new Set(cats);
    const step = () => {
      let busy = false;
      for (const c of CAT_ORDER) { const now = share.current[c] ?? 0, to = want.has(c) ? 1 : 0, next = still || Math.abs(to - now) < 0.01 ? to : now + (to - now) * 0.17; if (next !== now) { share.current[c] = next; busy = true; } }
      tick(); if (busy) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  }, [key, still]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = CAT_ORDER.filter((c) => (share.current[c] ?? 0) > 0), sum = shown.reduce((n, c) => n + share.current[c]!, 0) || 1, R = Math.hypot(s.W, s.H), r = (s.ry0 + (s.oy - s.topB)) / 2 + 4, rx = Math.min(s.FW / 2 - 34, r * 1.35);
  let at = 0;
  return <>{shown.map((c) => {
    const part = share.current[c]! / sum, a = Math.PI * (1 - at), b = Math.PI * (1 - at - part), m = (a + b) / 2, p = (t: number) => `${s.ox + R * Math.cos(t)} ${s.oy - R * Math.sin(t)}`; at += part;
    const size = Math.min(s.kind === 'wide' ? 170 : 74, Math.PI * r * part * 0.82, (s.oy - s.topB - s.ry0) * 0.8), x = s.ox + rx * Math.cos(m), y = Math.min(s.oy - Math.max(r * Math.sin(m), size * 0.8), s.oy - s.ry0 * Math.sqrt(Math.max(0, 1 - ((rx * Math.cos(m)) / s.rx0) ** 2)) - size * 0.55);
    return <G key={c}><Path d={`M${s.ox} ${s.oy}L${p(a)}L${p(m)}L${p(b)}z`} fill={CAT_COLOR[c]} stroke={C.ink} strokeWidth={3} strokeLinejoin="round" />{size > 15 ? glyphGroup(c, `translate(${x - size / 2} ${y - size / 2}) scale(${size / 42})`) : null}</G>;
  })}</>;
}

const FLASH: Record<RarityTier, string> = { ...(Object.fromEntries(Object.entries(TIERS).map(([k, v]) => [k, v.fill])) as Record<RarityTier, string>), common: '#DDE3F0', obscure: '#9DB9FF', drawn_once: C.ink };
const Bands = React.memo(function Bands({ s, dark, cap }: { s: Sky; dark?: boolean; cap?: boolean }) {
  return <>{cap ? null : [4, 3, 2, 1, 0].map((i) => <Ellipse key={i} cx={s.ox} cy={s.oy} rx={s.rx0 + s.track * 0.9 + (i + 1) * s.stepx} ry={s.ry0 + s.track + (i + 1) * s.step} fill="#FFFFFF" fillOpacity={dark ? 0.05 : 0.17} />)}
    {s.track && !cap ? <Ellipse cx={s.ox} cy={s.oy} rx={s.rx0 + s.track * 0.9} ry={s.ry0 + s.track} fill="#FFFFFF" fillOpacity={dark ? 0.05 : 0.17} /> : null}
    <Ellipse cx={s.ox} cy={s.oy} rx={s.rx0} ry={s.ry0} fill="#FFFFFF" fillOpacity={cap ? 1 : dark ? 0.2 : 0.62} />
    <Rect x={0} y={s.oy} width={s.W} height={s.H} fill="#FFFFFF" /><Rect x={0} y={s.oy - 1.5} width={s.FW} height={3} fill={C.ink} /></>;
});

const Labels = React.memo(function Labels({ items, dark, only, chip, hit }: { items: Placed[]; dark?: boolean; /** Over the clock, answers sit on a light patch. */ chip?: boolean; only?: RarityTier | null; /** Someone tried this one again: it jumps out while the rest step back. */ hit?: string | null }) {
  return <>{items.map((m) => {
    const on = hit === m.word, body = <>{m.i != null ? <Head i={m.i} size={m.mark} /> : null}<Mark tier={m.tier} size={m.mark} inverse={dark || on} /><T s={m.px} f={F.bold} c={dark || on ? C.paper : C.ink} numberOfLines={1} style={{ flexShrink: 0 }}>{m.label}</T></>;
    const look = { height: m.h, paddingLeft: 5, borderRadius: 14, backgroundColor: on ? C.ink : chip && !dark ? 'rgba(255,255,255,0.84)' : 'transparent', flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6 };
    return <View key={m.id} style={{ position: 'absolute', left: m.x - 5, top: m.y, width: m.w + 14, zIndex: on ? 2 : 0, opacity: hit && !on ? 0.3 : only && only !== m.tier ? 0.8 : 1 }}>{on ? <Pop style={{ ...look, transformOrigin: m.x < 60 ? 'left' : 'center' }}>{body}</Pop> : <View style={look}>{body}</View>}</View>;
  })}</>;
});
/** Jumps up and settles, so the eye lands on it. */
function Pop({ children, style }: { children: React.ReactNode; style: object }) {
  const v = useRef(new Animated.Value(0)).current, still = useReducedMotion();
  useEffect(() => { if (still) v.setValue(1); else Animated.spring(v, { toValue: 1, friction: 3, tension: 140, useNativeDriver: native }).start(); }, [v, still]);
  return <Animated.View style={[style, { transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.28] }) }] }]}>{children}</Animated.View>;
}
/** The taken answer had no room on the board, so it steps forward on its own. */
function Taken({ m, s }: { m: SkyMark; s: Sky }) {
  return <View style={{ position: 'absolute', left: s.il, right: s.ir, top: s.topB + (s.kind === 'short' ? 6 : 34), alignItems: 'center', zIndex: 2 }}><Pop style={{ backgroundColor: C.ink, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', gap: 7 }}>{m.i != null ? <Head i={m.i} size={26} /> : null}<Mark tier={m.tier} size={22} inverse /><T s={18} f={F.bold} c={C.paper} numberOfLines={1}>{m.word}</T></Pop></View>;
}

function Player({ p, s, x, up, look, act }: { p: Seat; up: number; s: Sky; x: number; look: number; act: boolean }) {
  const hop = useRef(new Animated.Value(0)).current, still = useReducedMotion(), size = act ? Math.min(s.head * 1.12, s.slot) : s.head;
  useEffect(() => {
    if (!act || still) { hop.setValue(0); return; }
    const a = Animated.loop(Animated.sequence([Animated.timing(hop, { toValue: 1, duration: 230, easing: Easing.out(Easing.quad), useNativeDriver: native }), Animated.timing(hop, { toValue: 0, duration: 230, easing: Easing.in(Easing.quad), useNativeDriver: native }), Animated.delay(420)]));
    a.start(); return () => a.stop();
  }, [act, still, hop]);
  /* ten names on a small phone only fit in the narrowest cut */
  const face = s.slot < 40 ? F.thin : act ? F.bold : F.body;
  const first = s.slot >= 82 ? p.name : (p.name.split(/[ _-]/)[0] || p.name);
  return (
    <View style={{ position: 'absolute', left: x - s.slot / 2, top: s.oy - up - size * 0.95, width: s.slot, alignItems: 'center' }}>
      <Animated.View style={{ transform: [{ translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.16] }) }] }}><Head i={p.i} size={size} look={look} out={p.lives < 1} /></Animated.View>
      <T s={s.slot < 82 ? 13 : 14} lh={18} f={face} style={{ position: 'absolute', top: size * 0.95 + 4 }} numberOfLines={1}>{clip(p.me ? 'You' : first, face, s.slot < 82 ? 13 : 14, s.slot + (s.slot < 82 ? 2 : -4))}</T>
    </View>
  );
}

export function useSky(p: StageProps) {
  const { W, H, insets, fs, kind } = useScreen(), n = p.seats?.length ?? 0, crowd = p.hideCrowd ? 0 : n, clock = Boolean(p.clock);
  const rows = p.ghosts && kind !== 'wide' ? 2 : 1;
  return useMemo(() => computeSky({ W, H, insets, fs, side: Boolean(p.side), panel: p.panel ?? 0, dock: p.dockH, title: p.title, max: p.max ?? 84, share: p.share ?? 0.72, before: p.beforeH ?? 0, after: p.afterH ?? 0, crowd, crowdSlots: p.ghosts && crowd ? (rows === 2 ? 5 : 10) : crowd, crowdRows: rows, sun: clock, headroom: p.headroom, duel: Boolean(p.duel) }),
    [W, H, insets.top, insets.left, insets.right, insets.bottom, fs, kind, p.side, p.panel, p.dockH, p.title, p.max, p.share, p.beforeH, p.afterH, crowd, p.ghosts, clock, p.headroom, Boolean(p.duel)]);
}

export function Stage(p: StageProps) {
  const s = useSky(p), { hot, dark, clock } = p, still = useReducedMotion(), fg = dark ? C.paper : C.ink;
  const ground = dark ? C.ink : p.flash ? FLASH[p.flash] : hot ? C.sun : p.drained ? '#C6CEDD' : C.sky, spent = dark ? C.ink : hot ? C.sunSpent : p.drained ? '#AEB8CB' : C.skySpent;
  const placed = useMemo(() => placeMarks(s, p.marks ?? [], !p.plain), [s, p.marks, p.plain]);
  /* the new colour floods out from the hill */
  const was = useRef(ground), flood = useRef(new Animated.Value(1)).current, old = useRef(ground);
  if (was.current !== ground) { old.current = was.current; was.current = ground; flood.setValue(still ? 1 : 0); }
  useEffect(() => { if (!still) Animated.timing(flood, { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: native }).start(); }, [ground, still, flood]);
  const jolt = useJolt(p.act);
  const D = Math.hypot(s.W, s.H) * 2, pulse = useRef(new Animated.Value(0)).current, beat = clock?.beat ?? 0;
  useEffect(() => {
    if (!beat || still) return;
    pulse.setValue(0); Animated.sequence([Animated.timing(pulse, { toValue: 1, duration: 90, useNativeDriver: native }), Animated.timing(pulse, { toValue: 0, duration: 190, useNativeDriver: native })]).start();
  }, [beat, still, pulse]);
  const scale = (k: number) => ({ transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, k] }) }] });
  const heat = clock ? Math.min(1, Math.max(0, (clock.f - 0.4) / 0.6)) : 0;
  /* the last five seconds are for you and the clock, and a sideways phone has no room for both; the taken list is one tap away */
  const hit = p.act?.kind === 'taken' ? p.act.word : null, hidden = hit && !placed.marks.some((m) => m.word === hit) ? (p.marks ?? []).find((m) => m.word === hit) : undefined;
  const alarm = Boolean(p.strip) || Boolean(hot && clock && !p.flash && (clock.last || s.kind === 'short'));
  const seats = p.hideCrowd ? [] : p.seats ?? [], per = p.ghosts && s.kind !== 'wide' ? 5 : 10, slots = p.ghosts ? per : seats.length, up = (i: number) => Math.floor(i / per) * (s.head + 24), x0 = s.ox - (s.slot * slots) / 2, act = seats.findIndex((q) => q.active);
  return (
    /* some Android phones shrink the window for the keyboard; keep the full height so the dock is lifted once, not twice */
    <View style={{ flex: 1, minHeight: s.H, backgroundColor: old.current, overflow: 'hidden' }}>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', width: D, height: D, borderRadius: D / 2, left: s.ox - D / 2, top: s.oy - D / 2, backgroundColor: ground, transform: [{ scale: flood }] }} />
      {clock ? (
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: s.W, height: s.oy, overflow: 'hidden', transformOrigin: 'bottom' }, scale(1 + heat * 0.05)]}><Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, transform: [{ translateX: jolt }] }}>
          {p.flash || dark ? null : <Sweep s={s} turn={clock.turn} color={spent} />}
          <Rings s={s} act={p.act ?? null} heat={hot ? Math.round(heat * 4) / 4 : 0} dark={dark} reach={p.flying?.reach ?? -1} tier={p.flying?.tier ?? null} /></Animated.View>
        </Animated.View>
      ) : (
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0 }}><Svg width={s.W} height={s.H} viewBox={`0 0 ${s.W} ${s.H}`}>
          {p.slices?.length ? <Slices s={s} cats={p.slices} /> : null}
          <Bands s={s} dark={dark} cap={Boolean(p.slices)} />
        </Svg></View>
      )}
      {clock ? <><Shock s={s} beat={beat} heat={heat} mine={Boolean(hot)} />{p.flash || p.strip ? null : <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, transform: [{ translateX: jolt }] }}><Count s={s} secs={clock.secs} beat={beat} mine={Boolean(hot)} dark={dark} /></Animated.View>}</> : null}
      {clock ? <Hits s={s} act={p.act ?? null} /> : null}
      {clock && !p.strip ? <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: s.W, height: s.oy }, scale(1 + heat * 0.05)]}><Svg width={s.W} height={s.oy} viewBox={`0 0 ${s.W} ${s.oy}`}><Ellipse cx={s.ox} cy={s.oy} rx={s.rx0} ry={s.ry0} fill={dark ? C.ink : '#FFFFFF'} fillOpacity={dark ? 0.68 : 0.88} /></Svg></Animated.View> : null}
      {clock && p.charge && !dark && !p.flash ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: s.FW, height: s.oy, overflow: 'hidden' }}><Glows s={s} me={p.charge.me} foe={p.charge.foe} act={p.act ?? null} /></View> : null}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: s.FW, height: s.oy }}>
        <Labels items={placed.guides} dark={dark} only={p.flash} />{alarm && !(hit && !hidden) ? null : <Labels items={placed.marks} dark={dark} chip={Boolean(clock)} hit={hit} />}
        {hidden ? <Taken m={hidden} s={s} /> : null}
        {placed.more && !p.busy && !alarm ? <View style={{ position: 'absolute', right: s.ir + 8, top: s.topB + (s.kind === 'tall' && s.dial && s.W < 360 ? Math.floor(placed.marks.length / 2) * 23 : 2), backgroundColor: C.ink, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 3 }}><T s={13} f={F.bold} c={C.paper}>+{placed.more} more</T></View> : null}
      </View>
      {p.strip ?? <Animated.View pointerEvents="box-none" style={[{ position: 'absolute', left: s.ox - s.hw / 2, width: s.hw, top: s.oy - s.hh, alignItems: 'center' }, clock && scale(1 + heat * 0.06)]}>
        {p.before}
        <View accessible accessibilityRole="header" accessibilityLabel={p.title}>{s.fit.lines.map((l, i) => <T key={i} s={s.fit.size} lh={s.fit.lineHeight} f={s.fit.font} c={fg} style={{ textAlign: 'center' }} numberOfLines={1}>{l}</T>)}</View>
        {p.after}
      </Animated.View>}
      {/* under the controls, so it never covers them */}
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, height: s.oy, borderWidth: 4 + heat * 10, borderColor: C.alarm, opacity: hot && clock ? pulse : 0 }} />
      {hot && clock?.last ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, height: s.oy, borderWidth: 5, borderBottomWidth: 0, borderColor: C.alarm }} /> : null}
      {p.dock}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
        {p.ghosts ? Array.from({ length: 10 - seats.length }, (_, k) => <View key={k} style={{ position: 'absolute', left: x0 + s.slot * (((seats.length + k) % per) + 0.5) - s.head / 2, top: s.oy - up(seats.length + k) - s.head * 0.95 }}><Head i={seats.length + k} size={s.head} ghost /></View>) : null}
        {seats.map((q, i) => <Player key={q.id} p={q} s={s} up={p.ghosts ? up(i) : 0} x={x0 + s.slot * ((p.ghosts ? i % per : i) + 0.5)} act={i === act && q.lives > 0} look={act < 0 ? 0 : Math.sign(act - i)} />)}
      </View>
      {p.duel?.me && !p.strip ? <RivalSide r={p.duel.me} s={s} dark={dark} worried={clock?.last && hot} /> : null}
      {p.duel?.foe && !p.strip ? <RivalSide r={p.duel.foe} s={s} dark={dark} worried={!hot && clock != null && clock.secs <= 5} /> : null}
      {p.duel && s.kind === 'wide' && p.duel.others.length ? <View pointerEvents="none" style={{ position: 'absolute', right: s.ir + 30, top: s.topB + 14 }}><Others column list={p.duel.others} w={s.wing + 24} room={s.oy - s.topB - 14 - s.hero - 190} fg={fg} /></View> : null}
      {p.strip ? null : p.top}{p.over}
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
