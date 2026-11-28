import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_STARTING_VP, getOlaRankProgress } from '@deepcut/shared';
import { RankGlyph } from '../src/components/RankGlyphAvatar';
import { WebScreenFrame } from '../src/components/ObservatoryShell';
import { BackArrowIcon, TrophyIcon } from '../src/components/UiIcons';
import { hapticSelect } from '../src/haptics';
import { DEFAULT_LOCKER, loadLockerSelection, resolveActiveDeskTheme } from '../src/locker';
import {
  loadMatchHistory,
  summarizeMatchHistory,
  type MatchHistoryRecord,
  type MatchOutcomeBadge,
} from '../src/match-history';
import { loadGuestProfile, saveGuestProfile, type GuestProfile } from '../src/profile';
import { CATEGORY_META, COLORS } from '../src/theme';

const OUTCOME_LABELS: Record<MatchOutcomeBadge, { label: string; bg: string; color: string }> = {
  double_crown: { label: 'DOUBLE CROWN', bg: '#fff5d6', color: '#8f5d08' },
  rarity_crown: { label: 'RARITY CROWN', bg: '#f5ebff', color: '#6b3296' },
  last_clover: { label: 'LAST CLOVER', bg: '#e6f7ec', color: '#1f6d3b' },
  completed: { label: 'PLAYED', bg: '#efe7d8', color: COLORS.inkSoft },
};

export default function StudentDossierScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height && width >= 560;
  const [profile, setProfile] = useState<GuestProfile | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [nameSavedBadge, setNameSavedBadge] = useState(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const profileRef = useRef<GuestProfile | null>(null);
  const nameInputRef = useRef('');
  profileRef.current = profile;
  nameInputRef.current = nameInput;
  const [history, setHistory] = useState<MatchHistoryRecord[]>([]);
  const [locker, setLocker] = useState(DEFAULT_LOCKER);

  useEffect(() => {
    void loadGuestProfile(AsyncStorage).then((p) => {
      setProfile(p);
      setNameInput(p.username);
    });
    void loadMatchHistory(AsyncStorage).then(setHistory);
    void loadLockerSelection(AsyncStorage).then(setLocker);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  const vp = profile?.ola ?? DEFAULT_STARTING_VP;
  const vpProg = getOlaRankProgress(vp);
  const summary = summarizeMatchHistory(history);
  const activeTheme = resolveActiveDeskTheme(locker);

  const commitName = useCallback(async (overrideName?: string) => {
    const current = profileRef.current;
    if (!current) return;
    const raw = overrideName ?? nameInputRef.current;
    const saved = await saveGuestProfile(AsyncStorage, { ...current, username: raw });
    profileRef.current = saved;
    setProfile(saved);
    if (overrideName === undefined) {
      setNameInput(saved.username);
    }
    setNameSavedBadge(true);
    setTimeout(() => setNameSavedBadge(false), 1600);
  }, []);

  const navigateBack = useCallback(() => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    void commitName().finally(() => {
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/');
      }
    });
  }, [commitName, router]);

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

  const handleNameChange = (text: string) => {
    setNameInput(text);
    nameInputRef.current = text;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      if (text.trim().length > 0) {
        void commitName(text);
      }
    }, 260);
  };

  const shareCard = async () => {
    hapticSelect();
    await Share.share({
      message: [
        `Wayward Student Dossier | ${profile?.username ?? 'DeskPlayer'}`,
        `Rank: ${vpProg.currentRank.label} (${vp} VP)`,
        `Matches: ${summary.totalMatches} | Win Rate: ${summary.winRatePct}% | Double Crowns: ${summary.doubleCrowns}`,
        `Best Score: ${summary.bestScore} pts`,
      ].join('\n'),
    });
  };

  return (
    <WebScreenFrame activeTab="profile">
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
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Pressable
              onPress={() => router.push('/locker' as Href)}
              style={({ pressed }) => [styles.pillBtn, pressed && styles.pressed]}
            >
              <Text style={styles.pillBtnText}>Locker</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/daily-leaderboard' as Href)}
              style={({ pressed }) => [styles.pillBtn, pressed && styles.pressed]}
            >
              <TrophyIcon size={13} color="#f4e6b4" />
              <Text style={styles.pillBtnText}>Global</Text>
            </Pressable>
          </View>
        </View>

        <View style={isLandscape ? styles.landscapeGrid : styles.portraitStack}>
          <View style={isLandscape ? styles.landscapeColLeft : styles.portraitStack}>
            {/* Student Identity Card */}
            <View style={styles.heroCard}>
              <View style={styles.heroTop}>
                <RankGlyph ola={vp} size={62} isActive />
                <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <TextInput
                      value={nameInput}
                      onChangeText={handleNameChange}
                      onBlur={() => void commitName()}
                      onSubmitEditing={() => void commitName()}
                      style={[styles.nameInput, { flex: 1 }]}
                      disableFullscreenUI
                      placeholder="Your desk name"
                      placeholderTextColor={COLORS.chalkDim}
                    />
                    {nameSavedBadge && (
                      <View style={styles.savedPill}>
                        <Text style={styles.savedPillText}>Saved</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.rankSub}>
                    {vp} VP · {vpProg.currentRank.label}
                    {vpProg.nextRank ? ` · ${vpProg.pointsToNext} VP to ${vpProg.nextRank.label}` : ' · Max Rank'}
                  </Text>
                </View>
              </View>

              <View style={styles.olaTrack}>
                <View
                  style={[
                    styles.olaFill,
                    { width: `${Math.max(8, Math.round(vpProg.ratio * 100))}%` },
                  ]}
                />
              </View>

              <Pressable
                onPress={() => void shareCard()}
                style={({ pressed }) => [styles.shareBtn, pressed && styles.pressed]}
              >
                <Text style={styles.shareBtnText}>Share Student Card</Text>
              </Pressable>
            </View>

            {/* 2x2 Stats Grid */}
            <View style={styles.statGrid}>
              <View style={styles.statTile}>
                <Text style={styles.statVal}>{summary.totalMatches}</Text>
                <Text style={styles.statLabel}>Matches</Text>
              </View>
              <View style={styles.statTile}>
                <Text style={styles.statVal}>{summary.winRatePct}%</Text>
                <Text style={styles.statLabel}>Crown Rate</Text>
              </View>
              <View style={styles.statTile}>
                <Text style={styles.statVal}>{summary.doubleCrowns}</Text>
                <Text style={styles.statLabel}>Double Crowns</Text>
              </View>
              <View style={styles.statTile}>
                <Text style={styles.statVal}>{summary.bestScore}</Text>
                <Text style={styles.statLabel}>Best Score</Text>
              </View>
            </View>

            {summary.favoriteCategory && (
              <View style={styles.favBar}>
                <Text style={styles.favLabel}>Most Played Desk</Text>
                <View
                  style={[
                    styles.favBadge,
                    { backgroundColor: CATEGORY_META[summary.favoriteCategory].tint },
                  ]}
                >
                  <Text style={styles.favBadgeText}>
                    {CATEGORY_META[summary.favoriteCategory].label}
                  </Text>
                </View>
              </View>
            )}
          </View>

          <View style={isLandscape ? styles.landscapeColRight : styles.portraitStack}>
            {/* Match History Ledger */}
        <View style={styles.ledgerCard}>
          <Text style={styles.sectionTitle}>Recent Match History</Text>
          {history.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>No matches logged yet</Text>
              <Text style={styles.emptySub}>
                Finish a Circle or After Hours Solo run and your scores, crowns, and Valoran Points changes will appear here.
              </Text>
            </View>
          ) : (
            <View style={{ gap: 7 }}>
              {history.map((item) => {
                const badge = OUTCOME_LABELS[item.outcome];
                return (
                  <View key={item.id} style={styles.histRow}>
                    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                          <Text style={[styles.badgeText, { color: badge.color }]}>
                            {badge.label}
                          </Text>
                        </View>
                        <Text style={styles.histMode}>
                          {item.mode === 'circle'
                            ? 'Circle'
                            : item.mode === 'solo_daily'
                              ? 'Daily Chalkboard'
                              : 'Solo Waves'}
                        </Text>
                      </View>
                      <Text style={styles.histMeta} numberOfLines={1}>
                        {item.categories.map((c) => CATEGORY_META[c]?.label ?? c).join(' · ')}
                        {item.topWord ? ` · Top: ${item.topWord}` : ''}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.histPts}>{item.points} pts</Text>
                      <Text
                        style={[
                          styles.histDelta,
                          { color: item.olaDelta >= 0 ? COLORS.cloverDeep : COLORS.rarity.drawn_once },
                        ]}
                      >
                        {item.olaDelta >= 0 ? `+${item.olaDelta}` : item.olaDelta} VP
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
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
  wrap: { padding: 14, gap: 12, width: '100%', maxWidth: 1020, alignSelf: 'center' },
  wrapLandscape: { paddingHorizontal: 22, paddingVertical: 12 },
  portraitStack: { gap: 12 },
  landscapeGrid: { flexDirection: 'row', gap: 16, alignItems: 'flex-start' },
  landscapeColLeft: { flex: 0.95, minWidth: 0, gap: 12 },
  landscapeColRight: { flex: 1.05, minWidth: 0, gap: 12 },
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
  pillBtn: {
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
  pillBtnText: { color: '#f4e6b4', fontSize: 11.5, fontWeight: '900' },
  heroCard: {
    backgroundColor: COLORS.chalkBg,
    borderWidth: 3,
    borderColor: COLORS.chalkFrame,
    borderRadius: 20,
    padding: 15,
    gap: 10,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  eyebrow: { color: '#f4e6b4', fontSize: 10, fontWeight: '900', letterSpacing: 0.8 },
  nameInput: {
    color: COLORS.chalkText,
    fontSize: 22,
    fontWeight: '900',
    minWidth: 0,
    paddingVertical: 0,
  },
  rankSub: { color: COLORS.chalkDim, fontSize: 12, fontWeight: '700' },
  olaTrack: {
    height: 7,
    borderRadius: 99,
    backgroundColor: 'rgba(244,241,230,0.2)',
    overflow: 'hidden',
  },
  olaFill: { height: '100%', backgroundColor: COLORS.brass, borderRadius: 99 },
  shareBtn: {
    minHeight: 44,
    backgroundColor: COLORS.brass,
    borderRadius: 11,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  shareBtnText: { color: COLORS.ink, fontSize: 13, fontWeight: '900' },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statTile: {
    flexBasis: '46%',
    flexGrow: 1,
    minWidth: 110,
    backgroundColor: COLORS.boardPaper,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 15,
    padding: 12,
    alignItems: 'center',
    gap: 2,
  },
  statVal: { fontSize: 22, fontWeight: '900', color: COLORS.ink },
  statLabel: { fontSize: 11.5, fontWeight: '800', color: COLORS.inkSoft },
  favBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.boardPaper,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  favLabel: { fontSize: 13, fontWeight: '900', color: COLORS.ink },
  favBadge: {
    borderWidth: 1.5,
    borderColor: COLORS.ink,
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  favBadgeText: { fontSize: 11.5, fontWeight: '900', color: COLORS.ink },
  ledgerCard: {
    backgroundColor: COLORS.boardPaper,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    borderRadius: 18,
    padding: 14,
    gap: 10,
  },
  sectionTitle: { fontSize: 16, fontWeight: '900', color: COLORS.ink },
  emptyBox: {
    backgroundColor: '#fffdf8',
    borderWidth: 1.5,
    borderColor: '#d4c5aa',
    borderRadius: 13,
    padding: 14,
    gap: 4,
  },
  emptyTitle: { fontSize: 14, fontWeight: '900', color: COLORS.ink },
  emptySub: { fontSize: 12, fontWeight: '600', color: COLORS.inkSoft, lineHeight: 17 },
  histRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fffdf8',
    borderWidth: 1.5,
    borderColor: '#d4c5aa',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  badge: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  badgeText: { fontSize: 9.5, fontWeight: '900', letterSpacing: 0.4 },
  histMode: { fontSize: 11.5, fontWeight: '800', color: COLORS.ink },
  histMeta: { fontSize: 11, fontWeight: '600', color: COLORS.inkSoft },
  histPts: { fontSize: 13, fontWeight: '900', color: COLORS.ink },
  histDelta: { fontSize: 11, fontWeight: '800' },
  pressed: { transform: [{ scale: 0.97 }] },
  savedPill: {
    backgroundColor: COLORS.clover,
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  savedPillText: {
    color: '#fffdf7',
    fontSize: 10.5,
    fontWeight: '900',
  },
});
