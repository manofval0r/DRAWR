import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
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
import type { DailyLeaderboardEntry, GlobalOlaEntry } from '@deepcut/shared';
import { getOlaRank } from '@deepcut/shared';
import { LivingClover } from '../src/components/LivingClover';
import { RankGlyph } from '../src/components/RankGlyphAvatar';
import { BackArrowIcon, ForwardArrowIcon, TrophyIcon } from '../src/components/UiIcons';
import { hapticSelect } from '../src/haptics';
import { DEFAULT_LOCKER, loadLockerSelection, resolveActiveDeskTheme } from '../src/locker';
import { loadGuestProfile, type GuestProfile } from '../src/profile';
import { fetchDailyLeaderboard, fetchGlobalOlaLeaderboard } from '../src/server-client';
import { loadSettings } from '../src/settings';
import { COLORS } from '../src/theme';

export default function DailyLeaderboardScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height && width >= 560;
  const dateKey = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const [tab, setTab] = useState<'daily' | 'ola'>('daily');
  const [profile, setProfile] = useState<GuestProfile | null>(null);
  const [locker, setLocker] = useState(DEFAULT_LOCKER);
  const [entries, setEntries] = useState<DailyLeaderboardEntry[]>([]);
  const [olaEntries, setOlaEntries] = useState<GlobalOlaEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [live, setLive] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    const settings = await loadSettings(AsyncStorage);
    const [dailyRes, olaRes] = await Promise.all([
      fetchDailyLeaderboard(dateKey, settings.serverHost),
      fetchGlobalOlaLeaderboard(settings.serverHost),
    ]);
    setEntries(dailyRes.entries);
    setOlaEntries(olaRes.entries);
    setLive(dailyRes.live || olaRes.live);
    setLoading(false);
  }, [dateKey]);

  useEffect(() => {
    void loadGuestProfile(AsyncStorage).then(setProfile);
    void loadLockerSelection(AsyncStorage).then(setLocker);
    void refresh();
  }, [refresh]);

  const activeTheme = resolveActiveDeskTheme(locker);
  const topThree = entries.slice(0, 3);

  return (
    <SafeAreaView style={[styles.deskBg, { backgroundColor: activeTheme.wood.deskBg }]}>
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
                  <Text style={styles.title}>Today&apos;s Class Standings</Text>
                  <Text style={styles.dateMeta}>{dateKey}</Text>
                </View>
                <TrophyIcon size={28} color={COLORS.brass} />
              </View>
              <Text style={styles.sub}>
                Same 5 deterministic prompts worldwide. Highest rarity score wins; clovers left break ties.
              </Text>
              <View style={styles.statusRow}>
                <View style={[styles.statusDot, { backgroundColor: live ? '#3ec46d' : '#d98a1c' }]} />
                <Text style={styles.statusText}>
                  {live
                    ? `Live server board · ${entries.length} ${entries.length === 1 ? 'player' : 'players'} logged`
                    : 'Server unreachable right now · pull to retry'}
                </Text>
              </View>
              <Pressable
                onPress={() => router.push('/solo')}
                style={({ pressed }) => [styles.playBtn, pressed && styles.pressed]}
              >
                <Text style={styles.playBtnText}>Play Today&apos;s Daily Chalkboard</Text>
                <ForwardArrowIcon size={16} color="#fffdf7" />
              </Pressable>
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
                {loading ? 'Loading today&apos;s chalkboard...' : 'No scores stamped yet today'}
              </Text>
              <Text style={styles.emptySub}>
                Finish Today&apos;s Daily Chalkboard in After Hours to claim the #1 desk spot.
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
                        {item.ola} VP · {item.leavesLeft} leaves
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
