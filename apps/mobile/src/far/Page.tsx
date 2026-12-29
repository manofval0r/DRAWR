import React, { useEffect, useRef } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Platform, View } from 'react-native';
import type { CategoryId } from '@deepcut/shared';
import { Glyph } from './art';
import type { SkyMark } from './layout';
import { Dock, TopBar, groundH, usePanel } from './Pick';
import { Stage, type Seat } from './Stage';
import { C, CAT_LABEL, F } from './tokens';
import { IconBtn, Row, Scroll, T, useReducedMotion, useScreen } from './ui';

/** Every screen that is not a turn: its title is the hill, its content the panel. */
export function Page({ title, art, artW = 62, sub, onBack, right, foot, seats, marks, hot, low, flat, children }: { title: string; art?: React.ReactNode; /** Its width before scaling. */ artW?: number; sub?: string; onBack: () => void; right?: React.ReactNode; foot?: React.ReactNode; seats?: Seat[]; marks?: SkyMark[]; hot?: boolean; /** Little to show: this much height is enough, and the picture gets the rest. */ low?: number; /** With `low`: stack on a sideways phone too. */ flat?: boolean; children?: React.ReactNode }) {
  /* little to show on a sideways phone: a side panel would be half blank, so stack it under the picture */
  const u = usePanel(!low), stacked = flat && u.kind === 'short', p = stacked ? { ...u, side: false, panel: 0 } : u, snug = p.kind === 'wide' && !p.side ? { width: '100%' as const, maxWidth: 760, alignSelf: 'center' as const } : null, busy = !p.side && Boolean(marks?.length), pic = art && !busy && (p.side || stacked || p.H > 700) ? art : null, h = low ? Math.min(p.H * 0.72, low * Math.min(1.3, p.fs) + p.base + 13) : Math.round(p.H * (marks || seats ? 0.62 : 0.72));
  /* side pages get one big picture instead of an empty sky */
  const artH = low && p.kind === 'wide' ? 170 : !p.side || p.kind === 'short' ? (p.side && !marks?.length ? 92 : 62) : marks?.length ? 150 : Math.min(300, p.H * 0.36);
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stage plain={!marks?.length} hot={hot} share={busy ? 0.42 : 0.94} before={pic ? <View style={{ height: artH, justifyContent: 'flex-end', alignItems: 'center' }}><View style={{ height: 60, justifyContent: 'flex-end', transform: [{ scale: Math.min(artH / 62, ((p.W - p.panel) * 0.8) / artW) }], transformOrigin: 'bottom' }}>{pic}</View></View> : undefined} beforeH={pic ? artH : 0} side={p.side} panel={p.panel} dockH={groundH(p, h, Boolean(seats))} title={title} max={p.kind === 'tall' ? 48 : 84} marks={marks} seats={seats}
        after={sub ? <T s={15 * p.fs} lh={20 * p.fs} numberOfLines={2} style={{ textAlign: 'center' }}>{sub}</T> : undefined} afterH={sub ? 42 * p.fs : 0}
        top={<TopBar p={p} left={<IconBtn name="back" label="Back" onPress={onBack} />} right={right} />}
        dock={<Dock p={p} h={h} names={Boolean(seats)}><View style={[{ flex: 1, gap: 8 }, snug]}><Scroll gap={12}>{children}</Scroll>{foot ? <Row>{foot}</Row> : null}</View></Dock>} />
    </KeyboardAvoidingView>
  );
}
export function H({ children }: { children: string }) { const { fs } = useScreen(); return <T s={20 * fs} f={F.reg} accessibilityRole="header" style={{ marginTop: 8 }}>{children}</T>; }
export function Note({ children }: { children: React.ReactNode }) { const { fs } = useScreen(); return <T s={16 * fs} c={C.inkSoft}>{children}</T>; }
export function Line({ art, title, meta, value }: { art?: React.ReactNode; title: string; meta?: string; value?: string | number }) {
  const { fs } = useScreen();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, borderBottomWidth: 2, borderColor: C.key, paddingVertical: 6 }}>{art}<View style={{ flex: 1 }}><T s={16 * fs} f={F.bold}>{title}</T>{meta ? <T s={14 * fs} c={C.inkSoft}>{meta}</T> : null}</View>{value != null ? <T s={19 * fs} f={F.reg}>{value}</T> : null}</View>;
}
export function Stats({ items }: { items: Array<[string, string | number]> }) {
  const { fs } = useScreen();
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', margin: -4 }}>{items.map(([l, v]) => <View key={l} style={{ width: '50%', padding: 4 }}><View style={{ backgroundColor: C.key, borderRadius: 18, padding: 14 }}><T s={30 * fs} f={F.reg}>{v}</T><T s={15 * fs} f={F.bold}>{l}</T></View></View>)}</View>;
}
/** Labelled progress: where you are, where it ends, and a fill that slides there. */
export function Bar({ value, label, end }: { value: number; label: string; end?: string }) {
  const { fs } = useScreen(), v = useRef(new Animated.Value(0)).current, still = useReducedMotion(), pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  useEffect(() => { Animated.timing(v, { toValue: pct, duration: still ? 0 : 700, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [pct, still, v]);
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: pct }} style={{ gap: 5 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T s={15 * fs} f={F.bold}>{label}</T>{end ? <T s={15 * fs} f={F.bold} c={C.inkSoft}>{end}</T> : null}</View>
      <View style={{ height: 20, borderRadius: 10, borderWidth: 2.5, borderColor: C.ink, backgroundColor: C.paper, overflow: 'hidden' }}><Animated.View style={{ height: '100%', backgroundColor: C.sun, borderRightWidth: pct > 0 && pct < 100 ? 2.5 : 0, borderColor: C.ink, width: v.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }) }} /></View>
    </View>
  );
}
export const CatLine = ({ cat }: { cat: CategoryId }) => <Line art={<Glyph cat={cat} size={36} />} title={CAT_LABEL[cat]} meta="Your most played topic" />;
