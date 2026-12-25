import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import type { CategoryId } from '@deepcut/shared';
import { Glyph } from './art';
import type { SkyMark } from './layout';
import { Dock, TopBar, groundH, usePanel } from './Pick';
import { Stage, type Seat } from './Stage';
import { C, CAT_LABEL, F } from './tokens';
import { IconBtn, Row, T, useScreen } from './ui';

/** Every screen that is not a turn: its title is the hill, its content the panel. */
export function Page({ title, art, sub, onBack, right, foot, seats, marks, hot, children }: { title: string; art?: React.ReactNode; sub?: string; onBack: () => void; right?: React.ReactNode; foot?: React.ReactNode; seats?: Seat[]; marks?: SkyMark[]; hot?: boolean; children?: React.ReactNode }) {
  const p = usePanel(true), pic = art && (p.side || p.H > 700) ? art : null, h = Math.round(p.H * (marks || seats ? 0.66 : 0.72));
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stage plain={!marks?.length} hot={hot} share={0.94} before={pic ? <View style={{ height: 62, justifyContent: 'flex-end' }}>{pic}</View> : undefined} beforeH={pic ? 62 : 0} side={p.side} panel={p.panel} dockH={groundH(p, h, Boolean(seats))} title={title} max={p.kind === 'tall' ? 48 : 84} marks={marks} seats={seats}
        after={sub ? <T s={15 * p.fs} lh={20 * p.fs} numberOfLines={2} style={{ textAlign: 'center' }}>{sub}</T> : undefined} afterH={sub ? 42 * p.fs : 0}
        top={<TopBar p={p} left={<IconBtn name="back" label="Back" onPress={onBack} />} right={right} />}
        dock={<Dock p={p} h={h} names={Boolean(seats)}><ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 12, paddingBottom: 16 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>{foot ? <Row>{foot}</Row> : null}</Dock>} />
    </KeyboardAvoidingView>
  );
}
export function H({ children }: { children: string }) { const { fs } = useScreen(); return <T s={20 * fs} f={F.reg} accessibilityRole="header" style={{ marginTop: 8 }}>{children}</T>; }
export function Note({ children }: { children: React.ReactNode }) { const { fs } = useScreen(); return <T s={16 * fs} c={C.inkSoft}>{children}</T>; }
export function Line({ art, title, meta, value }: { art?: React.ReactNode; title: string; meta?: string; value?: string | number }) {
  const { fs } = useScreen();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, borderBottomWidth: 2, borderColor: C.key, paddingVertical: 6 }}>{art}<View style={{ flex: 1 }}><T s={16 * fs} f={F.bold}>{title}</T>{meta ? <T s={14 * fs} c={C.inkSoft}>{meta}</T> : null}</View>{value != null ? <T s={18} f={F.reg}>{value}</T> : null}</View>;
}
export function Stats({ items }: { items: Array<[string, string | number]> }) {
  const { fs } = useScreen();
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', margin: -4 }}>{items.map(([l, v]) => <View key={l} style={{ width: '50%', padding: 4 }}><View style={{ backgroundColor: C.key, borderRadius: 18, padding: 14 }}><T s={28} f={F.reg}>{v}</T><T s={15 * fs} f={F.bold}>{l}</T></View></View>)}</View>;
}
export const Bar = ({ value }: { value: number }) => <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }} style={{ height: 10, borderRadius: 5, backgroundColor: C.key, overflow: 'hidden' }}><View style={{ height: 10, borderRadius: 5, width: `${Math.max(3, Math.round(value * 100))}%`, backgroundColor: C.leaf }} /></View>;
export const CatLine = ({ cat }: { cat: CategoryId }) => <Line art={<Glyph cat={cat} size={36} />} title={CAT_LABEL[cat]} meta="Your most played topic" />;
