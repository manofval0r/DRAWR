import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';
import { Head } from './art';
import { fitText } from './layout';
import { RAYS } from './Climb';
import type { Rival } from './Rival';
import { VISORS } from './visors';
import { C } from './tokens';
import { T } from './ui';

export const HANDOVER_MS = 820;
/** The turn changes hands: whoever is up charges across the sky in their own colour and drags the new turn in behind them. You come from your side, rivals from theirs. */
export function Handover({ who, W, H, onDone }: { who: Rival; W: number; H: number; onDone: () => void }) {
  const v = useRef(new Animated.Value(0)).current, done = useRef(onDone); done.current = onDone;
  useEffect(() => {
    const step = (toValue: number, duration: number, easing: (n: number) => number) => Animated.timing(v, { toValue, duration, easing, useNativeDriver: Platform.OS !== 'web' });
    const a = Animated.sequence([step(1, 230, Easing.out(Easing.cubic)), step(1.12, 300, Easing.linear), step(2, 290, Easing.in(Easing.cubic))]);
    a.start(({ finished }) => finished && done.current()); return () => a.stop();
  }, [v]);
  const dir = who.me ? 1 : -1, cut = Math.min(150, H * 0.28), P = W + cut * 2 + 90, stack = W < H * 1.25, size = stack ? Math.min(W * 0.86, H * 0.56) : Math.min(H * 0.86, W * 0.5, 560), text = fitText(who.me ? 'Your turn' : who.name, stack ? W - 36 : Math.max(120, W - size - 60), H * (stack ? 0.36 : 0.6), stack ? W * 0.3 : Math.min(230, W * 0.2), 2);
  const rays = stack ? W / 2 : H; // a phone shows the whole star, so no spoke is cut by the edge
  const color = VISORS[who.i % 10]!.color, bar = (from: number, to: number) => `${from + cut},0 ${to + cut},0 ${to},${H} ${from},${H}`;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, overflow: 'hidden' }}>
      <Animated.View style={{ position: 'absolute', top: 0, left: (W - P) / 2, width: P, height: H, transform: [{ translateX: v.interpolate({ inputRange: [0, 1, 1.12, 2], outputRange: [-dir * P, 0, dir * W * 0.03, dir * P] }) }] }}>
        <Svg width={P} height={H} style={dir < 0 ? { transform: [{ scaleX: -1 }] } : undefined}><Polygon points={bar(0, P - cut)} fill={C.ink} /><Polygon points={bar(18, P - cut - 16)} fill={C.paper} /><Polygon points={bar(44, P - cut - 34)} fill={color} /></Svg>
        <View style={{ position: 'absolute', left: (P - W) / 2, width: W, top: 0, bottom: 0, overflow: 'hidden', flexDirection: stack ? 'column' : dir > 0 ? 'row' : 'row-reverse', alignItems: 'center', justifyContent: stack ? 'space-between' : 'center', gap: 14 }}>
          <Svg width={rays * 2} height={rays * 2} viewBox="0 0 100 100" style={{ position: 'absolute', left: (stack ? W / 2 : dir > 0 ? W * 0.72 : W * 0.28) - rays, top: H - size / 2 - rays }}><Polygon points={RAYS} fill="#FFFFFF" fillOpacity={0.45} /></Svg>
          <View style={{ position: 'relative', paddingTop: stack ? H * 0.12 : 0, alignItems: stack ? 'center' : dir > 0 ? 'flex-end' : 'flex-start' }}>{text.lines.map((l) => <T key={l} s={text.size} lh={text.lineHeight} f={text.font}>{l}</T>)}</View>
          <View style={{ position: 'relative', alignSelf: stack ? 'center' : 'flex-end' }}><Head i={who.i} size={size} look={dir} mood="happy" /></View>
        </View>
      </Animated.View>
    </View>
  );
}
