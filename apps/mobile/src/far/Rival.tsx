import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import { Clover, Glow, Head } from './art';
import { clip, heroAt, type Sky } from './layout';
import type { Seat } from './Stage';
import { C, F } from './tokens';
import { T, useReducedMotion } from './ui';

export interface Rival extends Seat { points: number; place: number; typing?: string; bonus?: boolean }
const native = Platform.OS !== 'web';
const PLACE = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th'];

/** What a player is typing, live, above their head. */
function Bubble({ text, max, right, big }: { text: string; max: number; right?: boolean; big?: boolean }) {
  const px = big ? 28 : 18, shown = clip([...text].reverse().join(''), F.bold, px, max - 24); // keep the newest letters
  return (
    <View style={{ alignSelf: right ? 'flex-end' : 'flex-start', backgroundColor: C.paper, borderRadius: 14, borderBottomLeftRadius: right ? 14 : 3, borderBottomRightRadius: right ? 3 : 14, borderWidth: 2.5, borderColor: C.ink, paddingHorizontal: 9, paddingVertical: 2, maxWidth: max }}>
      <T s={px} lh={px * 1.28} f={F.bold} numberOfLines={1}>{[...shown].reverse().join('')}</T>
    </View>
  );
}

/** One side of the match: character, place, score and clover, always together. */
export const RivalSide = React.memo(function RivalSide({ r, s, dark, worried }: { r: Rival; s: Sky; dark?: boolean; worried?: boolean }) {
  const mine = Boolean(r.me), [hx, hy] = heroAt(s, mine), wide = s.kind === 'wide', short = s.kind === 'short', still = useReducedMotion(), fg = dark ? C.paper : C.ink;
  const hop = useRef(new Animated.Value(0)).current, hurt = useRef(new Animated.Value(0)).current, lives = useRef(r.lives), who = useRef(r.id), pts = useRef(r.points), [happy, setHappy] = useState(false);
  useEffect(() => {
    if (!r.active || still) { hop.setValue(0); return; }
    const a = Animated.loop(Animated.sequence([Animated.timing(hop, { toValue: 1, duration: 210, easing: Easing.out(Easing.quad), useNativeDriver: native }), Animated.timing(hop, { toValue: 0, duration: 210, easing: Easing.in(Easing.quad), useNativeDriver: native }), Animated.delay(480)]));
    a.start(); return () => a.stop();
  }, [r.active, still, hop]);
  /* The slit is alive: it breathes while they are up, flashes with every letter, and stutters when a leaf goes. */
  const glow = useRef(new Animated.Value(0)).current, letters = r.typing?.length ?? 0, stutter = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (still) { glow.setValue(r.active ? 0.7 : 0); return; }
    if (!r.active) { Animated.timing(glow, { toValue: 0, duration: 200, useNativeDriver: native }).start(); return; }
    const run = (toValue: number, duration: number) => Animated.timing(glow, { toValue, duration, easing: Easing.inOut(Easing.quad), useNativeDriver: native });
    if (letters) glow.setValue(1);
    const a = Animated.sequence([run(1, letters ? 1 : 160), Animated.loop(Animated.sequence([run(0.35, 620), run(0.85, 620)]))]);
    a.start(); return () => a.stop();
  }, [r.active, letters, still, glow]);
  useEffect(() => {
    const same = who.current === r.id, lost = same && r.lives < lives.current, won = same && r.points > pts.current;
    who.current = r.id; lives.current = r.lives; pts.current = r.points;
    if (lost && !still) { hurt.setValue(1); Animated.timing(hurt, { toValue: 0, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start(); }
    if (lost && !still) Animated.sequence([0.15, 1, 0.1, 0.8, 0.2, 1].map((toValue) => Animated.timing(stutter, { toValue, duration: 75, useNativeDriver: native }))).start();
    if (!won) return;
    setHappy(true); const t = setTimeout(() => setHappy(false), 1300); return () => clearTimeout(t);
  }, [r.id, r.lives, r.points, still, hurt, stutter]);
  const nameW = wide ? s.wing - 20 : short ? s.wing - s.hero - 10 : (s.FW - s.il - s.ir) / 2 - s.hero - 30, narrow = !wide && !short && s.FW < 360, clover = wide ? 54 : short ? 24 : narrow || s.row < 60 ? 26 : 34;
  const facts = (
    <View style={{ alignItems: mine ? 'flex-start' : 'flex-end' }}>
      <T s={wide ? 26 : 15} lh={wide ? 31 : 18} f={F.bold} c={fg} numberOfLines={1}>{clip(mine ? 'You' : r.name, F.bold, wide ? 26 : 15, nameW)}</T>
      <View style={{ flexDirection: mine ? 'row' : 'row-reverse', alignItems: 'center', gap: wide ? 10 : 5 }}>
        <T s={wide ? 58 : short ? 24 : narrow ? 28 : 32} lh={wide ? 60 : short ? 25 : 33} f={F.reg} c={fg}>{r.points}</T>
        <Animated.View style={{ transform: [{ scale: hurt.interpolate({ inputRange: [0, 1], outputRange: [1, 1.7] }) }, { rotate: hurt.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: ['0deg', '-18deg', '18deg', '-18deg', '0deg'] }) }] }}><Clover leaves={r.lives} size={clover} /></Animated.View>
      </View>
      {short || (!wide && s.row < 60) ? null : <View style={{ flexDirection: 'row', gap: 5 }}><Tag on={r.place === 1}>{PLACE[r.place - 1] ?? `${r.place}th`}</Tag>{r.bonus ? <Tag>+3 s</Tag> : null}</View>}
    </View>
  );
  const head = <Animated.View style={{ transform: [{ translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, -s.hero * 0.1] }) }] }}><Animated.View style={{ opacity: stutter }}><Head i={r.i} size={s.hero} look={mine ? 1 : -1} out={r.lives < 1} mood={happy ? 'happy' : worried ? 'worried' : 'calm'} /></Animated.View>{r.lives > 0 ? <Animated.View style={{ position: 'absolute', left: 0, top: 0, opacity: glow }}><Glow i={r.i} size={s.hero} look={mine ? 1 : -1} /></Animated.View> : null}</Animated.View>;
  const bubble = r.typing && !(mine && !wide && !short && s.row < 60) ? <Bubble text={r.typing} max={wide ? s.wing + 60 : short ? 200 : (s.FW - s.il - s.ir) / 2 - 14} right={!mine} big={wide} /> : null;
  const label = `${mine ? 'You' : r.name}: ${PLACE[r.place - 1]}, ${r.points} points, ${r.lives} leaves${r.active ? ', up now' : ''}`;
  if (wide) return <View accessible accessibilityLabel={label} pointerEvents="none" style={{ position: 'absolute', [mine ? 'left' : 'right']: mine ? hx : s.W - hx - s.hero, bottom: s.H - s.oy - s.hero * 0.06, alignItems: mine ? 'flex-start' : 'flex-end', gap: 6 }}>{facts}{bubble}{head}</View>;
  return (
    <View accessible accessibilityLabel={label} pointerEvents="none" style={{ position: 'absolute', ...(narrow ? { bottom: s.H - s.oy + 2 } : { top: hy }), [mine ? 'left' : 'right']: mine ? hx : s.W - hx - s.hero, flexDirection: mine ? 'row' : 'row-reverse', alignItems: narrow ? 'flex-end' : 'center', gap: 6 }}>
      {head}{facts}
      {bubble ? <View style={{ position: 'absolute', bottom: narrow && s.row >= 60 ? 78 : s.hero + 1, [mine ? 'left' : 'right']: 0 }}>{bubble}</View> : null}
    </View>
  );
});
export const Tag = ({ children, on }: { children: React.ReactNode; on?: boolean }) => <View style={{ backgroundColor: on ? C.sun : C.paper, borderWidth: 2, borderColor: C.ink, borderRadius: 9, paddingHorizontal: 7, marginTop: 2 }}><T s={14} lh={18} f={F.bold}>{children}</T></View>;

/** Everyone else in the match, ranked, with score and leaves. */
export const Others = React.memo(function Others({ list, w, column, fg, room = 400 }: { list: Rival[]; w: number; column?: boolean; fg: string; room?: number }) {
  const each = column ? w : Math.max(36, Math.min(48, w / Math.max(1, list.length))), row = Math.max(34, Math.min(54, room / Math.max(1, list.length) - 5)), fit = column ? Math.max(1, Math.floor(room / (row + 5))) : Math.max(1, Math.floor(w / each)), shown = list.length > fit ? list.slice(0, fit - 1) : list;
  return (
    <View style={{ width: w, flexDirection: column ? 'column' : 'row', justifyContent: 'center', gap: column ? 5 : 0 }}>
      {shown.map((r) => column ? (
        <View key={r.id} accessible accessibilityLabel={`${r.name}: ${r.points} points, ${r.lives} leaves`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255,255,255,0.6)', borderRadius: 16, paddingHorizontal: 10, height: row }}>
          <T s={20} f={F.reg} style={{ width: 32 }}>{r.place}</T><Head i={r.i} size={row * 0.86} look={-0.6} out={r.lives < 1} /><T s={20} f={F.bold} numberOfLines={1} style={{ flex: 1 }}>{r.name}</T><Clover leaves={r.lives} size={28} /><T s={Math.min(24, row * 0.52)} f={F.reg}>{r.points}</T></View>
      ) : (
        <View key={r.id} accessible accessibilityLabel={`${r.name}: ${r.points} points, ${r.lives} leaves`} style={{ width: each, alignItems: 'center' }}><Head i={r.i} size={28} out={r.lives < 1} /><View style={{ flexDirection: 'row', alignItems: 'center' }}><Clover leaves={r.lives} size={26} /><T s={15} lh={18} f={F.bold} c={fg}>{r.points}</T></View></View>
      ))}
      {shown.length < list.length ? <View style={{ width: each, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' }}><T s={16} f={F.bold} c={fg}>+{list.length - shown.length}</T></View> : null}
    </View>
  );
});
