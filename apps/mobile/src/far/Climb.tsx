import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import Svg, { Path, Polygon } from 'react-native-svg';
import { VISORS } from './visors';
import { Clover, Head, Icon } from './art';
import { clip, fitText } from './layout';
import type { Rival } from './Rival';
import { C, F } from './tokens';
import { T, useReducedMotion } from './ui';

export const RAYS = Array.from({ length: 36 }, (_, i) => { const a = (Math.PI * i) / 18, r = i % 2 ? 26 : 50; return `${50 + r * Math.cos(a)},${50 + r * Math.sin(a)}`; }).join(' ');

function Column({ r, w, h, head, gap, delay, crown, badge, done, tight, bare }: { r: Rival; w: number; h: number; head: number; gap: number; delay: number; crown?: boolean; badge?: string; done?: boolean; tight?: boolean; /** Too low for the gap line. */ bare?: boolean }) {
  const v = useRef(new Animated.Value(0)).current, still = useReducedMotion(), roomy = w >= 74;
  useEffect(() => { Animated.timing(v, { toValue: h, duration: still ? 0 : 750, delay: still ? 0 : delay, easing: Easing.out(Easing.back(1.1)), useNativeDriver: Platform.OS !== 'web' }).start(); }, [h, delay, still, v]);
  const line = w > 110 ? 21 : 17;
  return (
    <Animated.View accessible accessibilityLabel={`${r.place}: ${r.me ? 'You' : r.name}, ${r.points} points, ${r.lives} leaves${gap ? `, ${gap} behind` : ''}${badge ? `, ${badge}` : ''}`} style={{ position: 'absolute', left: 0, top: 0, width: w, alignItems: 'center', transform: [{ translateY: Animated.multiply(v, -1) }] }}>
      <View style={{ position: 'absolute', bottom: '100%', alignItems: 'center', width: w }}>
        {crown ? <Svg width={head * 0.62} height={head * 0.36} viewBox="0 0 50 28" style={{ marginBottom: -head * 0.05 }}><Path d="M4 25V5l11 9 10-12 10 12 11-9v20z" fill={C.sun} stroke={C.ink} strokeWidth={3} strokeLinejoin="round" /></Svg> : null}
        {done ? <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: C.leaf, borderWidth: 2.5, borderColor: C.ink, alignItems: 'center', justifyContent: 'center', marginBottom: 2 }}><Icon name="tick" size={17} color={C.paper} /></View> : null}
        <Head i={r.i} size={head} mood={crown ? 'happy' : 'calm'} out={!crown && r.lives < 1} look={crown ? 0 : -0.8} />
      </View>
      <View style={{ width: w - 6, height: 2000, backgroundColor: VISORS[r.i % 10]!.color, borderWidth: 3, borderColor: C.ink, borderTopLeftRadius: 16, borderTopRightRadius: 16, alignItems: 'center', paddingTop: 6 }}>
        <T s={tight ? 26 : Math.min(w * 0.42, crown ? 60 : 48)} f={F.reg}>{r.points}</T>
        {roomy ? <T s={line} lh={line + 4} f={F.bold} numberOfLines={1}>{clip(r.me ? 'You' : r.name, F.bold, line, w - 12)}</T> : null}
        <Clover leaves={r.lives} size={tight ? 26 : Math.min(44, w * 0.6)} />
        {roomy ? null : <View style={{ width: 80, height: 80, alignItems: 'center', justifyContent: 'center' }}><T s={16} f={F.bold} numberOfLines={1} style={{ width: 78, transform: [{ rotate: '90deg' }] }}>{clip(r.me ? 'You' : r.name, F.bold, 16, 76)}</T></View>}
        {roomy && !bare && gap > 0 ? <T s={w < 84 ? 13 : tight ? 14 : w > 110 ? 18 : 15} lh={tight ? 17 : w > 110 ? 23 : 19} f={F.bold} numberOfLines={1}>{gap} behind</T> : null}
        {roomy && !tight && badge ? <View style={{ backgroundColor: C.paper, borderWidth: 2, borderColor: C.ink, borderRadius: 9, paddingHorizontal: 6, marginTop: 4 }}><T s={14} lh={18} f={F.bold} style={{ textAlign: 'center' }}>{badge}</T></View> : null}
      </View>
    </Animated.View>
  );
}

/** Light turning slowly behind the winner. */
function Shine({ size, x, y }: { size: number; x: number; y: number }) {
  const v = useRef(new Animated.Value(0)).current, still = useReducedMotion();
  useEffect(() => { if (still) return; const a = Animated.loop(Animated.timing(v, { toValue: 1, duration: 40000, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web' })); a.start(); return () => a.stop(); }, [still, v]);
  return <Animated.View pointerEvents="none" style={{ position: 'absolute', left: x - size / 2, top: y - size / 2, transform: [{ rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}><Svg width={size} height={size} viewBox="0 0 100 100"><Polygon points={RAYS} fill="#FFFFFF" fillOpacity={0.35} /></Svg></Animated.View>;
}
/** One burst of flat shards in the winner's colour as the columns arrive. */
function Shards({ W, H, x, y, color }: { W: number; H: number; x: number; y: number; color: string }) {
  const v = useRef(new Animated.Value(0)).current, still = useReducedMotion();
  useEffect(() => { if (!still) Animated.timing(v, { toValue: 1, duration: 2400, delay: 650, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web' }).start(); }, [still, v]);
  if (still) return null;
  return <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>{Array.from({ length: 26 }, (_, i) => {
    const a = i * 2.4, far = (0.25 + ((i * 37) % 100) / 135) * W, dx = Math.cos(a) * far * 0.7, up = H * (0.12 + ((i * 53) % 100) / 320), size = 9 + (i % 4) * 5;
    return <Animated.View key={i} style={{ position: 'absolute', left: x - size / 2, top: y, width: size, height: size * (i % 3 ? 0.55 : 1), backgroundColor: [color, '#FFFFFF', C.ink][i % 3], opacity: v.interpolate({ inputRange: [0, 0.02, 0.8, 1], outputRange: [0, 1, 1, 0] }), transform: [{ translateX: v.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, dx * 0.75, dx] }) }, { translateY: v.interpolate({ inputRange: [0, 0.15, 0.3, 0.6, 1], outputRange: [0, -up * 0.8, -up, H * 0.16, H * 0.95] }) }, { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${(i % 2 ? 1 : -1) * (400 + i * 30)}deg`] }) }] }} />;
  })}</View>;
}

/** Everyone on the board, as high as their score. Results use it to end a match; Same Prompt uses it live. */
export function Climb({ W, H, seats, title, sub, badges, crown = true, done }: { W: number; H: number; seats: Rival[]; title?: string; sub?: string; badges?: Record<string, string>; crown?: boolean; /** Who has locked in an answer. */ done?: string[] }) {
  const ranked = [...seats].sort((a, b) => a.place - b.place), n = Math.max(1, ranked.length), top = ranked[0];
  /* three make a podium; more stand in rank order, best first */
  const order: Rival[] = []; ranked.forEach((r, i) => (n <= 3 && i % 2 ? order.unshift(r) : order.push(r)));
  const w = Math.min(W > 900 ? 190 : 124, (W - 12) / n), head = Math.min(w * 0.92, H * 0.24, 150), side = title && W > H * 1.6 && H < 430;
  const fit = title ? fitText(title, side ? W * 0.42 : W - 40, H * (side ? 0.34 : 0.17), side ? 48 : Math.min(130, W * 0.17), 2) : null, area = side ? W * 0.55 : W, cw = Math.min(w, (area - 12) / n), hd = Math.min(head, cw * 0.95), headH = side ? 6 : (fit?.height ?? 0) + (sub ? (W > 900 ? 42 : 34) : 0) + 6;
  const base = Math.min(cw < 74 ? 150 : 162, H * (side || H < 330 ? 0.38 : 0.44)), room = Math.max(10, H - headH - hd * (crown ? 1.4 : 1.05) - (done ? 36 : 0) - base), max = Math.max(1, top?.points ?? 1), x0 = (side ? W - area : 0) + (area - cw * n) / 2;
  return (
    <View style={{ width: W, height: H }}>{/* light and shards run up behind the top bar; only the columns are cut at the ground */}
      {crown && top ? <Shine size={H * 1.9} x={x0 + cw * (order.indexOf(top) + 0.5)} y={headH + hd * 0.7} /> : null}
      {crown && top ? <Shards W={W} H={H} x={x0 + cw * (order.indexOf(top) + 0.5)} y={headH + hd} color={VISORS[top.i % 10]!.color} /> : null}
      {fit ? <View style={side ? { position: 'absolute', left: 16, width: W * 0.43, top: H * 0.22 } : { alignItems: 'center' }}><View accessible accessibilityRole="header" accessibilityLabel={title}>{fit.lines.map((l, i) => <T key={i} s={fit.size} lh={fit.lineHeight} f={fit.font} style={{ textAlign: side ? 'left' : 'center' }}>{l}</T>)}</View>{sub ? <T s={W > 900 ? 26 : 18} lh={W > 900 ? 36 : 28} f={F.bold} style={{ textAlign: side ? 'left' : 'center' }}>{sub}</T> : null}</View> : null}
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' }}>{order.map((r, i) => <View key={r.id} style={{ position: 'absolute', left: x0 + cw * i, top: H, width: cw }}><Column r={r} w={cw} head={hd} h={base + room * (Math.max(0, r.points) / max)} gap={(top?.points ?? 0) - r.points} delay={(n - r.place) * 110} crown={crown && r === top} done={done?.includes(r.id)} tight={base < 130} bare={base < 104} badge={badges?.[r.id]} /></View>)}</View>
    </View>
  );
}
