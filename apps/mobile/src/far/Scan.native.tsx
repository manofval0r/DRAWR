import React, { useEffect, useRef, useState } from 'react';
import { Animated, Keyboard, Linking, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { haptic } from '../haptics';
import { roomCodeFromScan } from '../server-client';
import { playSound } from '../sound';
import { C, F } from './tokens';
import { Btn, T, useReducedMotion, useScreen } from './ui';

export const canScan = true;
/** A camera window that unfolds inside the join drawer. Point it at a friend's lobby and you are in; the code field stays below. */
export function Scan({ onCode }: { onCode: (code: string) => void }) {
  const [open, setOpen] = useState(false), { fs } = useScreen();
  return (
    <View style={{ gap: 10 }}>
      <Btn tone={open ? 'soft' : 'sun'} fs={fs} label={open ? 'Close the camera' : 'Scan a QR code'} onPress={() => { Keyboard.dismiss(); setOpen(!open); }} />
      {open ? <Window onCode={onCode} /> : null}
    </View>
  );
}
function Window({ onCode }: { onCode: (code: string) => void }) {
  const { fs, H } = useScreen(), still = useReducedMotion(), [permission, ask] = useCameraPermissions(), [note, setNote] = useState<string | null>(null), done = useRef(false), last = useRef('');
  const size = Math.round(Math.min(264, H * 0.42)), grow = useRef(new Animated.Value(still ? size : 0)).current;
  useEffect(() => { Animated.timing(grow, { toValue: size, duration: still ? 0 : 260, useNativeDriver: false }).start(); }, [size]); // eslint-disable-line react-hooks/exhaustive-deps
  // Tapping "Scan" is the request, so the system asks straight away; the button below is for a second try.
  useEffect(() => { if (permission && !permission.granted && permission.canAskAgain) void ask(); }, [permission === null]); // eslint-disable-line react-hooks/exhaustive-deps
  const read = (text: string) => {
    if (done.current || text === last.current) return;
    last.current = text;
    const code = roomCodeFromScan(text);
    if (!code) { haptic('wrong'); setNote('That isn’t a Waywarrd room. Scan the code in your friend’s lobby.'); return; }
    done.current = true; haptic('success'); playSound('accept'); onCode(code);
  };
  if (!permission) return null;
  if (!permission.granted) return (
    <View style={{ gap: 10 }}>
      <T s={16 * fs}>Waywarrd uses the camera only to read a room’s QR code. No photos are taken or kept.</T>
      {permission.canAskAgain ? <Btn fs={fs} label="Turn on the camera" onPress={() => void ask()} /> : <Btn fs={fs} label="Open phone settings" onPress={() => void Linking.openSettings()} />}
    </View>
  );
  return (
    <>
      <Animated.View accessible accessibilityLabel="Camera. Point it at the room’s QR code" style={{ alignSelf: 'center', width: size, height: grow, borderRadius: 24, overflow: 'hidden', borderWidth: 3, borderColor: C.ink, backgroundColor: C.ink }}>
        <CameraView style={{ height: size }} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={({ data }) => read(data)} />
        <View pointerEvents="none" style={{ position: 'absolute', left: size * 0.16, top: size * 0.16, width: size * 0.66, height: size * 0.66, borderRadius: 22, borderWidth: 5, borderColor: C.sun }} />
      </Animated.View>
      <T s={15 * fs} f={note ? F.bold : F.body} accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>{note ?? 'Point at the QR code in your friend’s lobby.'}</T>
    </>
  );
}
