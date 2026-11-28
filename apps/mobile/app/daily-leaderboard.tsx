import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import type { DailyLeaderboardEntry, DailyStreakState, GlobalOlaEntry } from '@deepcut/shared';
import { EMPTY_DAILY_STREAK, getEffectiveDailyStreak, getOlaRank } from '@deepcut/shared';
import { LivingClover } from '../src/components/LivingClover';
import { WebScreenFrame } from '../src/components/ObservatoryShell';
import { RankGlyph } from '../src/components/RankGlyphAvatar';
import { BackArrowIcon, ForwardArrowIcon, TrophyIcon } from '../src/components/UiIcons';
import { hapticSelect } from '../src/haptics';
import { DEFAULT_LOCKER, loadLockerSelection, resolveActiveDeskTheme } from '../src/locker';
import { loadGuestProfile, type GuestProfile } from '../src/profile';
import { loadDailyStreak } from '../src/progress-store';
import { fetchDailyLeaderboard, fetchGlobalOlaLeaderboard } from '../src/server-client';
import { loadSettings } from '../src/settings';
import { COLORS } from '../src/theme';
import {
  buildGhostChallengeUrl,
  getRecentDailyDates,
  shareOrCopyText,
} from '../src/web-share';

export default function DailyLeaderboardScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height && width >= 560;
  const archiveDates = useMemo(() => getRecentDailyDates(7), []);
  const todayKey = archiveDates[0]!.dateKey;
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);
  const selectedDateOption = useMemo(
    () => archiveDates.find((d) => d.dateKey === selectedDateKey) ?? archiveDates[0]!,
    [archiveDates, selectedDateKey],
  );
  const isTodaySelected = selectedDateKey === todayKey;

  const [tab, setTab] = useState<'daily' | 'ola'>('daily');
  const [profile, setProfile] = useState<GuestProfile | null>(null);
  const [locker, setLocker] = useState(DEFAULT_LOCKER);
  const [streakState, setStreakState] = useState<DailyStreakState>(EMPTY_DAILY_STREAK);
  const [entries, setEntries] = useState<DailyLeaderboardEntry[]>([]);
  const [olaEntries, setOlaEntries] = useState<GlobalOlaEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [live, setLive] = useState(false);
  const [challengeNotice, setChallengeNotice] = useState<string | null>(null);
  const challengeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (challengeTimerRef.current) clearTimeout(challengeTimerRef.current);
    };
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    const settings = await loadSettings(AsyncStorage);
    const [dailyRes, olaRes] = await Promise.all([
      fetchDailyLeaderboard(selectedDateKey, settings.serverHost),
      fetchGlobalOlaLeaderboard(settings.serverHost),
    ]);
    setEntries(dailyRes.entries);
    setOlaEntries(olaRes.entries);
    setLive(dailyRes.live || olaRes.live);
    setLoading(false);
  }, [selectedDateKey]);

  useEffect(() => {
    void loadGuestProfile(AsyncStorage).then(setProfile);
    void loadLockerSelection(AsyncStorage).then(setLocker);
    void loadDailyStreak(AsyncStorage).then(setStreakState);
    void refresh();
  }, [refresh]);

  const effectiveStreak = useMemo(
    () => getEffectiveDailyStreak(streakState, todayKey),
    [streakState, todayKey],
  );

  const activeTheme = resolveActiveDeskTheme(locker);
  const topThree = entries.slice(0, 3);
  const myDailyEntry = useMemo(
    () => (profile ? entries.find((e) => e.playerId === profile.playerId) ?? null : null),
    [entries, profile],
  );
  const challengeEntry = myDailyEntry ?? entries[0] ?? null;

  const handleShareChallenge = async (entry: DailyLeaderboardEntry) => {
    hapticSelect();
    const challengeUrl = buildGhostChallengeUrl({
      dateKey: selectedDateKey,
      targetScore: Math.max(1, entry.score),
      challenger: entry.username,
    });
    const res = await shareOrCopyText({
      title: `Wayward Daily Challenge (${selectedDateKey})`,
      text: `Can you beat ${entry.username}'s ${entry.score} pts on the Wayward Daily Chalkboard (${selectedDateKey})?`,
      url: challengeUrl,
    });
    if (res === 'dismissed') return;
    if (challengeTimerRef.current) clearTimeout(challengeTimerRef.current);
    setChallengeNotice(res === 'copied' ? 'Challenge Link Copied!' : 'Challenge Shared!');
    challengeTimerRef.current = setTimeout(() => {
      setChallengeNotice(null);
      challengeTimerRef.current = null;
    }, 2400);
  };

  const handlePlaySelectedDaily = () => {
    hapticSelect();
    router.push({
      pathname: '/solo',
      params: { mode: 'daily', date: selectedDateKey },
    } as Href);
  };

  return (
    <WebScreenFrame activeTab="daily">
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
            onPress={() => router.back()}
            style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
          >
            <BackArrowIcon size={16} color={COLORS.ink} />
            <Text style={styles.backText}>Back</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              hapticSelect();
              void refresh();
            }}
            style={({ pressed }) => [styles.refreshBtn, pressed && styles.pressed]}
          >
            <Text style={styles.refreshText}>{loading ? 'Checking...' : 'Refresh'}</Text>
          </Pressable>
        </View>

        <View style={isLandscape ? styles.landscapeGrid : styles.portraitStack}>
          <View style={isLandscape ? styles.landscapeColLeft : styles.portraitStack}>
            <View style={styles.heroCard}>
              <View style={styles.heroHead}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>
                    {isTodaySelected
                      ? "Today's Class Standings"
                      : `Archive · ${selectedDateKey}`}
                  </Text>
                  <Text style={styles.dateMeta}>
                    {isTodaySelected ? selectedDateKey : `${selectedDateOption.label} · 7-Day Chalkboard Archive`}
                  </Text>
                </View>
                <TrophyIcon size={28} color={COLORS.brass} />
              </View>
              <Text style={styles.sub}>
                Same 5 deterministic prompts worldwide. Highest rarity score wins; clovers left break ties.
              </Text>
              <View style={styles.streakRibbon}>
                <Text style={styles.streakRibbonText}>
                  {effectiveStreak.activeStreak > 0
                    ? `${effectiveStreak.activeStreak}-Day Streak${effectiveStreak.protectedByFreeze ? ' (Freeze Active)' : ''}`
                    : 'Start a Daily Streak today'}
                </Text>
                <Text style={styles.streakFreezeText}>
                  {streakState.freezesAvailable > 0
                    ? `${streakState.freezesAvailable} Clover ${streakState.freezesAvailable === 1 ? 'Freeze' : 'Freezes'}`
                    : 'Bloom 4-Leaf Clover for Freeze'}
                </Text>
              </View>
              {isLandscape ? (
                <View style={styles.dateStripWrap}>
                  {archiveDates.map((d) => {
                    const active = d.dateKey === selectedDateKey;
                    return (
                      <Pressable
                        key={d.dateKey}
                        onPress={() => {
                          hapticSelect();
                          setSelectedDateKey(d.dateKey);
                        }}
                        style={({ pressed }) => [
                          styles.datePill,
                          active && styles.datePillActive,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Text style={[styles.datePillText, active && styles.datePillTextActive]}>
                          {d.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.dateStrip}
                >
                  {archiveDates.map((d) => {
                    const active = d.dateKey === selectedDateKey;
                    return (
                      <Pressable
                        key={d.dateKey}
                        onPress={() => {
                          hapticSelect();
                          setSelectedDateKey(d.dateKey);
                        }}
                        style={({ pressed }) => [
                          styles.datePill,
                          active && styles.datePillActive,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Text style={[styles.datePillText, active && styles.datePillTextActive]}>
                          {d.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )}
              <View style={styles.statusRow}>
                <View style={[styles.statusDot, { backgroundColor: live ? '#3ec46d' : '#d98a1c' }]} />
                <Text style={styles.statusText}>
                  {live
                    ? `Live server board · ${entries.length} ${entries.length === 1 ? 'player' : 'players'} logged`
                    : 'Server unreachable right now · pull to retry'}
                </Text>
              </View>
              <Pressable
                onPress={handlePlaySelectedDaily}
                style={({ pressed }) => [styles.playBtn, pressed && styles.pressed]}
              >
                <Text style={styles.playBtnText}>
                  {isTodaySelected
                    ? "Play Today's Daily Chalkboard"
                    : `Play ${selectedDateOption.label} Chalkboard`}
                </Text>
                <ForwardArrowIcon size={16} color="#fffdf7" />
              </Pressable>
              {challengeEntry && (
                <Pressable
                  onPress={() => void handleShareChallenge(challengeEntry)}
                  style={({ pressed }) => [styles.challengeBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.challengeBtnText}>
                    {challengeNotice
                      ? challengeNotice
                      : myDailyEntry
                        ? `Challenge a Friend (${myDailyEntry.score} pts)`
                        : `Challenge a Friend (Beat #1 ${challengeEntry.score} pts)`}
                  </Text>
                </Pressable>
              )}
            </View>

            <View style={styles.tabRow}>
              <Pressable
                onPress={() => {
                  hapticSelect();
                  setTab('daily');
                }}
                style={({ pressed }) => [
                  styles.tabBtn,
                  tab === 'daily' && styles.tabBtnActive,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.tabText, tab === 'daily' && styles.tabTextActive]}>
                  Daily Chalkboard
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  hapticSelect();
                  setTab('ola');
                }}
                style={({ pressed }) => [
                  styles.tabBtn,
                  tab === 'ola' && styles.tabBtnActive,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.tabText, tab === 'ola' && styles.tabTextActive]}>
                  Global VPs ({olaEntries.length})
                </Text>
              </Pressable>
            </View>

            {tab === 'daily' && topThree.length > 0 && (
              <View style={styles.podiumRow}>
                {topThree.map((item, idx) => (
                  <View
                    key={item.playerId}
                    style={[styles.podiumCard, idx === 0 && styles.podiumCardFirst]}
                  >
                    <Text style={styles.podiumRank}>#{idx + 1}</Text>
                    <RankGlyph ola={item.ola} size={36} isActive={idx === 0} />
                    <Text style={styles.podiumName} numberOfLines={1}>
                      {item.username}
                    </Text>
                    <Text style={styles.podiumScore}>{item.score} pts</Text>
                    <LivingClover leaves={item.leavesLeft} size={20} />
                  </View>
                ))}
              </View>
            )}
          </View>

          <View style={isLandscape ? styles.landscapeColRight : styles.portraitStack}>

        {tab === 'daily' ? (
        <View style={styles.listCard}>
          <Text style={styles.sectionTitle}>Full Chalkboard Ledger</Text>
          {entries.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>
                {loading
                  ? isTodaySelected
                    ? "Loading today's chalkboard..."
                    : `Loading ${selectedDateKey} chalkboard...`
                  : isTodaySelected
                    ? 'No scores stamped yet today'
                    : `No scores logged on ${selectedDateKey}`}
              </Text>
              <Text style={styles.emptySub}>
                {isTodaySelected
                  ? "Finish Today's Daily Chalkboard in After Hours to claim the #1 desk spot."
                  : `Play the ${selectedDateKey} archive deck to stamp a score for this date.`}
              </Text>
            </View>
          ) : (
            <View style={styles.list}>
              {entries.map((item, idx) => {
                const isMe = profile?.playerId === item.playerId;
                return (
                  <View key={item.playerId} style={[styles.row, isMe && styles.rowMe]}>
                    <Text style={styles.rowRank}>#{idx + 1}</Text>
                    <RankGlyph ola={item.ola} size={32} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowName} numberOfLines={1}>
                        {item.username} {isMe ? '(You)' : ''}
                      </Text>
                      <Text style={styles.rowMeta}>
                        {item.ola} VP · {item.leavesLeft}{' '}
                        {item.leavesLeft === 1 ? 'leaf' : 'leaves'}
                        {item.drawnOnceCount > 0 ? ` · ${item.drawnOnceCount} Drawn Once` : ''}
                      </Text>
                    </View>
                    <Text style={styles.rowScore}>{item.score} pts</Text>
                  </View>
                );
              })}
            </View>
          )}
        </View>
        ) : (
        <View style={styles.listCard}>
          <Text style={styles.sectionTitle}>Global Valoran Points</Text>
          {olaEntries.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>
                {loading ? 'Loading global Valoran Points...' : 'No Valoran Points synced yet'}
              </Text>
              <Text style={styles.emptySub}>
                Finish a Circle or Solo match to sync your VP rank onto the global board.
              </Text>
            </View>
          ) : (
            <View style={styles.list}>
              {olaEntries.map((item, idx) => {
                const isMe = profile?.playerId === item.playerId;
                const rankMeta = getOlaRank(item.ola);
                return (
                  <View key={item.playerId} style={[styles.row, isMe && styles.rowMe]}>
                    <Text style={styles.rowRank}>#{idx + 1}</Text>
                    <RankGlyph ola={item.ola} size={32} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowName} numberOfLines={1}>
                        {item.username} {isMe ? '(You)' : ''}
                      </Text>
                      <Text style={styles.rowMeta}>
                        {rankMeta.label} · {item.matchesPlayed} matches
                        {item.doubleCrowns > 0 ? ` · ${item.doubleCrowns} Double Crowns` : ''}
                      </Text>
                    </View>
                    <Text style={styles.rowScore}>{item.ola} VP</Text>
                  </View>
                );
              })}
            </View>
          )}
        </View>
        )}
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
  landscapeColLeft: { flex: 0.95, gap: 12 },
  landscapeColRight: { flex: 1.05, gap: 12 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.boardPaper,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  backText: { fontSize: 13, fontWeight: '900', color: COLORS.ink },
  refreshBtn: {
    backgroundColor: COLORS.chalkBg,
    borderWidth: 1.5,
    borderColor: COLORS.brass,
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  refreshText: { color: '#f4e6b4', fontSize: 12, fontWeight: '900' },
  heroCard: {
    backgroundColor: COLORS.chalkBg,
    borderWidth: 3,
    borderColor: COLORS.chalkFrame,
    borderRadius: 20,
    padding: 15,
    gap: 8,
  },
  heroHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dateMeta: {
    color: '#f4e6b4',
    fontSize: 12,
    fontWeight: '800',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  title: { color: COLORS.chalkText, fontSize: 21, fontWeight: '900' },
  sub: { color: COLORS.chalkDim, fontSize: 12.5, fontWeight: '600', lineHeight: 17.5 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusDot: { width: 8, height: 8, borderRadius: 99 },
  statusText: { color: COLORS.chalkDim, fontSize: 11.5, fontWeight: '700' },
  playBtn: {
    marginTop: 4,
    backgroundColor: COLORS.clover,
    borderWidth: 2,
    borderColor: COLORS.brass,
    borderRadius: 13,
    paddingVertical: 11,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  playBtnText: { color: '#fffdf7', fontSize: 14, fontWeight: '900' },
  streakRibbon: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: 'rgba(244, 230, 180, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(213, 163, 66, 0.45)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  streakRibbonText: {
    color: '#f8e6b0',
    fontSize: 11.5,
    fontWeight: '900',
  },
  streakFreezeText: {
    color: '#9ee6b3',
    fontSize: 11,
    fontWeight: '800',
  },
  dateStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 2,
  },
  dateStripWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 2,
  },
  datePill: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1.5,
    borderColor: 'rgba(244, 230, 180, 0.28)',
    borderRadius: 99,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  datePillActive: {
    backgroundColor: COLORS.brass,
    borderColor: '#fff4cf',
  },
  datePillText: {
    color: COLORS.chalkDim,
    fontSize: 11.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  datePillTextActive: {
    color: COLORS.ink,
    fontWeight: '900',
  },
  challengeBtn: {
    backgroundColor: 'rgba(244, 230, 180, 0.14)',
    borderWidth: 1.5,
    borderColor: COLORS.brass,
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  challengeBtnText: {
    color: '#f4e6b4',
    fontSize: 12.5,
    fontWeight: '900',
  },
  podiumRow: { flexDirection: 'row', gap: 8 },
  podiumCard: {
    flex: 1,
    backgroundColor: COLORS.boardPaper,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 16,
    padding: 10,
    alignItems: 'center',
    gap: 4,
  },
  podiumCardFirst: {
    backgroundColor: '#fff8e1',
    borderColor: COLORS.brassDark,
  },
  podiumRank: {
    fontSize: 12,
    fontWeight: '900',
    color: COLORS.brassDark,
    fontVariant: ['tabular-nums'],
  },
  podiumName: { fontSize: 12, fontWeight: '900', color: COLORS.ink },
  podiumScore: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.cloverDeep,
    fontVariant: ['tabular-nums'],
  },
  listCard: {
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
    borderRadius: 14,
    padding: 16,
    gap: 4,
  },
  emptyTitle: { fontSize: 14.5, fontWeight: '900', color: COLORS.ink },
  emptySub: { fontSize: 12.5, fontWeight: '600', color: COLORS.inkSoft, lineHeight: 18 },
  list: { gap: 7 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: '#fffdf8',
    borderWidth: 1.5,
    borderColor: '#d4c5aa',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  rowMe: {
    backgroundColor: '#edf7f0',
    borderColor: COLORS.clover,
  },
  rowRank: {
    width: 28,
    fontSize: 12,
    fontWeight: '900',
    color: COLORS.inkSoft,
    fontVariant: ['tabular-nums'],
  },
  rowName: { fontSize: 13.5, fontWeight: '900', color: COLORS.ink },
  rowMeta: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.inkSoft,
    fontVariant: ['tabular-nums'],
  },
  rowScore: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.ink,
    fontVariant: ['tabular-nums'],
  },
  tabRow: { flexDirection: 'row', gap: 8 },
  tabBtn: {
    flex: 1,
    backgroundColor: COLORS.boardPaper,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 12,
    paddingVertical: 9,
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: COLORS.chalkBg,
    borderColor: COLORS.brass,
  },
  tabText: { fontSize: 13, fontWeight: '900', color: COLORS.ink },
  tabTextActive: { color: '#f4e6b4' },
  pressed: { transform: [{ scale: 0.97 }] },
});
