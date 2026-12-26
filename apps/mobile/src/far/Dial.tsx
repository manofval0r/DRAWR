import React, { useEffect, useRef } from 'react';
import { Animated, Platform, View } from 'react-native';
import Svg, { Circle, Polygon } from 'react-native-svg';
import { C, F } from './tokens';
import { T, useReducedMotion } from './ui';

const burst = (n: number, r: number) => Array.from({ length: n * 2 }, (_, i) => { const a = (Math.PI * i) / n, q = i % 2 ? r : 49; return `${50 + q * Math.cos(a)},${50 + q * Math.sin(a)}`; }).join(' ');
const SOFT = burst(16, 43), SPIKY = burst(12, 35);
export type Stage3 = 'calm' | 'warning' | 'critical';
export const stageOf = (secs: number): Stage3 => (secs <= 5 ? 'critical' : secs <= 10 ? 'warning' : 'calm');

/** Three unmistakable stages. Calm: a dark sun with a full ring. Warning: rays, white face. Critical: red spikes, bigger, shaking on every beat. */
export function Dial({ size, f, secs, beat, mine }: { size: number; f: number; secs: number; beat: number; mine: boolean }) {
  const st = mine ? stageOf(secs) : 'calm', v = useRef(new Animated.Value(0)).current, still = useReducedMotion(), native = Platform.OS !== 'web';
  useEffect(() => {
    if (!beat || still) return;
    v.setValue(0);
    Animated.sequence([Animated.timing(v, { toValue: 1, duration: 80, useNativeDriver: native }), Animated.timing(v, { toValue: 0.35, duration: 70, useNativeDriver: native }), Animated.timing(v, { toValue: 0.7, duration: 60, useNativeDriver: native }), Animated.timing(v, { toValue: 0, duration: 160, useNativeDriver: native })]).start();
  }, [beat, still, v, native]);
  const hot = st === 'critical', len = 2 * Math.PI * 38;
  return (
    <Animated.View accessible accessibilityRole="timer" accessibilityLabel={`${secs} seconds left`} style={{ width: size, height: size, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [hot ? 1.18 : st === 'warning' ? 1.1 : 1, hot ? 1.5 : 1.3] }) }, { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', hot ? '9deg' : '0deg'] }) }] }}>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
        {st === 'calm' ? <Circle cx={50} cy={50} r={47} fill={C.ink} /> : <Polygon points={hot ? SPIKY : SOFT} fill={hot ? C.alarm : C.sunSpent} stroke={C.ink} strokeWidth={3.5} strokeLinejoin="round" />}
        {st === 'warning' ? <Circle cx={50} cy={50} r={35} fill={C.paper} /> : null}
        {hot ? null : <><Circle cx={50} cy={50} r={38} fill="none" stroke={st === 'calm' ? '#4A4660' : '#FFD9CF'} strokeWidth={7} /><Circle cx={50} cy={50} r={38} fill="none" stroke={st === 'calm' ? C.sun : C.ink} strokeWidth={7} strokeLinecap="round" strokeDasharray={`${Math.max(0.1, len * (1 - f))} ${len}`} transform="rotate(-90 50 50)" /></>}
      </Svg>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><T s={size * (hot ? 0.56 : 0.4)} lh={size * 0.62} f={F.reg} c={st === 'warning' ? C.ink : C.paper}>{secs}</T></View>
    </Animated.View>
  );
}
