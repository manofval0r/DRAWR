import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import {
  ALL_QUESTION_PACKS,
  CachedLeaderboard,
  LOKI_MIN_VP_MULTIPLIER,
  computeBotTurnTiming,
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
  shuffleQuestions,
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
} from '@deepcut/shared';
import {
  type ActiveReactionBurst,
} from '../../src/components/ChalkReactions';
import { type DrawnWordEntry } from '../../src/components/DrawnHistoryStrip';
import { type ClockRarityStamp } from '../../src/components/MechanicalClock';
import { CircleView } from '../../src/far/CircleView';
import { rotateSeatsForViewer } from '../../src/crew-layout';
import {
  customPackToQuestion,
  getCustomPackById,
  type CustomPromptPack,
} from '../../src/custom-packs';
import { hapticImpact, hapticNotify, hapticSelect } from '../../src/haptics';
import { recordDrawnOnceDiscovery } from '../../src/ledger';
import { DEFAULT_LOCKER, loadLockerSelection } from '../../src/locker';
import { loadMatchHistory, recordMatchHistory, type MatchOutcomeBadge } from '../../src/match-history';
import { recordProgressEvent } from '../../src/progress-store';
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
import { playAcceptChime, playSound, setBgmEnabled, setBgmTrack, setSoundEnabled, startBgm } from '../../src/sound';
import { CATEGORY_META, COLORS } from '../../src/theme';
import { useKeyboardInset } from '../../src/useKeyboardInset';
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
  useWindowDimensions();
  const keyboardInset = useKeyboardInset({ includeAndroid: true });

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
  const [activeBotPersona] = useState<BotPersonaId>(initialBot);
  const [botDifficulty] = useState<'casual' | 'sharp' | 'grandmaster'>(
    initialBot === 'loki' ? 'grandmaster' : 'sharp',
  );
  const [showQrDrawer, setShowQrDrawer] = useState(false);
  const [wsReconnecting, setWsReconnecting] = useState(false);
  const [, setWsReconnectAttempt] = useState(0);
  const manualDisconnectRef = useRef(false);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wsCleanupRef = useRef<(() => void) | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [customSayonaraMessage, setCustomSayonaraMessage] = useState(DEFAULT_SAYONARA_MESSAGE);
  const [sayonaraBanner, setSayonaraBanner] = useState<string | null>(null);
  const [, setBotSpeechText] = useState<string>(() =>
    pickBotQuip({ bot: initialBot, event: 'match_start' }),
  );
  const [, setClockSiphonActive] = useState(false);
  const [, setClockSiphonShrinkMs] = useState(0);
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
    shuffleQuestions(filteredPool),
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
  const [typingAssist, setTypingAssist] = useState<TypingAssistMode>('rescue_only');
  const [showStandingsDrawer, setShowStandingsDrawer] = useState(false);
  const [] = useState<'standings' | 'history'>('standings');
  const [drawnHistory, setDrawnHistory] = useState<DrawnWordEntry[]>([]);
  const [, setLocker] = useState(DEFAULT_LOCKER);
  const [reactions, setReactions] = useState<ActiveReactionBurst[]>([]);
  const lastPromptIdRef = useRef<string | null>(null);
  const questionNumberRef = useRef<number>(1);

  // Exact full-circle clock + grace period state (authoritative server wall-clock synced)
  const [totalTurnMs, setTotalTurnMs] = useState(30_000);
  const [remainingMs, setRemainingMs] = useState(30_000);
  const [, setTotalGraceMs] = useState(2_200);
  const [graceRemainingMs, setGraceRemainingMs] = useState(2_200);
  const [lossTrigger, setLossTrigger] = useState(0);
  const clockOffsetMsRef = useRef(0);
  const serverTurnIdRef = useRef<number | null>(null);
  const localTurnEndsAtRef = useRef<number | null>(null);
  const localGraceEndsAtRef = useRef<number | null>(null);
  const totalGraceMsRef = useRef(2_200);

  const [] = useState({ width: 320, height: 320 });
  const [, setStampBanner] = useState<{
    title: string;
    sub: string;
    color: string;
  } | null>(null);
  const [, setClockRarityStamp] = useState<ClockRarityStamp | null>(null);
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
  const [, setInkMarks] = useState<Array<{ id: string; text: string; color: string }>>([]);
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
                      data.reason === 'duplicate'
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

        void loadSettings(AsyncStorage).then((appSettings) => {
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
      wsRef.current.send(JSON.stringify({ type: 'add_bot' }));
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

    const freshDeck = shuffleQuestions(filteredPool, currentPrompt?.id);
    setShuffledDeck(freshDeck);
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

    const firstPrompt = freshDeck[0] ?? currentPrompt;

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
    const updatedSeats = seatsRef.current.map((s) =>
      s.playerId === expiredPlayerId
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
          const reshuffled = shuffleQuestions(filteredPool, currentPrompt?.id);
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
        advanceTurn(fresh, updatedSeats);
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
    setShuffledDeck(shuffleQuestions(filteredPool, currentPrompt?.id));
    setPromptIdx(0);
    setMatchStatus('waiting');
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

    const pool = currentPrompt.answers.filter(
      (a) => !usedKeysRef.current.has(normalizeGuess(a.canonical)),
    );
    const tierPool = isLokiTurn
      ? pool.filter((a) => a.baseRarityScore >= 0.58)
      : isValorTurn
        ? pool.filter((a) => a.baseRarityScore <= 0.65)
        : botDifficulty === 'casual'
          ? pool.filter((a) => a.baseRarityScore <= 0.55)
          : botDifficulty === 'grandmaster'
            ? pool.filter((a) => a.baseRarityScore >= 0.6)
            : pool;
    const effectivePool = tierPool.length > 0 ? tierPool : pool;
    const chosen = effectivePool[Math.floor(Math.random() * effectivePool.length)];

    if (!chosen) {
      // Let them think and run into grace/timeout naturally when all answers are exhausted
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
        const reshuffled = shuffleQuestions(filteredPool, currentPrompt?.id);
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
      advanceTurn(fresh, updatedSeats);
    } else {
      setLifecycle(nextLifecycle);
      advanceTurn(nextLifecycle, updatedSeats);
    }
  };

  // Players can ALWAYS pre-type; only broadcast live keystrokes when it's YOUR turn (60ms throttled)!
  const serverHostRef = useRef<string | undefined>(undefined);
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
      if (remote === null) {
        remoteUnreachable = true;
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
            ? 'Judge unreachable — check connection or try another.'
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
      const reshuffled = shuffleQuestions(filteredPool, currentPrompt?.id);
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

  const inviteUrl = buildWebUrl(`/c/${code}`);
  const shortJoinPath = inviteUrl.replace(/^https?:\/\//i, '');
  const myLeaves = seats.find((x) => x.playerId === profile?.playerId)?.leaves ?? 0;

  return (
      <CircleView
        systemKeyboard={useSystemKeyboard}
        keyboardInset={keyboardInset}
        code={code}
        inviteUrl={inviteUrl}
        shortJoinPath={shortJoinPath}
        wsReconnecting={wsReconnecting}
        matchStatus={matchStatus}
        isHost={isHost}
        isSpectator={isSpectator}
        isProjectorMode={isProjectorMode}
        isYourTurn={isYourTurn}
        isValidating={isValidating}
        missShakeTrigger={missShakeTrigger}
        myPlayerId={profile?.playerId}
        myLeaves={myLeaves}
        mode={mode}
        categories={categories}
        currentPrompt={currentPrompt}
        onKick={handleKickSeat}
        displaySeats={displaySeats}
        activePlayerId={activePlayerId}
        drawnHistory={drawnHistory}
        remainingMs={remainingMs}
        totalTurnMs={totalTurnMs}
        graceRemainingMs={graceRemainingMs}
        lossTrigger={lossTrigger}
        beatNonce={intensity.beatNonce}
        draft={draft}
        suggestions={suggestions.map((s) => s.canonical)}
        retryNotice={retryNotice}
        sayonaraBanner={sayonaraBanner}
        copiedLink={copiedLink}
        reactions={reactions}
        winners={matchWinners}
        olaDelta={myOlaDelta}
        lifecycleValid={lifecycle.validAnswers}
        lifecycleMax={lifecycle.maxAnswers}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        onShareInvite={handleShareInvite}
        onToggleProjector={handleToggleProjectorMode}
        onToggleCategory={handleToggleLobbyCategory}
        onSetCategories={(nextCats) => {
          if (nextCats.length > 0) setCategories(nextCats);
        }}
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
