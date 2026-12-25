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
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import Svg, { Circle, Ellipse, Path, Polygon } from 'react-native-svg';
import {
  ALL_QUESTION_PACKS,
  BOT_PERSONAS,
  applyCloverReward,
  CachedLeaderboard,
  LOKI_MIN_VP_MULTIPLIER,
  computeBotTurnTiming,
  planBotAnswer,
  type BotLevel,
  computeGraceDurationMs,
  computeLokiClockShrinkMs,
  computeMultiplayerVpDeltas,
  computeTurnTimerPlan,
  createQuestionLifecycle,
  findCuratedMatch,
  getAutocompleteSuggestions,
  getClockUrgencyPhase,
  getQuestionsForCategories,
  normalizeGuess,
  pickBotQuip,
  pickNextTurnPlayer,
  recordQuestionMiss,
  recordQuestionOutcome,
  resolveMatchWinners,
  scoreAnswer,
  type BotPersonaId,
  type BotQuipEvent,
  type CategoryId,
  type CuratedQuestion,
  type MatchWinners,
  type OlaDeltaResult,
  type PlayerSeat,
  type RarityTier,
  type ReactionId,
  type TurnMode,
  type VisualClue,
} from '@deepcut/shared';
import { BotDeskSidePanel } from '../../src/components/BotRivalArt';
import { CategoryBoardArt } from '../../src/components/CategoryBoardArt';
import {
  ChalkReactionBar,
  ChalkReactionOverlay,
  type ActiveReactionBurst,
} from '../../src/components/ChalkReactions';
import { DeskKeyboard } from '../../src/components/DeskKeyboard';
import { DrawnHistoryStrip, type DrawnWordEntry } from '../../src/components/DrawnHistoryStrip';
import { MechanicalClock, type ClockRarityStamp } from '../../src/components/MechanicalClock';
import { UrgencyVignette } from '../../src/components/UrgencyVignette';
import { PostMatchActions, PostMatchPodium } from '../../src/components/PostMatchPodium';
import { WebCircleDeck } from '../../src/components/WebCircleDeck';
import { PushBottomDrawer } from '../../src/components/PushBottomDrawer';
import { PushTopDrawer } from '../../src/components/PushTopDrawer';
import { QrCodeSvg } from '../../src/components/QrCodeSvg';
import { CrewSeatAvatar } from '../../src/components/RankGlyphAvatar';
import {
  BackArrowIcon,
  ChevronDownIcon,
  ChevronUpIcon,
} from '../../src/components/UiIcons';
import { computeCrewPositions, rotateSeatsForViewer } from '../../src/crew-layout';
import {
  customPackToQuestion,
  getCustomPackById,
  type CustomPromptPack,
} from '../../src/custom-packs';
import { hapticImpact, hapticNotify, hapticSelect } from '../../src/haptics';
import { recordDrawnOnceDiscovery } from '../../src/ledger';
import { DEFAULT_LOCKER, loadLockerSelection, resolveActiveDeskTheme } from '../../src/locker';
import { loadMatchHistory, recordMatchHistory, type MatchOutcomeBadge } from '../../src/match-history';
import { recordProgressEvent } from '../../src/progress-store';
import { freshDeck, markQuestionSeen, recentQuestionIds, seenReady } from '../../src/seen-questions';
import { loadGuestProfile, saveGuestProfile, type GuestProfile } from '../../src/profile';
import {
  getServerWsCandidates,
  syncGlobalOlaStanding,
  validateAnswerOnline,
} from '../../src/server-client';
import {
  DEFAULT_SAYONARA_MESSAGE,
  loadSettings,
  type TypingAssistMode,
} from '../../src/settings';
import { useClockIntensity } from '../../src/clock-intensity';
import { playAcceptChime, playSound, setBgmEnabled, setBgmTrack, setSoundEnabled, startBgm, stopBgm } from '../../src/sound';
import { CATEGORY_META, COLORS } from '../../src/theme';
import { useAdaptiveKeyboardLift, useKeyboardInset } from '../../src/useKeyboardInset';
import {
  focusWebDeskInput,
  isEditableEventTarget,
  matchDeskHotkey,
} from '../../src/web-hotkeys';
import { buildWebUrl, shareOrCopyText } from '../../src/web-share';

const EXTRA_BOT_ROSTER: Array<{ id: string; name: string; ola: number }> = [
  { id: 'bot_valor', name: 'Valor', ola: 1580 },
  { id: 'bot_kofi', name: 'Kofi', ola: 1380 },
  { id: 'bot_nadia', name: 'Nadia', ola: 1620 },
  { id: 'bot_sam', name: 'Sam', ola: 1140 },
  { id: 'bot_bola', name: 'Bola', ola: 2110 },
  { id: 'bot_zara', name: 'Zara', ola: 980 },
  { id: 'bot_dev', name: 'Dev', ola: 1450 },
  { id: 'bot_maya', name: 'Maya', ola: 1710 },
  { id: 'bot_leo', name: 'Leo', ola: 1210 },
];

const LOKI_BOT_SEAT = { id: 'bot_loki', name: 'Loki', ola: 1950 };

function SkipTurnIcon({ size = 15, color = '#f4e6b4' }: { size?: number; color?: string }) {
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

function ClockSiphonBoltIcon({ size = 12, color = '#fff2c2' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M11.5 2L4.5 11H10L8.5 18L15.5 9H10L11.5 2Z"
        fill={color}
        stroke="#240b0a"
        strokeWidth={1.1}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function AnimalSilhouetteSvg({ iconId, size = 28 }: { iconId: string; size?: number }) {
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
          <Path
            d="M6 25c4-7 10-13 18-16-2 6-1 11 4 16H6z"
            fill="#f4e6b4"
          />
          <Path d="M4 28c4-2 8 2 12 0s8 2 16 0" stroke="#9ad6c0" strokeWidth={2} strokeLinecap="round" />
        </Svg>
      );
    case 'reptile_crest':
      return (
        <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
          <Path
            d="M7 23c3-6 8-9 15-8l3-4 2 4 3-2-1 5c-2 4-6 7-13 7H7z"
            fill="#f4e6b4"
          />
          <Circle cx={24} cy={18} r={1.6} fill="#1d3227" />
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

export default function CircleBoardScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    code?: string;
    practice?: string;
    bot?: 'valor' | 'loki';
    mode?: TurnMode;
    cats?: string;
    spectate?: string;
    projector?: string;
    customPackId?: string;
    created?: string;
  }>();
  const { width, height } = useWindowDimensions();
  const keyboardInset = useKeyboardInset({ includeAndroid: true });
  const isDesktopWeb = Platform.OS === 'web' && width >= 900;
  const isLandscape = width > height;
  const isTightVertical = !isLandscape && !isDesktopWeb && (height < 640 || keyboardInset > 80);

  const code = (params.code ?? 'K7M2').toUpperCase();
  const initialBot: BotPersonaId = params.bot === 'loki' ? 'loki' : 'valor';
  const initialMode: TurnMode = params.mode === 'random' ? 'random' : 'sequence';
  const initialCategories = useMemo<CategoryId[]>(() => {
    if (!params.cats) return ['countries', 'sports', 'movies', 'superheroes'];
    const parsed = params.cats.split(',').filter((c): c is CategoryId => c in CATEGORY_META);
    return parsed.length > 0 ? parsed : ['countries', 'korea', 'movies'];
  }, [params.cats]);

  const [mode, setMode] = useState<TurnMode>(initialMode);
  const [categories, setCategories] = useState<CategoryId[]>(initialCategories);
  const [customPack, setCustomPack] = useState<CustomPromptPack | null>(null);
  const [activeBotPersona, setActiveBotPersona] = useState<BotPersonaId>(initialBot);
  const [botDifficulty, setBotDifficulty] = useState<'casual' | 'sharp' | 'grandmaster'>(
    initialBot === 'loki' ? 'grandmaster' : 'sharp',
  );
  const [showQrDrawer, setShowQrDrawer] = useState(false);
  const [wsReconnecting, setWsReconnecting] = useState(false);
  const [wsReconnectAttempt, setWsReconnectAttempt] = useState(0);
  const manualDisconnectRef = useRef(false);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wsCleanupRef = useRef<(() => void) | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [customSayonaraMessage, setCustomSayonaraMessage] = useState(DEFAULT_SAYONARA_MESSAGE);
  const [sayonaraBanner, setSayonaraBanner] = useState<string | null>(null);
  const [botSpeechText, setBotSpeechText] = useState<string>(() =>
    pickBotQuip({ bot: initialBot, event: 'match_start' }),
  );
  const [clockSiphonActive, setClockSiphonActive] = useState(false);
  const [clockSiphonShrinkMs, setClockSiphonShrinkMs] = useState(0);
  const lokiVpMultiplierRef = useRef<number>(1.0);
  const playerTurnStartRef = useRef<number>(0);
  const playerResponseTimesRef = useRef<number[]>([]);
  const playerStreakRef = useRef<number>(0);
  const playerCategoriesRef = useRef<Set<CategoryId>>(new Set());
  const playerTiersRef = useRef<Set<RarityTier>>(new Set());
  const lastPlayerWordRef = useRef<string | null>(null);
  const lastMissedWordRef = useRef<string | null>(null);

  useEffect(() => {
    if (!params.customPackId) {
      setCustomPack(null);
      return;
    }
    void getCustomPackById(params.customPackId).then((pack) => {
      if (pack) {
        setCustomPack(pack);
        setCategories([pack.category]);
      }
    });
  }, [params.customPackId]);

  const filteredPool = useMemo(() => {
    if (customPack) {
      return [customPackToQuestion(customPack)];
    }
    const filtered = getQuestionsForCategories(categories);
    return filtered.length > 0 ? filtered : ALL_QUESTION_PACKS;
  }, [categories, customPack]);

  const [shuffledDeck, setShuffledDeck] = useState<CuratedQuestion[]>(() =>
    freshDeck(filteredPool),
  );
  const [serverPrompt, setServerPrompt] = useState<CuratedQuestion | null>(null);
  const [wsConnected, setWsConnected] = useState(false);

  const initialProjector = params.projector === '1';
  const initialSpectate = params.spectate === '1' || initialProjector;
  const [profile, setProfile] = useState<GuestProfile | null>(null);
  const [isProjectorMode, setIsProjectorMode] = useState(initialProjector);
  const isProjectorModeRef = useRef(initialProjector);
  isProjectorModeRef.current = isProjectorMode;
  const [matchStatus, setMatchStatus] = useState<'waiting' | 'playing' | 'finished'>(
    initialSpectate ? 'playing' : 'waiting',
  );
  const [isSpectator, setIsSpectator] = useState(initialSpectate);
  const [hostId, setHostId] = useState<string | null>(null);
  const [seats, setSeats] = useState<PlayerSeat[]>([]);
  const [activePlayerId, setActivePlayerId] = useState<string>('');
  const [turnNonce, setTurnNonce] = useState<number>(0);
  const [isValidating, setIsValidating] = useState(false);
  const [missShakeTrigger, setMissShakeTrigger] = useState(0);
  const seatsRef = useRef<PlayerSeat[]>([]);
  const activePlayerIdRef = useRef<string>('');
  const turnNonceRef = useRef<number>(0);
  const isValidatingRef = useRef(false);
  seatsRef.current = seats;
  activePlayerIdRef.current = activePlayerId;
  turnNonceRef.current = turnNonce;
  const [promptIdx, setPromptIdx] = useState(0);
  const [lifecycle, setLifecycle] = useState(() =>
    createQuestionLifecycle({
      alivePlayers: 2,
      poolSize: shuffledDeck[0]!.poolSize,
      estimatedAnswerCount: shuffledDeck[0]!.estimatedAnswerCount,
      seed: Date.now(),
    }),
  );

  // Pre-typing draft works anytime — only submission is gated on isYourTurn!
  const [draft, setDraft] = useState('');
  const [retryNotice, setRetryNotice] = useState<string | null>(null);
  const [useSystemKeyboard, setUseSystemKeyboard] = useState(false);
  const keyboardLift = useAdaptiveKeyboardLift(keyboardInset, useSystemKeyboard && !isDesktopWeb);
  const [typingAssist, setTypingAssist] = useState<TypingAssistMode>('rescue_only');
  const [showStandingsDrawer, setShowStandingsDrawer] = useState(false);
  const [topDrawerTab, setTopDrawerTab] = useState<'standings' | 'history'>('standings');
  const [drawnHistory, setDrawnHistory] = useState<DrawnWordEntry[]>([]);
  const [locker, setLocker] = useState(DEFAULT_LOCKER);
  const [reactions, setReactions] = useState<ActiveReactionBurst[]>([]);
  const lastPromptIdRef = useRef<string | null>(null);
  const questionNumberRef = useRef<number>(1);

  // Exact full-circle clock + grace period state (authoritative server wall-clock synced)
  const [totalTurnMs, setTotalTurnMs] = useState(30_000);
  const [remainingMs, setRemainingMs] = useState(30_000);
  const [totalGraceMs, setTotalGraceMs] = useState(2_200);
  const [graceRemainingMs, setGraceRemainingMs] = useState(2_200);
  const [lossTrigger, setLossTrigger] = useState(0);
  const clockOffsetMsRef = useRef(0);
  const serverTurnIdRef = useRef<number | null>(null);
  const localTurnEndsAtRef = useRef<number | null>(null);
  const localGraceEndsAtRef = useRef<number | null>(null);
  const totalGraceMsRef = useRef(2_200);

  const [arenaSize, setArenaSize] = useState({ width: 320, height: 320 });
  const [stampBanner, setStampBanner] = useState<{
    title: string;
    sub: string;
    color: string;
  } | null>(null);
  const [clockRarityStamp, setClockRarityStamp] = useState<ClockRarityStamp | null>(null);
  const rarityStampTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stampBannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (rarityStampTimerRef.current) clearTimeout(rarityStampTimerRef.current);
      if (stampBannerTimerRef.current) clearTimeout(stampBannerTimerRef.current);
      if (retryNoticeTimerRef.current) clearTimeout(retryNoticeTimerRef.current);
    };
  }, []);

  const showTimedRetryNotice = (msg: string | null, durationMs = 2500) => {
    if (retryNoticeTimerRef.current) {
      clearTimeout(retryNoticeTimerRef.current);
      retryNoticeTimerRef.current = null;
    }
    setRetryNotice(msg);
    if (msg) {
      retryNoticeTimerRef.current = setTimeout(() => {
        setRetryNotice(null);
        retryNoticeTimerRef.current = null;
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
  const [inkMarks, setInkMarks] = useState<Array<{ id: string; text: string; color: string }>>([]);
  const [matchWinners, setMatchWinners] = useState<MatchWinners | null>(null);
  const [myOlaDelta, setMyOlaDelta] = useState<OlaDeltaResult | null>(null);
  const myDrawnOnceCountRef = useRef(0);

  const wsRef = useRef<WebSocket | null>(null);
  const usedKeysRef = useRef<Set<string>>(new Set());
  const globalDrawsRef = useRef<Map<string, number>>(new Map());
  const lbRef = useRef<CachedLeaderboard>(new CachedLeaderboard([]));
  const expiredHandledRef = useRef(false);

  const currentPrompt =
    serverPrompt ?? shuffledDeck[promptIdx % Math.max(1, shuffledDeck.length)] ?? ALL_QUESTION_PACKS[0]!;
  // Remember what was played on this device so the next deck avoids it.
  useEffect(() => {
    if (matchStatus === 'playing') markQuestionSeen(currentPrompt.id);
  }, [matchStatus, currentPrompt.id]);
  const isHost = Boolean(profile && hostId === profile.playerId);
  const isYourTurn = Boolean(
    matchStatus === 'playing' && !isSpectator && profile && activePlayerId === profile.playerId,
  );
  // Competitive Multiplayer is ALWAYS Post-Submit Rescue Only (zero spoilers).
  // Practice Desk allows optional Common/Clever hints when enabled in Desk Settings.
  const suggestions = useMemo(
    () =>
      matchStatus === 'playing' &&
      !isSpectator &&
      !wsConnected &&
      typingAssist === 'casual_hints'
        ? getAutocompleteSuggestions(currentPrompt, draft, usedKeysRef.current, 3, 0.59)
        : [],
    [matchStatus, isSpectator, wsConnected, typingAssist, currentPrompt, draft, lifecycle.validAnswers],
  );

  // Load guest profile and seat ONLY the owner initially (waiting lobby — does NOT auto-start!)
  useEffect(() => {
    void loadSettings(AsyncStorage).then((s) => {
      serverHostRef.current = s.serverHost;
      setTypingAssist(s.typingAssist);
      setSoundEnabled(s.soundEnabled);
      setBgmEnabled(s.bgmEnabled);
      setBgmTrack(s.bgmTrack);
      setUseSystemKeyboard(s.defaultSystemKeyboard);
      setCustomSayonaraMessage(s.customSayonaraMessage || DEFAULT_SAYONARA_MESSAGE);
      if (s.bgmEnabled && s.soundEnabled) {
        startBgm(s.bgmTrack);
      }
    });
    void loadLockerSelection(AsyncStorage).then(setLocker);
    void loadGuestProfile(AsyncStorage).then((p) => {
      setProfile(p);

      if (params.spectate === '1' || params.projector === '1') {
        // Spectating / projecting an already-running table
        const runningSeats: PlayerSeat[] = EXTRA_BOT_ROSTER.slice(0, 4).map((b, i) => ({
          playerId: b.id,
          username: b.name,
          mascot: 'owl',
          ola: b.ola,
          vp: b.ola,
          joinedAt: i + 1,
          connected: true,
          readyForNext: true,
          leaves: 3,
          points: 0,
          lastWord: null,
          lastTier: null,
          liveTyping: '',
        }));
        lbRef.current = new CachedLeaderboard(
          runningSeats.map((s) => ({ playerId: s.playerId, joinedAt: s.joinedAt })),
        );
        setSeats(runningSeats);
        setHostId(runningSeats[0]!.playerId);
        setActivePlayerId(runningSeats[0]!.playerId);
        setMatchStatus('playing');
        setIsSpectator(true);
        return;
      }

      const practiceBotSeat = initialBot === 'loki' ? LOKI_BOT_SEAT : EXTRA_BOT_ROSTER[0]!;
      const initialSeats: PlayerSeat[] = [
        {
          playerId: p.playerId,
          username: p.username,
          mascot: p.mascot,
          ola: p.ola,
          vp: p.ola,
          joinedAt: 1,
          connected: true,
          readyForNext: true,
          leaves: 3,
          points: 0,
          lastWord: null,
          lastTier: null,
          liveTyping: '',
        },
        // In practice sandbox, seat Valor or Loki so host can immediately hit Start or add up to 10!
        ...(params.practice === '1'
          ? [
              {
                playerId: practiceBotSeat.id,
                username: practiceBotSeat.name,
                mascot: (initialBot === 'loki' ? 'mask' : 'owl') as PlayerSeat['mascot'],
                ola: practiceBotSeat.ola,
                vp: practiceBotSeat.ola,
                joinedAt: 2,
                connected: true,
                readyForNext: true,
                leaves: 3,
                points: 0,
                lastWord: null,
                lastTier: null,
                liveTyping: '',
              },
            ]
          : []),
      ];

      lbRef.current = new CachedLeaderboard(
        initialSeats.map((s) => ({ playerId: s.playerId, joinedAt: s.joinedAt })),
      );
      setSeats(initialSeats);
      setHostId(p.playerId);
      setActivePlayerId(p.playerId);

      // Connect live WebSocket using configured server host if not in offline practice sandbox
      if (params.practice !== '1') {
        manualDisconnectRef.current = false;
        let attempt = 0;
        let wsCandidates: string[] = [];
        let activeWsIndex = 0;
        let keepaliveTimer: ReturnType<typeof setInterval> | null = null;

        const clearKeepalive = () => {
          if (keepaliveTimer) {
            clearInterval(keepaliveTimer);
            keepaliveTimer = null;
          }
        };

        const openSocket = (wsBaseUrl: string) => {
          if (manualDisconnectRef.current) return;
          clearKeepalive();
          try {
            const socket = new WebSocket(`${wsBaseUrl}/?code=${code}`);
            wsRef.current = socket;
            socket.onopen = () => {
              attempt = 0;
              setWsConnected(true);
              setWsReconnecting(false);
              setWsReconnectAttempt(0);
              socket.send(
                JSON.stringify({
                  type: 'join',
                  playerId: p.playerId,
                  username: p.username,
                  mascot: p.mascot,
                  writeKey: p.writeKey,
                  recent: recentQuestionIds(),
                }),
              );
              clearKeepalive();
              keepaliveTimer = setInterval(() => {
                if (socket.readyState === WebSocket.OPEN) {
                  try {
                    socket.send('ping');
                  } catch {
                    // ignore transient send error
                  }
                }
              }, 24_000);
            };
            socket.onclose = () => {
              clearKeepalive();
              setWsConnected(false);
              // Retry BOTH initial cold-start handshake drops AND mid-session disconnects (up to 6 attempts)
              if (!manualDisconnectRef.current && attempt < 6) {
                attempt += 1;
                setWsReconnecting(true);
                setWsReconnectAttempt(attempt);
                // If primary LAN host failed on first attempt, step over to Edge Cloud candidate
                if (wsCandidates.length > 1 && attempt >= 2) {
                  activeWsIndex = (activeWsIndex + 1) % wsCandidates.length;
                }
                const nextWsUrl = wsCandidates[activeWsIndex] ?? wsBaseUrl;
                const delayMs = Math.min(10_000, 650 * Math.pow(1.85, attempt - 1)) + Math.floor(Math.random() * 180);
                reconnectTimerRef.current = setTimeout(() => {
                  openSocket(nextWsUrl);
                }, delayMs);
              } else {
                setWsReconnecting(false);
              }
            };
            socket.onerror = () => {
              setWsConnected(false);
            };
            socket.onmessage = (evt) => {
              if (evt.data === 'pong') return;
              try {
                const data = JSON.parse(String(evt.data));
                if (data.type === 'room_state' && data.snapshot) {
                  const snap = data.snapshot;
                  const prevActiveId = activePlayerIdRef.current;
                  setSeats(snap.seats);
                  // Bonus-time badges read the local leaderboard, so mirror the server's.
                  lbRef.current = new CachedLeaderboard(snap.standings);
                  for (const e of snap.standings) lbRef.current.addPoints(e.playerId, e.points);
                  for (const seat of snap.seats) if (seat.leaves <= 0) lbRef.current.retire(seat.playerId);
                  setHostId(snap.hostId);
                  setMatchStatus(snap.status);
                  if (Array.isArray(snap.config?.categories) && snap.config.categories.length > 0) {
                    setCategories(snap.config.categories);
                  }
                  if (snap.config?.mode === 'sequence' || snap.config?.mode === 'random') {
                    setMode(snap.config.mode);
                  }
                  if (snap.activePlayerId) {
                    activePlayerIdRef.current = snap.activePlayerId;
                    setActivePlayerId(snap.activePlayerId);
                  }

                  const now = Date.now();
                  if (snap.turnDurationMs) setTotalTurnMs(snap.turnDurationMs);
                  if (snap.graceDurationMs) {
                    totalGraceMsRef.current = snap.graceDurationMs;
                    setTotalGraceMs(snap.graceDurationMs);
                  }

                  if (
                    snap.status === 'playing' &&
                    typeof snap.turnEndsAt === 'number' &&
                    typeof snap.graceEndsAt === 'number'
                  ) {
                    if (typeof snap.serverNow === 'number') {
                      const sample = snap.serverNow - now;
                      if (
                        serverTurnIdRef.current === null ||
                        Math.abs(sample - clockOffsetMsRef.current) > 1500
                      ) {
                        clockOffsetMsRef.current = sample;
                      } else {
                        clockOffsetMsRef.current = Math.round(
                          clockOffsetMsRef.current * 0.7 + sample * 0.3,
                        );
                      }
                    }
                    serverTurnIdRef.current = typeof snap.turnId === 'number' ? snap.turnId : null;
                    const localTurnEnd = snap.turnEndsAt - clockOffsetMsRef.current;
                    const localGraceEnd = snap.graceEndsAt - clockOffsetMsRef.current;
                    localTurnEndsAtRef.current = localTurnEnd;
                    localGraceEndsAtRef.current = localGraceEnd;
                    const rem = Math.max(0, localTurnEnd - now);
                    const gBase = snap.graceDurationMs ?? totalGraceMsRef.current;
                    const graceRem = rem > 0 ? gBase : Math.max(0, localGraceEnd - now);
                    setRemainingMs(rem);
                    setGraceRemainingMs(graceRem);
                  } else if (snap.status !== 'playing') {
                    serverTurnIdRef.current = null;
                    localTurnEndsAtRef.current = null;
                    localGraceEndsAtRef.current = null;
                  } else if (snap.activePlayerId && snap.activePlayerId !== prevActiveId) {
                    // Backward-compatible fallback for snapshots without server deadlines
                    const dur = snap.turnDurationMs ?? totalTurnMs;
                    const gDur = snap.graceDurationMs ?? totalGraceMsRef.current;
                    localTurnEndsAtRef.current = now + dur;
                    localGraceEndsAtRef.current = now + dur + gDur;
                    setRemainingMs(dur);
                    setGraceRemainingMs(gDur);
                  }

                  if (snap.currentQuestion?.id) {
                    if (lastPromptIdRef.current && lastPromptIdRef.current !== snap.currentQuestion.id) {
                      usedKeysRef.current.clear();
                      setDrawnHistory([]);
                    }
                    lastPromptIdRef.current = snap.currentQuestion.id;
                    const matchedPack = ALL_QUESTION_PACKS.find(
                      (q) => q.id === snap.currentQuestion.id,
                    );
                    if (matchedPack) setServerPrompt(matchedPack);
                    setLifecycle((prev) => ({
                      ...prev,
                      poolSize: snap.currentQuestion.poolSize ?? prev.poolSize,
                      maxAnswers: snap.currentQuestion.maxAnswers ?? prev.maxAnswers,
                      validAnswers: snap.currentQuestion.validAnswers ?? prev.validAnswers,
                      failures: snap.currentQuestion.failures ?? prev.failures,
                      extensionsUsed: snap.currentQuestion.extensionsUsed ?? prev.extensionsUsed,
                      isStruggling: snap.currentQuestion.isStruggling ?? prev.isStruggling,
                    }));
                  }
                  if (Array.isArray(snap.inkMarks)) {
                    setInkMarks(
                      snap.inkMarks.slice(-4).map((m: { id: string; word: string; tier: 'phantom' | 'drawn_once' }) => ({
                        id: m.id,
                        text: `${m.tier === 'drawn_once' ? 'Drawn Once' : 'Phantom'} · ${m.word}`,
                        color: COLORS.rarity[m.tier] ?? COLORS.rarity.phantom,
                      })),
                    );
                  }
                  if (snap.status === 'finished' && snap.winners) {
                    setMatchWinners(snap.winners);
                  }
                  const amSpectating =
                    isProjectorModeRef.current ||
                    (snap.status === 'playing' &&
                      !snap.seats.some((s: PlayerSeat) => s.playerId === p.playerId));
                  setIsSpectator(amSpectating);
                } else if (data.type === 'typing_update') {
                  setSeats((prev) =>
                    prev.map((s) =>
                      s.playerId === data.playerId ? { ...s, liveTyping: data.text } : s,
                    ),
                  );
                } else if (data.type === 'reaction_burst' && data.reactionId) {
                  spawnReactionBurst(
                    String(data.username ?? 'Player'),
                    data.reactionId as ReactionId,
                  );
                } else if (data.type === 'answer_result') {
                  if (!data.valid && data.playerId === p.playerId) {
                    hapticNotify(Haptics.NotificationFeedbackType.Warning);
                    playSound('wrong');
                    setDraft('');
                    showTimedRetryNotice(
                      data.reason === 'unavailable'
                        ? 'Couldn’t check that one. No leaf at risk this turn; try another.'
                        : data.reason === 'duplicate'
                        ? `"${data.word}" already drawn. Try another.`
                        : data.suggestion
                          ? `Did you mean "${data.suggestion}"? Type it in full.`
                          : `"${data.word}" did not match. Keep trying.`,
                    );
                  } else if (data.valid) {
                    usedKeysRef.current.add(normalizeGuess(String(data.word ?? '')));
                    playSound(data.leavesInkMark ? 'rareStamp' : 'accept');
                    const tier = (data.tier as RarityTier) ?? 'common';
                    const pts = Number(data.points ?? 1);
                    const wordStr = String(data.word ?? '');
                    setDrawnHistory((prev) => [
                      ...prev,
                      {
                        id: `${normalizeGuess(wordStr)}-${Date.now()}`,
                        word: wordStr,
                        tier,
                        points: pts,
                        playerName: String(data.username ?? data.playerId ?? 'Player'),
                      },
                    ]);
                    if (data.playerId === p.playerId) {
                      setDraft('');
                      showTimedRetryNotice(null);
                    }
                    if (tier !== 'common') {
                      if (data.leavesInkMark) {
                        hapticNotify(Haptics.NotificationFeedbackType.Success);
                      }
                      triggerClockRarityStamp(
                        tier,
                        wordStr,
                        pts,
                        tier === 'drawn_once' && data.firstDrawnBy
                          ? `First by ${String(data.firstDrawnBy)}`
                          : undefined,
                      );
                    }
                  }
                } else if (data.type === 'error') {
                  showTimedRetryNotice(String(data.message));
                } else if (data.type === 'rating_update') {
                  const mine = (data.deltas as OlaDeltaResult[]).find((d) => d.playerId === p.playerId);
                  if (mine) {
                    setMyOlaDelta(mine);
                    void loadGuestProfile(AsyncStorage).then((latest) =>
                      saveGuestProfile(AsyncStorage, { ...latest, ola: mine.nextOla }),
                    );
                  }
                } else if (data.type === 'turn_timeout') {
                  playSound('bell');
                  setLossTrigger((n) => n + 1);
                  showStamp('TIME UP', 'Both hands locked on seat', COLORS.rarity.drawn_once);
                }
              } catch {
                // ignore malformed payload
              }
            };
          } catch {
            // Stay in local waiting room
          }
        };

        void Promise.all([loadSettings(AsyncStorage), seenReady]).then(([appSettings]) => {
          wsCandidates = getServerWsCandidates(appSettings.serverHost);
          activeWsIndex = 0;
          openSocket(wsCandidates[0]!);
        });

        const wakeReconnect = () => {
          if (manualDisconnectRef.current || wsCandidates.length === 0) return;
          const curState = wsRef.current?.readyState;
          if (curState !== WebSocket.OPEN && curState !== WebSocket.CONNECTING) {
            if (reconnectTimerRef.current) {
              clearTimeout(reconnectTimerRef.current);
              reconnectTimerRef.current = null;
            }
            attempt = 0;
            openSocket(wsCandidates[activeWsIndex] ?? wsCandidates[0]!);
          }
        };

        const appSub = AppState.addEventListener('change', (nextState) => {
          if (nextState === 'active') wakeReconnect();
        });
        if (Platform.OS === 'web' && typeof window !== 'undefined') {
          window.addEventListener('online', wakeReconnect);
        }

        const prevCleanup = () => {
          appSub.remove();
          if (Platform.OS === 'web' && typeof window !== 'undefined') {
            window.removeEventListener('online', wakeReconnect);
          }
          clearKeepalive();
        };
        wsCleanupRef.current = prevCleanup;
      }
    });

    return () => {
      manualDisconnectRef.current = true;
      wsCleanupRef.current?.();
      wsCleanupRef.current = null;
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      wsRef.current?.close();
    };
  }, [code, params.practice, params.spectate, params.projector]);

  // Add another seat while waiting in lobby (lets host test 2 up to 10 players!)
  const handleAddSeat = () => {
    if (matchStatus !== 'waiting' || seats.length >= 10) return;
    // In a live room the server seats and plays the bot, so friends stay connected.
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      hapticSelect();
      const level: BotLevel =
        botDifficulty === 'casual' ? 'rookie' : botDifficulty === 'grandmaster' ? 'loki' : 'valor';
      wsRef.current.send(JSON.stringify({ type: 'add_bot', level }));
      return;
    }
    const nextBot = EXTRA_BOT_ROSTER.find((b) => !seats.some((s) => s.playerId === b.id));
    if (!nextBot) return;
    hapticSelect();
    const newSeat: PlayerSeat = {
      playerId: nextBot.id,
      username: nextBot.name,
      mascot: 'owl',
      ola: nextBot.ola,
      joinedAt: seats.length + 1,
      connected: true,
      readyForNext: true,
      leaves: 3,
      points: 0,
      lastWord: null,
      lastTier: null,
      liveTyping: '',
    };
    lbRef.current.addPlayer(newSeat.playerId, newSeat.joinedAt);
    setSeats((prev) => [...prev, newSeat]);
  };

  // Host Lobby Controls: kick/remove non-host seat, swap categories, toggle mode
  const handleKickSeat = (targetPlayerId: string) => {
    if (!isHost || matchStatus !== 'waiting' || targetPlayerId === hostId) return;
    hapticSelect();
    if (wsConnected && wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'kick_player', targetPlayerId }));
      return;
    }
    setSeats((prev) => {
      const next = prev.filter((s) => s.playerId !== targetPlayerId);
      lbRef.current = new CachedLeaderboard(
        next.map((s) => ({ playerId: s.playerId, joinedAt: s.joinedAt })),
      );
      return next;
    });
  };

  const handleToggleLobbyCategory = (cat: CategoryId) => {
    if (!isHost || matchStatus !== 'waiting') return;
    hapticSelect();
    setCategories((prev) => {
      const next = prev.includes(cat)
        ? prev.length > 1
          ? prev.filter((c) => c !== cat)
          : prev
        : [...prev, cat];
      if (wsConnected && wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'update_config', config: { categories: next } }));
      }
      return next;
    });
  };

  const handleToggleLobbyMode = () => {
    if (!isHost || matchStatus !== 'waiting') return;
    hapticSelect();
    setMode((prev) => {
      const next: TurnMode = prev === 'sequence' ? 'random' : 'sequence';
      if (wsConnected && wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'update_config', config: { mode: next } }));
      }
      return next;
    });
  };

  const handleSwitchPracticeBot = (nextBot: BotPersonaId) => {
    if (!isHost || matchStatus !== 'waiting' || wsConnected) return;
    hapticSelect();
    setActiveBotPersona(nextBot);
    setBotDifficulty(nextBot === 'loki' ? 'grandmaster' : 'sharp');
    setBotSpeechText(pickBotQuip({ bot: nextBot, event: 'match_start' }));
    const replacement = nextBot === 'loki' ? LOKI_BOT_SEAT : EXTRA_BOT_ROSTER[0]!;
    setSeats((prev) => {
      const hasPrimary = prev.some((s) => s.playerId === 'bot_valor' || s.playerId === 'bot_loki');
      const updated = hasPrimary
        ? prev.map((s) =>
            s.playerId === 'bot_valor' || s.playerId === 'bot_loki'
              ? {
                  ...s,
                  playerId: replacement.id,
                  username: replacement.name,
                  mascot: (nextBot === 'loki' ? 'mask' : 'owl') as PlayerSeat['mascot'],
                  ola: replacement.ola,
                  vp: replacement.ola,
                }
              : s,
          )
        : [
            ...prev,
            {
              playerId: replacement.id,
              username: replacement.name,
              mascot: (nextBot === 'loki' ? 'mask' : 'owl') as PlayerSeat['mascot'],
              ola: replacement.ola,
              vp: replacement.ola,
              joinedAt: prev.length + 1,
              connected: true,
              readyForNext: true,
              leaves: 3,
              points: 0,
              lastWord: null,
              lastTier: null,
              liveTyping: '',
            },
          ];
      lbRef.current = new CachedLeaderboard(
        updated.map((s) => ({ playerId: s.playerId, joinedAt: s.joinedAt })),
      );
      return updated;
    });
  };

  const updateBotQuip = (
    event: BotQuipEvent,
    opts?: {
      bot?: BotPersonaId;
      playerLastWord?: string | null;
      playerMissedWord?: string | null;
      playerLeading?: boolean;
    },
  ) => {
    const botId = opts?.bot ?? (seats.some((s) => s.playerId === 'bot_loki') ? 'loki' : activeBotPersona);
    setBotSpeechText(
      pickBotQuip({
        bot: botId,
        event,
        playerLastWord: opts?.playerLastWord ?? lastPlayerWordRef.current,
        playerMissedWord: opts?.playerMissedWord ?? lastMissedWordRef.current,
        playerLeading: opts?.playerLeading,
      }),
    );
  };

  // Host starts the match (strictly requires >1 player!)
  const handleHostStart = () => {
    if (!isHost || seats.length < 2) {
      hapticNotify(Haptics.NotificationFeedbackType.Warning);
      return;
    }
    hapticImpact(Haptics.ImpactFeedbackStyle.Heavy);

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      usedKeysRef.current.clear();
      wsRef.current.send(JSON.stringify({ type: 'start_game' }));
      return;
    }

    offlineSpareUsedRef.current = false;
    const nextDeck = freshDeck(filteredPool, currentPrompt?.id);
    setShuffledDeck(nextDeck);
    setPromptIdx(0);
    usedKeysRef.current.clear();
    setDrawnHistory([]);
    playerResponseTimesRef.current = [];
    playerStreakRef.current = 0;
    playerCategoriesRef.current.clear();
    playerTiersRef.current.clear();
    lastPlayerWordRef.current = null;
    lastMissedWordRef.current = null;
    lokiVpMultiplierRef.current = seats.some((s) => s.playerId === 'bot_loki')
      ? LOKI_MIN_VP_MULTIPLIER
      : 1.0;
    setClockSiphonActive(false);
    setClockSiphonShrinkMs(0);
    setSayonaraBanner(null);

    const isLoki = seats.some((s) => s.playerId === 'bot_loki');
    setBotSpeechText(pickBotQuip({ bot: isLoki ? 'loki' : 'valor', event: 'match_start' }));

    const firstPrompt = nextDeck[0] ?? currentPrompt;

    const freshLifecycle = createQuestionLifecycle({
      alivePlayers: seats.length,
      poolSize: firstPrompt.poolSize,
      estimatedAnswerCount: firstPrompt.estimatedAnswerCount,
      questionNumber: 1,
      seed: Date.now(),
    });
    questionNumberRef.current = 1;
    setLifecycle(freshLifecycle);

    const firstId = seats[0]!.playerId;
    activePlayerIdRef.current = firstId;
    setActivePlayerId(firstId);
    setTurnNonce((n) => n + 1);
    armTurnClock(firstId, firstPrompt.poolSize, 0, seats, freshLifecycle.maxAnswers);
    setMatchStatus('playing');
  };

  const armTurnClock = (
    playerId: string,
    poolSize: 'tight' | 'medium' | 'open',
    validAnswersSoFar: number,
    currentSeats: PlayerSeat[],
    maxAnswersOverride?: number,
  ) => {
    const alivePlayers = Math.max(2, currentSeats.filter((s) => s.leaves > 0).length);
    for (const s of seatsRef.current) if (s.leaves <= 0) lbRef.current.retire(s.playerId);
    const hasTop40Bonus = lbRef.current.hasBonusTime(playerId);
    const targetSeat = currentSeats.find((s) => s.playerId === playerId);

    const plan = computeTurnTimerPlan({
      poolSize,
      validAnswersSoFar,
      maxAnswers: maxAnswersOverride ?? lifecycle.maxAnswers,
      alivePlayers,
      hasTop40Bonus,
    });
    const graceMs = computeGraceDurationMs({
      leaves: targetSeat?.leaves ?? 1,
      hasTop40Bonus,
    });

    let effectiveTurnMs = plan.turnDurationMs;
    const lokiSeat = currentSeats.find((s) => s.playerId === 'bot_loki' && s.leaves > 0);
    if (!wsConnected && profile && playerId === profile.playerId) {
      playerTurnStartRef.current = Date.now();
      if (lokiSeat) {
        const times = playerResponseTimesRef.current;
        const playerAvgResponseMs =
          times.length > 0 ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : 0;
        const catDiversity = Math.min(1, playerCategoriesRef.current.size / 3);
        const tierDiversity = Math.min(1, playerTiersRef.current.size / 3);
        const adaptabilityScore = Number((catDiversity * 0.45 + tierDiversity * 0.55).toFixed(2));
        const mySeat = currentSeats.find((s) => s.playerId === profile.playerId);
        const siphon = computeLokiClockShrinkMs({
          baseTurnMs: plan.turnDurationMs,
          playerAvgResponseMs,
          playerRarityPts: mySeat?.points ?? 0,
          lokiRarityPts: lokiSeat.points,
          playerStreak: playerStreakRef.current,
          adaptabilityScore,
        });
        effectiveTurnMs = siphon.effectiveTurnMs;
        setClockSiphonActive(siphon.active);
        setClockSiphonShrinkMs(siphon.shrinkMs);
        lokiVpMultiplierRef.current = Math.max(
          lokiVpMultiplierRef.current,
          siphon.vpBonusMultiplier,
        );
        if (siphon.active) {
          playSound('clockSiphon');
          hapticImpact(Haptics.ImpactFeedbackStyle.Heavy);
          updateBotQuip('clock_shrink', {
            bot: 'loki',
            playerLeading: (mySeat?.points ?? 0) >= lokiSeat.points,
          });
        }
      } else {
        setClockSiphonActive(false);
        setClockSiphonShrinkMs(0);
      }
    } else {
      setClockSiphonActive(false);
      setClockSiphonShrinkMs(0);
    }

    const now = Date.now();
    expiredHandledRef.current = false;
    totalGraceMsRef.current = graceMs;
    localTurnEndsAtRef.current = now + effectiveTurnMs;
    localGraceEndsAtRef.current = now + effectiveTurnMs + graceMs;
    setTotalTurnMs(effectiveTurnMs);
    setRemainingMs(effectiveTurnMs);
    setTotalGraceMs(graceMs);
    setGraceRemainingMs(graceMs);
  };

  // When it becomes YOUR turn, ignite with haptic & push any pre-typed draft live to your slip!
  useEffect(() => {
    if (!isYourTurn || !profile) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (draft.length > 0) {
      setSeats((prev) =>
        prev.map((s) => (s.playerId === profile.playerId ? { ...s, liveTyping: draft } : s)),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isYourTurn]);

  // Smooth wall-clock synced 100ms ticker for full-circle short hand + grace period countdown
  useEffect(() => {
    if (matchStatus !== 'playing') return;
    const syncTick = () => {
      if (isValidatingRef.current) return;
      const turnEnd = localTurnEndsAtRef.current;
      const graceEnd = localGraceEndsAtRef.current;
      if (turnEnd !== null && graceEnd !== null) {
        const now = Date.now();
        const rem = Math.max(0, turnEnd - now);
        const graceRem = rem > 0 ? totalGraceMsRef.current : Math.max(0, graceEnd - now);
        setRemainingMs(rem);
        setGraceRemainingMs(graceRem);
        return;
      }
      setRemainingMs((prev) => {
        if (prev > 100) return prev - 100;
        if (prev > 0) return 0;
        setGraceRemainingMs((g) => (g > 100 ? g - 100 : 0));
        return 0;
      });
    };
    const interval = setInterval(syncTick, 100);
    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        syncTick();
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'sync_clock' }));
        }
      }
    });
    return () => {
      clearInterval(interval);
      appStateSub.remove();
    };
  }, [matchStatus]);

  const clockPhase = getClockUrgencyPhase(remainingMs, totalTurnMs, graceRemainingMs);

  const intensity = useClockIntensity({
    active: matchStatus === 'playing',
    isMyTurn: isYourTurn,
    remainingMs,
    totalTurnMs,
    graceRemainingMs,
    isPaused: isValidating,
  });

  // ONLY when grace fully expires -> wild dual-hand spin & lose clover leaf! (local mode only; server handles live WS timeouts)
  useEffect(() => {
    if (wsConnected || matchStatus !== 'playing' || clockPhase !== 'expired' || expiredHandledRef.current) {
      return;
    }
    expiredHandledRef.current = true;
    playSound('bell');
    setLossTrigger((n) => n + 1);
    if (profile && activePlayerId === profile.playerId) {
      playerStreakRef.current = 0;
      updateBotQuip('player_timeout');
    }

    const expiredPlayerId = activePlayerIdRef.current || activePlayerId;
    const spared = uncheckedTurnRef.current === turnNonceRef.current;
    const updatedSeats = seatsRef.current.map((s) =>
      s.playerId === expiredPlayerId && !spared
        ? {
            ...s,
            leaves: Math.max(0, s.leaves - 1),
            liveTyping: '',
            lastWord: s.leaves <= 1 ? 'Out · 0s' : 'Time up',
          }
        : s,
    );
    seatsRef.current = updatedSeats;
    setSeats(updatedSeats);
    showStamp('TIME UP', 'Both hands locked on seat', COLORS.rarity.drawn_once);

    const timer = setTimeout(() => {
      const nextLifecycle = recordQuestionOutcome(lifecycle, 'fail');
      if (nextLifecycle.expired && updatedSeats.filter((s) => s.leaves > 0).length > 1) {
        usedKeysRef.current.clear();
        setDrawnHistory([]);
        const nextCursor = promptIdx + 1;
        let nextP = shuffledDeck[nextCursor];
        if (!nextP) {
          const reshuffled = freshDeck(filteredPool, currentPrompt?.id);
          setShuffledDeck(reshuffled);
          setPromptIdx(0);
          nextP = reshuffled[0]!;
        } else {
          setPromptIdx(nextCursor);
        }
        questionNumberRef.current += 1;
        const fresh = createQuestionLifecycle({
          alivePlayers: Math.max(2, updatedSeats.filter((s) => s.leaves > 0).length),
          poolSize: nextP.poolSize,
          estimatedAnswerCount: nextP.estimatedAnswerCount,
          questionNumber: questionNumberRef.current,
          seed: Date.now(),
        });
        setLifecycle(fresh);
        advanceTurn(fresh, withStreakClovers(updatedSeats));
      } else {
        setLifecycle(nextLifecycle);
        advanceTurn(nextLifecycle, updatedSeats);
      }
    }, 1250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clockPhase, matchStatus]);

  const spawnReactionBurst = (username: string, reactionId: ReactionId) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const offsetX = Math.floor(Math.random() * 88);
    setReactions((prev) => [...prev.slice(-4), { id, username, reactionId, offsetX }]);
    setTimeout(() => {
      setReactions((prev) => prev.filter((r) => r.id !== id));
    }, 1450);
  };

  const handleSendReaction = (reactionId: ReactionId) => {
    hapticSelect();
    playSound('reaction');
    if (wsConnected && wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'reaction', reactionId }));
      return;
    }
    spawnReactionBurst(profile?.username ?? 'You', reactionId);
  };

  const showStamp = (title: string, sub: string, color: string) => {
    if (stampBannerTimerRef.current) {
      clearTimeout(stampBannerTimerRef.current);
      stampBannerTimerRef.current = null;
    }
    setStampBanner({ title, sub, color });
    stampBannerTimerRef.current = setTimeout(() => {
      setStampBanner(null);
      stampBannerTimerRef.current = null;
    }, 1600);
  };

  const finalizeMatchAndUpdateOla = (finalSeats: PlayerSeat[]) => {
    const winners = resolveMatchWinners(
      finalSeats.map((s) => ({ playerId: s.playerId, leaves: s.leaves, points: s.points })),
    );
    setMatchWinners(winners);
    setClockSiphonActive(false);

    const byRarity = [...finalSeats].sort((a, b) => b.points - a.points);
    const bySurvival = [...finalSeats].sort((a, b) => b.leaves - a.leaves || b.points - a.points);

    const lokiSeated = finalSeats.some((s) => s.playerId === 'bot_loki');
    const playerWon = Boolean(
      profile &&
        (winners.survivorWinnerId === profile.playerId ||
          winners.rarityWinnerId === profile.playerId),
    );
    const lokiBonusMult =
      lokiSeated && playerWon
        ? Math.max(LOKI_MIN_VP_MULTIPLIER, lokiVpMultiplierRef.current)
        : 1;

    if (!wsConnected && finalSeats.some((s) => s.playerId === 'bot_loki' || s.playerId === 'bot_valor')) {
      updateBotQuip(playerWon ? 'player_win' : 'bot_win', {
        bot: lokiSeated ? 'loki' : 'valor',
      });
    }

    // Live rooms are rated by the server (rating_update).
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    void loadMatchHistory(AsyncStorage).then((past) => {
      const deltas = computeMultiplayerVpDeltas(
        finalSeats.map((s) => ({
          playerId: s.playerId,
          currentVp: s.vp ?? s.ola ?? 1200,
          currentOla: s.ola ?? 1200,
          matchesPlayed: past.length,
          rarityRank: byRarity.findIndex((x) => x.playerId === s.playerId) + 1,
          survivalRank: bySurvival.findIndex((x) => x.playerId === s.playerId) + 1,
          drawnOnceCount: s.playerId === profile?.playerId ? myDrawnOnceCountRef.current : 0,
          rivalMultiplier: s.playerId === profile?.playerId ? lokiBonusMult : 1,
        })),
      );

      if (profile) {
        const mine = deltas.find((d) => d.playerId === profile.playerId) ?? null;
        const mySeat = finalSeats.find((s) => s.playerId === profile.playerId);
        setMyOlaDelta(mine);
        const nextOla = mine?.nextOla ?? profile.ola;
        if (mine) {
          void saveGuestProfile(AsyncStorage, { ...profile, ola: nextOla });
        }
        const wonSurv = winners.survivorWinnerId === profile.playerId;
        const wonRar = winners.rarityWinnerId === profile.playerId;
        const outcome: MatchOutcomeBadge =
          wonSurv && wonRar
            ? 'double_crown'
            : wonRar
              ? 'rarity_crown'
              : wonSurv
                ? 'last_clover'
                : 'completed';
        void recordMatchHistory(AsyncStorage, {
          mode: 'circle',
          categories,
          points: mySeat?.points ?? 0,
          olaDelta: mine?.delta ?? 0,
          outcome,
          topWord: mySeat?.lastWord ?? undefined,
        }).then((hist) => {
          void loadSettings(AsyncStorage).then((s) => {
            void syncGlobalOlaStanding(
              {
                playerId: profile.playerId,
                username: profile.username,
                ola: nextOla,
                matchesPlayed: hist.length,
                doubleCrowns: hist.filter((h) => h.outcome === 'double_crown').length,
                drawnOnceTotal: myDrawnOnceCountRef.current,
                writeKey: profile.writeKey,
              },
              s.serverHost,
            );
          });
        });
      }
      setMatchStatus('finished');
    });
  };

  const handleNextRound = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    usedKeysRef.current.clear();
    myDrawnOnceCountRef.current = 0;
    setDrawnHistory([]);
    setInkMarks([]);
    setMatchWinners(null);
    setMyOlaDelta(null);
    setDraft('');
    showTimedRetryNotice(null);
    setClockRarityStamp(null);
    const resetSeats = seats.map((s) => ({
      ...s,
      leaves: 3,
      points: 0,
      lastWord: null,
      lastTier: null,
      liveTyping: '',
    }));
    lbRef.current = new CachedLeaderboard(
      resetSeats.map((s) => ({ playerId: s.playerId, joinedAt: s.joinedAt })),
    );
    setSeats(resetSeats);
    setShuffledDeck(freshDeck(filteredPool, currentPrompt?.id));
    setPromptIdx(0);
    setMatchStatus('waiting');
  };

  /** A question just expired: players who stayed on top long enough grow a leaf. */
  const withStreakClovers = (list: PlayerSeat[]) => {
    for (const s of list) if (s.leaves <= 0) lbRef.current.retire(s.playerId);
    const rewarded = new Set(lbRef.current.completeQuestionAndCheckStreaks());
    const next = list.map((s) => (rewarded.has(s.playerId) ? { ...s, leaves: applyCloverReward(s.leaves) } : s));
    seatsRef.current = next;
    setSeats(next);
    return next;
  };

  const advanceTurn = (activeLifecycle = lifecycle, seatsOverride?: PlayerSeat[]) => {
    const currentSeats = seatsOverride ?? seatsRef.current;
    const alive = currentSeats.filter((s) => s.leaves > 0);
    if (alive.length <= 1) {
      finalizeMatchAndUpdateOla(currentSeats);
      return;
    }

    const currentActiveId = activePlayerIdRef.current || activePlayerId;
    const nextId =
      pickNextTurnPlayer({
        mode,
        seats: currentSeats.map((s) => ({ playerId: s.playerId, alive: s.leaves > 0 })),
        currentPlayerId: currentActiveId,
      }) ?? alive[0]!.playerId;

    activePlayerIdRef.current = nextId;
    turnNonceRef.current += 1;
    setActivePlayerId(nextId);
    setTurnNonce(turnNonceRef.current);
    armTurnClock(
      nextId,
      activeLifecycle.poolSize,
      activeLifecycle.validAnswers,
      currentSeats,
      activeLifecycle.maxAnswers,
    );
  };

  // Bot turn simulation (Loki = razor-sharp & fast; Valor = steady scholar!)
  useEffect(() => {
    if (wsConnected || matchStatus !== 'playing' || !activePlayerId.startsWith('bot_')) return;

    const turnBotId = activePlayerId;
    const isLokiTurn = turnBotId === 'bot_loki';
    const isValorTurn = turnBotId === 'bot_valor';
    if (isLokiTurn || isValorTurn) {
      updateBotQuip('bot_turn', { bot: isLokiTurn ? 'loki' : 'valor' });
    }

    const level: BotLevel = isLokiTurn
      ? 'loki'
      : isValorTurn || botDifficulty === 'sharp'
        ? 'valor'
        : botDifficulty === 'casual'
          ? 'rookie'
          : 'loki';
    const { answer: chosen } = planBotAnswer({
      level,
      answers: currentPrompt.answers,
      usedKeys: usedKeysRef.current,
      turnDurationMs: totalTurnMs,
    });

    if (!chosen) {
      // It drew a blank: let the clock run into grace and timeout.
      return;
    }

    const { thinkMs, keystrokeMs, commitMs } = computeBotTurnTiming({
      bot: isLokiTurn ? 'loki' : isValorTurn ? 'valor' : 'other',
      answerLength: chosen.canonical.length,
      turnDurationMs: totalTurnMs,
      difficulty: botDifficulty,
    });

    let cancelled = false;
    let typeInterval: ReturnType<typeof setInterval> | null = null;
    let commitDelay: ReturnType<typeof setTimeout> | null = null;

    const thinkDelay = setTimeout(() => {
      if (cancelled || expiredHandledRef.current || activePlayerIdRef.current !== turnBotId) {
        return;
      }
      let i = 0;
      typeInterval = setInterval(() => {
        if (cancelled || expiredHandledRef.current || activePlayerIdRef.current !== turnBotId) {
          if (typeInterval) clearInterval(typeInterval);
          return;
        }
        i += 1;
        const slice = chosen.canonical.slice(0, i);
        setSeats((prev) =>
          prev.map((s) => (s.playerId === turnBotId ? { ...s, liveTyping: slice } : s)),
        );
        if (i >= chosen.canonical.length) {
          if (typeInterval) clearInterval(typeInterval);
          commitDelay = setTimeout(() => {
            if (cancelled || expiredHandledRef.current || activePlayerIdRef.current !== turnBotId) {
              return;
            }
            commitWordForPlayer(turnBotId, chosen.canonical, chosen.baseRarityScore);
          }, commitMs);
        }
      }, keystrokeMs);
    }, thinkMs);

    return () => {
      cancelled = true;
      clearTimeout(thinkDelay);
      if (typeInterval) clearInterval(typeInterval);
      if (commitDelay) clearTimeout(commitDelay);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePlayerId, matchStatus, promptIdx, turnNonce, wsConnected]);

  const commitWordForPlayer = (playerId: string, canonical: string, baseScore: number) => {
    if (activePlayerIdRef.current && activePlayerIdRef.current !== playerId) {
      return;
    }
    const key = normalizeGuess(canonical);
    usedKeysRef.current.add(key);
    const prevCount = globalDrawsRef.current.get(key) ?? 0;
    globalDrawsRef.current.set(key, prevCount + 1);

    const scored = scoreAnswer({
      baseRarityScore: baseScore,
      globalDrawCount: prevCount,
      remainingMs: remainingMs + graceRemainingMs,
    });

    lbRef.current.addPoints(playerId, scored.points);
    const player = seats.find((s) => s.playerId === playerId);
    if (scored.isBuzzerBeater && playerId === profile?.playerId) {
      playSound('buzzerBeater');
      hapticNotify(Haptics.NotificationFeedbackType.Success);
    } else if (scored.leavesInkMark) {
      playSound('rareStamp');
    } else if (playerId === profile?.playerId) {
      playAcceptChime(playerStreakRef.current + 1);
    } else {
      playSound('accept');
    }
    setDrawnHistory((prev) => [
      ...prev,
      {
        id: `${key}-${Date.now()}`,
        word: canonical,
        tier: scored.tier,
        points: scored.points,
        playerName: player?.username ?? 'Player',
      },
    ]);

    const updatedSeats = seatsRef.current.map((s) =>
      s.playerId === playerId
        ? {
            ...s,
            points: s.points + scored.points,
            lastWord: canonical,
            lastTier: scored.tier,
            liveTyping: '',
          }
        : s,
    );
    seatsRef.current = updatedSeats;
    setSeats(updatedSeats);

    if (scored.tier !== 'common') {
      if (scored.leavesInkMark) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      triggerClockRarityStamp(
        scored.tier,
        canonical,
        scored.points,
        scored.tier === 'drawn_once' ? `First by ${player?.username ?? 'You'}` : undefined,
      );
    }

    if (scored.leavesInkMark) {
      const color = COLORS.rarity[scored.tier];
      setInkMarks((prev) => [
        ...prev.slice(-3),
        { id: `${key}-${Date.now()}`, text: `${scored.label} · ${canonical}`, color },
      ]);
      if (scored.tier === 'drawn_once' && playerId === profile?.playerId) {
        myDrawnOnceCountRef.current += 1;
        void recordDrawnOnceDiscovery(AsyncStorage, {
          word: canonical,
          category: currentPrompt.category,
          promptText: currentPrompt.text,
          discoveredBy: profile.username,
        });
      }
    }

    if (playerId === profile?.playerId) {
      if (playerTurnStartRef.current > 0) {
        const elapsed = Math.max(250, Date.now() - playerTurnStartRef.current);
        playerResponseTimesRef.current = [...playerResponseTimesRef.current.slice(-7), elapsed];
      }
      playerStreakRef.current += 1;
      playerCategoriesRef.current.add(currentPrompt.category);
      playerTiersRef.current.add(scored.tier);
      lastPlayerWordRef.current = canonical;

      const isObscurePlus =
        scored.tier === 'obscure' || scored.tier === 'phantom' || scored.tier === 'drawn_once';
      if (!wsConnected) {
        const botPeer = seats.find((s) => s.playerId === 'bot_loki' || s.playerId === 'bot_valor');
        if (botPeer) {
          const myNextPts = (player?.points ?? 0) + scored.points;
          const quipEvent: BotQuipEvent =
            scored.tier === 'drawn_once' || scored.tier === 'phantom'
              ? 'player_phantom'
              : scored.tier === 'obscure'
                ? 'player_rare'
                : scored.tier === 'clever'
                  ? 'player_clever'
                  : 'player_common';
          updateBotQuip(quipEvent, {
            bot: botPeer.playerId === 'bot_loki' ? 'loki' : 'valor',
            playerLastWord: canonical,
            playerLeading: myNextPts >= botPeer.points,
          });
        }
        if (isObscurePlus) {
          const reactionPeer = seats.find((s) => s.playerId.startsWith('bot_'));
          if (reactionPeer) {
            setTimeout(() => {
              playSound('reaction');
              spawnReactionBurst(
                reactionPeer.username,
                scored.tier === 'drawn_once' || scored.tier === 'phantom' ? 'respect' : 'spark',
              );
            }, 480);
          }
        }
      }
      void recordProgressEvent(AsyncStorage, {
        categoryPlayed: currentPrompt.category,
        obscureOrRarer: isObscurePlus ? 1 : 0,
        drawnOnce: scored.tier === 'drawn_once' ? 1 : 0,
      });
    }

    const responseRatioRemaining =
      totalTurnMs > 0 ? Math.max(0, Math.min(1, remainingMs / totalTurnMs)) : 0;
    const nextLifecycle = recordQuestionOutcome(lifecycle, 'valid', {
      responseRatioRemaining,
    });
    if (nextLifecycle.expired) {
      usedKeysRef.current.clear();
      setDrawnHistory([]);
      const nextCursor = promptIdx + 1;
      let nextP = shuffledDeck[nextCursor];
      if (!nextP) {
        const reshuffled = freshDeck(filteredPool, currentPrompt?.id);
        setShuffledDeck(reshuffled);
        setPromptIdx(0);
        nextP = reshuffled[0]!;
      } else {
        setPromptIdx(nextCursor);
      }
      questionNumberRef.current += 1;
      const fresh = createQuestionLifecycle({
        alivePlayers: Math.max(2, seats.filter((s) => s.leaves > 0).length),
        poolSize: nextP.poolSize,
        estimatedAnswerCount: nextP.estimatedAnswerCount,
        questionNumber: questionNumberRef.current,
        seed: Date.now(),
      });
      setLifecycle(fresh);
      advanceTurn(fresh, withStreakClovers(updatedSeats));
    } else {
      setLifecycle(nextLifecycle);
      advanceTurn(nextLifecycle, updatedSeats);
    }
  };

  // Players can ALWAYS pre-type; only broadcast live keystrokes when it's YOUR turn (60ms throttled)!
  const serverHostRef = useRef<string | undefined>(undefined);
  const uncheckedTurnRef = useRef(-1);
  const offlineSpareUsedRef = useRef(false);
  const wsTypingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleTypingChange = (next: string) => {
    setDraft(next);
    if (retryNotice) showTimedRetryNotice(null);
    if (!isYourTurn || !profile) return;
    setSeats((prev) =>
      prev.map((s) => (s.playerId === profile.playerId ? { ...s, liveTyping: next } : s)),
    );
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      if (wsTypingTimerRef.current) clearTimeout(wsTypingTimerRef.current);
      if (next.length === 0) {
        wsRef.current.send(JSON.stringify({ type: 'typing', text: '' }));
      } else {
        wsTypingTimerRef.current = setTimeout(() => {
          if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ type: 'typing', text: next }));
          }
        }, 60);
      }
    }
  };

  const handleSubmit = async (overrideText?: string) => {
    if (!isYourTurn || !profile || isValidatingRef.current) return;
    const raw = (overrideText ?? draft).trim();
    if (!raw) {
      hapticNotify(Haptics.NotificationFeedbackType.Error);
      return;
    }

    if (wsConnected && wsRef.current?.readyState === WebSocket.OPEN) {
      if (wsTypingTimerRef.current) clearTimeout(wsTypingTimerRef.current);
      setDraft('');
      wsRef.current.send(JSON.stringify({ type: 'submit_answer', text: raw }));
      return;
    }

    const submitTurnNonce = turnNonceRef.current;
    let remoteUnreachable = false;
    const normRaw = normalizeGuess(raw);
    const curated = findCuratedMatch(currentPrompt, raw, usedKeysRef.current);
    // A completed fragment isn't an answer: the judge gets a look, else we ask "Did you mean?".
    const suggestion = curated?.confident === false ? curated.answer.canonical : undefined;
    let match = suggestion ? null : curated;

    // 0ms fast-path duplicate check before ever touching the network
    if (!match) {
      const anyCurated = findCuratedMatch(currentPrompt, raw);
      if (usedKeysRef.current.has(normRaw) || (anyCurated && usedKeysRef.current.has(anyCurated.canonicalKey))) {
        const dupLabel = anyCurated?.answer.canonical ?? raw;
        hapticNotify(Haptics.NotificationFeedbackType.Warning);
        playSound('wrong');
        lastMissedWordRef.current = dupLabel;
        playerStreakRef.current = 0;
        setMissShakeTrigger((n) => n + 1);
        showTimedRetryNotice(`"${dupLabel}" already drawn. Try another.`);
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
            playerName: profile.username,
            remainingMs: remainingMs + graceRemainingMs,
          },
          serverHostRef.current,
        );
      } finally {
        const pausedMs = Math.min(6_000, Math.max(0, Date.now() - waitStart));
        if (
          activePlayerIdRef.current === profile.playerId &&
          !expiredHandledRef.current &&
          turnNonceRef.current === submitTurnNonce &&
          localTurnEndsAtRef.current !== null &&
          localGraceEndsAtRef.current !== null
        ) {
          localTurnEndsAtRef.current += pausedMs;
          localGraceEndsAtRef.current += pausedMs;
        }
        isValidatingRef.current = false;
        setIsValidating(false);
      }
      // Guard against stale async validation resolving after turn expired or advanced
      if (
        activePlayerIdRef.current !== profile.playerId ||
        expiredHandledRef.current ||
        turnNonceRef.current !== submitTurnNonce
      ) {
        return;
      }
      if (remote === null || remote.reason === 'unavailable') {
        remoteUnreachable = true;
        // Offline spares one leaf per match; a server-confirmed source outage always does.
        if (remote !== null || !offlineSpareUsedRef.current) {
          uncheckedTurnRef.current = submitTurnNonce;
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
      // Non-destructive rejection: shake input, preserve draft so player can fix a typo fast
      hapticNotify(Haptics.NotificationFeedbackType.Warning);
      playSound('wrong');
      lastMissedWordRef.current = raw;
      playerStreakRef.current = 0;
      setMissShakeTrigger((n) => n + 1);
      if (!wsConnected && seats.some((s) => s.playerId === 'bot_loki' || s.playerId === 'bot_valor')) {
        updateBotQuip('player_miss', { playerMissedWord: raw });
      }
      setLifecycle((prev) => recordQuestionMiss(prev));
      showTimedRetryNotice(
        match
          ? `"${match.answer.canonical}" already drawn. Try another.`
          : remoteUnreachable
            ? uncheckedTurnRef.current === submitTurnNonce
              ? 'Couldn’t check that one. No leaf at risk this turn; try another.'
              : 'Judge unreachable — check your connection.'
            : suggestion
              ? `Did you mean "${suggestion}"? Type it in full.`
              : `"${raw}" did not match. Edit or try another.`,
      );
      return;
    }

    setDraft('');
    showTimedRetryNotice(
      match.rescued ? `Rescued "${raw}" -> ${match.answer.canonical}` : null,
    );
    commitWordForPlayer(profile.playerId, match.answer.canonical, match.answer.baseRarityScore);
  };

  // Skip Turn: forfeits current turn, loses 1 clover leaf, advances to a fresh question
  const handleSkipTurn = () => {
    if (!isYourTurn || !profile || matchStatus !== 'playing' || isSpectator || wsConnected) return;
    hapticNotify(Haptics.NotificationFeedbackType.Warning);
    playSound('wrong');
    setLossTrigger((n) => n + 1);
    playerStreakRef.current = 0;
    setDraft('');
    showTimedRetryNotice(null);

    if (seats.some((s) => s.playerId === 'bot_loki' || s.playerId === 'bot_valor')) {
      updateBotQuip('player_timeout');
    }

    const updatedSeats = seats.map((s) =>
      s.playerId === profile.playerId
        ? {
            ...s,
            leaves: Math.max(0, s.leaves - 1),
            liveTyping: '',
            lastWord: s.leaves <= 1 ? 'Out · Skip' : 'Skipped',
          }
        : s,
    );
    seatsRef.current = updatedSeats;
    setSeats(updatedSeats);
    showStamp('SKIPPED', 'Lost 1 clover leaf · Fresh question', COLORS.rarity.drawn_once);

    const alive = updatedSeats.filter((s) => s.leaves > 0);
    if (alive.length <= 1) {
      setTimeout(() => {
        finalizeMatchAndUpdateOla(updatedSeats);
      }, 950);
      return;
    }

    usedKeysRef.current.clear();
    setDrawnHistory([]);
    const nextCursor = promptIdx + 1;
    let nextP = shuffledDeck[nextCursor];
    if (!nextP) {
      const reshuffled = freshDeck(filteredPool, currentPrompt?.id);
      setShuffledDeck(reshuffled);
      setPromptIdx(0);
      nextP = reshuffled[0]!;
    } else {
      setPromptIdx(nextCursor);
    }

    questionNumberRef.current += 1;
    const fresh = createQuestionLifecycle({
      alivePlayers: Math.max(2, alive.length),
      poolSize: nextP.poolSize,
      estimatedAnswerCount: nextP.estimatedAnswerCount,
      questionNumber: questionNumberRef.current,
      seed: Date.now(),
    });
    setLifecycle(fresh);

    const nextId =
      pickNextTurnPlayer({
        mode,
        seats: updatedSeats.map((s) => ({ playerId: s.playerId, alive: s.leaves > 0 })),
        currentPlayerId: profile.playerId,
      }) ?? alive[0]!.playerId;
    activePlayerIdRef.current = nextId;
    turnNonceRef.current += 1;
    setActivePlayerId(nextId);
    setTurnNonce(turnNonceRef.current);
    armTurnClock(nextId, nextP.poolSize, 0, updatedSeats, fresh.maxAnswers);
  };

  // Sayonara ("Bye"): ONLY available on last leaf (leaves === 1); dramatic chalk banner + graceful bow-out
  const handleSayonara = () => {
    if (matchStatus !== 'playing' || !profile || isSpectator) return;
    const mySeat = seats.find((s) => s.playerId === profile.playerId);
    if (!mySeat || mySeat.leaves !== 1) return;

    hapticNotify(Haptics.NotificationFeedbackType.Warning);
    playSound('bell');
    setDraft('');
    showTimedRetryNotice(null);
    setSayonaraBanner(customSayonaraMessage);

    const updatedSeats = seats.map((s) =>
      s.playerId === profile.playerId
        ? { ...s, leaves: 0, liveTyping: '', lastWord: 'Sayonara' }
        : s,
    );
    setSeats(updatedSeats);

    setTimeout(() => {
      setSayonaraBanner(null);
      finalizeMatchAndUpdateOla(updatedSeats);
    }, 1350);
  };

  const displaySeats = useMemo(
    () => rotateSeatsForViewer(seats, profile?.playerId),
    [seats, profile?.playerId],
  );

  const crewPoints = useMemo(
    () =>
      computeCrewPositions(
        displaySeats.length,
        arenaSize.width,
        arenaSize.height,
        isTightVertical ? 32 : displaySeats.length >= 7 ? 42 : 48,
        isTightVertical ? 24 : displaySeats.length >= 7 ? 42 : 48,
      ),
    [displaySeats.length, arenaSize.width, arenaSize.height, isTightVertical],
  );

  const activeIdx = Math.max(
    0,
    displaySeats.findIndex((s) => s.playerId === activePlayerId),
  );
  const pointerAngle = crewPoints[activeIdx]?.pointerAngleDeg ?? 180;
  const standings = lbRef.current.getStandings();
  const compactAvatars = !isProjectorMode && (displaySeats.length >= 7 || isLandscape || isTightVertical);
  const clockDiameter = isProjectorMode
    ? Math.max(152, Math.min(204, Math.min(arenaSize.width * 0.34, arenaSize.height * 0.54)))
    : isLandscape
      ? Math.max(82, Math.min(112, arenaSize.height * 0.5))
      : isTightVertical
        ? Math.max(72, Math.min(104, Math.min(arenaSize.width * 0.36, arenaSize.height * 0.56)))
        : Math.max(96, Math.min(156, Math.min(arenaSize.width * 0.42, arenaSize.height * 0.64)));

  const handleToggleProjectorMode = (enable: boolean) => {
    hapticSelect();
    setShowQrDrawer(false);
    setShowStandingsDrawer(false);
    setIsProjectorMode(enable);
    if (enable) {
      setIsSpectator(true);
    } else {
      const amSeated = Boolean(profile && seats.some((s) => s.playerId === profile.playerId));
      setIsSpectator(params.spectate === '1' || (matchStatus === 'playing' && !amSeated));
    }
  };

  const handleShareInvite = async () => {
    const webUrl = buildWebUrl(`/c/${code}`);
    const res = await shareOrCopyText({
      title: `Wayward Circle #${code}`,
      text: `Join my Wayward Circle! Code: ${code}`,
      url: webUrl,
    });
    if (res === 'copied') {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  // Desktop Web physical keyboard shortcuts via shared hotkey router
  const circleHotkeyRef = useRef({
    matchStatus,
    isSpectator,
    isYourTurn,
    wsConnected,
    myLeaves: 0,
    draft,
    showQrDrawer,
    showStandingsDrawer,
    onClearDraft: () => handleTypingChange(''),
    onCloseQr: () => setShowQrDrawer(false),
    onCloseStandings: () => setShowStandingsDrawer(false),
    onSkip: handleSkipTurn,
    onSayonara: handleSayonara,
    onReact: handleSendReaction,
  });
  circleHotkeyRef.current = {
    matchStatus,
    isSpectator,
    isYourTurn,
    wsConnected,
    myLeaves: profile ? seats.find((s) => s.playerId === profile.playerId)?.leaves ?? 0 : 0,
    draft,
    showQrDrawer,
    showStandingsDrawer,
    onClearDraft: () => handleTypingChange(''),
    onCloseQr: () => setShowQrDrawer(false),
    onCloseStandings: () => setShowStandingsDrawer(false),
    onSkip: handleSkipTurn,
    onSayonara: handleSayonara,
    onReact: handleSendReaction,
  };

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const cur = circleHotkeyRef.current;
      const action = matchDeskHotkey(e, {
        isTypingInput: isEditableEventTarget(e.target),
        canSkip: cur.matchStatus === 'playing' && !cur.isSpectator && !cur.wsConnected && cur.isYourTurn,
        canSayonara: cur.matchStatus === 'playing' && !cur.isSpectator && cur.myLeaves === 1,
        canReact: cur.matchStatus === 'playing',
      });
      if (!action) return;
      if (action === 'escape') {
        if (cur.matchStatus === 'playing' && !cur.isSpectator && cur.draft.length > 0) {
          e.preventDefault();
          cur.onClearDraft();
        } else if (cur.showQrDrawer) {
          e.preventDefault();
          cur.onCloseQr();
        } else if (cur.showStandingsDrawer) {
          e.preventDefault();
          cur.onCloseStandings();
        }
        return;
      }
      if (action === 'skip') {
        e.preventDefault();
        cur.onSkip();
      } else if (action === 'sayonara') {
        e.preventDefault();
        cur.onSayonara();
      } else if (action === 'focus_input' && cur.matchStatus === 'playing' && !cur.isSpectator) {
        e.preventDefault();
        focusWebDeskInput();
      } else if (action === 'react_clap') {
        e.preventDefault();
        cur.onReact('clap');
      } else if (action === 'react_spark') {
        e.preventDefault();
        cur.onReact('spark');
      } else if (action === 'react_respect') {
        e.preventDefault();
        cur.onReact('respect');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const standingsDrawerNode = (
    <View style={styles.standingsDrawer}>
      <View style={styles.drawerHead}>
        <View style={styles.drawerTabRow}>
          <Pressable
            onPress={() => {
              hapticSelect();
              setTopDrawerTab('standings');
            }}
            style={[styles.drawerTab, topDrawerTab === 'standings' && styles.drawerTabActive]}
          >
            <Text
              style={[
                styles.drawerTabText,
                topDrawerTab === 'standings' && styles.drawerTabTextActive,
              ]}
            >
              Standings
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              hapticSelect();
              setTopDrawerTab('history');
            }}
            style={[styles.drawerTab, topDrawerTab === 'history' && styles.drawerTabActive]}
          >
            <Text
              style={[
                styles.drawerTabText,
                topDrawerTab === 'history' && styles.drawerTabTextActive,
              ]}
            >
              Drawn ({drawnHistory.length})
            </Text>
          </Pressable>
        </View>
        <Pressable onPress={() => setShowStandingsDrawer(false)}>
          <Text style={styles.drawerClose}>Done</Text>
        </Pressable>
      </View>

      {topDrawerTab === 'standings' ? (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 5 }}>
          <Text style={styles.drawerSubHint}>Top 40% earn +3s bonus clock every turn</Text>
          {standings.map((entry, idx) => {
            const seat = seats.find((s) => s.playerId === entry.playerId);
            return (
              <View key={entry.playerId} style={[styles.lbRow, idx < 2 && styles.lbRowTop]}>
                <Text style={styles.lbRank}>#{idx + 1}</Text>
                <Text style={styles.lbName} numberOfLines={1}>
                  {seat?.username ?? entry.playerId}
                  {seat && seat.leaves <= 0 ? ' · Out' : ''}
                </Text>
                <Text style={styles.lbPts}>{entry.points} pts</Text>
              </View>
            );
          })}
        </ScrollView>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 5 }}>
          {drawnHistory.length === 0 ? (
            <Text style={styles.drawerSubHint}>
              No words drawn on this prompt yet. Every accepted answer appears here.
            </Text>
          ) : (
            [...drawnHistory].reverse().map((item) => (
              <View key={item.id} style={styles.lbRow}>
                <View
                  style={[
                    styles.historyDot,
                    { backgroundColor: COLORS.rarity[item.tier] ?? COLORS.rarity.common },
                  ]}
                />
                <Text style={styles.lbName} numberOfLines={1}>
                  {item.word}
                </Text>
                <Text style={styles.historyBy}>{item.playerName}</Text>
                <Text style={styles.lbPts}>+{item.points}</Text>
              </View>
            ))
          )}
        </ScrollView>
      )}
    </View>
  );

  const podiumOpen = Boolean(matchStatus === 'finished' && matchWinners);
  const bottomDrawerOpen = podiumOpen || showQrDrawer;
  const activeTheme = resolveActiveDeskTheme(locker);
  const inviteUrl = buildWebUrl(`/c/${code}`);
  const shortJoinPath = inviteUrl.replace(/^https?:\/\//i, '');
  const connectedPlayerCount = seats.filter((s) => s.connected).length;
  const allCats = Object.keys(CATEGORY_META) as CategoryId[];
  const mySeatObj = profile ? seats.find((s) => s.playerId === profile.playerId) : undefined;
  const myLeaves = mySeatObj?.leaves ?? 0;
  const primaryBotSeat = !wsConnected
    ? seats.find((s) => s.playerId === 'bot_loki' || s.playerId === 'bot_valor') ?? null
    : null;
  const primaryBotId: BotPersonaId = primaryBotSeat?.playerId === 'bot_loki' ? 'loki' : 'valor';
  const primaryBotMeta = BOT_PERSONAS[primaryBotId];

  if (Platform.OS === 'web') {
    return (
      <WebCircleDeck
        code={code}
        inviteUrl={inviteUrl}
        shortJoinPath={shortJoinPath}
        justCreated={params.created === '1'}
        wsConnected={wsConnected}
        wsReconnecting={wsReconnecting}
        wsReconnectAttempt={wsReconnectAttempt}
        matchStatus={matchStatus}
        isHost={isHost}
        isSpectator={isSpectator}
        isProjectorMode={isProjectorMode}
        isYourTurn={isYourTurn}
        isValidating={isValidating}
        missShakeTrigger={missShakeTrigger}
        myPlayerId={profile?.playerId}
        myLeaves={myLeaves}
        hostId={hostId ?? undefined}
        mode={mode}
        categories={categories}
        currentPrompt={currentPrompt}
        displaySeats={displaySeats}
        activePlayerId={activePlayerId}
        standings={standings}
        bonusPlayerIds={seats
          .filter((s) => lbRef.current.hasBonusTime(s.playerId))
          .map((s) => s.playerId)}
        drawnHistory={drawnHistory}
        remainingMs={remainingMs}
        totalTurnMs={totalTurnMs}
        graceRemainingMs={graceRemainingMs}
        totalGraceMs={totalGraceMs}
        clockPhase={clockPhase}
        hasBonusTime={lbRef.current.hasBonusTime(activePlayerId)}
        lossTrigger={lossTrigger}
        beatNonce={intensity.beatNonce}
        vignetteColor={intensity.vignetteColor}
        vignetteMaxOpacity={intensity.vignetteMaxOpacity}
        dialBg={activeTheme.clock.dialBg}
        rimColor={activeTheme.clock.rimColor}
        tickColor={activeTheme.clock.tickColor}
        rarityStamp={clockRarityStamp}
        botWhisperText={botSpeechText}
        primaryBotId={primaryBotId}
        draft={draft}
        suggestions={suggestions.map((s) => s.canonical)}
        retryNotice={retryNotice}
        sayonaraBanner={sayonaraBanner}
        copiedLink={copiedLink}
        reactions={reactions}
        winners={matchWinners}
        olaDelta={myOlaDelta}
        inkMarks={inkMarks}
        lifecycleValid={lifecycle.validAnswers}
        lifecycleMax={lifecycle.maxAnswers}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        onShareInvite={handleShareInvite}
        onCopyCode={() => {
          void shareOrCopyText({ title: `Wayward Code #${code}`, text: code });
          setCopiedLink(true);
          setTimeout(() => setCopiedLink(false), 1800);
        }}
        onToggleProjector={handleToggleProjectorMode}
        onToggleCategory={handleToggleLobbyCategory}
        onSetCategories={(nextCats) => {
          if (nextCats.length > 0) setCategories(nextCats);
        }}
        onToggleMode={handleToggleLobbyMode}
        onAddSeat={handleAddSeat}
        onHostStart={handleHostStart}
        onChangeDraft={handleTypingChange}
        onSubmitAnswer={(override) => void handleSubmit(override)}
        onSkipTurn={handleSkipTurn}
        onSayonara={handleSayonara}
        onSendReaction={handleSendReaction}
        onPlayAgain={handleNextRound}
      />
    );
  }

  return (
    <PushBottomDrawer
      open={bottomDrawerOpen}
      dismissable={showQrDrawer || !matchWinners}
      onClose={() => {
        // Match-over sheet is dismissed only via its explicit buttons (never by a stray scrim tap)
        if (showQrDrawer) setShowQrDrawer(false);
      }}
      drawerHeight={showQrDrawer ? 390 : Math.min(660, Math.round(height * 0.86))}
      drawerFooter={
        !showQrDrawer && matchWinners ? (
          <PostMatchActions
            isHost={isHost}
            onNextRound={handleNextRound}
            onLeaveDesk={() => router.back()}
          />
        ) : undefined
      }
      drawerContent={
        showQrDrawer ? (
          <View style={styles.qrDrawer}>
            <View style={styles.drawerHead}>
              <Text style={styles.ledgerTitle}>Scan to Sit at Desk #{code}</Text>
              <Pressable onPress={() => setShowQrDrawer(false)}>
                <Text style={styles.drawerClose}>Done</Text>
              </Pressable>
            </View>
            <View style={styles.qrCenter}>
              <QrCodeSvg value={inviteUrl} size={184} />
              <Text style={styles.qrCodeBig}>#{code}</Text>
              <Text style={styles.qrUrlText}>{inviteUrl}</Text>
            </View>
            <Pressable
              onPress={handleShareInvite}
              style={({ pressed }) => [styles.startBtn, pressed && styles.pressed]}
            >
              <Text style={styles.startBtnText}>Share Invite Link</Text>
            </Pressable>
          </View>
        ) : matchWinners ? (
          <PostMatchPodium
            embedded
            seats={seats}
            winners={matchWinners}
            myPlayerId={profile?.playerId ?? null}
            myOlaDelta={myOlaDelta}
            inkMarks={inkMarks}
            isHost={isHost}
            inkAccentColor={activeTheme.ink.color}
            onNextRound={handleNextRound}
            onLeaveDesk={() => router.back()}
          />
        ) : null
      }
    >
    <PushTopDrawer
      open={showStandingsDrawer}
      onClose={() => setShowStandingsDrawer(false)}
      drawerHeight={Math.min(340, 130 + standings.length * 36)}
      drawerContent={standingsDrawerNode}
    >
      <SafeAreaView
        onLayout={keyboardLift.onContainerLayout}
        style={[
          styles.deskBg,
          { backgroundColor: isYourTurn ? activeTheme.wood.deskActiveBg : activeTheme.wood.deskBg },
        ]}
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
          !isProjectorMode && (isDesktopWeb || (isLandscape && matchStatus !== 'playing'))
            ? styles.rootLandscape
            : styles.rootPortrait,
          isProjectorMode && styles.rootProjector,
          keyboardLift.paddingBottom > 0 && { paddingBottom: keyboardLift.paddingBottom },
        ]}
      >
        {/* FULL-SCREEN CLASSROOM BOARD */}
        <View style={[styles.boardCard, isProjectorMode && styles.boardCardProjector]}>
          <CategoryBoardArt
            activeCategory={currentPrompt.category}
            categories={isProjectorMode ? [currentPrompt.category] : categories}
            showStickers={matchStatus === 'waiting' && (!isLandscape || isDesktopWeb)}
          />
          <UrgencyVignette
            color={intensity.vignetteColor}
            maxOpacity={intensity.vignetteMaxOpacity}
            beatNonce={intensity.beatNonce}
          />

          {/* CLASSROOM / STREAMER PROJECTOR TOP BAR & PERSISTENT JOIN STRIP */}
          {isProjectorMode ? (
            <View style={styles.projectorTopBar}>
              <View style={styles.projectorPromptCard}>
                <View style={styles.projectorPromptMetaRow}>
                  <Text style={styles.projectorPromptCat}>
                    {matchStatus === 'playing'
                      ? CATEGORY_META[currentPrompt.category].label.toUpperCase()
                      : 'CLASSROOM PROJECTOR'}
                  </Text>
                  {matchStatus === 'playing' && (
                    <Text style={styles.projectorPromptPool}>
                      {lifecycle.validAnswers}/{lifecycle.maxAnswers} DRAWN · {Math.round(totalTurnMs / 1000)}s TURN
                    </Text>
                  )}
                </View>
                <Text style={styles.projectorPromptText} numberOfLines={2}>
                  {matchStatus === 'playing'
                    ? currentPrompt.text
                    : `Scan or enter #${code} to take a seat at the desk`}
                </Text>
              </View>

              <View style={styles.projectorJoinStrip}>
                <QrCodeSvg value={inviteUrl} size={92} />
                <View style={styles.projectorJoinMeta}>
                  <View style={styles.projectorLiveRow}>
                    <View style={styles.projectorLiveDot} />
                    <Text style={styles.projectorLiveText}>
                      {connectedPlayerCount} {connectedPlayerCount === 1 ? 'PLAYER' : 'PLAYERS'} LIVE
                    </Text>
                  </View>
                  <Text style={styles.projectorCodeBig}>#{code}</Text>
                  <Text style={styles.projectorJoinUrl} numberOfLines={1}>
                    {shortJoinPath}
                  </Text>
                  <Pressable
                    onPress={() => handleToggleProjectorMode(false)}
                    style={({ pressed }) => [styles.exitProjectorBtn, pressed && styles.pressed]}
                  >
                    <Text style={styles.exitProjectorText}>Exit Projector</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          ) : (
            /* Quiet floating corner controls (harmonized with Valor/Loki integrated desk inlay) */
            <View style={styles.floatingRow}>
              <Pressable
                onPress={() => router.back()}
                style={[styles.floatBtn, primaryBotSeat && primaryBotId === 'loki' && styles.floatBtnDark]}
              >
                <BackArrowIcon
                  size={16}
                  color={primaryBotSeat && primaryBotId === 'loki' ? '#f5e6c8' : COLORS.ink}
                />
              </Pressable>
              <Pressable
                onPress={handleShareInvite}
                style={[
                  styles.floatBtn,
                  styles.floatPill,
                  primaryBotSeat && primaryBotId === 'loki' && styles.floatBtnDark,
                ]}
              >
                <Text
                  style={[
                    styles.floatBtnText,
                    primaryBotSeat && primaryBotId === 'loki' && styles.floatBtnTextDark,
                  ]}
                >
                  {copiedLink
                    ? 'Invite Link Copied!'
                    : wsReconnecting
                      ? `#${code} · Reconnecting (${wsReconnectAttempt}/5)...`
                      : !wsConnected && code === 'DESK'
                        ? 'PRACTICE DESK'
                        : `#${code} · ${wsConnected ? 'LIVE' : 'DESK'}`}
                </Text>
              </Pressable>
              {isLandscape && !isDesktopWeb && matchStatus === 'playing' && (
                <View style={styles.landscapePromptDock}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    {currentPrompt.visualClue && (
                      <AnimalSilhouetteSvg
                        iconId={currentPrompt.visualClue.iconId}
                        size={16}
                      />
                    )}
                    <Text style={styles.landscapePromptMeta} numberOfLines={1}>
                      {CATEGORY_META[currentPrompt.category].label.toUpperCase()} · {Math.round(totalTurnMs / 1000)}s
                    </Text>
                  </View>
                  <Text style={styles.landscapePromptText} numberOfLines={1}>
                    {currentPrompt.text}
                  </Text>
                </View>
              )}
              {matchStatus === 'waiting' && isHost && seats.length < 10 && (
                <Pressable
                  onPress={handleAddSeat}
                  style={[styles.floatBtn, styles.floatPill, styles.floatAdd]}
                >
                  <Text style={styles.floatAddText}>+ Seat ({seats.length}/10)</Text>
                </Pressable>
              )}
              <View style={styles.floatingRightGroup}>
                {isDesktopWeb && (
                  <Pressable
                    onPress={() => handleToggleProjectorMode(true)}
                    style={({ pressed }) => [
                      styles.floatBtn,
                      styles.floatPill,
                      styles.floatProjectorBtn,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.floatProjectorText}>Projector View</Text>
                  </Pressable>
                )}
                <Pressable
                  onPress={() => setShowStandingsDrawer((v) => !v)}
                  style={[
                    styles.floatBtn,
                    styles.floatPill,
                    primaryBotSeat && primaryBotId === 'loki' && styles.floatBtnDark,
                    { flexDirection: 'row', gap: 4 },
                  ]}
                >
                  <Text
                    style={[
                      styles.floatBtnText,
                      primaryBotSeat && primaryBotId === 'loki' && styles.floatBtnTextDark,
                    ]}
                  >
                    {showStandingsDrawer ? 'Hide' : 'Standings'}
                  </Text>
                  {showStandingsDrawer ? (
                    <ChevronUpIcon
                      size={13}
                      color={primaryBotSeat && primaryBotId === 'loki' ? '#f5d87a' : COLORS.ink}
                    />
                  ) : (
                    <ChevronDownIcon
                      size={13}
                      color={primaryBotSeat && primaryBotId === 'loki' ? '#f5d87a' : COLORS.ink}
                    />
                  )}
                </Pressable>
              </View>
            </View>
          )}

          {/* Compact Rival Dossier Strip (clears floating pills on top and reaction rail on right) */}
          {!isProjectorMode && primaryBotSeat && (!isLandscape || isDesktopWeb) && (
            <View style={styles.botDeskSlot}>
              <BotDeskSidePanel
                bot={primaryBotId}
                name={primaryBotMeta.name}
                title={primaryBotMeta.title}
                speechText={botSpeechText}
                isThinking={matchStatus === 'playing' && activePlayerId === primaryBotSeat.playerId}
                siphonActive={primaryBotId === 'loki' && clockSiphonActive}
                score={primaryBotSeat.points}
                leaves={primaryBotSeat.leaves}
                compact={!isDesktopWeb}
                integrated
                ultraCompact={isTightVertical}
                topClearance={44}
                rightClearance={!isDesktopWeb && matchStatus === 'playing' ? 54 : 10}
              />
            </View>
          )}
          {!isProjectorMode && primaryBotSeat && isLandscape && !isDesktopWeb && (
            <View style={styles.landscapeBotSlot} pointerEvents="none">
              <BotDeskSidePanel
                bot={primaryBotId}
                name={primaryBotMeta.name}
                speechText={botSpeechText}
                isThinking={matchStatus === 'playing' && activePlayerId === primaryBotSeat.playerId}
                siphonActive={primaryBotId === 'loki' && clockSiphonActive}
                score={primaryBotSeat.points}
                landscapeStrip
              />
            </View>
          )}

          {/* Permanent ink stamp residue left by Phantom / Drawn Once */}
          {inkMarks.map((m, idx) => (
            <View
              key={m.id}
              pointerEvents="none"
              style={[
                styles.inkMark,
                {
                  borderColor: m.color,
                  top: 50 + idx * 24,
                  right: 12,
                  transform: [{ rotate: idx % 2 === 0 ? '7deg' : '-6deg' }],
                },
              ]}
            >
              <Text style={[styles.inkMarkText, { color: m.color }]}>{m.text}</Text>
            </View>
          ))}

          {/* Full-screen Crew Perimeter Arena + Oversized Mechanical Clock */}
          <View
            style={[
              styles.arena,
              !isProjectorMode && primaryBotSeat && (!isLandscape || isDesktopWeb) && styles.arenaWithBot,
              isProjectorMode && styles.arenaProjector,
              isTightVertical && { marginTop: 2, marginBottom: 4 },
            ]}
            onLayout={(e) => {
              const { width: w, height: h } = e.nativeEvent.layout;
              if (w > 0 && h > 0) setArenaSize({ width: w, height: h });
            }}
          >
            <MechanicalClock
              targetAngleDeg={pointerAngle}
              remainingMs={remainingMs}
              totalTurnMs={totalTurnMs}
              graceRemainingMs={graceRemainingMs}
              totalGraceMs={totalGraceMs}
              phase={clockPhase}
              hasBonusTime={lbRef.current.hasBonusTime(activePlayerId)}
              lossTrigger={lossTrigger}
              isWaiting={matchStatus !== 'playing'}
              size={clockDiameter}
              dialBg={activeTheme.clock.dialBg}
              beatNonce={intensity.beatNonce}
              rimColor={activeTheme.clock.rimColor}
              tickColor={activeTheme.clock.tickColor}
              rarityStamp={clockRarityStamp}
            />

            {displaySeats.map((seat, idx) => {
              const pt = crewPoints[idx];
              if (!pt) return null;
              const perk =
                matchStatus === 'playing'
                  ? standings[0]?.playerId === seat.playerId && seat.points > 0
                    ? '#1'
                    : lbRef.current.hasBonusTime(seat.playerId)
                      ? '+3s'
                      : undefined
                  : seat.playerId === hostId
                    ? 'HOST'
                    : undefined;

              return (
                <View
                  key={seat.playerId}
                  style={[
                    styles.seatPos,
                    {
                      left: pt.x - 44,
                      top: pt.y - 42,
                    },
                  ]}
                >
                  <CrewSeatAvatar
                    seat={seat}
                    isActive={matchStatus === 'playing' && seat.playerId === activePlayerId}
                    isMe={seat.playerId === profile?.playerId}
                    perkLabel={perk}
                    compact={compactAvatars}
                  />
                </View>
              );
            })}
          </View>

          {/* Dramatic Sayonara Chalk Banner Overlay */}
          {sayonaraBanner && (
            <View style={styles.sayonaraOverlay} pointerEvents="none">
              <Text style={styles.sayonaraBannerTitle}>SAYONARA</Text>
              <Text style={styles.sayonaraBannerSub}>{sayonaraBanner}</Text>
            </View>
          )}

          {/* Wax-Seal / Rarity Stamp Overlay */}
          {stampBanner && !sayonaraBanner && (
            <View
              style={[
                styles.stampPopup,
                { borderColor: stampBanner.color === COLORS.rarity.drawn_once ? activeTheme.ink.color : stampBanner.color },
              ]}
            >
              <Text
                style={[
                  styles.stampTitle,
                  { color: stampBanner.color === COLORS.rarity.drawn_once ? activeTheme.ink.color : stampBanner.color },
                ]}
              >
                {stampBanner.title}
              </Text>
              <Text style={styles.stampSub}>{stampBanner.sub}</Text>
            </View>
          )}

          {/* Floating Retry Notice (never shifts DeskKeyboard!) */}
          {retryNotice && (
            <View style={styles.floatingRetryWrap} pointerEvents="none">
              <View style={styles.retryPill}>
                <Text style={styles.retryText}>{retryNotice}</Text>
              </View>
            </View>
          )}

          {/* Live SVG Chalk Reactions */}
          <ChalkReactionOverlay bursts={reactions} />
          {!isProjectorMode && matchStatus === 'playing' && (
            <ChalkReactionBar onReact={handleSendReaction} />
          )}

          {/* Classroom/Streamer Projector Live Standings & Drawn Strip */}
          {isProjectorMode && matchStatus === 'playing' && (
            <View style={styles.projectorBottomStrip}>
              <View style={styles.projectorStandingsRow}>
                {standings.slice(0, 4).map((entry, idx) => {
                  const seat = seats.find((s) => s.playerId === entry.playerId);
                  return (
                    <View
                      key={entry.playerId}
                      style={[
                        styles.projectorLeaderChip,
                        idx === 0 && styles.projectorLeaderChipFirst,
                      ]}
                    >
                      <Text style={styles.projectorLeaderRank}>#{idx + 1}</Text>
                      <Text style={styles.projectorLeaderName} numberOfLines={1}>
                        {seat?.username ?? entry.playerId}
                      </Text>
                      <Text style={styles.projectorLeaderPts}>{entry.points} pts</Text>
                    </View>
                  );
                })}
              </View>
              {drawnHistory.length > 0 && (
                <Text style={styles.projectorRecentWords} numberOfLines={1}>
                  Recent:{' '}
                  {drawnHistory
                    .slice(-4)
                    .map((d) => d.word)
                    .join(' · ')}
                </Text>
              )}
            </View>
          )}
        </View>

        {/* CONTROLS RAIL: Hidden completely in Classroom/Streamer Projector Mode */}
        {!isProjectorMode && (
        <View
          style={[
            styles.sideRail,
            isDesktopWeb
              ? styles.sideRailDesktop
              : isLandscape && matchStatus !== 'playing' && styles.sideRailLandscape,
          ]}
        >
          {matchStatus === 'waiting' ? (
            <View style={styles.lobbyPanel}>
              <View style={styles.lobbyTopRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.lobbyTitle}>
                    {seats.length < 2
                      ? 'Waiting for friends to sit down'
                      : `${seats.length} seated around the desk`}
                  </Text>
                  <Text style={styles.lobbySub}>
                    Code #{code} · {mode === 'sequence' ? 'Sequence' : 'Random'} turns · Late joiners spectate
                  </Text>
                </View>
                <View style={styles.lobbyActionBtns}>
                  {isDesktopWeb && (
                    <Pressable
                      onPress={() => handleToggleProjectorMode(true)}
                      style={({ pressed }) => [styles.projectorChipBtn, pressed && styles.pressed]}
                    >
                      <Text style={styles.projectorChipText}>Projector View</Text>
                    </Pressable>
                  )}
                  <Pressable
                    onPress={() => {
                      hapticSelect();
                      setShowQrDrawer(true);
                    }}
                    style={styles.qrChipBtn}
                  >
                    <Text style={styles.qrChipText}>QR Invite</Text>
                  </Pressable>
                </View>
              </View>

              {/* Host Controls: swap categories, toggle turn mode, bot difficulty, remove seats */}
              {isHost && (
                <View style={styles.hostControlsWrap}>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.lobbyChipRow}
                  >
                    {allCats.map((cat) => {
                      const on = categories.includes(cat);
                      return (
                        <Pressable
                          key={cat}
                          onPress={() => handleToggleLobbyCategory(cat)}
                          style={[
                            styles.lobbyCatChip,
                            on && { backgroundColor: CATEGORY_META[cat].tint, borderColor: '#f4e6b4' },
                          ]}
                        >
                          <Text style={[styles.lobbyCatText, on && styles.lobbyCatTextOn]}>
                            {CATEGORY_META[cat].label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>

                  <View style={styles.lobbyMetaControls}>
                    <Pressable onPress={handleToggleLobbyMode} style={styles.lobbySmallChip}>
                      <Text style={styles.lobbySmallChipText}>
                        Mode: {mode === 'sequence' ? 'Sequence' : 'Random'}
                      </Text>
                    </Pressable>

                    {!wsConnected && (
                      <>
                        <Pressable
                          onPress={() => handleSwitchPracticeBot(primaryBotId === 'loki' ? 'valor' : 'loki')}
                          style={[
                            styles.lobbySmallChip,
                            primaryBotId === 'loki' && styles.lobbyLokiChip,
                          ]}
                        >
                          <Text style={styles.lobbySmallChipText}>
                            Rival: {primaryBotId === 'loki' ? 'Loki (1950 VP)' : 'Valor (Chill)'}
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            hapticSelect();
                            setBotDifficulty((d) =>
                              d === 'casual' ? 'sharp' : d === 'sharp' ? 'grandmaster' : 'casual',
                            );
                          }}
                          style={styles.lobbySmallChip}
                        >
                          <Text style={styles.lobbySmallChipText}>
                            Bots: {botDifficulty === 'casual' ? 'Casual' : botDifficulty === 'sharp' ? 'Sharp' : 'Grandmaster'}
                          </Text>
                        </Pressable>
                      </>
                    )}
                  </View>

                  {(wsConnected ? seats.length > 1 : seats.length > 2) && (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.lobbyChipRow}
                    >
                      {seats
                        .filter((s) => s.playerId !== hostId)
                        .map((s) => (
                          <Pressable
                            key={s.playerId}
                            onPress={() => handleKickSeat(s.playerId)}
                            style={styles.kickSeatChip}
                          >
                            <Text style={styles.kickSeatText}>{s.username} ×</Text>
                          </Pressable>
                        ))}
                    </ScrollView>
                  )}
                </View>
              )}

              {isHost ? (
                <Pressable
                  onPress={handleHostStart}
                  disabled={seats.length < 2}
                  style={({ pressed }) => [
                    styles.startBtn,
                    seats.length < 2 && styles.startBtnDisabled,
                    pressed && seats.length >= 2 && styles.pressed,
                  ]}
                >
                  <Text style={styles.startBtnText}>
                    {seats.length < 2 ? 'Need 2+ Players to Start' : 'Start Match'}
                  </Text>
                </Pressable>
              ) : (
                <View style={styles.waitingHostPill}>
                  <Text style={styles.waitingHostText}>Waiting for host to start...</Text>
                </View>
              )}
            </View>
          ) : (
            <>
              {/* Chalkboard Question Card (docked inside board top-center during mobile landscape play) */}
              {(!isLandscape || isDesktopWeb) && (
                <View style={styles.chalkboard}>
                  <View style={styles.chalkMeta}>
                    <Text style={styles.chalkMetaText}>
                      {CATEGORY_META[currentPrompt.category].label.toUpperCase()}
                    </Text>
                    <View style={styles.chalkMetaBadges}>
                      {clockSiphonActive && (
                        <View style={styles.siphonChalkPill}>
                          <ClockSiphonBoltIcon size={11} color="#fff2c2" />
                          <Text style={styles.siphonChalkText}>
                            CLOCK SIPHON -{Math.max(1, Math.round(clockSiphonShrinkMs / 1000))}s
                          </Text>
                        </View>
                      )}
                      <Text style={styles.poolBadge}>
                        {currentPrompt.poolSize === 'open'
                          ? 'Any valid answer'
                          : currentPrompt.poolSize === 'medium'
                            ? 'Open + curated'
                            : 'Tight list'}{' '}
                        · {lifecycle.validAnswers}/{lifecycle.maxAnswers}
                        {lifecycle.extensionsUsed > 0 ? ' · +HOT' : ''} · {Math.round(totalTurnMs / 1000)}s
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.chalkPrompt}>{currentPrompt.text}</Text>
                  {currentPrompt.visualClue && <VisualClueBanner clue={currentPrompt.visualClue} />}
                  <View style={styles.notches}>
                    {(() => {
                      const notchCount = Math.min(12, Math.max(1, lifecycle.maxAnswers));
                      const filledNotches =
                        lifecycle.maxAnswers <= 12
                          ? lifecycle.validAnswers
                          : Math.round((lifecycle.validAnswers / lifecycle.maxAnswers) * notchCount);
                      return Array.from({ length: notchCount }).map((_, i) => (
                        <View
                          key={i}
                          style={[styles.notch, i < filledNotches && styles.notchUsed]}
                        />
                      ));
                    })()}
                  </View>
                </View>
              )}

              {/* Desktop Web Inline Standings Card */}
              {isDesktopWeb && standings.length > 0 && (
                <View style={styles.desktopStandingsCard}>
                  <Text style={styles.desktopStandingsTitle}>LIVE STANDINGS</Text>
                  {standings.slice(0, 6).map((entry, idx) => {
                    const seat = seats.find((s) => s.playerId === entry.playerId);
                    return (
                      <View
                        key={entry.playerId}
                        style={[styles.desktopStandingRow, idx === 0 && styles.desktopStandingTop]}
                      >
                        <Text style={styles.desktopStandingRank}>#{idx + 1}</Text>
                        <Text style={styles.desktopStandingName} numberOfLines={1}>
                          {seat?.username ?? entry.playerId}
                        </Text>
                        <Text style={styles.desktopStandingPts}>{entry.points} pts</Text>
                      </View>
                    );
                  })}
                </View>
              )}

              {/* Spectator Banner OR Pre-Typeable Desk Keyboard */}
              {isSpectator ? (
                <View style={styles.spectatorBar}>
                  <Text style={styles.spectatorTitle}>Spectating live match</Text>
                  <Text style={styles.spectatorSub}>
                    This table already started. You will automatically sit in next round.
                  </Text>
                </View>
              ) : (
                <>
                  <View style={styles.actionStripRow}>
                    <View style={{ flex: 1 }}>
                      <DrawnHistoryStrip
                        entries={drawnHistory}
                        compact={isLandscape && !isDesktopWeb}
                        onOpenFullHistory={() => {
                          hapticSelect();
                          setTopDrawerTab('history');
                          setShowStandingsDrawer(true);
                        }}
                      />
                    </View>
                    {!wsConnected && (
                      <Pressable
                        onPress={handleSkipTurn}
                        disabled={!isYourTurn}
                        style={({ pressed }) => [
                          styles.skipIconBtn,
                          !isYourTurn && styles.actionBtnDisabled,
                          pressed && isYourTurn && styles.pressed,
                        ]}
                        accessibilityLabel="Skip Turn"
                      >
                        <SkipTurnIcon size={14} color="#f4e6b4" />
                        <Text style={styles.skipIconText}>Skip</Text>
                      </Pressable>
                    )}
                    {myLeaves === 1 && (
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
                    onChangeText={handleTypingChange}
                    onSubmit={() => handleSubmit()}
                    useSystemKeyboard={useSystemKeyboard}
                    onToggleSystemKeyboard={() => setUseSystemKeyboard((v) => !v)}
                    canSubmit={isYourTurn}
                    isValidating={isValidating}
                    missShakeTrigger={missShakeTrigger}
                    typingLocked={matchStatus !== 'playing'}
                    landscapeSplit={isLandscape && !isDesktopWeb}
                    desktopWeb={isDesktopWeb}
                    suggestions={suggestions}
                    onSelectSuggestion={(canonical) => {
                      handleTypingChange(canonical);
                      if (isYourTurn) {
                        handleSubmit(canonical);
                      }
                    }}
                  />
                  {isDesktopWeb && (
                    <View style={styles.desktopShortcutBar}>
                      <Text style={styles.desktopShortcutText} numberOfLines={1}>
                        Enter Draw · Esc Clear
                        {!wsConnected ? ' · Alt+S Skip' : ''}
                        {myLeaves === 1 ? ' · Alt+B Bye' : ''} · Alt+1-3 React · / Focus
                      </Text>
                    </View>
                  )}
                </>
              )}
            </>
          )}
        </View>
        )}
      </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
    </PushTopDrawer>
    </PushBottomDrawer>
  );
}

const styles = StyleSheet.create({
  deskBg: {
    flex: 1,
    backgroundColor: COLORS.woodMid,
  },
  deskBgMyTurn: {
    backgroundColor: '#a66232',
  },
  root: {
    flex: 1,
    padding: 6,
    gap: 6,
  },
  rootLandscape: { flexDirection: 'row' },
  rootPortrait: { flexDirection: 'column' },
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
    top: 8,
    left: 8,
    right: 8,
    flexDirection: 'row',
    gap: 6,
    zIndex: 25,
  },
  floatBtn: {
    height: 32,
    minWidth: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(248, 242, 230, 0.94)',
    borderWidth: 1.5,
    borderColor: 'rgba(34, 48, 62, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatPill: { paddingHorizontal: 10 },
  floatAdd: {
    backgroundColor: '#e7f4ea',
    borderColor: COLORS.clover,
  },
  floatBtnText: { fontSize: 12, fontWeight: '800', color: COLORS.ink },
  floatAddText: { fontSize: 11.5, fontWeight: '900', color: COLORS.cloverDeep },
  inkMark: {
    position: 'absolute',
    borderWidth: 2,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    opacity: 0.24,
    zIndex: 2,
  },
  inkMarkText: { fontSize: 9.5, fontWeight: '900', textTransform: 'uppercase' },
  arena: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 26,
    marginBottom: 22,
  },
  seatPos: {
    position: 'absolute',
    width: 88,
    alignItems: 'center',
    zIndex: 10,
  },
  stampPopup: {
    position: 'absolute',
    alignSelf: 'center',
    top: '42%',
    backgroundColor: 'rgba(255, 250, 240, 0.97)',
    borderWidth: 3,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: 'center',
    zIndex: 35,
    transform: [{ rotate: '-5deg' }],
  },
  stampTitle: { fontSize: 19, fontWeight: '900', letterSpacing: 0.6 },
  stampSub: { fontSize: 11.5, fontWeight: '700', color: COLORS.ink, marginTop: 2 },
  sideRail: { gap: 6 },
  sideRailLandscape: { width: 312, justifyContent: 'space-between' },
  sideRailDesktop: { width: 392, justifyContent: 'space-between', gap: 10 },
  desktopStandingsCard: {
    backgroundColor: 'rgba(255, 250, 238, 0.94)',
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 14,
    padding: 10,
    gap: 5,
  },
  desktopStandingsTitle: {
    fontSize: 10,
    fontWeight: '900',
    color: COLORS.inkSoft,
    letterSpacing: 1.1,
  },
  desktopStandingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 3,
    paddingHorizontal: 6,
    borderRadius: 8,
  },
  desktopStandingTop: {
    backgroundColor: '#f5e8c2',
  },
  desktopStandingRank: {
    width: 24,
    fontSize: 11.5,
    fontWeight: '900',
    color: COLORS.cloverDeep,
  },
  desktopStandingName: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.ink,
  },
  desktopStandingPts: {
    fontSize: 12,
    fontWeight: '900',
    color: COLORS.ink,
  },
  lobbyPanel: {
    backgroundColor: COLORS.chalkBg,
    borderWidth: 3,
    borderColor: COLORS.chalkFrame,
    borderRadius: 18,
    padding: 14,
    gap: 8,
  },
  lobbyTitle: {
    color: COLORS.chalkText,
    fontSize: 17,
    fontWeight: '900',
  },
  lobbySub: {
    color: COLORS.chalkDim,
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '600',
  },
  startBtn: {
    marginTop: 4,
    backgroundColor: COLORS.clover,
    borderWidth: 2,
    borderColor: '#f4e6b4',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  startBtnDisabled: {
    backgroundColor: '#3f5246',
    borderColor: '#62766a',
    opacity: 0.75,
  },
  startBtnText: {
    color: '#fffdf7',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  waitingHostPill: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  waitingHostText: {
    color: '#f4e6b4',
    fontSize: 13,
    fontWeight: '800',
  },
  chalkboard: {
    backgroundColor: COLORS.chalkBg,
    borderWidth: 3,
    borderColor: COLORS.chalkFrame,
    borderRadius: 15,
    padding: 9,
    gap: 5,
  },
  chalkMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  chalkMetaText: { color: COLORS.chalkDim, fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  poolBadge: {
    color: '#f4e6b4',
    fontSize: 10,
    fontWeight: '800',
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
  },
  chalkPrompt: { color: COLORS.chalkText, fontSize: 15.5, fontWeight: '800', lineHeight: 19.5 },
  notches: { flexDirection: 'row', gap: 4 },
  notch: { flex: 1, height: 4, borderRadius: 2, backgroundColor: 'rgba(244,241,230,0.22)' },
  notchUsed: { backgroundColor: '#f0e8d0' },
  ledger: {
    flex: 1,
    backgroundColor: COLORS.boardPaper,
    borderWidth: 2,
    borderColor: '#c9b799',
    borderRadius: 14,
    padding: 9,
    gap: 4,
  },
  ledgerTitle: { fontSize: 13.5, fontWeight: '900', color: COLORS.ink, marginBottom: 2 },
  lbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#fffdf8',
    borderWidth: 1,
    borderColor: '#d9cbb3',
    borderRadius: 9,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  lbRowTop: { backgroundColor: '#fff9e5', borderColor: '#e2be5f' },
  lbRank: { fontSize: 11, fontWeight: '900', color: COLORS.inkSoft, width: 22 },
  lbName: { flex: 1, fontSize: 12, fontWeight: '800', color: COLORS.ink },
  lbPts: { fontSize: 12, fontWeight: '900', color: COLORS.ink },
  spectatorBar: {
    backgroundColor: COLORS.chalkBg,
    borderWidth: 2,
    borderColor: COLORS.brass,
    borderRadius: 14,
    padding: 12,
    gap: 3,
  },
  spectatorTitle: { color: '#f4e6b4', fontSize: 13.5, fontWeight: '900' },
  spectatorSub: { color: COLORS.chalkDim, fontSize: 11.5, fontWeight: '600' },
  standingsDrawer: {
    flex: 1,
    gap: 6,
  },
  drawerHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  drawerClose: {
    fontSize: 13,
    fontWeight: '900',
    color: COLORS.cloverDeep,
  },
  drawerTabRow: {
    flexDirection: 'row',
    gap: 6,
  },
  drawerTab: {
    backgroundColor: '#efe2c8',
    borderWidth: 1.5,
    borderColor: '#c9b799',
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  drawerTabActive: {
    backgroundColor: COLORS.chalkBg,
    borderColor: COLORS.brass,
  },
  drawerTabText: {
    fontSize: 12,
    fontWeight: '900',
    color: COLORS.ink,
  },
  drawerTabTextActive: {
    color: '#f4e6b4',
  },
  drawerSubHint: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.inkSoft,
    marginBottom: 2,
  },
  historyDot: {
    width: 8,
    height: 8,
    borderRadius: 99,
  },
  historyBy: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  retryPill: {
    backgroundColor: '#fdf0ed',
    borderWidth: 1.5,
    borderColor: COLORS.rarity.drawn_once,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  retryText: {
    color: '#9c2516',
    fontSize: 12,
    fontWeight: '800',
  },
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
  lobbyTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  qrChipBtn: {
    backgroundColor: COLORS.brass,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  qrChipText: {
    color: COLORS.ink,
    fontSize: 11.5,
    fontWeight: '900',
  },
  hostControlsWrap: {
    gap: 6,
  },
  lobbyChipRow: {
    flexDirection: 'row',
    gap: 5,
    paddingVertical: 1,
  },
  lobbyCatChip: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1.4,
    borderColor: 'rgba(255,255,255,0.22)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  lobbyCatText: {
    color: COLORS.chalkDim,
    fontSize: 11,
    fontWeight: '800',
  },
  lobbyCatTextOn: {
    color: COLORS.ink,
  },
  lobbyMetaControls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  lobbySmallChip: {
    backgroundColor: 'rgba(244,230,180,0.16)',
    borderWidth: 1.2,
    borderColor: COLORS.brass,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  lobbySmallChipText: {
    color: '#f4e6b4',
    fontSize: 11,
    fontWeight: '800',
  },
  kickSeatChip: {
    backgroundColor: 'rgba(197,58,39,0.22)',
    borderWidth: 1.2,
    borderColor: '#e57b6c',
    borderRadius: 99,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  kickSeatText: {
    color: '#ffd7d0',
    fontSize: 10.5,
    fontWeight: '800',
  },
  qrDrawer: {
    gap: 12,
  },
  qrCenter: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  qrCodeBig: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.ink,
    letterSpacing: 1.2,
  },
  qrUrlText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  botDeskSlot: {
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
    backgroundColor: 'rgba(28, 19, 32, 0.86)',
    borderColor: 'rgba(217, 159, 56, 0.55)',
  },
  floatBtnTextDark: {
    color: '#f7e9c8',
  },
  arenaWithBot: {
    marginTop: 4,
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
  floatingRetryWrap: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 44,
    alignItems: 'center',
    zIndex: 30,
  },
  lobbyLokiChip: {
    backgroundColor: 'rgba(197, 58, 39, 0.28)',
    borderColor: '#ff7058',
  },
  chalkMetaBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  siphonChalkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#c53a27',
    borderWidth: 1,
    borderColor: '#ffd46b',
    borderRadius: 99,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  siphonChalkText: {
    color: '#fff6dc',
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.5,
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
  actionBtnDisabled: {
    opacity: 0.42,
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
  floatingRightGroup: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  floatProjectorBtn: {
    backgroundColor: COLORS.chalkBg,
    borderColor: COLORS.brass,
  },
  floatProjectorText: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#f4e6b4',
  },
  lobbyActionBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  projectorChipBtn: {
    backgroundColor: 'rgba(244, 230, 180, 0.16)',
    borderWidth: 1.5,
    borderColor: COLORS.brass,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  projectorChipText: {
    color: '#f4e6b4',
    fontSize: 11.5,
    fontWeight: '900',
  },
  rootProjector: {
    padding: 12,
  },
  boardCardProjector: {
    borderWidth: 3,
    borderColor: COLORS.brassDark,
  },
  arenaProjector: {
    marginTop: 24,
    marginBottom: 38,
  },
  projectorTopBar: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 14,
    paddingHorizontal: 16,
    paddingTop: 14,
    zIndex: 25,
  },
  projectorPromptCard: {
    flex: 1,
    backgroundColor: COLORS.chalkBg,
    borderWidth: 3,
    borderColor: COLORS.brass,
    borderRadius: 18,
    paddingHorizontal: 20,
    paddingVertical: 14,
    justifyContent: 'center',
    gap: 6,
  },
  projectorPromptMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  projectorPromptCat: {
    color: '#f4e6b4',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1.4,
  },
  projectorPromptPool: {
    color: COLORS.chalkDim,
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  projectorPromptText: {
    color: COLORS.chalkText,
    fontSize: 28,
    fontWeight: '900',
    lineHeight: 34,
  },
  projectorJoinStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: 'rgba(255, 250, 238, 0.97)',
    borderWidth: 3,
    borderColor: COLORS.ink,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  projectorJoinMeta: {
    gap: 3,
    minWidth: 160,
    maxWidth: 220,
  },
  projectorLiveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  projectorLiveDot: {
    width: 8,
    height: 8,
    borderRadius: 99,
    backgroundColor: '#2ba84a',
  },
  projectorLiveText: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.cloverDeep,
    letterSpacing: 0.7,
    fontVariant: ['tabular-nums'],
  },
  projectorCodeBig: {
    fontSize: 30,
    fontWeight: '900',
    color: COLORS.ink,
    letterSpacing: 2,
    lineHeight: 34,
    fontVariant: ['tabular-nums'],
  },
  projectorJoinUrl: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.inkSoft,
  },
  exitProjectorBtn: {
    marginTop: 4,
    alignSelf: 'flex-start',
    backgroundColor: '#efe2c8',
    borderWidth: 1.5,
    borderColor: COLORS.inkSoft,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  exitProjectorText: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.ink,
  },
  projectorBottomStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    backgroundColor: 'rgba(29, 50, 39, 0.94)',
    borderTopWidth: 2,
    borderTopColor: COLORS.brass,
    paddingHorizontal: 18,
    paddingVertical: 10,
    zIndex: 25,
  },
  projectorStandingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  projectorLeaderChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 253, 247, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(244, 230, 180, 0.3)',
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  projectorLeaderChipFirst: {
    backgroundColor: 'rgba(213, 163, 66, 0.28)',
    borderColor: COLORS.brass,
  },
  projectorLeaderRank: {
    color: '#f4e6b4',
    fontSize: 12,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  projectorLeaderName: {
    color: COLORS.chalkText,
    fontSize: 13,
    fontWeight: '800',
    maxWidth: 120,
  },
  projectorLeaderPts: {
    color: '#f5d87a',
    fontSize: 13,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  projectorRecentWords: {
    color: COLORS.chalkDim,
    fontSize: 12.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  pressed: { transform: [{ scale: 0.97 }] },
});
