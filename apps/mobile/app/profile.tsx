import { Page, H, Note, Line, Stats, Bar, CatLine } from '../src/far/Page';
import { Field } from '../src/far/HomeView';
import { Btn } from '../src/far/ui';
import { CAT_LABEL } from '../src/far/tokens';
import { Head } from '../src/far/art';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Share,
  useWindowDimensions,
} from 'react-native';
import { useRouter, type Href } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ALL_QUESTION_PACKS, DEFAULT_STARTING_VP, getOlaRankProgress, resolveRarityTier } from '@deepcut/shared';
import { hapticSelect } from '../src/haptics';
import {
  loadMatchHistory,
  summarizeMatchHistory,
  type MatchHistoryRecord,
  type MatchOutcomeBadge,
} from '../src/match-history';
import { loadGuestProfile, saveGuestProfile, type GuestProfile } from '../src/profile';

const OUTCOME_LABELS: Record<MatchOutcomeBadge, string> = { double_crown: 'last standing and most points', rarity_crown: 'most points', last_clover: 'last standing', completed: 'finished' };

export default function StudentDossierScreen() {
  const router = useRouter();
  useWindowDimensions();
  const [profile, setProfile] = useState<GuestProfile | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [nameSavedBadge, setNameSavedBadge] = useState(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const profileRef = useRef<GuestProfile | null>(null);
  const nameInputRef = useRef('');
  profileRef.current = profile;
  nameInputRef.current = nameInput;
  const [history, setHistory] = useState<MatchHistoryRecord[]>([]);

  useEffect(() => {
    void loadGuestProfile(AsyncStorage).then((p) => {
      setProfile(p);
      setNameInput(p.username);
    });
    void loadMatchHistory(AsyncStorage).then(setHistory);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  const vp = profile?.ola ?? DEFAULT_STARTING_VP;
  const vpProg = getOlaRankProgress(vp);
  const summary = summarizeMatchHistory(history);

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
        `Wayward | ${profile?.username ?? 'Player'}`,
        `Rank: ${vpProg.currentRank.label} (rating ${vp})`,
        `Games: ${summary.totalMatches} | Win Rate: ${summary.winRatePct}% | Double wins: ${summary.doubleCrowns}`,
        `Best Score: ${summary.bestScore} pts`,
      ].join('\n'),
    });
  };

  /* Your best answer from each recent game, at the height it would score today. */
  const best = useMemo(() => [...new Set(history.map((h) => h.topWord).filter((w): w is string => Boolean(w)))].slice(0, 8).map((word) => {
    const score = Math.max(0, ...ALL_QUESTION_PACKS.flatMap((q) => q.answers).filter((a) => a.canonical === word).map((a) => a.baseRarityScore));
    return { id: word, word, tier: resolveRarityTier({ baseRarityScore: score, globalDrawCount: 1 }) };
  }), [history]);
  const nm = profile?.username ?? '';
  return (
    <Page marks={best} art={<Head i={0} size={60} up />} title={nm || 'Your profile'} sub={`${vpProg.currentRank.label}, rating ${vp}${vpProg.nextRank ? `. ${vpProg.pointsToNext} to ${vpProg.nextRank.label}` : ''}`} onBack={navigateBack}
      foot={<><Btn grow tone="soft" label="Leaderboard" onPress={() => router.push('/daily-leaderboard' as Href)} /><Btn grow label="Share" onPress={() => void shareCard()} /></>}>
      <H>{nameSavedBadge ? 'Name saved' : 'Name'}</H>
      <Field value={nameInput} onChangeText={handleNameChange} onBlur={() => void commitName()} onSubmitEditing={() => void commitName()} disableFullscreenUI placeholder="Your name" accessibilityLabel="Your name" />
      <Bar value={vpProg.ratio} label={`${vpProg.currentRank.label}, ${vp}`} end={vpProg.nextRank ? `${vpProg.nextRank.label}, ${vpProg.nextRank.minVp}` : 'Top rank'} />
      <Stats items={[['Games', summary.totalMatches], ['Won', `${summary.winRatePct}%`], ['Double wins', summary.doubleCrowns], ['Best score', summary.bestScore]]} />
      {summary.favoriteCategory ? <CatLine cat={summary.favoriteCategory} /> : null}
      <H>Recent games</H>
      {history.length === 0 ? <Note>Your games show up here, and your best answers fly above.</Note> : history.map((item) => (
        <Line key={item.id} title={`${item.mode === 'circle' ? 'Room' : item.mode === 'solo_daily' ? 'Today’s five' : 'Solo run'}: ${OUTCOME_LABELS[item.outcome]}`} meta={`${item.categories.map((c) => CAT_LABEL[c] ?? c).join(', ')}${item.topWord ? `. Best: ${item.topWord}` : ''}. Rating ${item.olaDelta >= 0 ? '+' : ''}${item.olaDelta}`} value={item.points} />
      ))}
    </Page>
  );
}
