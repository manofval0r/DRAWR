import React, { useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { Head, visorOf } from '../src/far/art';
import { Page } from '../src/far/Page';
import { SettingsPanel } from '../src/far/SettingsPanel';
import { loadGuestProfile } from '../src/profile';

export default function SettingsScreen() {
  const router = useRouter(), [me, setMe] = useState<number | null>(null);
  React.useEffect(() => { void loadGuestProfile(AsyncStorage).then((p) => setMe(visorOf(p.mascot))); }, []);
  return (
    <Page art={me == null ? undefined : <Head i={me} size={60} />} title="Settings" sub="Saved as you go" onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
      <SettingsPanel onSaved={(p) => setMe(visorOf(p.mascot))} />
    </Page>
  );
}
