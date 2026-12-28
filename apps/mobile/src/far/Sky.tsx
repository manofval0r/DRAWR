import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { RarityTier } from '@deepcut/shared';
import { LEAF } from './art';
import type { Sky } from './layout';
import { C, TIERS } from './tokens';
import { useReducedMotion } from './ui';
import { VISORS } from './visors';

/* The sky answers everything that happens. Moving parts are plain views driven off the JS thread, so it stays smooth on a slow phone. */
const native = Platform.OS !== 'web';
const go = (v: Animated.Value, toValue: number, duration: number, easing = Easing.out(Easing.quad)) => Animated.timing(v, { toValue, duration, easing, useNativeDriver: native });

/** Something that just happened. `n` changes every time, so the same thing twice reacts twice. */
export type SkyHit = { kind: 'wrong' } | { kind: 'taken'; word: string } | { kind: 'land'; tier: RarityTier } | { kind: 'leaf'; mine: boolean };
export type SkyAct = SkyHit & { n: number };
export interface Charge { i: number; letters: number }

/** What the message under the question means for the sky. */
export function verdict(notice: string | null | undefined): SkyHit | null {
  const taken = notice?.match(/^"(.+)" already drawn/);
  if (taken) return { kind: 'taken', word: taken[1]! };
  return notice && /did not match|Did you mean|locked out/.test(notice) ? { kind: 'wrong' } : null;
}

/** Time spent, as a slab of colour that turns about the middle of the horizon. */
export const Sweep = ({ s, turn, color }: { s: Sky; turn: Animated.Value; color: string }) => <Animated.View pointerEvents="none" style={{ position: 'absolute', left: s.ox - s.W - s.H, top: s.oy, width: (s.W + s.H) * 2, height: s.W + s.H, backgroundColor: color, transformOrigin: 'top', transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) }] }} />;

/** The five bands. They light up under an answer, flinch at a wrong one and close in as time runs out. Nothing moves while nothing happens, which is what keeps phones cool. */
export const Rings = React.memo(function Rings({ s, act, heat, dark, reach, tier }: { s: Sky; act: SkyAct | null; heat: number; dark?: boolean; /** How many bands the flying answer has passed, or -1. */ reach: number; tier: RarityTier | null }) {
  const still = useReducedMotion(), size = useMemo(() => [0, 1, 2, 3, 4].map(() => new Animated.Value(0)), []), lit = useMemo(() => [0, 1, 2, 3, 4].map(() => new Animated.Value(0)), []), tight = useRef(new Animated.Value(0)).current;
  /* the sky closes in as time runs out */
  useEffect(() => { if (!still) go(tight, heat > 0.5 ? (heat - 0.5) * 2 : 0, 500).start(); }, [heat, still, tight]);
  const passed = useRef(-1);
  useEffect(() => {
    for (let i = passed.current + 1; i <= reach; i++) { go(lit[i]!, 1, still ? 1 : 90).start(); if (!still) Animated.sequence([go(size[i]!, 1, 90), Animated.spring(size[i]!, { toValue: 0, friction: 4, tension: 90, useNativeDriver: native })]).start(); }
    if (reach < 0 && passed.current >= 0) lit.forEach((v) => v.setValue(0));
    passed.current = reach;
  }, [reach, still, lit, size]);
  useEffect(() => {
    if (!act || still) return;
    if (act.kind === 'land') return;
    const by = act.kind === 'wrong' ? -1.5 : act.kind === 'leaf' ? -2.4 : 0.6;
    /* a flinch runs from the outside in */
    size.forEach((v, i) => Animated.sequence([Animated.delay((4 - i) * 22), go(v, by, 80), Animated.spring(v, { toValue: 0, friction: 3.2, tension: 110, useNativeDriver: native })]).start());
  }, [act, still, size]);
  const color = tier === 'common' ? '#C9D1E6' : tier ? TIERS[tier].fill : undefined;
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, height: s.oy, transformOrigin: 'bottom', transform: [{ scale: tight.interpolate({ inputRange: [0, 1], outputRange: [1, 0.86] }) }] }}>
      {[4, 3, 2, 1, 0].map((i) => {
        const rx = s.rx0 + s.track * 0.9 + (i + 1) * s.stepx, ry = s.ry0 + s.track + (i + 1) * s.step, round = { position: 'absolute' as const, left: 0, top: 0, right: 0, bottom: 0, borderRadius: ry };
        const scale = Animated.add(1, Animated.multiply(size[i]!, 0.07));
        return (
          <Animated.View key={i} style={{ position: 'absolute', left: s.ox - ry, top: s.oy - ry, width: ry * 2, height: ry * 2, transform: [{ scaleX: rx / ry }, { scale }] }}>
            <View style={[round, { backgroundColor: '#FFFFFF', opacity: dark ? 0.06 : 0.2 }]} />
            {tier ? <Animated.View style={[round, { backgroundColor: color, opacity: Animated.multiply(lit[i]!, 0.85) }]} /> : null}
          </Animated.View>
        );
      })}
    </Animated.View>
  );
});

/** Typing charges a glow in the player's own colour, out from their side. Letting go of the word empties it. */
export function Glows({ s, me, foe, act }: { s: Sky; me: Charge | null; foe: Charge | null; act: SkyAct | null }) {
  return <>{me ? <Glow s={s} i={me.i} letters={me.letters} left act={act} /> : null}{foe ? <Glow s={s} i={foe.i} letters={foe.letters} act={null} /> : null}</>;
}
const Glow = React.memo(function Glow({ s, i: who, letters, left, act }: { s: Sky; i: number; letters: number; left?: boolean; act: SkyAct | null }) {
  const v = useRef(new Animated.Value(0)).current, still = useReducedMotion(), was = useRef(0), pings = useMemo(() => [1, 1, 1, 1].map((n) => new Animated.Value(n)), []), R = Math.max(s.FW * 0.62, s.oy * 0.5), P = Math.max(s.FW, s.oy) * 1.15, full = Math.min(1, letters ? 0.3 + letters * 0.09 : 0);
  useEffect(() => {
    if (still) { v.setValue(full * 0.8); return; }
    (full ? Animated.spring(v, { toValue: full, friction: 6, tension: 80, useNativeDriver: native }) : go(v, 0, 240)).start();
    if (letters > was.current) { const p = pings[letters % pings.length]!; p.setValue(0); go(p, 1, 620).start(); }
    was.current = letters;
  }, [letters, full, still, v, pings]);
  useEffect(() => { if (act?.kind === 'wrong' && !still) Animated.sequence([go(v, 0, 130), Animated.delay(260), go(v, full, 300)]).start(); }, [act]); // eslint-disable-line react-hooks/exhaustive-deps
  const { light, color } = VISORS[who % VISORS.length]!, x = left ? s.il + s.hero * 0.6 : s.FW - s.ir - s.hero * 0.6, y = s.oy - s.hero * 0.5;
  /* each letter sends a ring across the whole sky; four are enough to overlap at full typing speed */
  return (
    <>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: x - R, top: y - R, width: R * 2, height: R * 2, opacity: v.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 0.16, 0.36], extrapolate: 'clamp' }), transform: [{ scale: v }] }}>
        {[1, 0.55].map((k) => <View key={k} style={{ position: 'absolute', left: R * (1 - k), top: R * (1 - k), width: R * 2 * k, height: R * 2 * k, borderRadius: R * k, backgroundColor: color }} />)}
      </Animated.View>
      {still ? null : pings.map((p, i) => <Animated.View key={`p${i}`} pointerEvents="none" style={{ position: 'absolute', left: x - P, top: y - P, width: P * 2, height: P * 2, borderRadius: P, borderWidth: P * 0.035, borderColor: i % 2 ? light : '#FFFFFF', opacity: p.interpolate({ inputRange: [0, 0.08, 1], outputRange: [0, 0.95, 0] }), transform: [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [0.08, 1] }) }] }} />)}
    </>
  );
});

/** Sideways jolt for the sky and the number when an answer is refused. */
export function useJolt(act: SkyAct | null | undefined) {
  const v = useRef(new Animated.Value(0)).current, still = useReducedMotion();
  useEffect(() => { if (act?.kind === 'wrong' && !still) Animated.sequence([-1, 0.9, -0.7, 0.5, -0.25, 0].map((n) => go(v, n, 48))).start(); }, [act, still, v]);
  return v.interpolate({ inputRange: [-1, 1], outputRange: [-18, 18] });
}

/** Hits over the whole sky: a red recoil, a landing ring, a leaf falling through. */
export const Hits = React.memo(function Hits({ s, act }: { s: Sky; act: SkyAct | null }) {
  const v = useRef(new Animated.Value(1)).current, still = useReducedMotion();
  useEffect(() => { if (!act) return; v.setValue(0); go(v, 1, act.kind === 'leaf' ? 1250 : act.kind === 'land' ? 700 : 420, Easing.linear).start(); }, [act, v]);
  if (!act || act.kind === 'taken') return null;
  const veil = act.kind === 'land' ? null : <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: act.kind === 'leaf' ? C.ink : '#FF3B1F', opacity: v.interpolate({ inputRange: [0, 0.08, act.kind === 'leaf' ? 0.45 : 1, 1], outputRange: [0, act.kind === 'leaf' ? 0.62 : 0.6, act.kind === 'leaf' ? 0.12 : 0, 0] }) }} />;
  const box = { position: 'absolute' as const, left: 0, top: 0, width: s.FW, height: s.oy, overflow: 'hidden' as const };
  if (still) return <View pointerEvents="none" style={box}>{veil}</View>;
  if (act.kind === 'leaf') {
    const size = Math.min(s.FW * 0.62, s.oy * 0.7, 420), x = act.mine ? s.FW * 0.3 : s.FW * 0.7;
    return (
      <View pointerEvents="none" style={box}>{veil}
        <Animated.View style={{ position: 'absolute', left: x - size / 2, top: -size, transform: [{ translateY: v.interpolate({ inputRange: [0, 0.12, 1], outputRange: [size * 0.55, size * 0.9, s.oy + size * 1.2], easing: Easing.in(Easing.quad) }) }, { translateX: v.interpolate({ inputRange: [0, 0.3, 0.55, 0.8, 1], outputRange: [0, 26, -22, 20, -10] }) }, { rotate: v.interpolate({ inputRange: [0, 0.35, 0.7, 1], outputRange: ['0deg', '38deg', '-24deg', '60deg'] }) }] }}>
          <Svg width={size} height={size} viewBox="-13 -16 26 18"><Path d={LEAF} fill={C.leaf} stroke={C.ink} strokeWidth={0.9} /></Svg>
        </Animated.View>
      </View>
    );
  }
  if (act.kind !== 'land') return <View pointerEvents="none" style={box}>{veil}</View>;
  const D = Math.hypot(s.FW, s.oy) * 1.2, rings = TIERS[act.tier].i + 1;
  return (
    <View pointerEvents="none" style={box}>
      {Array.from({ length: rings }, (_, k) => { const a = k * 0.1; return <Animated.View key={k} style={{ position: 'absolute', left: s.ox - D / 2, top: s.oy - D / 2, width: D, height: D, borderRadius: D / 2, borderWidth: D * 0.022, borderColor: k % 2 ? C.ink : '#FFFFFF', opacity: v.interpolate({ inputRange: [a, a + 0.05, 0.6 + a, 1], outputRange: [0, 0.8, 0, 0], extrapolate: 'clamp' }), transform: [{ scale: v.interpolate({ inputRange: [a, 0.6 + a], outputRange: [0.3, 1.5], extrapolate: 'clamp' }) }] }} />; })}
    </View>
  );
});
