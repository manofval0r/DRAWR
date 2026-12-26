import React, { useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { haptic } from '../haptics';
import { roomCodeFromScan } from '../server-client';
import { playSound } from '../sound';
import { C, F } from './tokens';
import { Btn, Sheet, T, useScreen } from './ui';

export const canScan = true;
/** Point the camera at a friend's lobby and you are in. Typing the code always stays one tap away. */
export function Scan({ onCode, onType, onClose }: { onCode: (code: string) => void; onType: () => void; onClose: () => void }) {
  const { fs, H, kind } = useScreen(), [permission, ask] = useCameraPermissions(), [note, setNote] = useState<string | null>(null), done = useRef(false), last = useRef('');
  const read = (text: string) => {
    if (done.current || text === last.current) return;
    last.current = text;
    const code = roomCodeFromScan(text);
    if (!code) { haptic('wrong'); setNote('That isn’t a Waywarrd room. Scan the code in your friend’s lobby.'); return; }
    done.current = true; haptic('success'); playSound('accept'); onCode(code);
  };
  return (
    <Sheet title="Scan to join" onClose={onClose} foot={<Btn tone="soft" fs={fs} label="Type the code instead" onPress={onType} />}>
      {permission?.granted ? (
        <>
          <View accessible accessibilityLabel="Camera. Point it at the room’s QR code" style={{ height: kind === 'short' ? H * 0.42 : Math.min(380, H * 0.46), borderRadius: 24, overflow: 'hidden', borderWidth: 3, borderColor: C.ink, backgroundColor: C.ink }}>
            <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={({ data }) => read(data)} />
            <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}><View style={{ height: '72%', aspectRatio: 1, borderRadius: 22, borderWidth: 5, borderColor: C.sun }} /></View>
          </View>
          <T s={16 * fs} f={note ? F.bold : F.body} accessibilityLiveRegion="polite">{note ?? 'Point at the QR code in your friend’s lobby.'}</T>
        </>
      ) : !permission ? null : (
        <>
          <T s={17 * fs}>Waywarrd uses the camera only to read a room’s QR code. No photos are taken or kept.</T>
          {permission.canAskAgain ? <Btn fs={fs} label="Turn on the camera" onPress={() => void ask()} /> : <><T s={16 * fs} c={C.inkSoft}>The camera is turned off for Waywarrd in your phone’s settings.</T><Btn fs={fs} label="Open phone settings" onPress={() => void Linking.openSettings()} /></>}
        </>
      )}
    </Sheet>
  );
}
