import React, { useCallback, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { haptic } from '../haptics';
import { playSound } from '../sound';
import { Icon } from './art';
import { C, F } from './tokens';
import { T } from './ui';

const ABC = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'], NUM = ['1234567890', "-'&.,:!?/", '()+éáñü'];
const OWN = <Icon name="keyboard" size={27} />;
const DEL = <Icon name="del" size={24} />;
const Key = React.memo(function Key({ k, label, w, hot, onKey }: { k: string; label?: React.ReactNode; w?: number; hot?: boolean; onKey: (k: string) => void }) {
  /* Types on touch-down. Quick web taps and screen readers can skip that step, so a press without it types too. */
  const down = useRef(false), type = () => { haptic('key'); playSound('key'); onKey(k); }, now = { delayPressIn: 0, unstable_pressDelay: 0 } as object;
  return (
    <Pressable {...now} accessibilityRole="button" accessibilityLabel={k === 'del' ? 'Delete' : k === ' ' ? 'Space' : k === 'alt' ? 'Switch between letters and numbers' : k === 'own' ? 'Use my phone’s keyboard' : k} onPressIn={() => { if (k === 'own') return; down.current = true; type(); }} onPress={() => { if (!down.current) type(); down.current = false; }}
      style={({ pressed }) => ({ flex: w ?? 1, height: 48, borderRadius: 10, backgroundColor: pressed ? C.sun : hot ? C.paper : C.key, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      {typeof label === 'object' ? label : <T s={label ? 15 : 20} f={F.bold}>{(label as string) ?? k}</T>}
    </Pressable>
  );
});

/** Full width when tall. When short it splits so each thumb has a half, with `mid` between them. */
export const Keys = React.memo(function Keys({ split, half, mid, hot, onKey, onOwn }: { split?: boolean; half?: number; mid?: (space: React.ReactNode) => React.ReactNode; hot?: boolean; onKey: (k: string) => void; /** Hands over to the phone's own keyboard. */ onOwn?: () => void }) {
  const [alt, setAlt] = useState(false), rows = alt ? NUM : ABC;
  const press = useCallback((k: string) => (k === 'alt' ? setAlt((a) => !a) : k === 'own' ? onOwn?.() : onKey(k)), [onKey, onOwn]);
  const row = (s: string, more?: React.ReactNode, pre?: React.ReactNode) => <View key={s} style={{ flexDirection: 'row', gap: 5 }}>{pre}{[...s].map((k) => <Key key={k} k={k} hot={hot} onKey={press} />)}{more}</View>;
  const del = <Key k="del" w={1.5} hot={hot} label={DEL} onKey={press} />, sw = <Key k="alt" w={1.5} hot={hot} label={alt ? 'abc' : '123'} onKey={press} />;
  const own = onOwn ? <Key k="own" w={1.5} hot={hot} label={OWN} onKey={press} /> : null;
  if (split) {
    return (
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ width: half, gap: 5 }}>{rows.map((r) => row(r.slice(0, 5)))}</View>
        <View style={{ flex: 1, gap: 6 }}>{mid?.(<View style={{ flexDirection: 'row', gap: 5 }}>{own}<Key k=" " w={3.4} label="space" hot={hot} onKey={press} /></View>)}</View>
        <View style={{ width: half, gap: 5 }}>{row(rows[0]!.slice(5))}{row(rows[1]!.slice(5), alt ? null : <Key k="'" hot={hot} onKey={press} />)}{row(rows[2]!.slice(5), <>{sw}{del}</>)}</View>
      </View>
    );
  }
  return <View style={{ gap: 6 }}>{row(rows[0]!)}{row(rows[1]!)}{row(rows[2]!, del)}<View style={{ flexDirection: 'row', gap: 5 }}>{sw}{own}<Key k=" " w={onOwn ? 4.5 : 6} label="space" hot={hot} onKey={press} /><Key k="'" w={1.5} hot={hot} onKey={press} /></View></View>;
});
