import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Animated, Easing, Modal, PixelRatio, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { hapticSelect } from '../haptics';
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
  const [v, set] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(set).catch(() => {});
    const s = AccessibilityInfo.addEventListener('reduceMotionChanged', set);
    return () => s.remove();
  }, []);
  return v;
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
    <Pressable accessibilityRole="button" {...p} style={{ flex, flexGrow, flexShrink, flexBasis, width, position, left, right, top, bottom, alignSelf } as ViewStyle} onPressIn={() => to(0.94)} onPressOut={() => to(1)}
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

/** Bottom sheet when tall, centred card otherwise. With a text field it hugs the top when short, clear of the keyboard. */
export function Sheet({ title, onClose, children, foot, input }: { title: string; onClose: () => void; children?: React.ReactNode; foot?: React.ReactNode; input?: boolean }) {
  const { W, H, insets, kind, fs } = useScreen(), v = useRef(new Animated.Value(0)).current, still = useReducedMotion();
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: still ? 0 : 240, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start(); }, [v, still]);
  const tall = kind === 'tall', top = input;
  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose} supportedOrientations={['portrait', 'landscape']} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: top ? 'flex-start' : tall ? 'flex-end' : 'center', alignItems: 'center', paddingTop: tall ? 0 : 8, paddingBottom: tall ? 0 : 8 }}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(27,23,48,0.45)' }]} />
        <Animated.View accessibilityViewIsModal style={{ backgroundColor: C.paper, width: tall ? W : Math.min(kind === 'short' ? 520 : 460, W - insets.left - insets.right - 24), maxHeight: tall ? H * 0.86 : H - 16, borderRadius: 26, borderBottomLeftRadius: tall && !top ? 0 : 26, borderBottomRightRadius: tall && !top ? 0 : 26, padding: 18, paddingTop: tall && top ? insets.top + 12 : 18, paddingBottom: tall && !top ? Math.max(insets.bottom, 18) : 18, gap: 12, opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [top ? -40 : 40, 0] }) }] }}>
          <T s={23 * fs} f={F.reg} accessibilityRole="header">{title}</T>
          {children ? <Scroll shrink gap={10}>{children}</Scroll> : null}
          {foot}
        </Animated.View>
      </View>
    </Modal>
  );
}
export const Row = ({ children, grow, gap = 8 }: { children: React.ReactNode; grow?: boolean; gap?: number }) => <View style={[{ flexDirection: 'row', gap }, grow && { flex: 1, alignItems: 'stretch' }]}>{children}</View>;

/** A scroll area that shows there is more below: the last row fades out until you reach the end. */
export function Scroll({ children, gap = 0, shrink }: { children: React.ReactNode; gap?: number; shrink?: boolean }) {
  const [box, setBox] = useState(0), [content, setContent] = useState(0), [y, setY] = useState(0), more = content - box - y > 8;
  return (
    <View style={shrink ? { flexShrink: 1 } : { flex: 1 }}>
      <ScrollView style={shrink ? { flexShrink: 1 } : { flex: 1 }} contentContainerStyle={{ gap, paddingBottom: 14 }} keyboardShouldPersistTaps="handled" scrollEventThrottle={64}
        onLayout={(e) => setBox(e.nativeEvent.layout.height)} onContentSizeChange={(_, h) => setContent(h)} onScroll={(e) => setY(e.nativeEvent.contentOffset.y)}>{children}</ScrollView>
      {more ? <View pointerEvents="none" style={{ height: 24, alignItems: 'center' }}>
        <Svg width="100%" height={16} style={{ position: 'absolute', left: 0, right: 0, top: -16 }}><Defs><LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={C.paper} stopOpacity={0} /><Stop offset="1" stopColor={C.paper} stopOpacity={1} /></LinearGradient></Defs><Rect width="100%" height={16} fill="url(#fade)" /></Svg>
        <Icon name="down" size={22} /></View> : null}
    </View>
  );
}
