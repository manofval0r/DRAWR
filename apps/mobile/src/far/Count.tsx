import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import { textWidth, type Sky } from './layout';
import { C, F } from './tokens';
import { T, useReducedMotion } from './ui';

const native = Platform.OS !== 'web';
const run = (v: Animated.Value, toValue: number, duration: number, easing = Easing.out(Easing.quad)) => Animated.timing(v, { toValue, duration, easing, useNativeDriver: native });

/** The clock is the background: a number as big as the sky, behind the question. It grows as time runs out, and from ten down every second slams in. */
export const Count = React.memo(function Count({ s, secs, beat, mine, dark }: { s: Sky; secs: number; beat: number; mine: boolean; dark?: boolean }) {
  const slam = useRef(new Animated.Value(0)).current, thump = useRef(new Animated.Value(0)).current, still = useReducedMotion(), late = secs <= 10, end = secs <= 5;
  useEffect(() => {
    if (still || !late) { slam.setValue(0); return; }
    slam.setValue(1); run(slam, 0, end ? 230 : 280, Easing.out(Easing.back(2.2))).start();
  }, [secs, late, end, still, slam]);
  useEffect(() => {
    if (!beat || still) return;
    Animated.sequence([run(thump, 1, 70), run(thump, 0.3, 90), run(thump, 0.75, 60), run(thump, 0, 200)]).start();
  }, [beat, still, thump]);
  /* room above the question; the number is allowed to stand behind its top edge */
  const top = s.topB + (s.kind === 'wide' ? 26 : s.kind === 'short' ? 2 : 14), room = s.oy - s.hh - top, grow = secs > 10 ? 0 : (10 - secs) / 10, W = s.FW - s.il - s.ir, tall = room * (0.96 + grow * 0.24) + (s.kind === 'short' ? 22 : 8);
  const size = Math.min(tall / 0.74, (W * (0.62 + grow * 0.3)) / (textWidth(`${Math.max(10, secs)}`, F.reg, 100) / 100)), cy = top + Math.max(room / 2, size * 0.37);
  const color = dark ? '#3A3458' : !mine ? (end ? '#2F86C2' : '#6DB9E8') : end ? '#D4260F' : late ? '#F4552F' : '#F5AE00';
  return (
    <View pointerEvents="none" accessible accessibilityRole="timer" accessibilityLabel={`${secs} seconds left`} style={{ position: 'absolute', left: s.il, width: W, top: cy - size * 0.6, height: size * 1.2, alignItems: 'center', justifyContent: 'center' }}>
      {/* swells down towards the question, never up into the scores */}
      <Animated.View style={{ transformOrigin: 'top', opacity: slam.interpolate({ inputRange: [0, 1], outputRange: [1, 0.25], extrapolate: 'clamp' }), transform: [{ scale: Animated.add(slam.interpolate({ inputRange: [0, 1], outputRange: [1, end ? 1.9 : 1.45] }), thump.interpolate({ inputRange: [0, 1], outputRange: [0, end ? 0.32 : 0.16] })) }] }}>
        <T s={size} lh={size * 1.2} f={F.reg} c={color} numberOfLines={1} style={{ width: textWidth(`${secs}`, F.reg, size) * 1.12, textAlign: 'center' }}>{secs}</T>
      </Animated.View>
    </View>
  );
});

/** The heartbeat: a ring bursts out of the hill and the sky floods red, harder with every second lost. */
export const Shock = React.memo(function Shock({ s, beat, heat, mine }: { s: Sky; beat: number; heat: number; mine: boolean }) {
  const ring = useRef(new Animated.Value(1)).current, flood = useRef(new Animated.Value(0)).current, still = useReducedMotion(), D = Math.hypot(s.FW, s.oy) * 1.25;
  useEffect(() => {
    if (!beat || still || !mine) return;
    ring.setValue(0); run(ring, 1, 620).start();
    Animated.sequence([run(flood, 1, 60), run(flood, 0.35, 90), run(flood, 0.8, 60), run(flood, 0, 260)]).start();
  }, [beat, still, mine, ring, flood]);
  if (!mine) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: s.FW, height: s.oy, overflow: 'hidden' }}>
      <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#FF3B1F', opacity: flood.interpolate({ inputRange: [0, 1], outputRange: [0, 0.18 + heat * 0.42] }) }} />
      {[1, 0.72].map((k) => <Animated.View key={k} style={{ position: 'absolute', width: D, height: D, left: s.ox - D / 2, top: s.oy - D / 2, borderRadius: D / 2, borderWidth: D * (0.02 + heat * 0.035), borderColor: k === 1 ? '#FFFFFF' : C.alarm, opacity: ring.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.75, 0] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.25 * k, 1.5 * k] }) }] }} />)}
    </View>
  );
});
