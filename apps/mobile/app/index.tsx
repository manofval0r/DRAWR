import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import type { CategoryId, CircleSummary, TurnMode } from '@drawr/shared';
import { LivingClover } from '../src/components/LivingClover';
import { MascotIcon } from '../src/components/MascotIcon';
import {
  AVAILABLE_MASCOTS,
  loadGuestProfile,
  saveGuestProfile,
  type GuestProfile,
} from '../src/profile';
import {
  createCircleOnServer,
  fetchPublicCircles,
  sanitizeRoomCode,
} from '../src/server-client';
import { CATEGORY_META, COLORS } from '../src/theme';

const ALL_CATEGORIES = Object.keys(CATEGORY_META) as CategoryId[];

const FALLBACK_CIRCLES: CircleSummary[] = [
  {
    code: 'K7M2',
    title: 'Late Night Geography',
    categories: ['countries', 'famous_people'],
    mode: 'sequence',
    playerCount: 4,
    maxPlayers: 8,
    status: 'waiting',
  },
  {
    code: 'C4R9',
    title: 'Comic & Film Desk',
    categories: ['movies', 'superheroes', 'music'],
    mode: 'random',
    playerCount: 6,
    maxPlayers: 10,
    status: 'waiting',
  },
];

export default function HomeDeskScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;

  const [profile, setProfile] = useState<GuestProfile | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [publicCircles, setPublicCircles] = useState<CircleSummary[]>(FALLBACK_CIRCLES);
  const [showCreate, setShowCreate] = useState(false);

  // Create Circle form state
  const [circleTitle, setCircleTitle] = useState('After Class Table');
  const [selectedCats, setSelectedCats] = useState<CategoryId[]>(['countries', 'sports', 'movies']);
  const [mode, setMode] = useState<TurnMode>('sequence');
  const [maxPlayers, setMaxPlayers] = useState(6);
  const [isPublic, setIsPublic] = useState(true);

  useEffect(() => {
    void loadGuestProfile(AsyncStorage).then((p) => {
      setProfile(p);
      setNameInput(p.username);
    });
    void fetchPublicCircles()
      .then((list) => {
        if (list.length > 0) setPublicCircles(list);
      })
      .catch(() => {
        // Keep fallback preview tables when offline
      });
  }, []);

  const cycleMascot = async () => {
    if (!profile) return;
    void Haptics.selectionAsync();
    const nextIdx = (AVAILABLE_MASCOTS.indexOf(profile.mascot) + 1) % AVAILABLE_MASCOTS.length;
    const next = await saveGuestProfile(AsyncStorage, {
      ...profile,
      mascot: AVAILABLE_MASCOTS[nextIdx] ?? 'plane',
    });
    setProfile(next);
  };

  const commitUsername = async () => {
    if (!profile) return;
    const saved = await saveGuestProfile(AsyncStorage, {
      ...profile,
      username: nameInput,
    });
    setProfile(saved);
    setNameInput(saved.username);
  };

  const toggleCategory = (cat: CategoryId) => {
    void Haptics.selectionAsync();
    setSelectedCats((prev) =>
      prev.includes(cat)
        ? prev.length > 1
          ? prev.filter((c) => c !== cat)
          : prev
        : [...prev, cat],
    );
  };

  const handleCreateCircle = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const created = await createCircleOnServer({
        title: circleTitle,
        categories: selectedCats,
        mode,
        maxPlayers,
        minPlayers: 2,
        isPublic,
      });
      router.push({ pathname: '/circle/[code]', params: { code: created.code } });
    } catch {
      // Offline fallback: open local interactive tabletop with chosen settings
      router.push({
        pathname: '/circle/[code]',
        params: {
          code: 'DESK',
          practice: '1',
          mode,
          cats: selectedCats.join(','),
        },
      });
    }
  };

  const handleJoinCode = () => {
    const clean = sanitizeRoomCode(joinCode);
    if (clean.length < 4) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({ pathname: '/circle/[code]', params: { code: clean } });
  };

  return (
    <SafeAreaView style={styles.deskBg}>
      <ScrollView
        contentContainerStyle={[
          styles.container,
          isLandscape && styles.containerLandscape,
        ]}
      >
        {/* Left Card: Brand, Guest Profile, Create/Join */}
        <View style={[styles.paperCard, isLandscape && styles.leftCol]}>
          <View style={styles.brandRow}>
            <View>
              <Text style={styles.brandTitle}>Drawr</Text>
              <Text style={styles.brandSub}>rare words beat safe ones</Text>
            </View>
            <LivingClover leaves={4} size={44} />
          </View>

          {profile && (
            <View style={styles.nametag}>
              <Pressable onPress={cycleMascot} style={styles.mascotPicker}>
                <MascotIcon mascot={profile.mascot} size={26} />
              </Pressable>
              <View style={{ flex: 1 }}>
                <Text style={styles.microLabel}>
                  SAVED LOCALLY · {profile.ola} OLA
                </Text>
                <TextInput
                  value={nameInput}
                  onChangeText={setNameInput}
                  onBlur={commitUsername}
                  onSubmitEditing={commitUsername}
                  style={styles.nameInput}
                  placeholder="Your desk name"
                  placeholderTextColor={COLORS.inkSoft}
                />
              </View>
            </View>
          )}

          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              setShowCreate((v) => !v);
            }}
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
          >
            <Text style={styles.primaryBtnText}>
              {showCreate ? 'Close Circle Setup' : 'Start a Circle'}
            </Text>
            <Text style={styles.primaryBtnSub}>2–10 seats</Text>
          </Pressable>

          {showCreate && (
            <View style={styles.createBox}>
              <TextInput
                value={circleTitle}
                onChangeText={setCircleTitle}
                style={styles.fieldInput}
                placeholder="Circle name"
                placeholderTextColor={COLORS.inkSoft}
              />

              <View style={styles.chipWrap}>
                {ALL_CATEGORIES.map((cat) => {
                  const active = selectedCats.includes(cat);
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => toggleCategory(cat)}
                      style={[
                        styles.catChip,
                        { backgroundColor: active ? CATEGORY_META[cat].tint : '#efe7d8' },
                        active && styles.catChipActive,
                      ]}
                    >
                      <Text style={styles.catChipText}>{CATEGORY_META[cat].label}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.optionRow}>
                <Pressable
                  onPress={() => setMode(mode === 'sequence' ? 'random' : 'sequence')}
                  style={styles.smallToggle}
                >
                  <Text style={styles.smallToggleText}>
                    Mode: {mode === 'sequence' ? 'Sequence' : 'Random'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => setMaxPlayers((m) => (m >= 10 ? 2 : m + 2))}
                  style={styles.smallToggle}
                >
                  <Text style={styles.smallToggleText}>Max: {maxPlayers}</Text>
                </Pressable>

                <Pressable
                  onPress={() => setIsPublic((p) => !p)}
                  style={styles.smallToggle}
                >
                  <Text style={styles.smallToggleText}>{isPublic ? 'Public' : 'Private'}</Text>
                </Pressable>
              </View>

              <Pressable
                onPress={handleCreateCircle}
                style={({ pressed }) => [styles.launchBtn, pressed && styles.pressed]}
              >
                <Text style={styles.launchBtnText}>Open Desk &amp; Sit Down →</Text>
              </Pressable>
            </View>
          )}

          <View style={styles.joinRow}>
            <TextInput
              value={joinCode}
              onChangeText={(t) => setJoinCode(sanitizeRoomCode(t))}
              placeholder="CODE (E.G. K7M2)"
              placeholderTextColor={COLORS.inkSoft}
              autoCapitalize="characters"
              style={styles.codeInput}
            />
            <Pressable
              onPress={handleJoinCode}
              style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
            >
              <Text style={styles.secondaryBtnText}>Join</Text>
            </Pressable>
          </View>

          <Pressable
            onPress={() =>
              router.push({
                pathname: '/circle/[code]',
                params: { code: 'DEMO', practice: '1', mode, cats: selectedCats.join(',') },
              })
            }
            style={({ pressed }) => [styles.practiceBtn, pressed && styles.pressed]}
          >
            <Text style={styles.practiceBtnText}>Quick Practice Desk (Offline Ready)</Text>
          </Pressable>
        </View>

        {/* Right Card: Live Open Circles Directory */}
        <View style={[styles.paperCard, { flex: 1 }]}>
          <View style={styles.dirHeader}>
            <Text style={styles.dirTitle}>Open Circles</Text>
            <View style={styles.liveBadge}>
              <Text style={styles.liveBadgeText}>{publicCircles.length} live</Text>
            </View>
          </View>

          <View style={{ gap: 10 }}>
            {publicCircles.map((c) => (
              <Pressable
                key={c.code}
                onPress={() => router.push({ pathname: '/circle/[code]', params: { code: c.code } })}
                style={({ pressed }) => [styles.circleCard, pressed && styles.pressed]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.circleName}>
                    {c.title}{' '}
                    <Text style={styles.circleMode}>
                      · {c.mode === 'sequence' ? 'Sequence' : 'Random'}
                    </Text>
                  </Text>
                  <View style={styles.miniStickerRow}>
                    {c.categories.map((cat) => (
                      <View
                        key={cat}
                        style={[styles.miniSticker, { backgroundColor: CATEGORY_META[cat].tint }]}
                      >
                        <Text style={styles.miniStickerText}>{CATEGORY_META[cat].label}</Text>
                      </View>
                    ))}
                  </View>
                </View>

                <View style={styles.seatBadge}>
                  <Text style={styles.seatBadgeText}>
                    {c.playerCount}/{c.maxPlayers}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  deskBg: {
    flex: 1,
    backgroundColor: COLORS.woodMid,
  },
  container: {
    padding: 14,
    gap: 14,
  },
  containerLandscape: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  paperCard: {
    backgroundColor: COLORS.boardPaper,
    borderWidth: 3,
    borderColor: COLORS.ink,
    borderRadius: 22,
    padding: 16,
    gap: 12,
    shadowColor: '#301c0c',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  leftCol: {
    width: 340,
  },
  brandRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brandTitle: {
    fontSize: 32,
    fontWeight: '900',
    color: COLORS.ink,
    letterSpacing: -0.8,
  },
  brandSub: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.inkSoft,
  },
  nametag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#fffdf8',
    borderWidth: 2,
    borderColor: '#cbb99e',
    borderRadius: 14,
    padding: 10,
  },
  mascotPicker: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#efe3cb',
    borderWidth: 1.5,
    borderColor: '#c9b799',
    alignItems: 'center',
    justifyContent: 'center',
  },
  microLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: COLORS.inkSoft,
    letterSpacing: 0.5,
  },
  nameInput: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.ink,
    paddingVertical: 2,
  },
  primaryBtn: {
    backgroundColor: COLORS.clover,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#fffdf7',
    fontSize: 16,
    fontWeight: '900',
  },
  primaryBtnSub: {
    color: '#dff5e5',
    fontSize: 12,
    fontWeight: '700',
  },
  createBox: {
    backgroundColor: '#fffdf8',
    borderWidth: 1.5,
    borderColor: '#d3c4ab',
    borderRadius: 14,
    padding: 10,
    gap: 8,
  },
  fieldInput: {
    borderWidth: 1.5,
    borderColor: '#cbb99e',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.ink,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  catChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  catChipActive: {
    borderColor: COLORS.ink,
  },
  catChipText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.ink,
  },
  optionRow: {
    flexDirection: 'row',
    gap: 6,
  },
  smallToggle: {
    flex: 1,
    backgroundColor: '#efe5d3',
    borderRadius: 9,
    paddingVertical: 7,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#d3c2a6',
  },
  smallToggleText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.ink,
  },
  launchBtn: {
    backgroundColor: COLORS.ink,
    borderRadius: 11,
    paddingVertical: 10,
    alignItems: 'center',
  },
  launchBtnText: {
    color: '#f8f2e4',
    fontSize: 14,
    fontWeight: '800',
  },
  joinRow: {
    flexDirection: 'row',
    gap: 8,
  },
  codeInput: {
    flex: 1,
    backgroundColor: '#fffdf8',
    borderWidth: 2,
    borderColor: '#cbb99e',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1.2,
    color: COLORS.ink,
  },
  secondaryBtn: {
    backgroundColor: '#f2e4c9',
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 12,
    paddingHorizontal: 18,
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.ink,
  },
  practiceBtn: {
    backgroundColor: '#efe3ce',
    borderWidth: 1.5,
    borderColor: '#c9b799',
    borderRadius: 12,
    paddingVertical: 9,
    alignItems: 'center',
  },
  practiceBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.inkSoft,
  },
  dirHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1.5,
    borderBottomColor: '#d8cab0',
    paddingBottom: 8,
  },
  dirTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: COLORS.ink,
  },
  liveBadge: {
    backgroundColor: '#e7f4ea',
    borderWidth: 1,
    borderColor: '#b5d9bd',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  liveBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.cloverDeep,
  },
  circleCard: {
    backgroundColor: '#fffdf8',
    borderWidth: 2,
    borderColor: '#d5c6ad',
    borderRadius: 15,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  circleName: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.ink,
  },
  circleMode: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.inkSoft,
  },
  miniStickerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 6,
  },
  miniSticker: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#d3c2a6',
  },
  miniStickerText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.ink,
  },
  seatBadge: {
    backgroundColor: COLORS.ink,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  seatBadgeText: {
    color: '#f8f2e4',
    fontSize: 12,
    fontWeight: '800',
  },
  pressed: {
    transform: [{ scale: 0.97 }],
  },
});
