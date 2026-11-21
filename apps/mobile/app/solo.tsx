import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import {
  ALL_QUESTION_PACKS,
  EMPTY_PROGRESS_STATS,
  applyCloverReward,
  canAcceptSoloTier,
  computeBankedMs,
  computeSoloOlaUpdate,
  evaluateAchievements,
  findCuratedMatch,
  formatDailyShareCard,
  getAutocompleteSuggestions,
  getClockUrgencyPhase,
  getDailyChalkboardPrompts,
  getGhostEventAtTime,
  getOlaRankProgress,
  getQuestionsForCategories,
  getSoloWaveSpec,
  scoreAnswer,
  shuffleQuestions,
  type CategoryId,
  type CuratedQuestion,
  type GhostEvent,
  type PlayerProgressStats,
  type SoloGhostRun,
} from '@deepcut/shared';
import { CategoryBoardArt } from '../src/components/CategoryBoardArt';
import { DeskKeyboard } from '../src/components/DeskKeyboard';
import { DrawnHistoryStrip, type DrawnWordEntry } from '../src/components/DrawnHistoryStrip';
import { LivingClover } from '../src/components/LivingClover';
import { MatchOverIllustration } from '../src/components/MatchOverIllustration';
import { MechanicalClock } from '../src/components/MechanicalClock';
import { PushBottomDrawer } from '../src/components/PushBottomDrawer';
import { RankGlyph } from '../src/components/RankGlyphAvatar';
import {
  BackArrowIcon,
  ForwardArrowIcon,
  GridCardsIcon,
  TrophyIcon,
} from '../src/components/UiIcons';
import { hapticImpact, hapticNotify, hapticSelect } from '../src/haptics';
import {
  customPackToQuestion,
  getCustomPackById,
  type CustomPromptPack,
} from '../src/custom-packs';
import { recordDrawnOnceDiscovery } from '../src/ledger';
import { DEFAULT_LOCKER, loadLockerSelection, resolveActiveDeskTheme } from '../src/locker';
import { recordMatchHistory } from '../src/match-history';
import { loadGuestProfile, saveGuestProfile, type GuestProfile } from '../src/profile';
import { loadProgressStats, recordProgressEvent } from '../src/progress-store';
import {
  submitDailyScore,
  syncGlobalOlaStanding,
  validateAnswerOnline,
} from '../src/server-client';
import { loadSettings, type TypingAssistMode } from '../src/settings';
import { playSound, setSoundEnabled } from '../src/sound';
import { CATEGORY_META, COLORS } from '../src/theme';

const GHOST_STORAGE_KEY = 'deepcut.solo_ghost.v1';
const ALL_CATEGORIES = Object.keys(CATEGORY_META) as CategoryId[];

export default function SoloAfterHoursScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ cats?: string; customPackId?: string }>();
  const { width, height } = useWindowDimensions();
  const isDesktopWeb = Platform.OS === 'web' && width >= 900;
  const isLandscape = width > height;

  const initialCats = useMemo<CategoryId[]>(() => {
    if (!params.cats) return ['countries', 'korea', 'movies', 'sports'];
    const parsed = params.cats
      .split(',')
      .filter((c): c is CategoryId => c in CATEGORY_META);
    return parsed.length > 0 ? parsed : ['countries', 'korea'];
  }, [params.cats]);

  const [selectedCats, setSelectedCats] = useState<CategoryId[]>(initialCats);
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

  const dateKey = useMemo(() => new Date().toISOString().slice(0, 10), []);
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
    shuffleQuestions(filteredPool),
  );
  const [deckCursor, setDeckCursor] = useState(0);

  useEffect(() => {
    setShuffledDeck(shuffleQuestions(filteredPool));
    setDeckCursor(0);
  }, [filteredPool]);

  const [profile, setProfile] = useState<GuestProfile | null>(null);
  const [locker, setLocker] = useState(DEFAULT_LOCKER);
  const [progressStats, setProgressStats] = useState<PlayerProgressStats>(EMPTY_PROGRESS_STATS);
  const [ghost, setGhost] = useState<SoloGhostRun | null>(null);
  const [soloMode, setSoloMode] = useState<'endless' | 'daily'>('endless');
  const [phaseState, setPhaseState] = useState<'ready' | 'playing' | 'ended'>('ready');

  const [wave, setWave] = useState(1);
  const [leaves, setLeaves] = useState(3);
  const [wavePoints, setWavePoints] = useState(0);
  const [totalPoints, setTotalPoints] = useState(0);
  const [bankedMs, setBankedMs] = useState(0);
  const [drawnOnceCount, setDrawnOnceCount] = useState(0);
  const [phantomCount, setPhantomCount] = useState(0);

  const [totalTurnMs, setTotalTurnMs] = useState(26_000);
  const [remainingMs, setRemainingMs] = useState(26_000);
  const [graceRemainingMs, setGraceRemainingMs] = useState(2_000);
  const [lossTrigger, setLossTrigger] = useState(0);

  const [draft, setDraft] = useState('');
  const [useSystemKeyboard, setUseSystemKeyboard] = useState(false);
  const [typingAssist, setTypingAssist] = useState<TypingAssistMode>('rescue_only');
  const [notice, setNotice] = useState<string | null>(null);
  const [drawnHistory, setDrawnHistory] = useState<DrawnWordEntry[]>([]);
  const [olaSummary, setOlaSummary] = useState<{ nextOla: number; delta: number; capped: boolean } | null>(null);
  const lastUrgentSecRef = useRef<number>(-1);

  const usedKeysRef = useRef<Set<string>>(new Set());
  const globalDrawsRef = useRef<Map<string, number>>(new Map());
  const runEventsRef = useRef<GhostEvent[]>([]);
  const expiredGuardRef = useRef(false);

  const waveSpec = useMemo(() => getSoloWaveSpec(wave, bankedMs), [wave, bankedMs]);
  const currentPrompt =
    soloMode === 'daily'
      ? dailyDeck[(wave - 1) % dailyDeck.length] ?? ALL_QUESTION_PACKS[0]!
      : shuffledDeck[deckCursor % Math.max(1, shuffledDeck.length)] ?? ALL_QUESTION_PACKS[0]!;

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
    void loadLockerSelection(AsyncStorage).then(setLocker);
    void loadSettings(AsyncStorage).then((s) => {
      setTypingAssist(s.typingAssist);
      setSoundEnabled(s.soundEnabled);
      setUseSystemKeyboard(s.defaultSystemKeyboard);
    });
    void AsyncStorage.getItem(GHOST_STORAGE_KEY).then((raw) => {
      if (raw) {
        try {
          setGhost(JSON.parse(raw) as SoloGhostRun);
        } catch {}
      }
    });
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
    if (selectedMode === 'endless') {
      setShuffledDeck(shuffleQuestions(filteredPool, currentPrompt?.id));
      setDeckCursor(0);
    }
    usedKeysRef.current.clear();
    runEventsRef.current = [];
    expiredGuardRef.current = false;

    const w1 = getSoloWaveSpec(1, 0);
    setWave(1);
    setLeaves(3);
    setWavePoints(0);
    setTotalPoints(0);
    setBankedMs(0);
    setDrawnOnceCount(0);
    setPhantomCount(0);
    setOlaSummary(null);
    setNotice(null);
    setDrawnHistory([]);
    lastUrgentSecRef.current = -1;
    setDraft('');
    setTotalTurnMs(w1.baseDurationMs);
    setRemainingMs(w1.baseDurationMs);
    setGraceRemainingMs(2_000);
    setPhaseState('playing');
  };

  useEffect(() => {
    if (phaseState !== 'playing') return;
    const interval = setInterval(() => {
      setRemainingMs((prev) => {
        if (prev > 100) return prev - 100;
        if (prev > 0) return 0;
        setGraceRemainingMs((g) => (g > 100 ? g - 100 : 0));
        return 0;
      });
    }, 100);
    return () => clearInterval(interval);
  }, [phaseState]);

  const clockPhase = getClockUrgencyPhase(remainingMs, totalTurnMs, graceRemainingMs);

  useEffect(() => {
    if (phaseState !== 'playing') return;
    if (remainingMs > 0 && remainingMs <= 3500) {
      const sec = Math.ceil(remainingMs / 1000);
      if (sec !== lastUrgentSecRef.current) {
        lastUrgentSecRef.current = sec;
        playSound('urgentTick');
      }
    }
  }, [phaseState, remainingMs]);

  const finishSoloRun = async (finalScore: number, clearedWaves: number, dOnce: number) => {
    setPhaseState('ended');
    if (profile) {
      const update = computeSoloOlaUpdate({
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
        },
        appSettings.serverHost,
      );

      if (soloMode === 'daily') {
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

    const nextLeaves = Math.max(0, leaves - 1);
    setLeaves(nextLeaves);

    if (nextLeaves <= 0) {
      setTimeout(() => {
        void finishSoloRun(totalPoints, Math.max(0, wave - 1), drawnOnceCount);
      }, 950);
    } else {
      setNotice('Bell rang. Lost a clover leaf, fresh wave.');
      setTimeout(() => {
        advanceWave(0, nextLeaves);
      }, 1050);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clockPhase, phaseState]);

  const advanceWave = (nextBanked: number, currentLeaves = leaves) => {
    if (soloMode === 'daily' && wave >= 5) {
      void finishSoloRun(totalPoints, 5, drawnOnceCount);
      return;
    }

    usedKeysRef.current.clear();
    setDrawnHistory([]);
    lastUrgentSecRef.current = -1;
    expiredGuardRef.current = false;
    const nextW = wave + 1;
    if (soloMode === 'endless') {
      const nextCursor = deckCursor + 1;
      if (nextCursor >= shuffledDeck.length) {
        setShuffledDeck(shuffleQuestions(filteredPool, currentPrompt?.id));
        setDeckCursor(0);
      } else {
        setDeckCursor(nextCursor);
      }
    }
    const spec = getSoloWaveSpec(nextW, nextBanked);
    setWave(nextW);
    setBankedMs(nextBanked);
    setWavePoints(0);
    setLeaves(currentLeaves);
    setTotalTurnMs(spec.baseDurationMs);
    setRemainingMs(spec.baseDurationMs);
    setGraceRemainingMs(2_000);
  };

  const handleSubmit = async (overrideText?: string) => {
    if (phaseState !== 'playing') return;
    const raw = (overrideText ?? draft).trim();
    if (!raw) return;

    let match = findCuratedMatch(currentPrompt, raw, usedKeysRef.current);
    if (!match) {
      const appSettings = await loadSettings(AsyncStorage);
      const remote = await validateAnswerOnline(
        {
          questionId: currentPrompt.id,
          text: raw,
          usedKeys: Array.from(usedKeysRef.current),
          playerName: profile?.username ?? 'You',
          remainingMs,
        },
        appSettings.serverHost,
      );
      if (remote?.valid && remote.canonical) {
        const isExact = remote.canonical.toLowerCase() === raw.toLowerCase();
        match = {
          canonicalKey: remote.canonical.toLowerCase(),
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
      setDraft('');
      setNotice(
        match
          ? `"${match.answer.canonical}" already drawn.`
          : `"${raw}" did not match. Keep trying.`,
      );
      return;
    }

    const prevDraws = globalDrawsRef.current.get(match.canonicalKey) ?? 0;
    const scored = scoreAnswer({
      baseRarityScore: match.answer.baseRarityScore,
      globalDrawCount: prevDraws,
      remainingMs,
    });

    if (!canAcceptSoloTier(waveSpec, scored.tier)) {
      hapticNotify(Haptics.NotificationFeedbackType.Warning);
      playSound('wrong');
      setDraft('');
      setNotice('Boss Wave: Common words are locked out. Go rarer.');
      return;
    }

    usedKeysRef.current.add(match.canonicalKey);
    globalDrawsRef.current.set(match.canonicalKey, prevDraws + 1);
    playSound(scored.leavesInkMark ? 'rareStamp' : 'accept');
    setDrawnHistory((prev) => [
      ...prev,
      {
        id: `${match.canonicalKey}-${Date.now()}`,
        word: match.answer.canonical,
        tier: scored.tier,
        points: scored.points,
        playerName: profile?.username ?? 'You',
      },
    ]);
    setDraft('');
    setNotice(
      match.rescued
        ? `Rescued "${raw}" -> ${match.answer.canonical} · ${scored.label} (+${scored.points} pts)`
        : `${match.answer.canonical} · ${scored.label} (+${scored.points} pts)`,
    );

    runEventsRef.current.push({
      wave,
      elapsedMs: Math.max(0, totalTurnMs - remainingMs),
      word: match.answer.canonical,
      tier: scored.tier,
      points: scored.points,
    });

    const isObscurePlus =
      scored.tier === 'obscure' || scored.tier === 'phantom' || scored.tier === 'drawn_once';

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

    const nextWavePts = wavePoints + scored.points;
    const nextTotal = totalPoints + scored.points;
    setWavePoints(nextWavePts);
    setTotalPoints(nextTotal);

    if (nextWavePts >= waveSpec.quotaPoints) {
      hapticNotify(Haptics.NotificationFeedbackType.Success);
      playSound('bell');
      const banked = computeBankedMs(remainingMs);
      const rewardedLeaves = waveSpec.isBossWave ? applyCloverReward(leaves) : leaves;

      void recordProgressEvent(AsyncStorage, {
        soloWaveCleared: 1,
        bossWaveCleared: waveSpec.isBossWave ? 1 : 0,
        fourLeafBloom: rewardedLeaves >= 4 && leaves < 4 ? 1 : 0,
      }).then(setProgressStats);

      setNotice(
        waveSpec.isBossWave
          ? `Boss cleared. +1 Clover Leaf and +${(banked / 1000).toFixed(1)}s banked.`
          : `Wave ${wave} cleared. +${(banked / 1000).toFixed(1)}s banked.`,
      );
      advanceWave(banked, rewardedLeaves);
    }
  };

  const elapsedMs = Math.max(0, totalTurnMs - remainingMs);
  const ghostEvt = getGhostEventAtTime(ghost, wave, elapsedMs);

  const olaProgress = getOlaRankProgress(profile?.ola ?? 1000);
  const achievements = evaluateAchievements(progressStats);
  const nextMilestone =
    achievements.find((a) => !a.unlocked) ?? achievements[achievements.length - 1]!;

  const shareDaily = async () => {
    const text = formatDailyShareCard({
      dateKey,
      leavesLeft: leaves,
      totalPoints,
      drawnOnceCount,
      phantomCount,
    });
    await Share.share({ message: text });
  };

  const catDrawerContent = (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ fontSize: 18, fontWeight: '900', color: COLORS.ink }}>
          Solo Category Deck
        </Text>
        <Pressable
          onPress={() => {
            hapticSelect();
            setSelectedCats(ALL_CATEGORIES);
          }}
        >
          <Text style={{ fontSize: 13, fontWeight: '800', color: COLORS.clover }}>
            Select All ({ALL_QUESTION_PACKS.length} prompts)
          </Text>
        </Pressable>
      </View>

      <Text style={{ fontSize: 12, color: COLORS.inkSoft, fontWeight: '600' }}>
        Questions shuffle into a fresh random sequence every run.
      </Text>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {ALL_CATEGORIES.map((cat) => {
          const active = selectedCats.includes(cat);
          const count = getQuestionsForCategories([cat]).length;
          return (
            <Pressable
              key={cat}
              onPress={() => toggleSoloCategory(cat)}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 12,
                borderWidth: 2,
                borderColor: active ? COLORS.ink : '#d4c5aa',
                backgroundColor: active ? CATEGORY_META[cat].tint : '#efe7d8',
              }}
            >
              <Text style={{ fontSize: 12.5, fontWeight: '900', color: COLORS.ink }}>
                {CATEGORY_META[cat].label} ({count})
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Pressable
        onPress={() => startRun('endless')}
        style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
      >
        <Text style={styles.primaryBtnText}>
          Shuffle & Start ({filteredPool.length} prompts)
        </Text>
        <ForwardArrowIcon size={16} color="#fffdf7" />
      </Pressable>
    </View>
  );

  const activeTheme = resolveActiveDeskTheme(locker);

  return (
    <PushBottomDrawer
      open={showCatDrawer}
      onClose={() => setShowCatDrawer(false)}
      drawerHeight={375}
      drawerContent={catDrawerContent}
    >
    <SafeAreaView style={[styles.deskBg, { backgroundColor: activeTheme.wood.deskBg }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        enabled={useSystemKeyboard}
      >
      <View
        style={[
          styles.root,
          isLandscape && phaseState !== 'playing' && styles.rootLandscape,
        ]}
      >
        {/* Classroom Tabletop */}
        <View style={styles.boardCard}>
          <CategoryBoardArt
            activeCategory={currentPrompt.category}
            categories={soloMode === 'daily' ? [currentPrompt.category] : selectedCats}
            showStickers={!isLandscape}
          />

          <View style={styles.floatingRow}>
            <Pressable onPress={() => router.back()} style={styles.floatBtn}>
              <BackArrowIcon size={16} color={COLORS.ink} />
            </Pressable>
            <View style={[styles.floatBtn, styles.floatPill]}>
              <Text style={styles.floatBtnText}>
                {soloMode === 'daily' ? `Daily ${wave}/5` : `Wave ${wave}`} · {totalPoints} pts
              </Text>
            </View>
            {isLandscape && phaseState === 'playing' && (
              <View style={styles.landscapePromptDock}>
                <Text style={styles.landscapePromptMeta} numberOfLines={1}>
                  {CATEGORY_META[currentPrompt.category].label.toUpperCase()} ·{' '}
                  {waveSpec.isBossWave
                    ? `BOSS ${wavePoints}/${waveSpec.quotaPoints}`
                    : `${wavePoints}/${waveSpec.quotaPoints} pts`}
                </Text>
                <Text style={styles.landscapePromptText} numberOfLines={1}>
                  {currentPrompt.text}
                </Text>
              </View>
            )}
            <Pressable
              onPress={() => router.push('/progress')}
              style={[styles.floatBtn, styles.floatPill, { marginLeft: 'auto' }]}
            >
              <TrophyIcon size={14} color={COLORS.ink} />
              <Text style={styles.floatBtnText}>{olaProgress.currentOla} Ola</Text>
            </Pressable>
          </View>

          <View style={[styles.soloStage, isLandscape && phaseState === 'playing' && styles.soloStageLandscape]}>
            {/* Past-You Translucent Ghost Seat across the desk */}
            <View style={styles.ghostSeat}>
              <View style={{ opacity: 0.45 }}>
                <RankGlyph ola={profile?.ola ?? 1000} size={42} />
              </View>
              <Text style={styles.ghostLabel}>
                {ghost ? `Past You (Best ${ghost.bestScore})` : 'Past You (First Run)'}
              </Text>
              {ghostEvt && (
                <View style={styles.ghostSlip}>
                  <Text style={styles.ghostSlipText}>
                    {ghostEvt.word} · +{ghostEvt.points}
                  </Text>
                </View>
              )}
            </View>

            {/* Center Brass Clock */}
            <MechanicalClock
              targetAngleDeg={180}
              remainingMs={remainingMs}
              totalTurnMs={totalTurnMs}
              graceRemainingMs={graceRemainingMs}
              totalGraceMs={2_000}
              phase={clockPhase}
              lossTrigger={lossTrigger}
              isWaiting={phaseState !== 'playing'}
              size={isLandscape ? 118 : 138}
              dialBg={activeTheme.clock.dialBg}
              rimColor={activeTheme.clock.rimColor}
              tickColor={activeTheme.clock.tickColor}
            />

            {/* Your Seat + Living Clover */}
            <View style={styles.mySeat}>
              <LivingClover leaves={leaves} size={28} />
              <RankGlyph ola={profile?.ola ?? 1000} size={44} isActive={phaseState === 'playing'} />
              <Text style={styles.myName}>{profile?.username ?? 'You'}</Text>
            </View>
          </View>
        </View>

        {/* Controls Column (bottom split-thumb tray in landscape play; full rail in portrait/ready) */}
        <View
          style={[
            styles.controlsCol,
            isLandscape && phaseState !== 'playing' && styles.controlsColLandscape,
          ]}
        >
          {/* Live Visual Ola + Next Milestone Strip (hidden during landscape play to keep board huge) */}
          {!(isLandscape && phaseState === 'playing') && (
          <Pressable
            onPress={() => router.push('/progress')}
            style={styles.liveProgressStrip}
          >
            <View style={styles.progHalf}>
              <Text style={styles.progLabel}>
                {olaProgress.nextRank
                  ? `${olaProgress.pointsToNext} Ola to ${olaProgress.nextRank.label}`
                  : 'Max Ola Rank'}
              </Text>
              <View style={styles.progTrack}>
                <View
                  style={[
                    styles.progFillGreen,
                    { width: `${Math.max(8, Math.round(olaProgress.ratio * 100))}%` },
                  ]}
                />
              </View>
            </View>

            <View style={styles.progDivider} />

            <View style={styles.progHalf}>
              <Text style={styles.progLabel} numberOfLines={1}>
                {nextMilestone.title} ({nextMilestone.current}/{nextMilestone.target})
              </Text>
              <View style={styles.progTrack}>
                <View
                  style={[
                    styles.progFillBrass,
                    { width: `${Math.max(6, Math.round(nextMilestone.ratio * 100))}%` },
                  ]}
                />
              </View>
            </View>
          </Pressable>
          )}

          {phaseState === 'ready' ? (
            <View style={styles.chalkCard}>
              <View style={styles.readyHead}>
                <Text style={styles.title}>
                  {customPack ? customPack.title : 'After Hours (Solo)'}
                </Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <Pressable
                    onPress={() => {
                      hapticSelect();
                      setShowCatDrawer(true);
                    }}
                    style={styles.galleryBtn}
                  >
                    <Text style={styles.galleryBtnText}>
                      Deck ({filteredPool.length})
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      router.push({
                        pathname: '/categories',
                        params: { target: 'solo', cats: selectedCats.join(',') },
                      })
                    }
                    style={styles.galleryBtn}
                  >
                    <GridCardsIcon size={13} color="#f4e6b4" />
                    <Text style={styles.galleryBtnText}>Art</Text>
                  </Pressable>
                </View>
              </View>

              <Text style={styles.sub}>
                Pick categories for Endless waves, hit each rarity quota to bank seconds, clear Boss Waves for extra clover leaves, and race Past You.
              </Text>

              <View style={styles.catChips}>
                {ALL_CATEGORIES.map((cat) => {
                  const active = selectedCats.includes(cat);
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => toggleSoloCategory(cat)}
                      style={[
                        styles.catChip,
                        active && { backgroundColor: CATEGORY_META[cat].tint, borderColor: '#f4e6b4' },
                      ]}
                    >
                      <Text style={[styles.catChipText, active && styles.catChipTextActive]}>
                        {CATEGORY_META[cat].label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Pressable
                onPress={() => startRun('endless')}
                style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
              >
                <Text style={styles.primaryBtnText}>
                  Start Beat the Bell ({selectedCats.length} categories)
                </Text>
                <ForwardArrowIcon size={16} color="#fffdf7" />
              </Pressable>

              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable
                  onPress={() => startRun('daily')}
                  style={({ pressed }) => [styles.dailyBtn, { flex: 1 }, pressed && styles.pressed]}
                >
                  <Text style={styles.dailyBtnText}>Daily Chalkboard ({dateKey})</Text>
                </Pressable>
                <Pressable
                  onPress={() => router.push('/daily-leaderboard' as Href)}
                  style={({ pressed }) => [styles.boardBtn, pressed && styles.pressed]}
                >
                  <TrophyIcon size={14} color="#f4e6b4" />
                  <Text style={styles.boardBtnText}>Global</Text>
                </Pressable>
              </View>
            </View>
          ) : phaseState === 'ended' ? (
            <View style={styles.chalkCard}>
              <MatchOverIllustration
                compact
                variant={
                  soloMode === 'daily' && leaves > 0
                    ? 'double_crown'
                    : drawnOnceCount > 0 || phantomCount > 0
                      ? 'rarity_win'
                      : 'bell_rang'
                }
                stampLabel={soloMode === 'daily' ? 'DAILY STAMPED' : `WAVE ${wave}`}
                ribbonText={soloMode === 'daily' ? 'DAILY COMPLETE' : 'AFTER HOURS BELL'}
                accentColor={activeTheme.ink.color}
              />
              <Text style={styles.title}>
                {soloMode === 'daily' ? 'Daily Chalkboard Complete' : `Bell Rang on Wave ${wave}`}
              </Text>
              <Text style={styles.sub}>
                Score: {totalPoints} pts · {drawnOnceCount} Drawn Once · {phantomCount} Phantom
              </Text>
              {olaSummary && (
                <View style={styles.olaBox}>
                  <Text style={styles.olaBoxText}>
                    {olaSummary.nextOla} Ola (
                    {olaSummary.delta >= 0 ? `+${olaSummary.delta}` : olaSummary.delta})
                    {olaSummary.capped ? ' · Solo Cap 1500' : ''}
                  </Text>
                </View>
              )}
              {soloMode === 'daily' && (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Pressable onPress={shareDaily} style={[styles.dailyBtn, { flex: 1 }]}>
                    <Text style={styles.dailyBtnText}>Share Stamp Card</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => router.push('/daily-leaderboard' as Href)}
                    style={styles.boardBtn}
                  >
                    <TrophyIcon size={14} color="#f4e6b4" />
                    <Text style={styles.boardBtnText}>Standings</Text>
                  </Pressable>
                </View>
              )}
              <Pressable onPress={() => startRun(soloMode)} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>Run Again (Race Past You)</Text>
                <ForwardArrowIcon size={16} color="#fffdf7" />
              </Pressable>
            </View>
          ) : (
            <>
              {(!isLandscape || isDesktopWeb) && (
                <View style={styles.chalkCard}>
                  <View style={styles.metaRow}>
                    <Text style={styles.metaText}>
                      {CATEGORY_META[currentPrompt.category].label.toUpperCase()}
                    </Text>
                    <Text
                      style={[
                        styles.quotaBadge,
                        waveSpec.isBossWave && styles.bossBadge,
                      ]}
                    >
                      {waveSpec.isBossWave
                        ? `BOSS · NO COMMONS · ${wavePoints}/${waveSpec.quotaPoints}`
                        : `Quota ${wavePoints}/${waveSpec.quotaPoints} pts`}
                    </Text>
                  </View>
                  <Text style={styles.promptText}>{currentPrompt.text}</Text>
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${Math.min(100, (wavePoints / waveSpec.quotaPoints) * 100)}%`,
                        },
                      ]}
                    />
                  </View>
                </View>
              )}

              {notice && (
                <View style={styles.noticePill}>
                  <Text style={styles.noticeText}>{notice}</Text>
                </View>
              )}

              <DrawnHistoryStrip entries={drawnHistory} compact={isLandscape && !isDesktopWeb} />

              <DeskKeyboard
                value={draft}
                onChangeText={setDraft}
                onSubmit={() => handleSubmit()}
                useSystemKeyboard={useSystemKeyboard}
                onToggleSystemKeyboard={() => setUseSystemKeyboard((v) => !v)}
                canSubmit
                landscapeSplit={isLandscape && !isDesktopWeb}
                desktopWeb={isDesktopWeb}
                suggestions={suggestions}
                onSelectSuggestion={(canonical) => {
                  setDraft(canonical);
                  handleSubmit(canonical);
                }}
              />
            </>
          )}
        </View>
      </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
    </PushBottomDrawer>
  );
}

const styles = StyleSheet.create({
  deskBg: { flex: 1, backgroundColor: COLORS.woodMid },
  root: { flex: 1, padding: 8, gap: 8 },
  rootLandscape: { flexDirection: 'row' },
  boardCard: {
    flex: 1,
    backgroundColor: COLORS.boardPaper,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    borderRadius: 22,
    overflow: 'hidden',
    position: 'relative',
  },
  floatingRow: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    gap: 6,
    zIndex: 20,
  },
  floatBtn: {
    height: 32,
    minWidth: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(248, 242, 230, 0.94)',
    borderWidth: 1.5,
    borderColor: 'rgba(34, 48, 62, 0.25)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  floatPill: { paddingHorizontal: 10 },
  floatBtnText: { fontSize: 11.5, fontWeight: '800', color: COLORS.ink },
  soloStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 38,
  },
  ghostSeat: { alignItems: 'center', gap: 2 },
  ghostLabel: { fontSize: 11, fontWeight: '800', color: COLORS.inkSoft },
  ghostSlip: {
    backgroundColor: 'rgba(32, 54, 42, 0.85)',
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  ghostSlipText: { color: '#f4e6b4', fontSize: 10.5, fontWeight: '800' },
  mySeat: { alignItems: 'center', gap: 2 },
  myName: { fontSize: 12, fontWeight: '900', color: COLORS.ink },
  controlsCol: { gap: 7 },
  controlsColLandscape: { width: 324, justifyContent: 'space-between' },
  liveProgressStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.boardPaper,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 13,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  progHalf: { flex: 1, gap: 4 },
  progDivider: { width: 1.5, height: 24, backgroundColor: '#d3c4ab' },
  progLabel: { fontSize: 10.5, fontWeight: '900', color: COLORS.ink },
  progTrack: {
    height: 6,
    borderRadius: 99,
    backgroundColor: '#e5d8c0',
    overflow: 'hidden',
  },
  progFillGreen: { height: '100%', backgroundColor: COLORS.clover, borderRadius: 99 },
  progFillBrass: { height: '100%', backgroundColor: COLORS.brass, borderRadius: 99 },
  chalkCard: {
    backgroundColor: COLORS.chalkBg,
    borderWidth: 3,
    borderColor: COLORS.chalkFrame,
    borderRadius: 16,
    padding: 12,
    gap: 8,
  },
  readyHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  galleryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(244,230,180,0.4)',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  galleryBtnText: { color: '#f4e6b4', fontSize: 11, fontWeight: '800' },
  title: { color: COLORS.chalkText, fontSize: 19, fontWeight: '900' },
  sub: { color: COLORS.chalkDim, fontSize: 12, lineHeight: 17, fontWeight: '600' },
  catChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  catChip: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  catChipText: { color: COLORS.chalkDim, fontSize: 11.5, fontWeight: '800' },
  catChipTextActive: { color: COLORS.ink },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  metaText: { color: COLORS.chalkDim, fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  quotaBadge: {
    color: '#f4e6b4',
    fontSize: 10.5,
    fontWeight: '900',
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
  },
  bossBadge: { backgroundColor: COLORS.rarity.drawn_once, color: '#fffdf7' },
  promptText: { color: COLORS.chalkText, fontSize: 16, fontWeight: '800', lineHeight: 20 },
  progressTrack: {
    height: 6,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.18)',
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: COLORS.brass, borderRadius: 99 },
  noticePill: {
    backgroundColor: '#fff9e6',
    borderWidth: 1.5,
    borderColor: COLORS.brass,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  noticeText: { color: COLORS.ink, fontSize: 12, fontWeight: '800' },
  olaBox: {
    backgroundColor: 'rgba(213,163,66,0.2)',
    borderWidth: 1.5,
    borderColor: COLORS.brass,
    borderRadius: 10,
    padding: 8,
    alignItems: 'center',
  },
  olaBoxText: { color: '#f8e7b5', fontSize: 13.5, fontWeight: '900' },
  primaryBtn: {
    backgroundColor: COLORS.clover,
    borderWidth: 2,
    borderColor: '#f4e6b4',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  primaryBtnText: { color: '#fffdf7', fontSize: 14, fontWeight: '900' },
  dailyBtn: {
    backgroundColor: COLORS.brass,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  dailyBtnText: { color: COLORS.ink, fontSize: 14, fontWeight: '900' },
  boardBtn: {
    backgroundColor: 'rgba(244,230,180,0.14)',
    borderWidth: 1.5,
    borderColor: COLORS.brass,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  boardBtnText: { color: '#f4e6b4', fontSize: 12.5, fontWeight: '900' },
  landscapePromptDock: {
    flex: 1,
    backgroundColor: COLORS.chalkBg,
    borderWidth: 2,
    borderColor: COLORS.brass,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginHorizontal: 6,
  },
  landscapePromptMeta: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#f4e6b4',
    letterSpacing: 0.4,
  },
  landscapePromptText: {
    fontSize: 12.5,
    fontWeight: '900',
    color: COLORS.chalkText,
  },
  soloStageLandscape: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingTop: 36,
    paddingHorizontal: 18,
  },
  pressed: { transform: [{ scale: 0.97 }] },
});
