import { Page, Note, Line } from '../src/far/Page';
import { Glyph, Mark } from '../src/far/art';
import { Btn } from '../src/far/ui';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useRouter, type Href } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { loadDrawnOnceLedger, type DrawnOnceDiscovery } from '../src/ledger';

export default function DrawnOnceLedgerScreen() {
  const router = useRouter();
  useWindowDimensions();
  const [entries, setEntries] = useState<DrawnOnceDiscovery[]>([]);

  useEffect(() => {
    void loadDrawnOnceLedger(AsyncStorage).then(setEntries);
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
    <Page art={<Mark tier="drawn_once" size={52} />} low={entries.length ? undefined : 150} flat={!entries.length} title="Your ledger" sub="Answers you were the first ever to play" onBack={navigateBack} marks={entries.slice(-8).map((e) => ({ id: e.id, tier: 'drawn_once' as const, word: e.word }))} foot={entries.length ? undefined : <Btn grow label="Play today’s five" onPress={() => router.push({ pathname: '/solo', params: { mode: 'daily' } } as Href)} />}>
      {entries.length === 0 ? <Note>Nothing yet. Play an answer nobody has ever played and it lands here for good, with your name on it.</Note>
        : entries.map((item) => <Line key={item.id} art={<Glyph cat={item.category} size={36} />} title={item.word} meta={`${item.promptText} First played by ${item.discoveredBy}.`} />)}
    </Page>
  );
}
