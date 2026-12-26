import React, { useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { Head, birdOf } from '../src/far/art';
import { Page } from '../src/far/Page';
import { SettingsPanel } from '../src/far/SettingsPanel';
import { loadGuestProfile } from '../src/profile';

export default function SettingsScreen() {
  const router = useRouter(), [bird, setBird] = useState<number | null>(null);
  React.useEffect(() => { void loadGuestProfile(AsyncStorage).then((p) => setBird(birdOf(p.mascot))); }, []);
  return (
    <Page art={bird == null ? undefined : <Head i={bird} size={60} up />} title="Settings" sub="Saved as you go" onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
      <SettingsPanel onSaved={(p) => setBird(birdOf(p.mascot))} />
    </Page>
  );
}
