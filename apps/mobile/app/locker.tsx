import React, { useCallback, useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DEFAULT_STARTING_VP,
  EMPTY_PROGRESS_STATS,
  type PlayerProgressStats,
} from '@deepcut/shared';
import { MechanicalClock } from '../src/components/MechanicalClock';
import { WebScreenFrame } from '../src/components/ObservatoryShell';
import { RankGlyph } from '../src/components/RankGlyphAvatar';
import { BackArrowIcon, CheckMarkIcon } from '../src/components/UiIcons';
import { hapticSelect } from '../src/haptics';
import {
  CLOCK_FACE_THEMES,
  DEFAULT_LOCKER,
  DESK_WOOD_THEMES,
  STAMP_INK_THEMES,
  loadLockerSelection,
  resolveActiveDeskTheme,
  saveLockerSelection,
  type LockerSelection,
} from '../src/locker';
import { loadGuestProfile, type GuestProfile } from '../src/profile';
import { loadProgressStats } from '../src/progress-store';
import { playSound } from '../src/sound';
import { COLORS } from '../src/theme';

const formatUnlockHint = (hint: string) => hint.replace(/\bOla\b/g, 'VP');

export default function DeskLockerScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height && width >= 560;
  const [profile, setProfile] = useState<GuestProfile | null>(null);
  const [stats, setStats] = useState<PlayerProgressStats>(EMPTY_PROGRESS_STATS);
  const [selection, setSelection] = useState<LockerSelection>(DEFAULT_LOCKER);

  useEffect(() => {
    void loadGuestProfile(AsyncStorage).then(setProfile);
    void loadProgressStats(AsyncStorage).then(setStats);
    void loadLockerSelection(AsyncStorage).then(setSelection);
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

  const vp = profile?.ola ?? DEFAULT_STARTING_VP;
  const ola = vp;
  const activeTheme = resolveActiveDeskTheme(selection);

  const equip = async (patch: Partial<LockerSelection>) => {
    hapticSelect();
    playSound('accept');
    const saved = await saveLockerSelection(AsyncStorage, { ...selection, ...patch });
    setSelection(saved);
  };

  return (
    <WebScreenFrame activeTab="locker">
    <SafeAreaView
      style={[
        styles.deskBg,
        { backgroundColor: Platform.OS === 'web' ? 'transparent' : activeTheme.wood.deskBg },
      ]}
    >
      <ScrollView
        contentContainerStyle={[styles.wrap, isLandscape && styles.wrapLandscape]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={navigateBack}
            style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
          >
            <BackArrowIcon size={16} color={COLORS.ink} />
            <Text style={styles.backText}>Back</Text>
          </Pressable>
          <View style={styles.pillTitle}>
            <Text style={styles.pillTitleText}>Desk Locker · {vp} VP</Text>
          </View>
        </View>

        <View style={isLandscape ? styles.landscapeGrid : styles.portraitStack}>
          {/* Live Tabletop Preview */}
          <View style={[styles.previewCard, isLandscape && styles.landscapeColLeft]}>
          <View style={[styles.previewWood, { backgroundColor: activeTheme.wood.deskBg }]}>
            <View style={styles.previewPaper}>
              <MechanicalClock
                targetAngleDeg={42}
                remainingMs={16_000}
                totalTurnMs={20_000}
                graceRemainingMs={2_000}
                totalGraceMs={2_000}
                phase="calm"
                lossTrigger={0}
                isWaiting
                size={104}
                dialBg={activeTheme.clock.dialBg}
                rimColor={activeTheme.clock.rimColor}
                tickColor={activeTheme.clock.tickColor}
              />
              <View style={styles.previewMeta}>
                <RankGlyph ola={ola} size={46} isActive />
                <Text style={styles.previewName} numberOfLines={1}>
                  {profile?.username ?? 'You'}
                </Text>
                <View style={[styles.stampChip, { borderColor: activeTheme.ink.color }]}>
                  <Text style={[styles.stampChipText, { color: activeTheme.ink.color }]}>
                    DRAWN ONCE
                  </Text>
                </View>
              </View>
            </View>
          </View>
          <Text style={styles.previewCaption}>
            {activeTheme.wood.name} · {activeTheme.clock.name} · {activeTheme.ink.name}
          </Text>
        </View>

          <View style={isLandscape ? styles.landscapeColRight : styles.portraitStack}>
            {/* Section 1: Desk Wood */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Desk Wood Surface</Text>
          <View style={styles.grid}>
            {DESK_WOOD_THEMES.map((w) => {
              const unlocked = w.checkUnlocked(ola, stats);
              const equipped = selection.woodId === w.id;
              return (
                <Pressable
                  key={w.id}
                  disabled={!unlocked}
                  onPress={() => void equip({ woodId: w.id })}
                  style={({ pressed }) => [
                    styles.itemTile,
                    equipped && styles.itemTileEquipped,
                    !unlocked && styles.itemTileLocked,
                    pressed && unlocked && styles.pressed,
                  ]}
                >
                  <View style={[styles.swatch, { backgroundColor: w.deskBg }]}>
                    {equipped && <CheckMarkIcon size={14} color="#fffdf7" />}
                  </View>
                  <Text style={styles.itemName}>{w.name}</Text>
                  <Text style={styles.itemHint}>
                    {unlocked ? (equipped ? 'Equipped' : 'Tap to equip') : formatUnlockHint(w.unlockHint)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Section 2: Brass Clock Face */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Mechanical Clock Face</Text>
          <View style={styles.grid}>
            {CLOCK_FACE_THEMES.map((c) => {
              const unlocked = c.checkUnlocked(ola, stats);
              const equipped = selection.clockId === c.id;
              return (
                <Pressable
                  key={c.id}
                  disabled={!unlocked}
                  onPress={() => void equip({ clockId: c.id })}
                  style={({ pressed }) => [
                    styles.itemTile,
                    equipped && styles.itemTileEquipped,
                    !unlocked && styles.itemTileLocked,
                    pressed && unlocked && styles.pressed,
                  ]}
                >
                  <View
                    style={[
                      styles.clockSwatch,
                      { backgroundColor: c.dialBg, borderColor: c.rimColor },
                    ]}
                  >
                    {equipped && <CheckMarkIcon size={13} color={c.tickColor} />}
                  </View>
                  <Text style={styles.itemName}>{c.name}</Text>
                  <Text style={styles.itemHint}>
                    {unlocked ? (equipped ? 'Equipped' : 'Tap to equip') : formatUnlockHint(c.unlockHint)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Section 3: Wax Ink Stamp */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Wax Seal Stamp Ink</Text>
          <View style={styles.grid}>
            {STAMP_INK_THEMES.map((ink) => {
              const unlocked = ink.checkUnlocked(ola, stats);
              const equipped = selection.inkId === ink.id;
              return (
                <Pressable
                  key={ink.id}
                  disabled={!unlocked}
                  onPress={() => void equip({ inkId: ink.id })}
                  style={({ pressed }) => [
                    styles.itemTile,
                    equipped && styles.itemTileEquipped,
                    !unlocked && styles.itemTileLocked,
                    pressed && unlocked && styles.pressed,
                  ]}
                >
                  <View style={[styles.swatch, { backgroundColor: ink.color }]}>
                    {equipped && <CheckMarkIcon size={14} color="#fffdf7" />}
                  </View>
                  <Text style={styles.itemName}>{ink.name}</Text>
                  <Text style={styles.itemHint}>
                    {unlocked ? (equipped ? 'Equipped' : 'Tap to equip') : formatUnlockHint(ink.unlockHint)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
    </WebScreenFrame>
  );
}

const styles = StyleSheet.create({
  deskBg: { flex: 1 },
  wrap: { padding: 14, gap: 14, width: '100%', maxWidth: 1020, alignSelf: 'center' },
  wrapLandscape: { paddingHorizontal: 22, paddingVertical: 12 },
  portraitStack: { gap: 14 },
  landscapeGrid: { flexDirection: 'row', gap: 16, alignItems: 'flex-start' },
  landscapeColLeft: { flex: 0.85, minWidth: 0 },
  landscapeColRight: { flex: 1.15, minWidth: 0, gap: 14 },
  topRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    backgroundColor: COLORS.boardPaper,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  backText: { fontSize: 13, fontWeight: '900', color: COLORS.ink },
  pillTitle: {
    backgroundColor: COLORS.chalkBg,
    borderWidth: 1.5,
    borderColor: COLORS.brass,
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  pillTitleText: {
    color: '#f4e6b4',
    fontSize: 12,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  previewCard: {
    backgroundColor: COLORS.boardPaper,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    borderRadius: 18,
    padding: 12,
    gap: 8,
  },
  previewWood: {
    borderRadius: 14,
    padding: 10,
    borderWidth: 2,
    borderColor: COLORS.ink,
  },
  previewPaper: {
    backgroundColor: COLORS.boardPaper,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#c9b799',
    paddingVertical: 26,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    gap: 10,
    overflow: 'hidden',
  },
  previewMeta: {
    alignItems: 'center',
    gap: 5,
    flexShrink: 1,
    minWidth: 0,
  },
  previewName: {
    fontSize: 13,
    fontWeight: '900',
    color: COLORS.ink,
  },
  stampChip: {
    borderWidth: 2,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    transform: [{ rotate: '-4deg' }],
    backgroundColor: '#fffdf7',
  },
  stampChipText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  previewCaption: {
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.inkSoft,
  },
  sectionCard: {
    backgroundColor: COLORS.boardPaper,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    borderRadius: 18,
    padding: 14,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.ink,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  itemTile: {
    flexBasis: '46%',
    flexGrow: 1,
    minWidth: 120,
    minHeight: 44,
    backgroundColor: '#fffdf8',
    borderWidth: 2,
    borderColor: '#d4c5aa',
    borderRadius: 14,
    padding: 10,
    gap: 4,
  },
  itemTileEquipped: {
    borderColor: COLORS.clover,
    backgroundColor: '#edf7f0',
  },
  itemTileLocked: {
    opacity: 0.58,
  },
  swatch: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  clockSwatch: {
    width: 32,
    height: 32,
    borderRadius: 99,
    borderWidth: 3.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  itemName: {
    fontSize: 13,
    fontWeight: '900',
    color: COLORS.ink,
  },
  itemHint: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  pressed: { transform: [{ scale: 0.96 }] },
});
