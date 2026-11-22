import React, { useState } from 'react';
import { Platform } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { IllustrativeSplash } from '../src/components/IllustrativeSplash';
import { applyGlobalFontScaleGuard } from '../src/font-guard';

applyGlobalFontScaleGuard();

function shouldSkipWebSplash(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  const path = window.location?.pathname ?? '';
  return path.startsWith('/c/') || path.startsWith('/circle/');
}

export default function RootLayout() {
  const [showSplash, setShowSplash] = useState(() => !shouldSkipWebSplash());

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, animation: 'fade' }} />
        {showSplash && <IllustrativeSplash onFinished={() => setShowSplash(false)} />}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
