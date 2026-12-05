import React, { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { IllustrativeSplash } from '../src/components/IllustrativeSplash';
import { applyGlobalFontScaleGuard } from '../src/font-guard';
import { installWebAudioUnlock } from '../src/sound';

applyGlobalFontScaleGuard();

// Ensure system appearance / font-scale reloads never replay the splash over an active screen
let splashPlayedThisSession = false;

function shouldSkipWebSplash(): boolean {
  if (splashPlayedThisSession) return true;
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  const path = (window.location?.pathname ?? '/').replace(/\/+$/, '') || '/';
  // Only play the Observatory splash when entering the root landing page; skip on direct deep links
  return path !== '/' && path !== '/index.html';
}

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

export default function RootLayout() {
  const [showSplash, setShowSplash] = useState(() => !shouldSkipWebSplash());

  useEffect(() => {
    if (Platform.OS === 'web') {
      installWebAudioUnlock();
      registerWebServiceWorker();
    }
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            animation: 'fade',
            animationDuration: 180,
            contentStyle: {
              backgroundColor: Platform.OS === 'web' ? '#f6efe1' : '#241810',
            },
          }}
        />
        {showSplash && (
          <IllustrativeSplash
            onFinished={() => {
              splashPlayedThisSession = true;
              setShowSplash(false);
            }}
          />
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
