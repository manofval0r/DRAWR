import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { LivingClover } from '../../src/components/LivingClover';
import { WebScreenFrame } from '../../src/components/ObservatoryShell';
import { BackArrowIcon, ForwardArrowIcon } from '../../src/components/UiIcons';
import { hapticImpact, hapticSelect } from '../../src/haptics';
import { loadGuestProfile, saveGuestProfile, type GuestProfile } from '../../src/profile';
import { COLORS, WEB_ATLAS } from '../../src/theme';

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
    <WebScreenFrame activeTab="home" showNav={false}>
    <SafeAreaView style={[styles.deskBg, isWeb && { backgroundColor: 'transparent' }]} edges={['top', 'bottom', 'left', 'right']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.centerWrap}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
        <View style={[styles.card, isWeb && styles.webCard]}>
          <View style={styles.brandRow}>
            <LivingClover leaves={4} size={40} />
            <View>
              <Text style={[styles.brandLabel, isWeb && { color: WEB_ATLAS.brassBright }]}>
                WAYWARD CIRCLE INVITE
              </Text>
              <Text style={[styles.roomCode, isWeb && { color: WEB_ATLAS.inkPrimary }]}>
                {isValidCode ? `CIRCLE #${roomCode}` : 'INVALID INVITE'}
              </Text>
            </View>
          </View>

          <Text style={[styles.subtitle, isWeb && { color: WEB_ATLAS.inkSecondary }]}>
            {isValidCode
              ? 'Take a seat at this live Wayward Circle. No account needed — your Valoran Points (VP) and nametag stay saved on this device.'
              : 'This invite link is missing a valid room code. Return to the Lobby to join an open table or host a new Circle.'}
          </Text>

          {isValidCode && (
            <>
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, isWeb && { color: WEB_ATLAS.brassBright }]}>
                  YOUR DESK NAMETAG
                </Text>
                <TextInput
                  value={nameDraft}
                  onChangeText={setNameDraft}
                  placeholder="Enter your name..."
                  placeholderTextColor={isWeb ? WEB_ATLAS.inkMuted : '#8a7c66'}
                  style={[styles.input, isWeb && styles.webInput]}
                  maxLength={18}
                  disableFullscreenUI
                  autoFocus={Platform.OS === 'web'}
                  returnKeyType="go"
                  onSubmitEditing={defaultSpectate ? handleSpectate : handleSitDown}
                />
              </View>

              <Pressable
                onPress={defaultSpectate ? handleSpectate : handleSitDown}
                style={({ pressed }) => [styles.primaryBtn, isWeb && styles.webPrimaryBtn, pressed && styles.pressed]}
              >
                <Text style={[styles.primaryBtnText, isWeb && { color: '#0b1220' }]}>
                  {defaultSpectate
                    ? `Watch Circle #${roomCode}`
                    : `Sit Down at Circle #${roomCode}`}
                </Text>
                <ForwardArrowIcon size={18} color={isWeb ? '#0b1220' : '#f5d87a'} />
              </Pressable>
            </>
          )}

          <View style={styles.footerRow}>
            <Pressable
              onPress={() => {
                hapticSelect();
                router.replace('/' as Href);
              }}
              style={({ pressed }) => [styles.ghostBtn, isWeb && styles.webGhostBtn, pressed && styles.pressed]}
            >
              <BackArrowIcon size={14} color={isWeb ? WEB_ATLAS.inkPrimary : COLORS.ink} />
              <Text style={[styles.ghostText, isWeb && { color: WEB_ATLAS.inkPrimary }]}>Lobby</Text>
            </Pressable>

            {isValidCode && !defaultSpectate && (
              <Pressable
                onPress={handleSpectate}
                style={({ pressed }) => [styles.ghostBtn, isWeb && styles.webGhostBtn, pressed && styles.pressed]}
              >
                <Text style={[styles.ghostText, isWeb && { color: WEB_ATLAS.inkPrimary }]}>
                  Watch as Spectator
                </Text>
              </Pressable>
            )}
          </View>

          {isValidCode && isWideWeb && (
            <Pressable
              onPress={handleOpenProjector}
              style={({ pressed }) => [styles.projectorGhostBtn, isWeb && styles.webGhostBtn, pressed && styles.pressed]}
            >
              <Text style={[styles.projectorGhostText, isWeb && { color: WEB_ATLAS.goldInk }]}>
                Open Projector Mode
              </Text>
            </Pressable>
          )}
        </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
    </WebScreenFrame>
  );
}

const styles = StyleSheet.create({
  deskBg: {
    flex: 1,
    backgroundColor: COLORS.woodMid,
  },
  centerWrap: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: COLORS.boardPaper,
    borderWidth: 3,
    borderColor: COLORS.ink,
    borderRadius: 22,
    padding: 22,
    gap: 16,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  brandLabel: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.clover,
    letterSpacing: 1.4,
  },
  roomCode: {
    fontSize: 26,
    fontWeight: '900',
    color: COLORS.ink,
    letterSpacing: 1,
  },
  subtitle: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.inkSoft,
    lineHeight: 19,
  },
  fieldGroup: { gap: 6 },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.inkSoft,
    letterSpacing: 1,
  },
  input: {
    backgroundColor: '#fffdf7',
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.ink,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.chalkBg,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    borderRadius: 14,
    paddingVertical: 15,
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#f5d87a',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  ghostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: '#f3ead5',
    borderWidth: 1.5,
    borderColor: COLORS.inkSoft,
  },
  ghostText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.ink,
  },
  projectorGhostBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 11,
    backgroundColor: 'rgba(29, 50, 39, 0.08)',
    borderWidth: 1.5,
    borderColor: COLORS.brassDark,
  },
  projectorGhostText: {
    fontSize: 12.5,
    fontWeight: '900',
    color: COLORS.chalkBg,
    letterSpacing: 0.3,
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.985 }] },
  webCard: {
    backgroundColor: WEB_ATLAS.surfaceSolid,
    borderWidth: 1.5,
    borderColor: WEB_ATLAS.brass,
  },
  webInput: {
    backgroundColor: 'rgba(6, 12, 24, 0.78)',
    borderWidth: 1.5,
    borderColor: WEB_ATLAS.brassBorder,
    color: WEB_ATLAS.inkPrimary,
  },
  webPrimaryBtn: {
    backgroundColor: WEB_ATLAS.brass,
    borderColor: WEB_ATLAS.brassBright,
    borderWidth: 1,
  },
  webGhostBtn: {
    backgroundColor: WEB_ATLAS.surfaceSubtle,
    borderColor: WEB_ATLAS.hairline,
    borderWidth: 1,
  },
});
