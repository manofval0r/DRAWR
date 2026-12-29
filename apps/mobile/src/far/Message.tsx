import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import { Head } from './art';
import { Dock, TopBar, usePanel } from './Pick';
import { textWidth } from './layout';
import { Stage } from './Stage';
import { F } from './tokens';
import { IconBtn, Row, T, useReducedMotion } from './ui';

/** A whole screen with one thing to say and what you can do about it. Buttons are the children. */
export function Message({ title, sub, waiting, onBack, children }: { title: string; sub: string; /** Something is on its way: the crowd is still an outline. */ waiting?: boolean; onBack: () => void; children: React.ReactNode }) {
  const panel = { ...usePanel(), side: false, panel: 0 }, { fs, kind } = panel, wide = kind === 'wide', short = kind === 'short', head = wide ? 150 : short ? 62 : 84, px = (wide ? 24 : 18) * fs, room = Math.min(wide ? 800 : 600, panel.W - panel.insets.left - panel.insets.right - 40), lines = Math.ceil(textWidth(sub, F.bold, px) / (room * 0.9)), h = 13 + panel.base + 52 * Math.min(1.25, fs) + 8;
  return (
    <Stage plain dockH={h} title={title} max={title.length > 16 ? (wide ? 84 : 48) : wide ? 130 : 76} share={0.86} beforeH={head + 12}
      before={<View style={{ height: head + 12, justifyContent: 'flex-end' }}><Breath on={waiting}><Row gap={6}>{[1, 2, 3].map((i) => <Head key={i} i={i} size={head} ghost={waiting} look={2 - i} />)}</Row></Breath></View>}
      after={<View accessibilityLiveRegion="polite" style={{ maxWidth: room }}><T s={px} lh={px * 1.35} f={F.bold} numberOfLines={3} style={{ textAlign: 'center' }}>{sub}</T></View>} afterH={px * 1.35 * lines + (wide ? 24 : 10)}
      top={<TopBar p={panel} left={<IconBtn name="back" label="Back" onPress={onBack} />} />}
      dock={<Dock p={panel} h={h}><View style={{ width: '100%', alignSelf: 'center', maxWidth: 760 }}><Row>{children}</Row></View></Dock>} />
  );
}
/** A slow breath while something is on its way. */
function Breath({ on, children }: { on?: boolean; children: React.ReactNode }) {
  const v = useRef(new Animated.Value(1)).current, still = useReducedMotion();
  useEffect(() => {
    if (!on || still) { v.setValue(1); return; }
    const to = (toValue: number) => Animated.timing(v, { toValue, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== 'web' }), a = Animated.loop(Animated.sequence([to(0.45), to(1)])); a.start(); return () => a.stop();
  }, [on, still, v]);
  return <Animated.View style={{ opacity: v }}>{children}</Animated.View>;
}
