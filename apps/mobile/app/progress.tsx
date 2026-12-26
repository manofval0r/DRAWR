import { Page, H, Note, Line, Bar } from '../src/far/Page';
import { Mark } from '../src/far/art';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Platform,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DEFAULT_STARTING_VP,
  EMPTY_PROGRESS_STATS,
  evaluateAchievements,
  getOlaRankProgress,
  VP_RANKS,
  type PlayerProgressStats,
} from '@deepcut/shared';
import { loadGuestProfile, type GuestProfile } from '../src/profile';
import { loadProgressStats } from '../src/progress-store';

export default function ProgressAndAchievementsScreen() {
  const router = useRouter();
  useWindowDimensions();
  const [profile, setProfile] = useState<GuestProfile | null>(null);
  const [stats, setStats] = useState<PlayerProgressStats>(EMPTY_PROGRESS_STATS);

  useEffect(() => {
    void loadGuestProfile(AsyncStorage).then(setProfile);
    void loadProgressStats(AsyncStorage).then(setStats);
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
  const vpProgress = getOlaRankProgress(vp);
  const achievements = evaluateAchievements(stats);
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  return (
    <Page art={<Mark tier="phantom" size={52} />} title={vpProgress.currentRank.label} sub={vpProgress.nextRank ? `Rating ${vpProgress.currentOla}. ${vpProgress.pointsToNext} to ${vpProgress.nextRank.label}` : `Rating ${vpProgress.currentOla}. Top rank`} onBack={navigateBack}>
      <Bar value={vpProgress.ratio} label={`${vpProgress.currentRank.label}, ${vpProgress.currentOla}`} end={vpProgress.nextRank ? `${vpProgress.nextRank.label}, ${vpProgress.nextRank.minVp}` : 'Top rank'} />
      <Note>Solo can take you to 1500. Rooms take you all the way.</Note>
      {VP_RANKS.map((r) => <Line key={r.id} art={<Mark tier={vp >= r.minVp ? 'phantom' : 'common'} size={28} />} title={r.label} meta={vp >= r.minVp ? 'Reached' : undefined} value={r.minVp} />)}
      <H>{`Milestones, ${unlockedCount} of ${achievements.length}`}</H>
      {achievements.map((a) => <View key={a.id} style={{ gap: 6 }}><Line art={<Mark tier={a.unlocked ? 'drawn_once' : 'common'} size={28} />} title={a.title} meta={a.description} value={`${a.current}/${a.target}`} />{a.unlocked ? null : <Bar value={a.ratio} label={`${a.current} of ${a.target}`} />}</View>)}
    </Page>
  );
}
