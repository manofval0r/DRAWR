import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import Svg, { Circle, Ellipse, Path, Polygon } from 'react-native-svg';
import {
  ALL_QUESTION_PACKS,
  BOT_PERSONAS,
  DEFAULT_STARTING_VP,
  EMPTY_PROGRESS_STATS,
  SOLO_DESK_RELICS,
  applyCloverReward,
  canAcceptSoloTier,
  computeBankedMs,
  computeSoloAnswerRefillMs,
  computeSoloVpUpdate,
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
  normalizeGuess,
  pickBossRelicChoices,
  pickBotQuip,
  scoreAnswer,
  type BotQuipEvent,
  type CategoryId,
  type CuratedQuestion,
  type GhostEvent,
  type PlayerProgressStats,
  type RarityTier,
  type SoloDeskRelic,
  type SoloDeskRelicId,
  type SoloGhostRun,
  type VisualClue,
} from '@deepcut/shared';
import { BotDeskSidePanel, BotPortraitAvatar } from '../src/components/BotRivalArt';
import { CategoryBoardArt } from '../src/components/CategoryBoardArt';
import { DeskKeyboard } from '../src/components/DeskKeyboard';
import { DrawnHistoryStrip, type DrawnWordEntry } from '../src/components/DrawnHistoryStrip';
import { LivingClover } from '../src/components/LivingClover';
import { MatchOverIllustration } from '../src/components/MatchOverIllustration';
import { MechanicalClock, type ClockRarityStamp } from '../src/components/MechanicalClock';
import { WebSoloDeck } from '../src/components/WebSoloDeck';
import { UrgencyVignette } from '../src/components/UrgencyVignette';
import { PushBottomDrawer } from '../src/components/PushBottomDrawer';
import { RankGlyph } from '../src/components/RankGlyphAvatar';
import {
  BackArrowIcon,
  ForwardArrowIcon,
  GridCardsIcon,
  TrophyIcon,
} from '../src/components/UiIcons';
import { hapticImpact, hapticNotify, hapticSelect, setHapticsEnabled } from '../src/haptics';
import {
  customPackToQuestion,
  getCustomPackById,
  type CustomPromptPack,
} from '../src/custom-packs';
import { recordDrawnOnceDiscovery } from '../src/ledger';
import { DEFAULT_LOCKER, loadLockerSelection, resolveActiveDeskTheme } from '../src/locker';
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
import { playAcceptChime, playSound, setBgmEnabled, setBgmTrack, setSoundEnabled, startBgm, stopBgm } from '../src/sound';
import { CATEGORY_META, COLORS } from '../src/theme';
import { useAdaptiveKeyboardLift, useKeyboardInset } from '../src/useKeyboardInset';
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
const ALL_CATEGORIES = Object.keys(CATEGORY_META) as CategoryId[];

function SkipQuestionIcon({ size = 15, color = '#f4e6b4' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Polygon
        points="4,5 14,12 4,19"
        fill={color}
        stroke={color}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <Path d="M18 5v14" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
    </Svg>
  );
}

function SayonaraIcon({ size = 15, color = '#ffd9d2' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 19V5h8v3M10 12h10M16 8l4 4-4 4"
        stroke={color}
        strokeWidth={2.1}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function AnimalSilhouetteSvg({ iconId, size = 26 }: { iconId: string; size?: number }) {
  switch (iconId) {
    case 'big_cat':
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
          <Path
            d="M8 14L6 7l6 3.5c2-1 10-1 12 0L30 7l-2 7c2.5 3 2.5 8 0 11.5-2.5 3-6.5 4.5-10 4.5s-7.5-1.5-10-4.5C5.5 22 5.5 17 8 14z"
            fill="#f4e6b4"
          />
          <Circle cx={14} cy={18} r={1.8} fill="#1d3227" />
          <Circle cx={22} cy={18} r={1.8} fill="#1d3227" />
          <Polygon points="18,21 15.5,24 20.5,24" fill="#1d3227" />
        </Svg>
      );
    case 'safari_mammal':
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
          <Path
            d="M7 27v-7c0-4 3-7 7-7h7l4-5 3 1-2 6c2 1.5 3 4 3 7v5h-3v-5h-3v5h-3v-5h-7v5H7z"
            fill="#f4e6b4"
          />
          <Path d="M25 8l3-3M27 9l4-1" stroke="#f4e6b4" strokeWidth={1.8} strokeLinecap="round" />
        </Svg>
      );
    case 'raptor_wing':
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
          <Path
            d="M4 16c5-6 11-6 14-1 3-5 9-5 14 1-4 1-7 4-9 8-2.5-2.5-3.5-3-5-3s-2.5.5-5 3c-2-4-5-7-9-8z"
            fill="#f4e6b4"
          />
          <Polygon points="18,19 16,25 20,25" fill="#d5a342" />
        </Svg>
      );
    case 'ocean_fin':
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
          <Path d="M6 25c4-7 10-13 18-16-2 6-1 11 4 16H6z" fill="#f4e6b4" />
          <Path d="M4 28c4-2 8 2 12 0s8 2 16 0" stroke="#9ad6c0" strokeWidth={2} strokeLinecap="round" />
        </Svg>
      );
    case 'reptile_crest':
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
          <Path d="M7 23c3-6 8-9 15-8l3-4 2 4 3-2-1 5c-2 4-6 7-13 7H7z" fill="#f4e6b4" />
          <Circle cx={24} cy={18} r={1.6} fill="#1d3227" />
        </Svg>
      );
    case 'dog_hound':
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
          <Path
            d="M8 15l-2-5 6 2h10l6-2-2 5c2 2.5 2 7.5 0 11-2 3-5 4-8 4s-6-1-8-4c-2-3.5-2-8.5 0-11z"
            fill="#f4e6b4"
          />
          <Circle cx={14} cy={18} r={1.8} fill="#1d3227" />
          <Circle cx={22} cy={18} r={1.8} fill="#1d3227" />
          <Ellipse cx={18} cy={22.5} rx={2.8} ry={2} fill="#1d3227" />
        </Svg>
      );
    case 'insect_butterfly':
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
          <Path
            d="M17 18C12 10 5 9 5 16c0 5 6 7 12 4zm2 0c5-8 12-9 12-2 0 5-6 7-12 4zm-2 2c-5 2-9 6-7 10 2 3 6 0 7-6zm2 0c5 2 9 6 7 10-2 3-6 0-7-6z"
            fill="#f4e6b4"
          />
          <Path d="M18 11v15" stroke="#1d3227" strokeWidth={2.2} strokeLinecap="round" />
        </Svg>
      );
    case 'primate_gorilla':
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
          <Path
            d="M11 13c0-4 3-7 7-7s7 3 7 7c2 1 3 3.5 2 6-1 5-4 10-9 10s-8-5-9-10c-1-2.5 0-5 2-6z"
            fill="#f4e6b4"
          />
          <Circle cx={14.5} cy={16} r={1.8} fill="#1d3227" />
          <Circle cx={21.5} cy={16} r={1.8} fill="#1d3227" />
          <Path d="M14.5 22.5h7" stroke="#1d3227" strokeWidth={2} strokeLinecap="round" />
        </Svg>
      );
    case 'nocturnal_owl':
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
          <Path
            d="M10 12l-2-5 6 3h8l6-3-2 5c2.5 3.5 2 10-1.5 14-2 2.5-4.5 3.5-6.5 3.5s-4.5-1-6.5-3.5C8 22 7.5 15.5 10 12z"
            fill="#f4e6b4"
          />
          <Circle cx={14.5} cy={17.5} r={2.6} fill="#1d3227" />
          <Circle cx={21.5} cy={17.5} r={2.6} fill="#1d3227" />
          <Polygon points="18,19.5 16.3,22.5 19.7,22.5" fill="#d5a342" />
        </Svg>
      );
    default:
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
          <Ellipse cx={18} cy={22} rx={7} ry={6} fill="#f4e6b4" />
          <Circle cx={11} cy={13} r={2.8} fill="#f4e6b4" />
          <Circle cx={16} cy={10} r={2.8} fill="#f4e6b4" />
          <Circle cx={21} cy={10} r={2.8} fill="#f4e6b4" />
          <Circle cx={26} cy={13} r={2.8} fill="#f4e6b4" />
        </Svg>
      );
  }
}

function VisualClueBanner({ clue }: { clue: VisualClue }) {
  return (
    <View style={styles.visualClueChip}>
      <View style={styles.visualClueIconWrap}>
        <AnimalSilhouetteSvg iconId={clue.iconId} size={26} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.visualClueTag}>SILHOUETTE CLUE</Text>
        <Text style={styles.visualClueHint} numberOfLines={2}>
          {clue.hint}
        </Text>
      </View>
    </View>
  );
}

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
  const { width, height } = useWindowDimensions();
  const keyboardInset = useKeyboardInset({ includeAndroid: true });
  const isDesktopWeb = Platform.OS === 'web' && width >= 900;
  const isLandscape = width > height;
  const isTightVertical = !isLandscape && !isDesktopWeb && (height < 640 || keyboardInset > 80);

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
  const ghostTargetScore = challengeConfig.targetScore;
  const ghostChallenger = challengeConfig.challenger ?? 'Deskmate';

  const initialCats = useMemo<CategoryId[]>(() => {
    if (!params.cats) return ['countries', 'korea', 'movies', 'sports'];
    const parsed = params.cats
      .split(',')
      .filter((c): c is CategoryId => c in CATEGORY_META);
    return parsed.length > 0 ? parsed : ['countries', 'korea'];
  }, [params.cats]);

  const [selectedCats, setSelectedCats] = useState<CategoryId[]>(initialCats);
  const [soloBot, setSoloBot] = useState<'valor' | 'loki'>(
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
  const [locker, setLocker] = useState(DEFAULT_LOCKER);
  const [progressStats, setProgressStats] = useState<PlayerProgressStats>(EMPTY_PROGRESS_STATS);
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
  const keyboardLift = useAdaptiveKeyboardLift(keyboardInset, useSystemKeyboard && !isDesktopWeb);
  const [typingAssist, setTypingAssist] = useState<TypingAssistMode>('rescue_only');
  const [customSayonaraMessage, setCustomSayonaraMessage] = useState(DEFAULT_SAYONARA_MESSAGE);
  const [sayonaraBanner, setSayonaraBanner] = useState<string | null>(null);
  const [valorSpeech, setValorSpeech] = useState<string>(() =>
    pickBotQuip({ bot: 'valor', event: 'practice_tip' }),
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [clockRarityStamp, setClockRarityStamp] = useState<ClockRarityStamp | null>(null);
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

  const triggerClockRarityStamp = (
    tier: RarityTier,
    word: string,
    points: number,
    subtitle?: string,
  ) => {
    if (tier === 'common') return;
    if (rarityStampTimerRef.current) {
      clearTimeout(rarityStampTimerRef.current);
      rarityStampTimerRef.current = null;
    }
    const id = `${tier}-${normalizeGuess(word)}-${Date.now()}`;
    setClockRarityStamp({ id, tier, word, points, subtitle });
    const durationMs = tier === 'drawn_once' || tier === 'phantom' ? 2100 : 1650;
    rarityStampTimerRef.current = setTimeout(() => {
      setClockRarityStamp((cur) => (cur?.id === id ? null : cur));
      rarityStampTimerRef.current = null;
    }, durationMs);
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
    void loadLockerSelection(AsyncStorage).then(setLocker);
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
    setClockRarityStamp(null);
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

  const finishSoloRun = async (finalScore: number, clearedWaves: number, dOnce: number) => {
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
        void finishSoloRun(totalPoints, Math.max(0, wave - 1), drawnOnceCount);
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
        void finishSoloRun(totalPoints, Math.max(0, wave - 1), drawnOnceCount);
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
    setClockRarityStamp(null);
    setLeaves(0);
    setSayonaraBanner(customSayonaraMessage);
    sayAsValor('player_win');

    setTimeout(() => {
      setSayonaraBanner(null);
      void finishSoloRun(totalPoints, Math.max(0, wave - 1), drawnOnceCount);
    }, 1350);
  };

  const advanceWave = (
    nextBanked: number,
    currentLeaves = leaves,
    relicsOverride?: SoloDeskRelicId[],
  ) => {
    if (soloMode === 'daily' && wave >= 5) {
      void finishSoloRun(totalPoints, 5, drawnOnceCount);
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
              : 'Judge unreachable — check your connection.'
            : suggestion
              ? `Did you mean "${suggestion}"? Type it in full.`
              : `"${raw}" did not match. Edit or try another.`,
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
    triggerClockRarityStamp(
      scored.tier,
      match.answer.canonical,
      awardedPoints,
      scored.isBuzzerBeater
        ? 'BUZZER BEATER!'
        : awardedPoints > scored.points
          ? 'LOKI 1.25×!'
          : undefined,
    );
    setDrawnHistory((prev) => [
      ...prev,
      {
        id: `${match.canonicalKey}-${Date.now()}`,
        word: match.answer.canonical,
        tier: scored.tier,
        points: awardedPoints,
        playerName: profile?.username ?? 'You',
      },
    ]);
    setDraft('');
    showTimedNotice(
      match.rescued
        ? `Rescued "${raw}" -> ${match.answer.canonical}`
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

    if (nextWavePts >= waveSpec.quotaPoints && nextWaveAns >= effectiveMinAnswers) {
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
  const achievements = evaluateAchievements(progressStats);
  const nextMilestone =
    achievements.find((a) => !a.unlocked) ?? achievements[achievements.length - 1]!;

  const ghostTargetBeaten = ghostTargetScore !== null && totalPoints > ghostTargetScore;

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
      title: `Wayward Daily Chalkboard (${dateKey})`,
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
    </View>
  );

  const catDrawerFooter = (
    <Pressable
      onPress={() => startRun('endless')}
      style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
    >
      <Text style={styles.primaryBtnText}>
        Shuffle & Start ({filteredPool.length} prompts)
      </Text>
      <ForwardArrowIcon size={16} color="#fffdf7" />
    </Pressable>
  );

  const activeTheme = resolveActiveDeskTheme(locker);

  if (Platform.OS === 'web') {
    const latestDrawn = drawnHistory[drawnHistory.length - 1];
    const ghostPaceLabel = ghostEvt
      ? `Ghost: ${ghostEvt.word} +${ghostEvt.points}`
      : ghost
        ? `Best ${ghost.bestScore} pts`
        : `${olaProgress.currentOla} VP`;

    return (
      <WebSoloDeck
        username={profile?.username ?? 'You'}
        userOla={profile?.ola ?? DEFAULT_STARTING_VP}
        soloBot={soloBot}
        soloMode={soloMode}
        dateKey={dateKey}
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
        lastWord={latestDrawn?.word}
        lastTier={latestDrawn?.tier}
        remainingMs={remainingMs}
        totalTurnMs={totalTurnMs}
        graceRemainingMs={graceRemainingMs}
        clockPhase={clockPhase}
        lossTrigger={lossTrigger}
        beatNonce={intensity.beatNonce}
        vignetteColor={intensity.vignetteColor}
        vignetteMaxOpacity={intensity.vignetteMaxOpacity}
        dialBg={activeTheme.clock.dialBg}
        rimColor={activeTheme.clock.rimColor}
        tickColor={activeTheme.clock.tickColor}
        rarityStamp={clockRarityStamp}
        botWhisperText={valorSpeech}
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
        onSwitchBot={() => {
          const nextBot = soloBot === 'loki' ? 'valor' : 'loki';
          setSoloBot(nextBot);
          setValorSpeech(pickBotQuip({ bot: nextBot, event: 'match_start' }));
        }}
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

  return (
    <PushBottomDrawer
      open={showCatDrawer}
      onClose={() => setShowCatDrawer(false)}
      drawerHeight={Math.min(460, Math.round(height * 0.72))}
      drawerContent={catDrawerContent}
      drawerFooter={catDrawerFooter}
    >
    <SafeAreaView
      onLayout={keyboardLift.onContainerLayout}
      style={[styles.deskBg, { backgroundColor: activeTheme.wood.deskBg }]}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
        enabled={Platform.OS === 'ios' && useSystemKeyboard && !isDesktopWeb}
      >
      <View
        style={[
          styles.root,
          (isDesktopWeb || (isLandscape && phaseState !== 'playing')) && styles.rootLandscape,
          keyboardLift.paddingBottom > 0 && { paddingBottom: keyboardLift.paddingBottom },
        ]}
      >
        {/* Classroom Tabletop */}
        <View style={styles.boardCard}>
          <UrgencyVignette
            color={intensity.vignetteColor}
            maxOpacity={intensity.vignetteMaxOpacity}
            beatNonce={intensity.beatNonce}
          />
          <CategoryBoardArt
            activeCategory={currentPrompt.category}
            categories={soloMode === 'daily' ? [currentPrompt.category] : selectedCats}
            showStickers={phaseState !== 'playing' && (!isLandscape || isDesktopWeb)}
          />

          <View style={styles.floatingRow}>
            <Pressable
              hitSlop={6}
              accessibilityLabel="Back to Home"
              accessibilityRole="button"
              onPress={() => router.back()}
              style={[styles.floatBtn, soloBot === 'loki' && styles.floatBtnDark]}
            >
              <BackArrowIcon size={16} color={soloBot === 'loki' ? '#f6d57a' : COLORS.ink} />
            </Pressable>
            <View
              style={[
                styles.floatBtn,
                styles.floatPill,
                soloBot === 'loki' && styles.floatBtnDark,
              ]}
            >
              <Text style={[styles.floatBtnText, soloBot === 'loki' && styles.floatBtnTextDark]}>
                {soloMode === 'daily' ? `Daily ${wave}/5` : `Wave ${wave}`} · {totalPoints} pts
              </Text>
            </View>
            {isLandscape && !isDesktopWeb && phaseState === 'playing' && (
              <View style={styles.landscapePromptDock}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  {currentPrompt.visualClue && (
                    <AnimalSilhouetteSvg
                      iconId={currentPrompt.visualClue.iconId}
                      size={16}
                    />
                  )}
                  <Text style={styles.landscapePromptMeta} numberOfLines={1}>
                    {CATEGORY_META[currentPrompt.category].label.toUpperCase()} ·{' '}
                    {waveSpec.isBossWave
                      ? `BOSS ${waveAnswers}/${effectiveMinAnswers} ans · ${wavePoints}/${waveSpec.quotaPoints}`
                      : `${waveAnswers}/${effectiveMinAnswers} ans · ${wavePoints}/${waveSpec.quotaPoints} pts`}
                  </Text>
                </View>
                <Text style={styles.landscapePromptText} numberOfLines={1}>
                  {currentPrompt.text}
                </Text>
                {ghostTargetScore !== null && (
                  <Text
                    style={[
                      styles.landscapeGhostMeta,
                      ghostTargetBeaten && styles.landscapeGhostBeaten,
                    ]}
                    numberOfLines={1}
                  >
                    {ghostTargetBeaten
                      ? `TARGET BEATEN! ${totalPoints}/${ghostTargetScore} PTS`
                      : `BEATING ${ghostChallenger.toUpperCase()}: ${totalPoints}/${ghostTargetScore} PTS`}
                  </Text>
                )}
              </View>
            )}
            <Pressable
              hitSlop={6}
              accessibilityLabel="View VP Progress"
              accessibilityRole="button"
              onPress={() => router.push('/progress')}
              style={[
                styles.floatBtn,
                styles.floatPill,
                soloBot === 'loki' && styles.floatBtnDark,
                { marginLeft: 'auto' },
              ]}
            >
              <TrophyIcon size={14} color={soloBot === 'loki' ? '#f6d57a' : COLORS.ink} />
              <Text style={[styles.floatBtnText, soloBot === 'loki' && styles.floatBtnTextDark]}>
                {olaProgress.currentOla} VP
              </Text>
            </Pressable>
          </View>

          {/* Tactile Stacked Solo Playing Deck (Valor Study Deck vs Loki Siphon Deck) */}
          {(!isLandscape || isDesktopWeb) ? (
            <View style={styles.valorDeskSlot}>
              <BotDeskSidePanel
                bot={soloBot}
                name={BOT_PERSONAS[soloBot].name}
                title={soloBot === 'loki' ? 'Trickster Dealer' : 'Scholar Dealer'}
                speechText={valorSpeech}
                isThinking={phaseState === 'playing' && waveSpec.isBossWave}
                siphonActive={soloBot === 'loki' && phaseState === 'playing' && waveSpec.isBossWave}
                compact={!isDesktopWeb}
                integrated
                soloDeck
                deckMetaLabel={
                  phaseState === 'playing'
                    ? soloMode === 'daily'
                      ? `CARD ${wave}/5`
                      : `WAVE ${wave}`
                    : `${filteredPool.length} CARDS`
                }
                deckRuleLabel={
                  soloMode === 'daily'
                    ? 'DAILY STANDARD'
                    : soloBot === 'loki'
                      ? '-1.5s · 1.25× RARE'
                      : 'FULL CLOCK'
                }
                ultraCompact={isTightVertical}
                topClearance={44}
                paceBadge={
                  ghostEvt
                    ? `Ghost: ${ghostEvt.word} +${ghostEvt.points}`
                    : ghost
                      ? `Best ${ghost.bestScore}p`
                      : 'First Run'
                }
              />
            </View>
          ) : (
            <View style={styles.landscapeBotSlot} pointerEvents="none">
              <BotDeskSidePanel
                bot={soloBot}
                name={BOT_PERSONAS[soloBot].name}
                speechText={valorSpeech}
                isThinking={phaseState === 'playing' && waveSpec.isBossWave}
                siphonActive={soloBot === 'loki' && phaseState === 'playing' && waveSpec.isBossWave}
                landscapeStrip
                soloDeck
                deckMetaLabel={soloMode === 'daily' ? `CARD ${wave}/5` : `WAVE ${wave}`}
                deckRuleLabel={
                  soloMode === 'daily'
                    ? 'DAILY STANDARD'
                    : soloBot === 'loki'
                      ? '-1.5s · 1.25× RARE'
                      : 'FULL CLOCK'
                }
                paceBadge={
                  ghostEvt
                    ? `Ghost: ${ghostEvt.word} +${ghostEvt.points}`
                    : ghost
                      ? `Best ${ghost.bestScore}p`
                      : 'First Run'
                }
              />
            </View>
          )}

          <View
            style={[
              styles.soloStage,
              !isLandscape && !isDesktopWeb && styles.soloStagePortrait,
              isLandscape && !isDesktopWeb && phaseState === 'playing' && styles.soloStageLandscape,
              isTightVertical && { gap: 8, paddingVertical: 4 },
            ]}
          >
            {/* Center Brass Clock — unobstructed sweep */}
            <MechanicalClock
              targetAngleDeg={!isDesktopWeb ? 90 : 180}
              remainingMs={remainingMs}
              totalTurnMs={totalTurnMs}
              graceRemainingMs={graceRemainingMs}
              totalGraceMs={activeRelics.includes('brass_paperweight') ? 4_000 : 2_000}
              phase={clockPhase}
              lossTrigger={lossTrigger}
              isWaiting={phaseState !== 'playing'}
              size={
                isTightVertical
                  ? 94
                  : !isDesktopWeb && !isLandscape
                    ? 114
                    : isLandscape && !isDesktopWeb
                      ? 118
                      : 138
              }
              dialBg={activeTheme.clock.dialBg}
              rimColor={activeTheme.clock.rimColor}
              tickColor={activeTheme.clock.tickColor}
              rarityStamp={clockRarityStamp}
              beatNonce={intensity.beatNonce}
            />

            {/* Your Seat + Living Clover (never clipped behind stickers) */}
            <View style={styles.mySeat}>
              <LivingClover leaves={leaves} size={isTightVertical ? 22 : 26} />
              <RankGlyph
                ola={profile?.ola ?? 1000}
                size={isTightVertical ? 34 : 42}
                isActive={phaseState === 'playing'}
              />
              <Text style={styles.myName} maxFontSizeMultiplier={1.15} numberOfLines={1}>
                {profile?.username ?? 'You'}
              </Text>
            </View>
          </View>

          {/* Dramatic Sayonara Chalk Banner Overlay */}
          {sayonaraBanner && (
            <View style={styles.sayonaraOverlay} pointerEvents="none">
              <Text style={styles.sayonaraBannerTitle}>SAYONARA</Text>
              <Text style={styles.sayonaraBannerSub}>{sayonaraBanner}</Text>
            </View>
          )}

          {/* Floating Notice Pill (never shifts DeskKeyboard!) */}
          {notice && phaseState === 'playing' && (
            <View style={styles.floatingNoticeWrap} pointerEvents="none">
              <View style={styles.noticePill}>
                <Text style={styles.noticeText}>{notice}</Text>
              </View>
            </View>
          )}
        </View>

        {/* Controls Column (bottom split-thumb tray in landscape play; full rail in portrait/ready/desktop) */}
        <View
          style={[
            styles.controlsCol,
            isDesktopWeb
              ? styles.controlsColDesktop
              : isLandscape && phaseState !== 'playing' && styles.controlsColLandscape,
          ]}
        >
          {/* Live Visual VP + Next Milestone Strip (hidden during tight/landscape play to keep board legible) */}
          {!(isLandscape && !isDesktopWeb && phaseState === 'playing') &&
            !(isTightVertical && phaseState === 'playing') && (
          <Pressable
            onPress={() => router.push('/progress')}
            style={styles.liveProgressStrip}
          >
            <View style={styles.progHalf}>
              <Text style={styles.progLabel}>
                {olaProgress.nextRank
                  ? `${olaProgress.pointsToNext} VP to ${olaProgress.nextRank.label}`
                  : 'Max VP Rank'}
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
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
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

              {/* Tactile 2-Card Solo Dealer Deck Selector */}
              <View style={styles.soloDeckPickerRow}>
                <Pressable
                  onPress={() => {
                    hapticSelect();
                    setSoloBot('valor');
                    setValorSpeech(pickBotQuip({ bot: 'valor', event: 'match_start' }));
                  }}
                  style={({ pressed }) => [
                    styles.soloDeckChoice,
                    styles.soloDeckChoiceValor,
                    soloBot === 'valor' && styles.soloDeckChoiceValorActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.soloDeckChoiceHead}>
                    <BotPortraitAvatar bot="valor" size={34} active={soloBot === 'valor'} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.soloDeckNameValor} numberOfLines={1}>
                        Valor Deck
                      </Text>
                      <Text style={styles.soloDeckTagValor} numberOfLines={1}>
                        FULL CLOCK · 1.0×
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.soloDeckDescValor} numberOfLines={1}>
                    Steady mentor, full timer
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    hapticSelect();
                    setSoloBot('loki');
                    setValorSpeech(pickBotQuip({ bot: 'loki', event: 'match_start' }));
                  }}
                  style={({ pressed }) => [
                    styles.soloDeckChoice,
                    styles.soloDeckChoiceLoki,
                    soloBot === 'loki' && styles.soloDeckChoiceLokiActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.soloDeckChoiceHead}>
                    <BotPortraitAvatar bot="loki" size={34} active={soloBot === 'loki'} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.soloDeckNameLoki} numberOfLines={1}>
                        Loki Deck
                      </Text>
                      <Text style={styles.soloDeckTagLoki} numberOfLines={1}>
                        -1.5s · 1.25× RARE
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.soloDeckDescLoki} numberOfLines={1}>
                    Fast clock, +25% Obscure+
                  </Text>
                </Pressable>
              </View>

              {ghostTargetScore !== null && (
                <View style={styles.ghostChallengeBanner}>
                  <Text style={styles.ghostChallengeTag}>GHOST CHALLENGE · {dateKey}</Text>
                  <Text style={styles.ghostChallengeTitle}>
                    Beat {ghostChallenger}&apos;s {ghostTargetScore} pts on the Daily Chalkboard
                  </Text>
                </View>
              )}

              <Text style={styles.sub}>
                Pick categories for Endless waves, hit each rarity quota to bank seconds, clear Boss Waves for extra clover leaves, and race Past You.
              </Text>

              <ScrollView
                style={{ maxHeight: Math.min(132, Math.max(76, Math.floor(height * 0.18))) }}
                contentContainerStyle={styles.catChips}
                showsVerticalScrollIndicator={false}
                nestedScrollEnabled
              >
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
              </ScrollView>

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
              {ghostTargetScore !== null && (
                <View
                  style={[
                    styles.ghostTargetPill,
                    ghostTargetBeaten && styles.ghostTargetPillBeaten,
                  ]}
                >
                  <Text
                    style={[
                      styles.ghostTargetPillText,
                      ghostTargetBeaten && styles.ghostTargetPillTextBeaten,
                    ]}
                  >
                    {ghostTargetBeaten
                      ? `TARGET BEATEN! ${totalPoints} / ${ghostTargetScore} PTS vs ${ghostChallenger.toUpperCase()}`
                      : `BEATING ${ghostChallenger.toUpperCase()}: ${totalPoints} / ${ghostTargetScore} PTS`}
                  </Text>
                </View>
              )}
              {olaSummary && (
                <View style={styles.olaBox}>
                  <Text style={styles.olaBoxText}>
                    {olaSummary.nextOla} VP (
                    {olaSummary.delta >= 0 ? `+${olaSummary.delta}` : olaSummary.delta})
                    {olaSummary.capped ? ' · Solo Cap 1500 VP' : ''}
                  </Text>
                </View>
              )}
              {streakAwardNote && (
                <View style={styles.streakAwardBox}>
                  <Text style={styles.streakAwardText}>{streakAwardNote}</Text>
                </View>
              )}
              {soloMode === 'daily' && (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Pressable onPress={shareDaily} style={[styles.dailyBtn, { flex: 1 }]}>
                    <Text style={styles.dailyBtnText}>
                      {dailyShareFeedback ?? 'Share Stamp Card'}
                    </Text>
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
                        ? `BOSS · NO COMMONS · ${waveAnswers}/${effectiveMinAnswers} ans · ${wavePoints}/${waveSpec.quotaPoints}`
                        : `${waveAnswers}/${effectiveMinAnswers} ans · Quota ${wavePoints}/${waveSpec.quotaPoints} pts`}
                    </Text>
                  </View>
                  <Text style={styles.promptText}>{currentPrompt.text}</Text>
                  {ghostTargetScore !== null && (
                    <View
                      style={[
                        styles.ghostTargetPill,
                        ghostTargetBeaten && styles.ghostTargetPillBeaten,
                      ]}
                    >
                      <Text
                        style={[
                          styles.ghostTargetPillText,
                          ghostTargetBeaten && styles.ghostTargetPillTextBeaten,
                        ]}
                        numberOfLines={1}
                      >
                        {ghostTargetBeaten
                          ? `TARGET BEATEN! ${totalPoints} / ${ghostTargetScore} PTS`
                          : `BEATING ${ghostChallenger.toUpperCase()}: ${totalPoints} / ${ghostTargetScore} PTS`}
                      </Text>
                    </View>
                  )}
                  {currentPrompt.visualClue && <VisualClueBanner clue={currentPrompt.visualClue} />}
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${Math.min(
                            100,
                            Math.min(
                              waveAnswers / Math.max(1, effectiveMinAnswers),
                              wavePoints / Math.max(1, waveSpec.quotaPoints),
                            ) * 100,
                          )}%`,
                        },
                      ]}
                    />
                  </View>
                </View>
              )}

              {activeRelics.length > 0 && (
                <View style={styles.activeRelicRow}>
                  {activeRelics.map((rid) => {
                    const meta = SOLO_DESK_RELICS.find((r) => r.id === rid);
                    if (!meta) return null;
                    return (
                      <View key={rid} style={styles.activeRelicChip}>
                        <Text style={styles.activeRelicChipText}>
                          {meta.name} · {meta.tag}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              )}

              {pendingRelicDraft ? (
                <View style={styles.relicDraftCard}>
                  <Text style={styles.relicDraftTitle}>Boss Wave Cleared — Claim a Desk Relic</Text>
                  <Text style={styles.relicDraftSub}>
                    Clock paused. Pick one relic to carry into Wave {wave + 1}:
                  </Text>
                  <View style={styles.relicDraftList}>
                    {pendingRelicDraft.choices.map((relic) => (
                      <Pressable
                        key={relic.id}
                        onPress={() => handlePickBossRelic(relic)}
                        style={({ pressed }) => [styles.relicOptionBtn, pressed && styles.pressed]}
                      >
                        <View style={styles.relicOptionHead}>
                          <Text style={styles.relicOptionName}>{relic.name}</Text>
                          <View style={styles.relicOptionTagPill}>
                            <Text style={styles.relicOptionTagText}>{relic.tag}</Text>
                          </View>
                        </View>
                        <Text style={styles.relicOptionDesc}>{relic.description}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : (
                <>
                  <View style={styles.actionStripRow}>
                <View style={{ flex: 1 }}>
                  <DrawnHistoryStrip entries={drawnHistory} compact={isLandscape && !isDesktopWeb} />
                </View>
                <Pressable
                  onPress={handleSkipQuestion}
                  style={({ pressed }) => [styles.skipIconBtn, pressed && styles.pressed]}
                  accessibilityLabel="Skip Question"
                >
                  <SkipQuestionIcon size={14} color="#f4e6b4" />
                  <Text style={styles.skipIconText}>Skip</Text>
                </Pressable>
                {leaves === 1 && (
                  <Pressable
                    onPress={handleSayonara}
                    style={({ pressed }) => [styles.sayonaraIconBtn, pressed && styles.pressed]}
                    accessibilityLabel="Sayonara"
                  >
                    <SayonaraIcon size={14} color="#ffe0da" />
                    <Text style={styles.sayonaraIconText}>Bye</Text>
                  </Pressable>
                )}
              </View>

              <DeskKeyboard
                value={draft}
                onChangeText={setDraft}
                onSubmit={() => handleSubmit()}
                useSystemKeyboard={useSystemKeyboard}
                onToggleSystemKeyboard={() => setUseSystemKeyboard((v) => !v)}
                canSubmit
                isValidating={isValidating}
                missShakeTrigger={missShakeTrigger}
                landscapeSplit={isLandscape && !isDesktopWeb}
                desktopWeb={isDesktopWeb}
                suggestions={suggestions}
                onSelectSuggestion={(canonical) => {
                  setDraft(canonical);
                  handleSubmit(canonical);
                }}
              />
              {isDesktopWeb && (
                <View style={styles.desktopShortcutBar}>
                  <Text style={styles.desktopShortcutText} numberOfLines={1}>
                    Enter Draw · Esc Clear · Alt+S Skip
                    {leaves === 1 ? ' · Alt+B Bye' : ''} · / Focus
                  </Text>
                </View>
              )}
                </>
              )}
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
    paddingVertical: 14,
  },
  soloStagePortrait: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingTop: 6,
    paddingBottom: 14,
    paddingHorizontal: 14,
  },
  valorDeskSlot: {
    marginTop: 0,
    marginHorizontal: 0,
    zIndex: 12,
  },
  landscapeBotSlot: {
    position: 'absolute',
    left: 10,
    bottom: 8,
    zIndex: 18,
  },
  floatBtnDark: {
    backgroundColor: 'rgba(25, 29, 34, 0.94)',
    borderColor: 'rgba(213, 163, 66, 0.65)',
  },
  floatBtnTextDark: {
    color: '#f6efe1',
  },
  sayonaraOverlay: {
    position: 'absolute',
    alignSelf: 'center',
    top: '36%',
    left: 20,
    right: 20,
    backgroundColor: COLORS.chalkBg,
    borderWidth: 3,
    borderColor: COLORS.brass,
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 14,
    alignItems: 'center',
    gap: 4,
    zIndex: 45,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  sayonaraBannerTitle: {
    color: '#f6d57a',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 1.6,
  },
  sayonaraBannerSub: {
    color: COLORS.chalkText,
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
  },
  floatingNoticeWrap: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 10,
    alignItems: 'center',
    zIndex: 30,
  },
  controlsColDesktop: {
    width: 392,
    justifyContent: 'space-between',
    gap: 10,
  },
  visualClueChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(244, 230, 180, 0.11)',
    borderWidth: 1.2,
    borderColor: 'rgba(244, 230, 180, 0.36)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  visualClueIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: 'rgba(18, 34, 25, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(213, 163, 66, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  visualClueTag: {
    color: '#f4e6b4',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  visualClueHint: {
    color: COLORS.chalkDim,
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 14,
  },
  actionStripRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  skipIconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.chalkBg,
    borderWidth: 1.5,
    borderColor: COLORS.brass,
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  skipIconText: {
    color: '#f4e6b4',
    fontSize: 11,
    fontWeight: '900',
  },
  sayonaraIconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#7a1f16',
    borderWidth: 1.5,
    borderColor: '#f3a698',
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  sayonaraIconText: {
    color: '#ffe8e3',
    fontSize: 11,
    fontWeight: '900',
  },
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
    flexWrap: 'wrap',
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
  title: { color: COLORS.chalkText, fontSize: 19, fontWeight: '900', flexShrink: 1 },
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
  desktopShortcutBar: {
    backgroundColor: 'rgba(29, 50, 39, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(213, 163, 66, 0.36)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    alignItems: 'center',
  },
  desktopShortcutText: {
    color: '#e6dec9',
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.2,
  },
  ghostChallengeBanner: {
    backgroundColor: 'rgba(213, 163, 66, 0.18)',
    borderWidth: 1.5,
    borderColor: COLORS.brass,
    borderRadius: 11,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 2,
  },
  ghostChallengeTag: {
    color: '#f5d87a',
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 1,
    fontVariant: ['tabular-nums'],
  },
  ghostChallengeTitle: {
    color: COLORS.chalkText,
    fontSize: 12.5,
    fontWeight: '800',
  },
  ghostTargetPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(213, 163, 66, 0.2)',
    borderWidth: 1.5,
    borderColor: COLORS.brass,
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  ghostTargetPillBeaten: {
    backgroundColor: 'rgba(34, 139, 77, 0.28)',
    borderColor: '#4be08a',
  },
  ghostTargetPillText: {
    color: '#f7df94',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.5,
    fontVariant: ['tabular-nums'],
  },
  ghostTargetPillTextBeaten: {
    color: '#bdf7d3',
  },
  landscapeGhostMeta: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#f7df94',
    fontVariant: ['tabular-nums'],
  },
  landscapeGhostBeaten: {
    color: '#7ef0ab',
  },
  soloDeckPickerRow: {
    flexDirection: 'row',
    gap: 8,
  },
  soloDeckChoice: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1.8,
    paddingHorizontal: 9,
    paddingVertical: 8,
    gap: 5,
  },
  soloDeckChoiceValor: {
    backgroundColor: 'rgba(248, 242, 228, 0.92)',
    borderColor: 'rgba(202, 181, 135, 0.55)',
    opacity: 0.78,
  },
  soloDeckChoiceValorActive: {
    backgroundColor: '#fbf6ea',
    borderColor: '#58bc6f',
    opacity: 1,
  },
  soloDeckChoiceLoki: {
    backgroundColor: 'rgba(24, 28, 34, 0.88)',
    borderColor: 'rgba(213, 163, 66, 0.35)',
    opacity: 0.78,
  },
  soloDeckChoiceLokiActive: {
    backgroundColor: '#171b21',
    borderColor: '#f0c65d',
    opacity: 1,
  },
  soloDeckChoiceHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  soloDeckNameValor: {
    color: '#1b3a29',
    fontSize: 13,
    fontWeight: '900',
  },
  soloDeckNameLoki: {
    color: '#f7f1e3',
    fontSize: 13,
    fontWeight: '900',
  },
  soloDeckTagValor: {
    color: '#25633a',
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  soloDeckTagLoki: {
    color: '#f6d57a',
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  soloDeckDescValor: {
    color: '#465c4e',
    fontSize: 10,
    fontWeight: '700',
  },
  soloDeckDescLoki: {
    color: '#cfc3ae',
    fontSize: 10,
    fontWeight: '700',
  },
  streakAwardBox: {
    backgroundColor: 'rgba(53, 138, 74, 0.24)',
    borderWidth: 1.5,
    borderColor: '#58bc6f',
    borderRadius: 10,
    paddingVertical: 7,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  streakAwardText: {
    color: '#c8f7d4',
    fontSize: 12.5,
    fontWeight: '900',
  },
  activeRelicRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  activeRelicChip: {
    backgroundColor: 'rgba(29, 50, 39, 0.92)',
    borderWidth: 1,
    borderColor: COLORS.brass,
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  activeRelicChipText: {
    color: '#f6df98',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  relicDraftCard: {
    backgroundColor: COLORS.chalkBg,
    borderWidth: 2,
    borderColor: COLORS.brass,
    borderRadius: 16,
    padding: 12,
    gap: 8,
  },
  relicDraftTitle: {
    color: '#f7df94',
    fontSize: 14.5,
    fontWeight: '900',
  },
  relicDraftSub: {
    color: COLORS.chalkDim,
    fontSize: 11.5,
    fontWeight: '700',
  },
  relicDraftList: {
    gap: 7,
  },
  relicOptionBtn: {
    backgroundColor: '#fbf6ea',
    borderWidth: 1.8,
    borderColor: COLORS.ink,
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 3,
  },
  relicOptionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  relicOptionName: {
    color: COLORS.ink,
    fontSize: 13.5,
    fontWeight: '900',
  },
  relicOptionTagPill: {
    backgroundColor: '#1f4f35',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  relicOptionTagText: {
    color: '#f8e6b0',
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  relicOptionDesc: {
    color: COLORS.inkSoft,
    fontSize: 11.5,
    fontWeight: '700',
  },
  pressed: { transform: [{ scale: 0.97 }] },
});
