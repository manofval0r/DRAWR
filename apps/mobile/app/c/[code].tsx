import { Page, H, Note } from '../../src/far/Page';
import { Field } from '../../src/far/HomeView';
import { Btn } from '../../src/far/ui';
import { View } from 'react-native';
import { Head } from '../../src/far/art';
import React, { useEffect, useState } from 'react';
import {
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { hapticImpact, hapticSelect } from '../../src/haptics';
import { loadGuestProfile, saveGuestProfile, type GuestProfile } from '../../src/profile';

export default function InstantWebJoinGateScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWideWeb = Platform.OS === 'web' && width >= 820;
  const params = useLocalSearchParams<{ code?: string; spectate?: string }>();
  const sanitized = (params.code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const isValidCode = sanitized.length >= 3;
  const roomCode = sanitized || 'DESK';
  const defaultSpectate = params.spectate === '1';

  const [profile, setProfile] = useState<GuestProfile | null>(null);
  const [nameDraft, setNameDraft] = useState('');

  useEffect(() => {
    void loadGuestProfile(AsyncStorage).then((p) => {
      setProfile(p);
      setNameDraft(p.username);
    });
  }, []);

  const persistNameIfNeeded = async () => {
    const trimmed = nameDraft.trim().slice(0, 18);
    if (profile && trimmed && trimmed !== profile.username) {
      await saveGuestProfile(AsyncStorage, { ...profile, username: trimmed });
    }
  };

  const handleSitDown = async () => {
    hapticImpact(Haptics.ImpactFeedbackStyle.Medium);
    await persistNameIfNeeded();
    router.replace({
      pathname: '/circle/[code]',
      params: { code: roomCode },
    } as Href);
  };

  const handleSpectate = async () => {
    hapticSelect();
    await persistNameIfNeeded();
    router.replace({
      pathname: '/circle/[code]',
      params: { code: roomCode, spectate: '1' },
    } as Href);
  };

  const handleOpenProjector = () => {
    hapticSelect();
    router.replace({
      pathname: '/circle/[code]',
      params: { code: roomCode, projector: '1', spectate: '1' },
    } as Href);
  };

  const isWeb = Platform.OS === 'web';

  return (
    <Page art={<View style={{ flexDirection: 'row', gap: 6 }}>{[1, 2, 3].map((i) => <Head key={i} i={i} size={54} up look={2 - i} />)}</View>} title={isValidCode ? roomCode : 'Broken invite'} sub={isValidCode ? 'You’re invited. No account needed.' : 'This link has no room code in it.'} onBack={() => router.replace('/' as Href)}
      foot={isValidCode ? <>{defaultSpectate ? null : <Btn grow tone="soft" label="Just watch" onPress={() => void handleSpectate()} />}<Btn grow label={defaultSpectate ? 'Watch the game' : 'Join the room'} onPress={() => void (defaultSpectate ? handleSpectate() : handleSitDown())} /></> : <Btn grow label="Go to Wayward" onPress={() => router.replace('/' as Href)} />}>
      {isValidCode ? <><H>Your name</H><Field value={nameDraft} onChangeText={setNameDraft} placeholder="Your name" accessibilityLabel="Your name" maxLength={18} disableFullscreenUI autoFocus={isWeb} returnKeyType="go" onSubmitEditing={() => void (defaultSpectate ? handleSpectate() : handleSitDown())} />
        {isWideWeb ? <Btn tone="soft" label="Show this room on a big screen" onPress={handleOpenProjector} /> : null}</> : <Note>Ask for a new link, or start your own room.</Note>}
    </Page>
  );
}
