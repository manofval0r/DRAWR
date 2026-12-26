import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Animated, Easing, Keyboard, Modal, PanResponder, PixelRatio, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { hapticSelect } from '../haptics';
import { isReduceMotion, subscribeReduceMotion } from '../motion';
import { loadSettings, saveSettings } from '../settings';
import { isSoundEnabled, playSound, setSoundEnabled, subscribeSound } from '../sound';
import { Icon, type IconName } from './art';
import { kindOf } from './layout';
import { C, F, type Font } from './tokens';

export const useScale = () => Math.max(1, Math.min(1.3, PixelRatio.getFontScale()));
export function useScreen() {
  const { width: W, height: H } = useWindowDimensions(), i = useSafeAreaInsets();
  return { W, H, insets: { top: i.top, right: i.right, bottom: i.bottom, left: i.left }, kind: kindOf(W, H), fs: useScale() * (kindOf(W, H) === 'wide' ? 1.25 : 1) };
}
export function useReducedMotion() {
  const own = useSyncExternalStore(subscribeReduceMotion, isReduceMotion, isReduceMotion), [v, set] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(set).catch(() => {});
    const s = AccessibilityInfo.addEventListener('reduceMotionChanged', set);
    return () => s.remove();
  }, []);
  return v || own;
}

/** Text that scales with the system setting through `fs`, so layout and glyphs always agree. */
export function T({ s = 16, f = F.body, c = C.ink, style, lh, ...p }: { s?: number; f?: Font; c?: string; lh?: number; style?: StyleProp<TextStyle> } & Omit<React.ComponentProps<typeof Text>, 'style'>) {
  return <Text allowFontScaling={false} {...p} style={[{ fontFamily: f, fontSize: s, lineHeight: lh ?? Math.round(s * 1.25), color: c, includeFontPadding: false }, style]} />;
}

const native = Platform.OS !== 'web';
/** Every control: sinks on press, ticks, buzzes, 48 px or more. */
export function Tap({ children, style, onPress, quiet, ...p }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; quiet?: boolean } & Omit<React.ComponentProps<typeof Pressable>, 'style' | 'children' | 'onPress'>) {
  const v = useRef(new Animated.Value(1)).current, still = useReducedMotion();
  const to = (x: number) => !still && Animated.timing(v, { toValue: x, duration: 90, easing: Easing.out(Easing.quad), useNativeDriver: native }).start();
  const flat = StyleSheet.flatten(style) ?? {};
  const { flex, flexGrow, flexShrink, flexBasis, width, position, left, right, top, bottom, alignSelf, ...inner } = flat;
  return (
    <Pressable accessibilityRole="button" {...p} aria-checked={p.accessibilityState?.checked} aria-selected={p.accessibilityState?.selected} style={{ flex, flexGrow, flexShrink, flexBasis, width, position, left, right, top, bottom, alignSelf } as ViewStyle} onPressIn={() => to(0.94)} onPressOut={() => to(1)}
      onPress={() => { if (!quiet) { hapticSelect(); playSound('key'); } onPress?.(); }}>
      <Animated.View style={[inner as ViewStyle, { transform: [{ scale: v }], width: '100%' }, flex != null && { flexGrow: 1 }]}>{children}</Animated.View>
    </Pressable>
  );
}

export function Btn({ label, onPress, tone = 'ink', disabled, grow, tall, art, fs = 1, hint, h = 52, on }: { label: string; onPress: () => void; tone?: 'ink' | 'soft' | 'sun'; disabled?: boolean; grow?: boolean; tall?: boolean; art?: React.ReactNode; fs?: number; hint?: string; h?: number; /** Selected, in a set of choices: filled, ticked and raised. */ on?: boolean }) {
  const bg = disabled ? 'transparent' : on === false ? C.paper : tone === 'ink' ? C.ink : tone === 'sun' ? C.sun : C.key, fg = disabled ? C.inkSoft : on === false ? C.ink : tone === 'ink' ? C.paper : C.ink;
  return (
    <Tap onPress={onPress} disabled={disabled} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: Boolean(disabled), selected: on }}
      style={[{ minHeight: h * Math.min(1.25, Math.max(1, fs)), paddingHorizontal: 14, paddingVertical: 4, borderRadius: 26, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }, on === false && { borderWidth: 2.5, borderColor: '#C3C9D9' }, disabled && { borderWidth: 2.5, borderStyle: 'dashed', borderColor: '#8D89A3' }, grow && { flex: 1 }, tall && { alignItems: 'flex-start', justifyContent: 'space-between', padding: 14, paddingBottom: 0, overflow: 'hidden' }]}>
      {on ? <View style={{ position: 'absolute', top: -7, right: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: C.sun, borderWidth: 2, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}><Icon name="tick" size={13} /></View> : null}
      <T s={(tall ? 18 : 17) * fs} f={F.bold} c={fg} lh={(tall ? 21 : 20) * fs} numberOfLines={2} style={{ textAlign: tall ? 'left' : 'center' }}>{label}</T>
      {tall ? <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, marginBottom: -1 }}>{art}</View> : null}
    </Tap>
  );
}

export const IconBtn = ({ name, label, onPress, color, on }: { name: IconName; label: string; onPress: () => void; color?: string; on?: boolean }) => (
  <Tap onPress={onPress} accessibilityLabel={label} hitSlop={2} style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.paper : 'transparent' }}><Icon name={name} color={color} /></Tap>
);

export function MuteBtn({ color }: { color?: string }) {
  const on = useSyncExternalStore(subscribeSound, isSoundEnabled, isSoundEnabled);
  return <IconBtn name={on ? 'sound' : 'mute'} color={color} label={on ? 'Turn sound off' : 'Turn sound on'} onPress={() => {
    setSoundEnabled(!on);
    void loadSettings(AsyncStorage).then((s) => saveSettings(AsyncStorage, { ...s, soundEnabled: !on })).catch(() => {});
  }} />;
}

/** How much of the window the phone's keyboard covers. */
function useLift() {
  const [lift, set] = useState(0);
  useEffect(() => {
    if (!native) {
      const vv = typeof window === 'undefined' ? null : window.visualViewport; if (!vv) return;
      const read = () => set(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)));
      vv.addEventListener('resize', read); return () => vv.removeEventListener('resize', read);
    }
    const ios = Platform.OS === 'ios', a = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => set(Math.round(e.endCoordinates.height))), b = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => set(0));
    return () => { a.remove(); b.remove(); };
  }, []);
  return lift;
}

/** The one way anything opens over a screen: a drawer from the bottom on a phone, from the right when the screen is wide. Drag it, tap outside or press the cross to close. */
export function Sheet({ title, onClose, children, foot, locked }: { title: string; onClose: () => void; children?: React.ReactNode; foot?: React.ReactNode; /** The player has to choose; there is no way out. */ locked?: boolean }) {
  const { W, H, insets, kind, fs } = useScreen(), v = useRef(new Animated.Value(1)).current, still = useReducedMotion(), lift = useLift();
  const side = kind !== 'tall', far = side ? Math.min(W - 40, kind === 'wide' ? 540 : 460 + insets.right) : H * 0.92, pull = useRef({ far, side, shut: onClose }); pull.current = { far, side, shut: onClose };
  const to = (x: number, then?: () => void) => Animated.timing(v, { toValue: x, duration: still ? 0 : x ? 190 : 300, easing: x ? Easing.in(Easing.cubic) : Easing.out(Easing.cubic), useNativeDriver: native }).start(then);
  useEffect(() => { to(0); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const shut = locked ? () => {} : () => to(1, () => pull.current.shut());
  const drag = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => !locked && (pull.current.side ? g.dx > 6 && g.dx > Math.abs(g.dy) : g.dy > 6 && g.dy > Math.abs(g.dx)),
    onPanResponderMove: (_, g) => v.setValue(Math.max(0, (pull.current.side ? g.dx : g.dy) / pull.current.far)),
    onPanResponderRelease: (_, g) => { const d = pull.current.side ? g.dx : g.dy, speed = pull.current.side ? g.vx : g.vy; if (d > 110 || speed > 0.6) to(1, () => pull.current.shut()); else to(0); },
    onPanResponderTerminate: () => to(0),
  })).current;
  const move = v.interpolate({ inputRange: [0, 1], outputRange: [0, far] });
  return (
    <Modal transparent visible animationType="none" onRequestClose={shut} supportedOrientations={['portrait', 'landscape']} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(27,23,48,0.5)', opacity: v.interpolate({ inputRange: [0, 1], outputRange: [1, 0], extrapolate: 'clamp' }) }]}><Pressable accessibilityLabel="Close" onPress={shut} style={{ flex: 1 }} /></Animated.View>
      <Animated.View accessibilityViewIsModal style={[{ position: 'absolute', right: 0, bottom: side ? 0 : lift, backgroundColor: C.paper, borderColor: C.ink, borderTopLeftRadius: 30, transform: [side ? { translateX: move } : { translateY: move }] },
        side ? { top: 0, width: far, borderLeftWidth: 3, borderBottomLeftRadius: 30, paddingTop: insets.top + (kind === 'wide' ? 22 : 8), paddingBottom: Math.max(insets.bottom, kind === 'wide' ? 24 : 10) + lift, paddingLeft: kind === 'wide' ? 28 : 18, paddingRight: insets.right + (kind === 'wide' ? 28 : 18) }
          : { left: 0, maxHeight: Math.min(H * 0.92, H - lift - insets.top - 8), borderTopWidth: 3, borderTopRightRadius: 30, paddingHorizontal: 18, paddingBottom: lift ? 12 : Math.max(insets.bottom, 18) }]}>
        <View {...drag.panHandlers} style={native ? undefined : ({ userSelect: 'none', touchAction: 'none' } as ViewStyle)}>
          {side ? null : <View style={{ alignSelf: 'center', width: 46, height: 5, borderRadius: 3, backgroundColor: '#C3C9D9', marginTop: 9 }} />}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 54 }}><T s={(kind === 'wide' ? 26 : 24) * Math.min(fs, 1.2)} f={F.reg} accessibilityRole="header" style={{ flex: 1 }}>{title}</T>{locked ? null : <IconBtn name="close" label="Close" onPress={shut} on={false} />}</View>
        </View>
        <Scroll shrink={!side} gap={12}>{children}</Scroll>
        {foot ? <View style={{ paddingTop: 10 }}>{foot}</View> : null}
      </Animated.View>
    </Modal>
  );
}
/** A full-width line you can press: picture, name, one line about it. */
export function Item({ art, title, meta, end, onPress }: { art?: React.ReactNode; title: string; meta?: string; end?: React.ReactNode; onPress: () => void }) {
  const { fs } = useScreen();
  return (
    <Tap onPress={onPress} accessibilityLabel={meta ? `${title}. ${meta}` : title} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 64, paddingVertical: 8, borderBottomWidth: 2, borderColor: C.key }}>
      {art}<View style={{ flex: 1 }}><T s={19 * fs} lh={24 * fs} f={F.bold}>{title}</T>{meta ? <T s={15 * fs} lh={20 * fs} c={C.inkSoft}>{meta}</T> : null}</View>{end ?? <Icon name="next" size={22} color={C.inkSoft} />}
    </Tap>
  );
}
/** On or off, at a glance: the knob moves, the track fills and shows a tick. */
export function Toggle({ label, note, value, onChange }: { label: string; note?: string; value: boolean; onChange: (on: boolean) => void }) {
  const { fs } = useScreen(), v = useRef(new Animated.Value(value ? 1 : 0)).current, still = useReducedMotion();
  useEffect(() => { Animated.timing(v, { toValue: value ? 1 : 0, duration: still ? 0 : 160, easing: Easing.out(Easing.quad), useNativeDriver: native }).start(); }, [value, still, v]);
  return (
    <Tap accessibilityRole="switch" accessibilityLabel={label} accessibilityHint={note} accessibilityState={{ checked: value }} onPress={() => onChange(!value)} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 60, paddingVertical: 6, borderBottomWidth: 2, borderColor: C.key }}>
      <View style={{ flex: 1 }}><T s={18 * fs} f={F.bold}>{label}</T>{note ? <T s={15 * fs} lh={20 * fs} c={C.inkSoft}>{note}</T> : null}</View>
      <View style={{ width: 66, height: 38, borderRadius: 19, borderWidth: 3, borderColor: C.ink, backgroundColor: value ? C.leaf : C.key, padding: 3, justifyContent: 'center' }}>
        {value ? <View style={{ position: 'absolute', left: 9 }}><Icon name="tick" size={17} color={C.paper} /></View> : null}
        <Animated.View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 3, borderColor: C.ink, backgroundColor: C.paper, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, 28] }) }] }} />
      </View>
    </Tap>
  );
}
export const Row = ({ children, grow, gap = 8 }: { children: React.ReactNode; grow?: boolean; gap?: number }) => <View style={[{ flexDirection: 'row', gap }, grow && { flex: 1, alignItems: 'stretch' }]}>{children}</View>;

/** A scroll area that shows there is more below: the last row fades out until you reach the end. */
export function Scroll({ children, gap = 0, shrink }: { children: React.ReactNode; gap?: number; shrink?: boolean }) {
  const [box, setBox] = useState(0), [content, setContent] = useState(0), [y, setY] = useState(0), more = content - box - y > 8;
  return (
    <View style={[shrink ? { flexShrink: 1 } : { flex: 1 }, { marginHorizontal: -5 }]}>
      <ScrollView style={shrink ? { flexShrink: 1 } : { flex: 1 }} contentContainerStyle={{ gap, paddingBottom: 14, paddingHorizontal: 5 }} keyboardShouldPersistTaps="handled" scrollEventThrottle={64}
        onLayout={(e) => setBox(e.nativeEvent.layout.height)} onContentSizeChange={(_, h) => setContent(h)} onScroll={(e) => setY(e.nativeEvent.contentOffset.y)}>{children}</ScrollView>
      {more ? <View pointerEvents="none" style={{ height: 24, alignItems: 'center' }}>
        <Svg width="100%" height={16} style={{ position: 'absolute', left: 0, right: 0, top: -16 }}><Defs><LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={C.paper} stopOpacity={0} /><Stop offset="1" stopColor={C.paper} stopOpacity={1} /></LinearGradient></Defs><Rect width="100%" height={16} fill="url(#fade)" /></Svg>
        <Icon name="down" size={22} /></View> : null}
    </View>
  );
}
