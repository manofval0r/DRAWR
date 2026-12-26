import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import {
  ALL_QUESTION_PACKS,
  DEFAULT_STARTING_VP,
  EMPTY_PROGRESS_STATS,
  applyCloverReward,
  canAcceptSoloTier,
  computeBankedMs,
  computeSoloAnswerRefillMs,
  computeSoloVpUpdate,
  findCuratedMatch,
  formatDailyShareCard,
  getAutocompleteSuggestions,
  getClockUrgencyPhase,
  getDailyChalkboardPrompts,
  getGhostEventAtTime,
  getOlaRankProgress,
  getQuestionsForCategories,
  getSoloWaveSpec,
  isSoloWaveCleared,
  normalizeGuess,
  isSpellingFix,
  pickBossRelicChoices,
  pickBotQuip,
  scoreAnswer,
  type BotQuipEvent,
  type CategoryId,
  type CuratedQuestion,
  type GhostEvent,
  type PlayerProgressStats,
  type SoloDeskRelic,
  type SoloDeskRelicId,
  type SoloGhostRun,
} from '@deepcut/shared';
import type { DrawnWordEntry } from '../src/far/props';
import type { ClockRarityStamp } from '../src/far/props';
import { SoloView } from '../src/far/SoloView';
import { hapticImpact, hapticNotify, hapticSelect, setHapticsEnabled } from '../src/haptics';
import {
  customPackToQuestion,
  getCustomPackById,
  type CustomPromptPack,
} from '../src/custom-packs';
import { recordDrawnOnceDiscovery } from '../src/ledger';
import { recordMatchHistory } from '../src/match-history';
import { loadGuestProfile, saveGuestProfile, type GuestProfile } from '../src/profile';
import { freshDeck, markQuestionSeen } from '../src/seen-questions';
import { loadProgressStats, recordDailyStreakRun, recordProgressEvent } from '../src/progress-store';
import {
  submitDailyScore,
  syncGlobalOlaStanding,
  validateAnswerOnline,
} from '../src/server-client';
import {
  DEFAULT_SAYONARA_MESSAGE,
  loadSettings,
  type TypingAssistMode,
} from '../src/settings';
import { useClockIntensity } from '../src/clock-intensity';
import { birdOf } from '../src/far/art';
import { playAcceptChime, playSound, setBgmEnabled, setBgmTrack, setSoundEnabled, startBgm, stopBgm } from '../src/sound';
import { CATEGORY_META } from '../src/theme';
import { useKeyboardInset } from '../src/useKeyboardInset';
import {
  focusWebDeskInput,
  isEditableEventTarget,
  matchDeskHotkey,
} from '../src/web-hotkeys';
import {
  buildGhostChallengeUrl,
  parseGhostChallengeParams,
  shareOrCopyText,
} from '../src/web-share';

const GHOST_STORAGE_KEY = 'deepcut.solo_ghost.v1';





export default function SoloAfterHoursScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    cats?: string;
    bot?: 'valor' | 'loki';
    customPackId?: string;
    mode?: string;
    date?: string;
    targetScore?: string;
    challenger?: string;
  }>();
  useWindowDimensions();
  const keyboardInset = useKeyboardInset({ includeAndroid: true });

  const challengeConfig = useMemo(
    () =>
      parseGhostChallengeParams({
        mode: params.mode,
        date: params.date,
        targetScore: params.targetScore,
        challenger: params.challenger,
      }),
    [params.mode, params.date, params.targetScore, params.challenger],
  );

  const initialCats = useMemo<CategoryId[]>(() => {
    if (!params.cats) return ['countries', 'korea', 'movies', 'sports'];
    const parsed = params.cats
      .split(',')
      .filter((c): c is CategoryId => c in CATEGORY_META);
    return parsed.length > 0 ? parsed : ['countries', 'korea'];
  }, [params.cats]);

  const [selectedCats, setSelectedCats] = useState<CategoryId[]>(initialCats);
  const [soloBot] = useState<'valor' | 'loki'>(
    params.bot === 'loki' ? 'loki' : 'valor',
  );
  const [customPack, setCustomPack] = useState<CustomPromptPack | null>(null);
  const [showCatDrawer, setShowCatDrawer] = useState(false);

  useEffect(() => {
    if (!params.customPackId) {
      setCustomPack(null);
      return;
    }
    void getCustomPackById(params.customPackId).then((pack) => {
      if (pack) {
        setCustomPack(pack);
        setSelectedCats([pack.category]);
      }
    });
  }, [params.customPackId]);

  const dateKey = challengeConfig.dateKey;
  const dailyDeck = useMemo(
    () => getDailyChalkboardPrompts(ALL_QUESTION_PACKS, dateKey, 5),
    [dateKey],
  );
  const filteredPool = useMemo(() => {
    if (customPack) {
      return [customPackToQuestion(customPack)];
    }
    const filtered = getQuestionsForCategories(selectedCats);
    return filtered.length > 0 ? filtered : ALL_QUESTION_PACKS;
  }, [selectedCats, customPack]);
  const [shuffledDeck, setShuffledDeck] = useState<CuratedQuestion[]>(() =>
    freshDeck(filteredPool),
  );
  const [deckCursor, setDeckCursor] = useState(0);

  useEffect(() => {
    setShuffledDeck(freshDeck(filteredPool));
    setDeckCursor(0);
  }, [filteredPool]);

  const [profile, setProfile] = useState<GuestProfile | null>(null);
  const [, setProgressStats] = useState<PlayerProgressStats>(EMPTY_PROGRESS_STATS);
  const [ghost, setGhost] = useState<SoloGhostRun | null>(null);
  const [soloMode, setSoloMode] = useState<'endless' | 'daily'>(
    challengeConfig.isDaily ? 'daily' : 'endless',
  );
  const [phaseState, setPhaseState] = useState<'ready' | 'playing' | 'ended'>('ready');
  const [dailyShareFeedback, setDailyShareFeedback] = useState<string | null>(null);
  const shareTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (challengeConfig.isDaily && phaseState === 'ready') {
      setSoloMode('daily');
    }
  }, [challengeConfig.isDaily, phaseState]);

  useEffect(() => {
    return () => {
      if (shareTimerRef.current) clearTimeout(shareTimerRef.current);
    };
  }, []);

  const [wave, setWave] = useState(1);
  const [leaves, setLeaves] = useState(3);
  const [wavePoints, setWavePoints] = useState(0);
  const [waveAnswers, setWaveAnswers] = useState(0);
  const [totalPoints, setTotalPoints] = useState(0);
  const [bankedMs, setBankedMs] = useState(0);
  const [drawnOnceCount, setDrawnOnceCount] = useState(0);
  const [phantomCount, setPhantomCount] = useState(0);
  const [activeRelics, setActiveRelics] = useState<SoloDeskRelicId[]>([]);
  const [pendingRelicDraft, setPendingRelicDraft] = useState<{
    choices: SoloDeskRelic[];
    nextBankedMs: number;
    nextLeaves: number;
  } | null>(null);
  const [streakAwardNote, setStreakAwardNote] = useState<string | null>(null);

  const [totalTurnMs, setTotalTurnMs] = useState(28_000);
  const [remainingMs, setRemainingMs] = useState(28_000);
  const [graceRemainingMs, setGraceRemainingMs] = useState(2_000);
  const [lossTrigger, setLossTrigger] = useState(0);
  const turnEndsAtRef = useRef<number | null>(null);
  const graceEndsAtRef = useRef<number | null>(null);

  const [draft, setDraft] = useState('');
  const [useSystemKeyboard, setUseSystemKeyboard] = useState(false);
  const [typingAssist, setTypingAssist] = useState<TypingAssistMode>('rescue_only');
  const [customSayonaraMessage, setCustomSayonaraMessage] = useState(DEFAULT_SAYONARA_MESSAGE);
  const [sayonaraBanner, setSayonaraBanner] = useState<string | null>(null);
  const [, setValorSpeech] = useState<string>(() =>
    pickBotQuip({ bot: 'valor', event: 'practice_tip' }),
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [] = useState<ClockRarityStamp | null>(null);
  const [drawnHistory, setDrawnHistory] = useState<DrawnWordEntry[]>([]);
  const [olaSummary, setOlaSummary] = useState<{ nextOla: number; delta: number; capped: boolean } | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rarityStampTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      if (rarityStampTimerRef.current) clearTimeout(rarityStampTimerRef.current);
    };
  }, []);

  const showTimedNotice = (msg: string | null, durationMs = 2400) => {
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    setNotice(msg);
    if (msg) {
      noticeTimerRef.current = setTimeout(() => {
        setNotice(null);
        noticeTimerRef.current = null;
      }, durationMs);
    }
  };


  const usedKeysRef = useRef<Set<string>>(new Set());
  const globalDrawsRef = useRef<Map<string, number>>(new Map());
  const runEventsRef = useRef<GhostEvent[]>([]);
  const expiredGuardRef = useRef(false);
  const [isValidating, setIsValidating] = useState(false);
  const [missShakeTrigger, setMissShakeTrigger] = useState(0);
  const isValidatingRef = useRef(false);
  const serverHostRef = useRef<string | undefined>(undefined);
  const waveRef = useRef(wave);
  const phaseStateRef = useRef(phaseState);
  const soloStreakRef = useRef(0);
  waveRef.current = wave;
  phaseStateRef.current = phaseState;

  const currentPrompt =
    soloMode === 'daily'
      ? dailyDeck[(wave - 1) % dailyDeck.length] ?? ALL_QUESTION_PACKS[0]!
      : shuffledDeck[deckCursor % Math.max(1, shuffledDeck.length)] ?? ALL_QUESTION_PACKS[0]!;
  const uncheckedWaveRef = useRef(0);
  const offlineSpareUsedRef = useRef(false);
  // Remember what was actually played; the daily set is the same for everyone, so it doesn't count.
  useEffect(() => {
    if (phaseState === 'playing' && soloMode !== 'daily') markQuestionSeen(currentPrompt.id);
  }, [phaseState, soloMode, currentPrompt.id]);

  const waveSpec = useMemo(
    () => getSoloWaveSpec(wave, bankedMs, currentPrompt.poolSize),
    [wave, bankedMs, currentPrompt.poolSize],
  );
  const effectiveMinAnswers =
    currentPrompt.estimatedAnswerCount < waveSpec.minAnswers
      ? Math.max(1, currentPrompt.estimatedAnswerCount)
      : waveSpec.minAnswers;

  const sayAsValor = (
    event: BotQuipEvent,
    opts?: { playerLastWord?: string | null; playerMissedWord?: string | null },
  ) => {
    setValorSpeech(
      pickBotQuip({
        bot: soloBot,
        event,
        playerLastWord: opts?.playerLastWord,
        playerMissedWord: opts?.playerMissedWord,
        playerLeading: true,
      }),
    );
  };

  // Competitive default: Rescue Only (zero spoilers). Casual Hints only in non-boss Endless waves, capped to Common/Clever.
  const suggestions = useMemo(
    () =>
      phaseState === 'playing' &&
      typingAssist === 'casual_hints' &&
      soloMode !== 'daily' &&
      !waveSpec.isBossWave
        ? getAutocompleteSuggestions(currentPrompt, draft, usedKeysRef.current, 3, 0.59)
        : [],
    [phaseState, typingAssist, soloMode, waveSpec.isBossWave, currentPrompt, draft, wavePoints],
  );

  useEffect(() => {
    void loadGuestProfile(AsyncStorage).then(setProfile);
    void loadProgressStats(AsyncStorage).then(setProgressStats);
    void loadSettings(AsyncStorage).then((s) => {
      serverHostRef.current = s.serverHost;
      setTypingAssist(s.typingAssist);
      setHapticsEnabled(s.hapticsEnabled);
      setSoundEnabled(s.soundEnabled);
      setBgmEnabled(s.bgmEnabled);
      setBgmTrack(s.bgmTrack);
      setUseSystemKeyboard(s.defaultSystemKeyboard);
      setCustomSayonaraMessage(s.customSayonaraMessage || DEFAULT_SAYONARA_MESSAGE);
      if (s.bgmEnabled && s.soundEnabled) {
        startBgm(s.bgmTrack);
      }
    });
    void AsyncStorage.getItem(GHOST_STORAGE_KEY).then((raw) => {
      if (raw) {
        try {
          setGhost(JSON.parse(raw) as SoloGhostRun);
        } catch {}
      }
    });
    return () => {
      stopBgm();
    };
  }, []);

  const toggleSoloCategory = (cat: CategoryId) => {
    hapticSelect();
    setSelectedCats((prev) =>
      prev.includes(cat)
        ? prev.length > 1
          ? prev.filter((c) => c !== cat)
          : prev
        : [...prev, cat],
    );
  };

  const startRun = (selectedMode: 'endless' | 'daily') => {
    hapticImpact(Haptics.ImpactFeedbackStyle.Medium);
    setShowCatDrawer(false);
    setSoloMode(selectedMode);
    let firstPrompt = dailyDeck[0] ?? ALL_QUESTION_PACKS[0]!;
    if (selectedMode === 'endless') {
      const nextDeck = freshDeck(filteredPool, currentPrompt?.id);
      setShuffledDeck(nextDeck);
      setDeckCursor(0);
      firstPrompt = nextDeck[0] ?? ALL_QUESTION_PACKS[0]!;
    }
    usedKeysRef.current.clear();
    runEventsRef.current = [];
    clearedWavesRef.current = 0;
    uncheckedWaveRef.current = 0;
    offlineSpareUsedRef.current = false;
    expiredGuardRef.current = false;

    const w1 = getSoloWaveSpec(1, 0, firstPrompt.poolSize);
    const w1DurationMs =
      selectedMode === 'endless' && soloBot === 'loki'
        ? Math.max(8_000, w1.baseDurationMs - 1_500)
        : w1.baseDurationMs;
    setWave(1);
    setLeaves(3);
    setWavePoints(0);
    setWaveAnswers(0);
    setTotalPoints(0);
    setBankedMs(0);
    setDrawnOnceCount(0);
    setPhantomCount(0);
    setActiveRelics([]);
    setPendingRelicDraft(null);
    setStreakAwardNote(null);
    setOlaSummary(null);
    showTimedNotice(null);
    setSayonaraBanner(null);
    setDrawnHistory([]);
    setDraft('');
    const now = Date.now();
    turnEndsAtRef.current = now + w1DurationMs;
    graceEndsAtRef.current = now + w1DurationMs + 2_000;
    setTotalTurnMs(w1DurationMs);
    setRemainingMs(w1DurationMs);
    setGraceRemainingMs(2_000);
    if (selectedMode === 'endless' && soloBot === 'loki') {
      playSound('clockSiphon');
    }
    sayAsValor('match_start');
    setPhaseState('playing');
  };

  useEffect(() => {
    if (phaseState !== 'playing') {
      turnEndsAtRef.current = null;
      graceEndsAtRef.current = null;
      return;
    }
    const syncClock = () => {
      if (isValidatingRef.current || pendingRelicDraft !== null) return;
      const tEnd = turnEndsAtRef.current;
      const gEnd = graceEndsAtRef.current;
      if (tEnd === null || gEnd === null) return;
      const now = Date.now();
      const baseGrace = activeRelics.includes('brass_paperweight') ? 4_000 : 2_000;
      setRemainingMs(Math.max(0, tEnd - now));
      setGraceRemainingMs(now <= tEnd ? baseGrace : Math.max(0, gEnd - now));
    };
    syncClock();
    const interval = setInterval(syncClock, 100);
    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncClock();
    });
    return () => {
      clearInterval(interval);
      appSub.remove();
    };
  }, [phaseState, pendingRelicDraft, activeRelics]);

  const clockPhase = getClockUrgencyPhase(remainingMs, totalTurnMs, graceRemainingMs);

  const intensity = useClockIntensity({
    active: phaseState === 'playing',
    isMyTurn: true,
    remainingMs,
    totalTurnMs,
    graceRemainingMs,
    isPaused: isValidating || pendingRelicDraft !== null,
  });

  /** Waves whose quota was met. Losing a leaf also moves to the next wave, so the wave number isn't this. */
  const clearedWavesRef = useRef(0);

  const finishSoloRun = async (finalScore: number, dOnce: number) => {
    const clearedWaves = clearedWavesRef.current;
    setPhaseState('ended');
    sayAsValor(clearedWaves >= 3 || (soloMode === 'daily' && leaves > 0) ? 'player_win' : 'bot_win');
    if (profile) {
      const update = computeSoloVpUpdate({
        currentOla: profile.ola,
        wavesCleared: clearedWaves,
        drawnOnceCount: dOnce,
      });
      setOlaSummary(update);
      if (update.delta > 0) {
        const saved = await saveGuestProfile(AsyncStorage, {
          ...profile,
          ola: update.nextOla,
        });
        setProfile(saved);
      }

      const appSettings = await loadSettings(AsyncStorage);
      const hist = await recordMatchHistory(AsyncStorage, {
        mode: soloMode === 'daily' ? 'solo_daily' : 'solo_endless',
        categories: soloMode === 'daily' ? [currentPrompt.category] : selectedCats,
        points: finalScore,
        olaDelta: update.delta,
        outcome: soloMode === 'daily' && leaves > 0 ? 'double_crown' : 'completed',
      });
      void syncGlobalOlaStanding(
        {
          playerId: profile.playerId,
          username: profile.username,
          ola: update.nextOla,
          matchesPlayed: hist.length,
          doubleCrowns: hist.filter((h) => h.outcome === 'double_crown').length,
          drawnOnceTotal: dOnce,
          writeKey: profile.writeKey,
        },
        appSettings.serverHost,
      );

      if (soloMode === 'daily') {
        void recordDailyStreakRun(AsyncStorage, dateKey).then(({ state, extended, usedFreeze }) => {
          if (usedFreeze) {
            setStreakAwardNote(`${state.currentStreak}-Day Streak Saved by Clover Freeze!`);
          } else if (extended) {
            setStreakAwardNote(`${state.currentStreak}-Day Daily Streak!`);
          }
        });
        void submitDailyScore(
          {
            dateKey,
            playerId: profile.playerId,
            username: profile.username,
            ola: update.nextOla,
            score: finalScore,
            leavesLeft: leaves,
            drawnOnceCount: dOnce,
            phantomCount,
            answers: runEventsRef.current.map((e) => ({ wave: e.wave, word: e.word })),
            writeKey: profile.writeKey,
          },
          appSettings.serverHost,
        );
      }
    }

    if (!ghost || finalScore > ghost.bestScore) {
      const nextGhost: SoloGhostRun = {
        bestScore: finalScore,
        bestWave: clearedWaves,
        recordedAt: Date.now(),
        events: runEventsRef.current,
      };
      setGhost(nextGhost);
      await AsyncStorage.setItem(GHOST_STORAGE_KEY, JSON.stringify(nextGhost));
    }
  };

  useEffect(() => {
    if (phaseState !== 'playing' || clockPhase !== 'expired' || expiredGuardRef.current) return;
    expiredGuardRef.current = true;
    playSound('bell');
    setLossTrigger((n) => n + 1);

    // If we couldn't check an answer this wave, running out of time isn't the player's fault.
    const spared = uncheckedWaveRef.current === waveRef.current;
    uncheckedWaveRef.current = 0;
    const nextLeaves = Math.max(0, leaves - (spared ? 0 : 1));
    setLeaves(nextLeaves);
    sayAsValor('player_timeout');

    if (nextLeaves <= 0) {
      setTimeout(() => {
        void finishSoloRun(totalPoints, drawnOnceCount);
      }, 950);
    } else {
      showTimedNotice(spared ? 'Bell rang. No leaf lost: we couldn’t check your answer.' : 'Bell rang. Lost a clover leaf, fresh wave.', 2200);
      setTimeout(() => {
        advanceWave(0, nextLeaves);
      }, 1050);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clockPhase, phaseState]);

  const handleSkipQuestion = () => {
    if (phaseState !== 'playing') return;
    hapticNotify(Haptics.NotificationFeedbackType.Warning);
    playSound('wrong');
    setLossTrigger((n) => n + 1);
    setDraft('');
    sayAsValor('player_timeout');

    const nextLeaves = Math.max(0, leaves - 1);
    setLeaves(nextLeaves);
    if (nextLeaves <= 0) {
      showTimedNotice('Skipped last leaf. Bell rang.', 2200);
      setTimeout(() => {
        void finishSoloRun(totalPoints, drawnOnceCount);
      }, 850);
    } else {
      showTimedNotice('Question skipped. -1 clover leaf.', 2200);
      advanceWave(0, nextLeaves);
    }
  };

  const handleSayonara = () => {
    if (phaseState !== 'playing' || leaves !== 1) return;
    hapticNotify(Haptics.NotificationFeedbackType.Warning);
    playSound('bell');
    setDraft('');
    showTimedNotice(null);
    setLeaves(0);
    setSayonaraBanner(customSayonaraMessage);
    sayAsValor('player_win');

    setTimeout(() => {
      setSayonaraBanner(null);
      void finishSoloRun(totalPoints, drawnOnceCount);
    }, 1350);
  };

  const advanceWave = (
    nextBanked: number,
    currentLeaves = leaves,
    relicsOverride?: SoloDeskRelicId[],
  ) => {
    if (soloMode === 'daily' && wave >= 5) {
      void finishSoloRun(totalPoints, drawnOnceCount);
      return;
    }

    const effectiveRelics = relicsOverride ?? activeRelics;
    const baseGraceMs = effectiveRelics.includes('brass_paperweight') ? 4_000 : 2_000;
    const springBonusMs = effectiveRelics.includes('secondhand_spring') ? 2_500 : 0;
    const totalBanked = Math.min(10_500, nextBanked + springBonusMs);

    usedKeysRef.current.clear();
    setDrawnHistory([]);
    expiredGuardRef.current = false;
    const nextW = wave + 1;
    let nextPrompt = dailyDeck[(nextW - 1) % dailyDeck.length] ?? ALL_QUESTION_PACKS[0]!;
    if (soloMode === 'endless') {
      const nextCursor = deckCursor + 1;
      if (nextCursor >= shuffledDeck.length) {
        const reshuffled = freshDeck(filteredPool, currentPrompt?.id);
        setShuffledDeck(reshuffled);
        setDeckCursor(0);
        nextPrompt = reshuffled[0] ?? ALL_QUESTION_PACKS[0]!;
      } else {
        setDeckCursor(nextCursor);
        nextPrompt = shuffledDeck[nextCursor] ?? ALL_QUESTION_PACKS[0]!;
      }
    }
    const spec = getSoloWaveSpec(nextW, totalBanked, nextPrompt.poolSize);
    const waveDurationMs =
      soloMode === 'endless' && soloBot === 'loki'
        ? Math.max(8_000, spec.baseDurationMs - 1_500)
        : spec.baseDurationMs;
    setWave(nextW);
    setBankedMs(totalBanked);
    setWavePoints(0);
    setWaveAnswers(0);
    setLeaves(currentLeaves);
    const now = Date.now();
    turnEndsAtRef.current = now + waveDurationMs;
    graceEndsAtRef.current = now + waveDurationMs + baseGraceMs;
    setTotalTurnMs(waveDurationMs);
    setRemainingMs(waveDurationMs);
    setGraceRemainingMs(baseGraceMs);
  };

  const handlePickBossRelic = (relic: SoloDeskRelic) => {
    if (!pendingRelicDraft) return;
    hapticNotify(Haptics.NotificationFeedbackType.Success);
    playSound('rareStamp');
    const draftInfo = pendingRelicDraft;
    setPendingRelicDraft(null);
    let nextRelics = activeRelics;
    let nextLeaves = draftInfo.nextLeaves;
    if (relic.id === 'lucky_press') {
      const bloomed = applyCloverReward(nextLeaves);
      if (bloomed >= 4 && nextLeaves < 4) {
        void recordProgressEvent(AsyncStorage, { fourLeafBloom: 1 }).then(setProgressStats);
      }
      nextLeaves = bloomed;
    } else if (!activeRelics.includes(relic.id)) {
      nextRelics = [...activeRelics, relic.id];
      setActiveRelics(nextRelics);
    }
    showTimedNotice(`Equipped ${relic.name} (${relic.tag})`, 2400);
    advanceWave(draftInfo.nextBankedMs, nextLeaves, nextRelics);
  };

  const handleSubmit = async (overrideText?: string) => {
    if (phaseState !== 'playing' || isValidatingRef.current) return;
    const raw = (overrideText ?? draft).trim();
    if (!raw) return;

    const submitWave = waveRef.current;
    let remoteUnreachable = false;
    const normRaw = normalizeGuess(raw);
    const curated = findCuratedMatch(currentPrompt, raw, usedKeysRef.current);
    // A completed fragment isn't an answer: the judge gets a look, else we ask "Did you mean?".
    const suggestion = curated?.confident === false ? curated.answer.canonical : undefined;
    let meant = suggestion;
    let match = suggestion ? null : curated;

    // 0ms fast-path duplicate check before ever touching the network (covers exact & alias repeats)
    if (!match) {
      const anyCurated = findCuratedMatch(currentPrompt, raw);
      if (usedKeysRef.current.has(normRaw) || (anyCurated && usedKeysRef.current.has(anyCurated.canonicalKey))) {
        const dupLabel = anyCurated?.answer.canonical ?? raw;
        hapticNotify(Haptics.NotificationFeedbackType.Warning);
        playSound('wrong');
        soloStreakRef.current = 0;
        setMissShakeTrigger((n) => n + 1);
        sayAsValor('player_miss', { playerMissedWord: dupLabel });
        showTimedNotice(`"${dupLabel}" already drawn.`);
        return;
      }
    }

    if (!match) {
      isValidatingRef.current = true;
      setIsValidating(true);
      const waitStart = Date.now();
      let remote: Awaited<ReturnType<typeof validateAnswerOnline>> = null;
      try {
        remote = await validateAnswerOnline(
          {
            questionId: currentPrompt.id,
            text: raw,
            usedKeys: Array.from(usedKeysRef.current),
            playerName: profile?.username ?? 'You',
            remainingMs,
          },
          serverHostRef.current,
        );
      } finally {
        const pausedMs = Math.min(6_000, Math.max(0, Date.now() - waitStart));
        if (
          waveRef.current === submitWave &&
          phaseStateRef.current === 'playing' &&
          !expiredGuardRef.current &&
          turnEndsAtRef.current !== null &&
          graceEndsAtRef.current !== null
        ) {
          turnEndsAtRef.current += pausedMs;
          graceEndsAtRef.current += pausedMs;
        }
        isValidatingRef.current = false;
        setIsValidating(false);
      }
      if (
        waveRef.current !== submitWave ||
        phaseStateRef.current !== 'playing' ||
        expiredGuardRef.current
      ) {
        return;
      }
      meant = remote?.suggestion ?? meant;
      if (remote === null || remote.reason === 'unavailable') {
        remoteUnreachable = true;
        // Offline spares one leaf per run; a server-confirmed source outage always does.
        if (remote !== null || !offlineSpareUsedRef.current) {
          uncheckedWaveRef.current = submitWave;
          offlineSpareUsedRef.current ||= remote === null;
        }
      } else if (remote.valid && remote.canonical) {
        const canonicalKey = remote.canonicalKey ?? normalizeGuess(remote.canonical);
        const isExact = canonicalKey === normalizeGuess(raw);
        match = {
          canonicalKey,
          answer: {
            canonical: remote.canonical,
            baseRarityScore: remote.baseRarityScore ?? 0.72,
          },
          exact: isExact,
          rescued: !isExact,
          matchMethod: 'exact',
        };
      }
    }

    if (!match || usedKeysRef.current.has(match.canonicalKey)) {
      hapticNotify(Haptics.NotificationFeedbackType.Warning);
      playSound('wrong');
      soloStreakRef.current = 0;
      setMissShakeTrigger((n) => n + 1);
      sayAsValor('player_miss', { playerMissedWord: raw });
      showTimedNotice(
        match
          ? `"${match.answer.canonical}" already drawn.`
          : remoteUnreachable
            ? uncheckedWaveRef.current === submitWave
              ? 'Couldn’t check that one. No leaf at risk this turn; try another.'
              : 'Can’t check answers right now. Try again.'
            : meant
              ? `Did you mean "${meant}"? Tap it.`
              : `"${raw}" did not match. Edit or try another.`,
        meant ? 6000 : undefined,
      );
      return;
    }

    const now = Date.now();
    const liveRemainingMs =
      turnEndsAtRef.current !== null ? Math.max(0, turnEndsAtRef.current - now) : remainingMs;

    const prevDraws = globalDrawsRef.current.get(match.canonicalKey) ?? 0;
    const scored = scoreAnswer({
      baseRarityScore: match.answer.baseRarityScore,
      globalDrawCount: prevDraws,
      remainingMs: liveRemainingMs,
    });

    if (!canAcceptSoloTier(waveSpec, scored.tier)) {
      hapticNotify(Haptics.NotificationFeedbackType.Warning);
      playSound('wrong');
      soloStreakRef.current = 0;
      setMissShakeTrigger((n) => n + 1);
      sayAsValor('player_miss', { playerMissedWord: match.answer.canonical });
      showTimedNotice('Boss Wave: Common words are locked out. Go rarer.');
      return;
    }

    const isObscurePlus =
      scored.tier === 'obscure' || scored.tier === 'phantom' || scored.tier === 'drawn_once';
    const hasMagnifier = activeRelics.includes('wax_magnifier');
    const rareMult =
      soloMode === 'endless' && isObscurePlus
        ? (soloBot === 'loki' ? 1.25 : 1) * (hasMagnifier ? 1.25 : 1)
        : 1;
    const awardedPoints = rareMult > 1 ? Math.ceil(scored.points * rareMult) : scored.points;

    soloStreakRef.current += 1;

    usedKeysRef.current.add(match.canonicalKey);
    globalDrawsRef.current.set(match.canonicalKey, prevDraws + 1);
    if (scored.isBuzzerBeater) {
      playSound('buzzerBeater');
      hapticNotify(Haptics.NotificationFeedbackType.Success);
    } else if (scored.leavesInkMark) {
      playSound('rareStamp');
    } else {
      playAcceptChime(soloStreakRef.current);
    }
    setDrawnHistory((prev) => [
      ...prev,
      {
        id: `${match.canonicalKey}-${Date.now()}`,
        word: match.answer.canonical,
        tier: scored.tier,
        points: awardedPoints,
        playerName: profile?.username ?? 'You',
        fixed: isSpellingFix(raw, match.answer.canonical),
      },
    ]);
    setDraft('');
    showTimedNotice(
      match.rescued
        ? `Corrected to ${match.answer.canonical}`
        : null,
      2000,
    );

    runEventsRef.current.push({
      wave,
      elapsedMs: Math.max(0, totalTurnMs - remainingMs),
      word: match.answer.canonical,
      tier: scored.tier,
      points: awardedPoints,
    });

    void recordProgressEvent(AsyncStorage, {
      categoryPlayed: currentPrompt.category,
      obscureOrRarer: isObscurePlus ? 1 : 0,
      drawnOnce: scored.tier === 'drawn_once' ? 1 : 0,
    }).then(setProgressStats);

    if (scored.tier === 'drawn_once') {
      setDrawnOnceCount((c) => c + 1);
      if (profile) {
        void recordDrawnOnceDiscovery(AsyncStorage, {
          word: match.answer.canonical,
          category: currentPrompt.category,
          promptText: currentPrompt.text,
          discoveredBy: profile.username,
        });
      }
    } else if (scored.tier === 'phantom') {
      setPhantomCount((c) => c + 1);
    }

    const nextWavePts = wavePoints + awardedPoints;
    const nextWaveAns = waveAnswers + 1;
    const nextTotal = totalPoints + awardedPoints;
    setWavePoints(nextWavePts);
    setWaveAnswers(nextWaveAns);
    setTotalPoints(nextTotal);

    if (isSoloWaveCleared({ points: nextWavePts, answers: nextWaveAns, quotaPoints: waveSpec.quotaPoints, minAnswers: effectiveMinAnswers })) {
      clearedWavesRef.current += 1;
      hapticNotify(Haptics.NotificationFeedbackType.Success);
      playSound('bell');
      const banked = computeBankedMs(liveRemainingMs);
      const rewardedLeaves = waveSpec.isBossWave ? applyCloverReward(leaves) : leaves;

      void recordProgressEvent(AsyncStorage, {
        soloWaveCleared: 1,
        bossWaveCleared: waveSpec.isBossWave ? 1 : 0,
        fourLeafBloom: rewardedLeaves >= 4 && leaves < 4 ? 1 : 0,
      }).then(setProgressStats);

      sayAsValor(waveSpec.isBossWave ? 'player_phantom' : 'player_win', {
        playerLastWord: match.answer.canonical,
      });
      if (Platform.OS !== 'web' && soloMode === 'endless' && waveSpec.isBossWave) {
        const relicChoices = pickBossRelicChoices(activeRelics, wave * 31 + nextTotal, 3);
        if (relicChoices.length > 0) {
          showTimedNotice('Boss cleared! Claim a Desk Relic for your run.', 2800);
          setPendingRelicDraft({
            choices: relicChoices,
            nextBankedMs: banked,
            nextLeaves: rewardedLeaves,
          });
          return;
        }
      }
      showTimedNotice(
        waveSpec.isBossWave
          ? `Boss cleared. +1 Clover Leaf and +${(banked / 1000).toFixed(1)}s banked.`
          : `Wave ${wave} cleared. +${(banked / 1000).toFixed(1)}s banked.`,
        2600,
      );
      advanceWave(banked, rewardedLeaves);
    } else {
      const refill = computeSoloAnswerRefillMs({
        tier: scored.tier,
        isRescued: match.rescued,
        remainingMs: liveRemainingMs,
        totalTurnMs,
      });
      if (refill.addedMs > 0) {
        turnEndsAtRef.current = now + refill.nextRemainingMs;
        graceEndsAtRef.current = now + refill.nextRemainingMs + 2_000;
        setRemainingMs(refill.nextRemainingMs);
        setGraceRemainingMs(2_000);
      }
      const quipEvent: BotQuipEvent =
        scored.tier === 'drawn_once' || scored.tier === 'phantom'
          ? 'player_phantom'
          : scored.tier === 'obscure'
            ? 'player_rare'
            : scored.tier === 'clever'
              ? 'player_clever'
              : 'player_common';
      sayAsValor(quipEvent, { playerLastWord: match.answer.canonical });
    }
  };

  const elapsedMs = Math.max(0, totalTurnMs - remainingMs);
  const ghostEvt = getGhostEventAtTime(ghost, wave, elapsedMs);

  const olaProgress = getOlaRankProgress(profile?.ola ?? DEFAULT_STARTING_VP);


  const shareDaily = async () => {
    hapticSelect();
    const cardText = formatDailyShareCard({
      dateKey,
      leavesLeft: leaves,
      totalPoints,
      drawnOnceCount,
      phantomCount,
    });
    const challengeUrl = buildGhostChallengeUrl({
      dateKey,
      targetScore: Math.max(1, totalPoints),
      challenger: profile?.username ?? 'Deskmate',
    });
    const res = await shareOrCopyText({
      title: `Waywarrd Daily Chalkboard (${dateKey})`,
      text: `${cardText}\nRace my score:`,
      url: challengeUrl,
    });
    if (res === 'dismissed') return;
    if (shareTimerRef.current) clearTimeout(shareTimerRef.current);
    setDailyShareFeedback(res === 'copied' ? 'Challenge Link Copied!' : 'Stamp Card Shared!');
    shareTimerRef.current = setTimeout(() => {
      setDailyShareFeedback(null);
      shareTimerRef.current = null;
    }, 2400);
  };

  // Desktop Web physical keyboard shortcuts via shared hotkey router
  const soloHotkeyRef = useRef({
    phaseState,
    leaves,
    draft,
    showCatDrawer,
    onClearDraft: () => setDraft(''),
    onCloseDrawer: () => setShowCatDrawer(false),
    onSkip: handleSkipQuestion,
    onSayonara: handleSayonara,
  });
  soloHotkeyRef.current = {
    phaseState,
    leaves,
    draft,
    showCatDrawer,
    onClearDraft: () => setDraft(''),
    onCloseDrawer: () => setShowCatDrawer(false),
    onSkip: handleSkipQuestion,
    onSayonara: handleSayonara,
  };

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const cur = soloHotkeyRef.current;
      const action = matchDeskHotkey(e, {
        isTypingInput: isEditableEventTarget(e.target),
        canSkip: cur.phaseState === 'playing',
        canSayonara: cur.phaseState === 'playing' && cur.leaves === 1,
        canReact: false,
      });
      if (!action) return;
      if (action === 'escape') {
        if (cur.phaseState === 'playing' && cur.draft.length > 0) {
          e.preventDefault();
          cur.onClearDraft();
        } else if (cur.showCatDrawer) {
          e.preventDefault();
          cur.onCloseDrawer();
        }
        return;
      }
      if (action === 'skip') {
        e.preventDefault();
        cur.onSkip();
      } else if (action === 'sayonara') {
        e.preventDefault();
        cur.onSayonara();
      } else if (action === 'focus_input' && cur.phaseState === 'playing') {
        e.preventDefault();
        focusWebDeskInput();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, []);

  const ghostPaceLabel = ghostEvt
    ? `Ghost: ${ghostEvt.word} +${ghostEvt.points}`
    : ghost
      ? `Best ${ghost.bestScore} pts`
      : `${olaProgress.currentOla} VP`;

  return (
      <SoloView
        relics={pendingRelicDraft?.choices ?? null}
        onPickRelic={handlePickBossRelic}
        systemKeyboard={useSystemKeyboard}
        keyboardInset={keyboardInset}
        history={drawnHistory}
        username={profile?.username ?? 'You'}
        avatar={birdOf(profile?.mascot)}
        soloMode={soloMode}
        phaseState={phaseState}
        wave={wave}
        waveAnswers={waveAnswers}
        effectiveMinAnswers={effectiveMinAnswers}
        wavePoints={wavePoints}
        waveQuotaPoints={waveSpec.quotaPoints}
        isBossWave={waveSpec.isBossWave}
        totalPoints={totalPoints}
        leaves={leaves}
        drawnOnceCount={drawnOnceCount}
        phantomCount={phantomCount}
        bestScore={ghost?.bestScore ?? null}
        ghostPaceLabel={ghostPaceLabel}
        selectedCategories={selectedCats}
        currentPrompt={currentPrompt}
        remainingMs={remainingMs}
        totalTurnMs={totalTurnMs}
        graceRemainingMs={graceRemainingMs}
        lossTrigger={lossTrigger}
        beatNonce={intensity.beatNonce}
        draft={draft}
        suggestions={suggestions.map((s) => s.canonical)}
        isValidating={isValidating}
        missShakeTrigger={missShakeTrigger}
        notice={notice}
        sayonaraBanner={sayonaraBanner}
        olaSummary={olaSummary}
        streakAwardNote={streakAwardNote}
        dailyShareFeedback={dailyShareFeedback}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        onToggleCategory={toggleSoloCategory}
        onSetCategories={(next) => {
          if (next.length > 0) setSelectedCats(next);
        }}
        onStartRun={startRun}
        onChangeDraft={setDraft}
        onSubmitAnswer={(override) => void handleSubmit(override)}
        onSkipQuestion={handleSkipQuestion}
        onSayonara={handleSayonara}
        onShareDaily={() => void shareDaily()}
        onOpenLeaderboard={() => router.push('/daily-leaderboard' as Href)}
      />
  );
}
