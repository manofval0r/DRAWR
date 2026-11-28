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
import { useRouter, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LivingClover } from '../src/components/LivingClover';
import { WebScreenFrame } from '../src/components/ObservatoryShell';
import { BackArrowIcon, TrophyIcon } from '../src/components/UiIcons';
import { loadDrawnOnceLedger, type DrawnOnceDiscovery } from '../src/ledger';
import { DEFAULT_LOCKER, loadLockerSelection, resolveActiveDeskTheme } from '../src/locker';
import { CATEGORY_META, COLORS } from '../src/theme';

export default function DrawnOnceLedgerScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height && width >= 560;
  const [entries, setEntries] = useState<DrawnOnceDiscovery[]>([]);
  const [locker, setLocker] = useState(DEFAULT_LOCKER);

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

  const activeTheme = resolveActiveDeskTheme(locker);

  return (
    <WebScreenFrame activeTab="ledger">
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
            accessibilityLabel="Back to Home Desk"
            onPress={navigateBack}
            style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
          >
            <BackArrowIcon size={16} color={COLORS.ink} />
            <Text style={styles.backText}>Home Desk</Text>
          </Pressable>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Pressable
              onPress={() => router.push('/daily-leaderboard' as Href)}
              style={({ pressed }) => [styles.dailyPill, pressed && styles.pressed]}
            >
              <TrophyIcon size={14} color="#f4e6b4" />
              <Text style={styles.dailyPillText}>Daily Board</Text>
            </Pressable>
            <LivingClover leaves={4} size={32} />
          </View>
        </View>

        <View style={styles.bookCard}>
          <View style={styles.header}>
            <Text style={styles.title}>The Ledger</Text>
            <Text style={styles.sub}>
              Every ultra-rare &quot;Drawn Once&quot; word you discovered first.
            </Text>
          </View>

          {entries.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>No Drawn Once stamps yet</Text>
              <Text style={styles.emptySub}>
                Land an ultra-rare answer nobody has drawn before (like Andorra, Eritrea, or Wildcat) in a Circle or After Hours solo run to etch your name here.
              </Text>
            </View>
          ) : (
            <View style={[styles.list, isLandscape && styles.listLandscape]}>
              {entries.map((item) => (
                <View
                  key={item.id}
                  style={[styles.entryCard, isLandscape && styles.entryCardLandscape]}
                >
                  <View style={styles.entryTop}>
                    <Text style={styles.word}>{item.word}</Text>
                    <View style={styles.seal}>
                      <Text style={styles.sealText}>DRAWN ONCE</Text>
                    </View>
                  </View>
                  <Text style={styles.prompt}>{item.promptText}</Text>
                  <View style={styles.entryFoot}>
                    <View
                      style={[
                        styles.catTag,
                        { backgroundColor: CATEGORY_META[item.category].tint },
                      ]}
                    >
                      <Text style={styles.catText}>{CATEGORY_META[item.category].label}</Text>
                    </View>
                    <Text style={styles.byText}>First drawn by {item.discoveredBy}</Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
    </WebScreenFrame>
  );
}

const styles = StyleSheet.create({
  deskBg: { flex: 1, backgroundColor: COLORS.woodMid },
  wrap: { padding: 16, gap: 14, width: '100%', maxWidth: 960, alignSelf: 'center' },
  wrapLandscape: { paddingHorizontal: 22, paddingVertical: 12 },
  pressed: { transform: [{ scale: 0.97 }], opacity: 0.9 },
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
  dailyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 44,
    backgroundColor: COLORS.chalkBg,
    borderWidth: 1.5,
    borderColor: COLORS.brass,
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 8,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  dailyPillText: { color: '#f4e6b4', fontSize: 11.5, fontWeight: '900' },
  bookCard: {
    backgroundColor: COLORS.boardPaper,
    borderWidth: 3,
    borderColor: COLORS.ink,
    borderRadius: 22,
    padding: 18,
    gap: 14,
  },
  header: {
    borderBottomWidth: 1.5,
    borderBottomColor: '#d3c4ab',
    paddingBottom: 10,
    gap: 3,
  },
  title: { fontSize: 28, fontWeight: '900', color: COLORS.ink, letterSpacing: -0.6 },
  sub: { fontSize: 13, fontWeight: '600', color: COLORS.inkSoft },
  emptyBox: {
    backgroundColor: '#fffdf8',
    borderWidth: 1.5,
    borderColor: '#d3c4ab',
    borderRadius: 15,
    padding: 18,
    gap: 6,
  },
  emptyTitle: { fontSize: 16, fontWeight: '900', color: COLORS.ink },
  emptySub: { fontSize: 13, fontWeight: '600', color: COLORS.inkSoft, lineHeight: 19 },
  list: { gap: 10 },
  listLandscape: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  entryCard: {
    backgroundColor: '#fffdf8',
    borderWidth: 2,
    borderColor: '#cbb99e',
    borderRadius: 14,
    padding: 12,
    gap: 6,
  },
  entryCardLandscape: { width: '48.8%' },
  entryTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  word: { fontSize: 18, fontWeight: '900', color: COLORS.ink, flexShrink: 1 },
  seal: {
    borderWidth: 1.8,
    borderColor: COLORS.rarity.drawn_once,
    backgroundColor: '#fff4f2',
    borderRadius: 7,
    paddingHorizontal: 7,
    paddingVertical: 2,
    flexShrink: 0,
  },
  sealText: { color: COLORS.rarity.drawn_once, fontSize: 9.5, fontWeight: '900' },
  prompt: { fontSize: 12.5, fontWeight: '700', color: COLORS.inkSoft },
  entryFoot: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginTop: 2,
  },
  catTag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 7 },
  catText: { fontSize: 11, fontWeight: '800', color: COLORS.ink },
  byText: { fontSize: 11, fontWeight: '800', color: COLORS.cloverDeep },
});
