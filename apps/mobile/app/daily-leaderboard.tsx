import { Page, Note, Line } from '../src/far/Page';
import { Choice } from '../src/far/HomeView';
import { Btn, T } from '../src/far/ui';
import { Head, Mark } from '../src/far/art';
import { F, TIER_ORDER } from '../src/far/tokens';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  useWindowDimensions,
  ScrollView, View,
} from 'react-native';
import { useRouter, type Href } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { DailyLeaderboardEntry, DailyStreakState, GlobalOlaEntry } from '@deepcut/shared';
import { EMPTY_DAILY_STREAK, getEffectiveDailyStreak, getOlaRank } from '@deepcut/shared';

import { loadGuestProfile, type GuestProfile } from '../src/profile';
import { loadDailyStreak } from '../src/progress-store';
import { fetchDailyLeaderboard, fetchGlobalOlaLeaderboard } from '../src/server-client';
import { loadSettings } from '../src/settings';
import {
  buildGhostChallengeUrl,
  getRecentDailyDates,
  shareOrCopyText,
} from '../src/web-share';

export default function DailyLeaderboardScreen() {
  const router = useRouter();
  useWindowDimensions();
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
    void loadDailyStreak(AsyncStorage).then(setStreakState);
    void refresh();
  }, [refresh]);

  const effectiveStreak = useMemo(
    () => getEffectiveDailyStreak(streakState, todayKey),
    [streakState, todayKey],
  );

  const myDailyEntry = useMemo(
    () => (profile ? entries.find((e) => e.playerId === profile.playerId) ?? null : null),
    [entries, profile],
  );
  const challengeEntry = myDailyEntry ?? entries[0] ?? null;

  const handleShareChallenge = async (entry: DailyLeaderboardEntry) => {
    const challengeUrl = buildGhostChallengeUrl({
      dateKey: selectedDateKey,
      targetScore: Math.max(1, entry.score),
      challenger: entry.username,
    });
    const res = await shareOrCopyText({
      title: `Waywarrd Daily Challenge (${selectedDateKey})`,
      text: `Can you beat ${entry.username}'s ${entry.score} pts on the Waywarrd Daily Chalkboard (${selectedDateKey})?`,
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
    router.push({
      pathname: '/solo',
      params: { mode: 'daily', date: selectedDateKey },
    } as Href);
  };

  const shown = tab === 'daily' ? entries.length : olaEntries.length;
  return (
    <Page artW={194} art={<View style={{ flexDirection: 'row', gap: 6 }}>{TIER_ORDER.map((t) => <Mark key={t} tier={t} size={34} />)}</View>} seats={tab === 'daily' && entries.length ? entries.slice(0, 6).map((e, i) => ({ id: e.playerId, name: e.username, i: i + 1, lives: 3, active: i === 0, me: profile?.playerId === e.playerId })) : undefined} title={tab === 'ola' ? 'Top ratings' : isTodaySelected ? 'Today’s five' : selectedDateOption.label} sub={effectiveStreak.activeStreak > 0 ? `${effectiveStreak.activeStreak}-day streak${effectiveStreak.protectedByFreeze ? ', kept by a freeze' : ''}` : 'Five questions, the same for everyone'} onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      right={<Btn tone="soft" label={loading ? 'Checking' : 'Refresh'} onPress={() => void refresh()} />}
      foot={<>{challengeEntry && tab === 'daily' ? <Btn grow tone="soft" label={challengeNotice ?? (myDailyEntry ? `Challenge: beat my ${myDailyEntry.score}` : `Challenge: beat ${challengeEntry.score}`)} onPress={() => void handleShareChallenge(challengeEntry)} /> : null}<Btn grow label={isTodaySelected ? 'Play today’s five' : `Play ${selectedDateOption.label}`} onPress={handlePlaySelectedDaily} /></>}>
      <Choice label="Show" value={tab} options={[['daily', 'Daily scores'], ['ola', 'Ratings']]} onPick={setTab} />
      {tab === 'daily' ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -10, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 10, paddingTop: 8 }}>{archiveDates.map((d) => <Btn key={d.dateKey} on={d.dateKey === selectedDateKey} label={d.label} onPress={() => setSelectedDateKey(d.dateKey)} />)}</ScrollView> : null}
      {!live && !loading ? <Note>Can’t reach the server right now. Refresh to try again.</Note> : null}
      {shown === 0 && (live || loading) ? <Note>{loading ? 'Loading…' : tab === 'ola' ? 'No ratings yet. Finish a game to be the first.' : isTodaySelected ? 'No scores yet today. Yours could be first.' : 'Nobody played this one.'}</Note>
        : tab === 'daily' ? entries.map((e, n) => <Line key={e.playerId} art={<Rank n={n} />} title={`${e.username}${profile?.playerId === e.playerId ? ' (you)' : ''}`} meta={`${e.leavesLeft} ${e.leavesLeft === 1 ? 'leaf' : 'leaves'} left${e.drawnOnceCount > 0 ? `, ${e.drawnOnceCount} Drawn Once` : ''}`} value={e.score} />)
        : olaEntries.map((e, n) => <Line key={e.playerId} art={<Rank n={n} />} title={`${e.username}${profile?.playerId === e.playerId ? ' (you)' : ''}`} meta={`${getOlaRank(e.ola).label}, ${e.matchesPlayed} games`} value={e.ola} />)}
    </Page>
  );
}

function Rank({ n }: { n: number }) {
  return <View style={{ width: 58, flexDirection: 'row', alignItems: 'center', gap: 6 }}><T s={18} f={F.reg}>{n + 1}</T>{n < 6 ? <Head i={n + 1} size={34} /> : null}</View>;
}
