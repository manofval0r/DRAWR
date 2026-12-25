import React from 'react';
import { ScrollView, View } from 'react-native';
import type { CategoryId } from '@deepcut/shared';
import { Glyph, Icon } from './art';
import { Stage } from './Stage';
import { C, CAT_LABEL, CAT_ORDER, F } from './tokens';
import { Btn, IconBtn, MuteBtn, Row, T, Tap, useScreen } from './ui';

/** Panel geometry shared by every screen that is not a live turn: side by side when short (and when wide, if asked), stacked otherwise. */
export function usePanel(wideSide = false) {
  const s = useScreen(), side = s.kind === 'short' || (wideSide && s.kind === 'wide');
  const panel = side ? Math.round(s.kind === 'wide' ? Math.max(440, s.W * 0.36) : (s.W - s.insets.left - s.insets.right) * 0.5) + s.insets.right : 0;
  return { ...s, side, panel, base: Math.max(s.insets.bottom, 10) };
}
export type Panel = ReturnType<typeof usePanel>;

/** Children are the dock's content; `h` is its height when stacked. */
export function Dock({ p, h, names, children }: { p: Panel; h: number; names?: boolean; children: React.ReactNode }) {
  const ground = names ? 26 : 0;
  return p.side ? (
    <View style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: p.panel, backgroundColor: C.paper, paddingTop: p.insets.top + 10, paddingBottom: p.base, paddingLeft: 14, paddingRight: p.insets.right + 14, gap: 8 }}>{children}</View>
  ) : (
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: h, backgroundColor: C.paper, borderTopWidth: 3, borderColor: C.ink, paddingTop: ground + 10, paddingBottom: p.base, paddingLeft: Math.max(p.insets.left, 10), paddingRight: Math.max(p.insets.right, 10), gap: 8 }}>{children}</View>
  );
}
export const groundH = (p: Panel, h: number, names?: boolean) => (p.side ? Math.max(p.insets.bottom, 8) + (names ? 26 : 0) : h);

export function TopBar({ p, left, right, mid }: { p: Panel; left?: React.ReactNode; right?: React.ReactNode; mid?: React.ReactNode }) {
  const pad = p.kind === 'wide' ? 24 : 10;
  return <View pointerEvents="box-none" style={{ position: 'absolute', top: p.insets.top + (p.kind === 'wide' ? 12 : 2), left: p.insets.left + pad, right: p.panel + (p.side ? 0 : p.insets.right) + pad, height: 48, flexDirection: 'row', alignItems: 'center', gap: 4 }}>{left}<View style={{ flex: 1, alignItems: 'center' }} pointerEvents="box-none">{mid}</View>{right}<MuteBtn /></View>;
}

export function Tiles({ picked, onToggle, wide }: { picked: CategoryId[]; onToggle: (c: CategoryId) => void; wide?: boolean }) {
  const { fs } = useScreen(), one = fs > 1.2;
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4, paddingBottom: 14 }}>
      {CAT_ORDER.map((c) => {
        const on = picked.includes(c), size = wide ? 52 : 42;
        return (
          <View key={c} style={{ width: one ? '100%' : '50%', padding: 4 }}>
            <Tap onPress={() => onToggle(c)} accessibilityRole="checkbox" accessibilityLabel={CAT_LABEL[c]} accessibilityState={{ checked: on }} style={{ minHeight: wide ? 88 : 60, borderRadius: 18, backgroundColor: on ? C.ink : C.key, flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 9, paddingVertical: 6 }}>
              <View><Glyph cat={c} size={size} />{on ? <View style={{ position: 'absolute', right: -5, bottom: -4, width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: C.ink, backgroundColor: C.paper, alignItems: 'center', justifyContent: 'center' }}><Icon name="tick" size={14} /></View> : null}</View>
              <T s={(wide ? 18 : 16) * fs} lh={(wide ? 21 : 18) * fs} f={F.bold} c={on ? C.paper : C.ink} numberOfLines={2} style={{ flex: 1 }}>{CAT_LABEL[c]}</T>
            </Tap>
          </View>
        );
      })}
    </ScrollView>
  );
}

export function Pick({ picked, onToggle, onAll, onBack, title, children, options }: { picked: CategoryId[]; onToggle: (c: CategoryId) => void; onAll: () => void; onBack: () => void; title?: string; children: React.ReactNode; options?: () => void }) {
  const p = usePanel(true), h = Math.round(p.H * 0.68), slices = CAT_ORDER.filter((c) => picked.includes(c));
  return (
    <Stage hot side={p.side} panel={p.panel} dockH={groundH(p, h)} title={title ?? (slices.length ? `${slices.length} ${slices.length > 1 ? 'topics' : 'topic'}` : 'Pick a topic')} max={p.kind === 'tall' ? 40 : 54} slices={slices}
      top={<TopBar p={p} left={<IconBtn name="back" label="Back" onPress={onBack} />} right={options ? <IconBtn name="tune" label="Options" onPress={options} /> : null} />}
      dock={<Dock p={p} h={h}><Tiles picked={picked} onToggle={onToggle} wide={p.kind === 'wide'} /><Row><Btn tone="soft" fs={p.fs} label={slices.length === CAT_ORDER.length ? 'Just one' : `All ${CAT_ORDER.length}`} onPress={onAll} />{children}</Row></Dock>} />
  );
}
