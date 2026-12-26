import React, { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { C } from '../src/far/tokens';
import { applyGlobalFontScaleGuard } from '../src/font-guard';
import { setHapticsEnabled } from '../src/haptics';
import { setReduceMotion } from '../src/motion';
import { loadSettings } from '../src/settings';
import { installWebAudioUnlock } from '../src/sound';

applyGlobalFontScaleGuard();

function registerWebServiceWorker(): void {
  if (typeof __DEV__ !== 'undefined' && __DEV__) return;
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
  if (!('serviceWorker' in navigator)) return;
  const { protocol, hostname } = window.location;
  const isAllowedOrigin =
    protocol === 'https:' ||
    (protocol === 'http:' && (hostname === 'localhost' || hostname === '127.0.0.1'));
  if (!isAllowedOrigin) return;

  const register = () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => {});
  };
  if (typeof document !== 'undefined' && document.readyState === 'complete') {
    register();
  } else {
    window.addEventListener('load', register, { once: true });
  }
}

const FONTS = {
  Anybody130: require('../assets/fonts/Anybody130.ttf'),
  Anybody100: require('../assets/fonts/Anybody100.ttf'),
  Anybody75: require('../assets/fonts/Anybody75.ttf'),
  Anybody55: require('../assets/fonts/Anybody55.ttf'),
  Instrument500: require('../assets/fonts/Instrument500.ttf'),
  Instrument700: require('../assets/fonts/Instrument700.ttf'),
};

export default function RootLayout() {
  const [fonts, fontError] = useFonts(FONTS);

  useEffect(() => {
    void loadSettings(AsyncStorage).then((s) => { setReduceMotion(s.reduceMotion); setHapticsEnabled(s.hapticsEnabled); });
    if (Platform.OS === 'web') {
      installWebAudioUnlock();
      registerWebServiceWorker();
    }
  }, []);

  if (!fonts && !fontError) return <View style={{ flex: 1, backgroundColor: C.sky }} />;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            animation: 'fade',
            animationDuration: 180,
            contentStyle: {
              backgroundColor: C.sky,
            },
          }}
        />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
