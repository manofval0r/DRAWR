import { Page, Note, Line } from '../src/far/Page';
import { Glyph, Mark } from '../src/far/art';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { loadDrawnOnceLedger, type DrawnOnceDiscovery } from '../src/ledger';
import { DEFAULT_LOCKER, loadLockerSelection } from '../src/locker';

export default function DrawnOnceLedgerScreen() {
  const router = useRouter();
  useWindowDimensions();
  const [entries, setEntries] = useState<DrawnOnceDiscovery[]>([]);
  const [, setLocker] = useState(DEFAULT_LOCKER);

  useEffect(() => {
    void loadDrawnOnceLedger(AsyncStorage).then(setEntries);
    void loadLockerSelection(AsyncStorage).then(setLocker);
  }, []);

  const navigateBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  }, [router]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const active = document.activeElement;
      if (
        active instanceof HTMLElement &&
        (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable)
      ) {
        return;
      }
      navigateBack();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigateBack]);


  return (
    <Page art={<Mark tier="drawn_once" size={52} />} title="Your ledger" sub="Answers you were the first ever to play" onBack={navigateBack} marks={entries.slice(-8).map((e) => ({ id: e.id, tier: 'drawn_once' as const, word: e.word }))}>
      {entries.length === 0 ? <Note>Nothing yet. Play an answer nobody has ever played and it lands here for good, with your name on it.</Note>
        : entries.map((item) => <Line key={item.id} art={<Glyph cat={item.category} size={36} />} title={item.word} meta={`${item.promptText} First played by ${item.discoveredBy}.`} />)}
    </Page>
  );
}
