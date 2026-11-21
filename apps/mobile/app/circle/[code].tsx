import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import {
  ALL_QUESTION_PACKS,
  CachedLeaderboard,
  computeGraceDurationMs,
  computeMultiplayerOlaDeltas,
  computeTurnTimerPlan,
  createQuestionLifecycle,
  findCuratedMatch,
  getAutocompleteSuggestions,
  getClockUrgencyPhase,
  getQuestionsForCategories,
  normalizeGuess,
  pickNextTurnPlayer,
  recordQuestionOutcome,
  resolveMatchWinners,
  scoreAnswer,
  shuffleQuestions,
  type CategoryId,
  type CuratedQuestion,
  type MatchWinners,
  type OlaDeltaResult,
  type PlayerSeat,
  type RarityTier,
  type ReactionId,
  type TurnMode,
} from '@deepcut/shared';
import { CategoryBoardArt } from '../../src/components/CategoryBoardArt';
import {
  ChalkReactionBar,
  ChalkReactionOverlay,
  type ActiveReactionBurst,
} from '../../src/components/ChalkReactions';
import { DeskKeyboard } from '../../src/components/DeskKeyboard';
import { DrawnHistoryStrip, type DrawnWordEntry } from '../../src/components/DrawnHistoryStrip';
import { MechanicalClock } from '../../src/components/MechanicalClock';
import { PostMatchPodium } from '../../src/components/PostMatchPodium';
import { PushBottomDrawer } from '../../src/components/PushBottomDrawer';
import { PushTopDrawer } from '../../src/components/PushTopDrawer';
import { QrCodeSvg } from '../../src/components/QrCodeSvg';
import { CrewSeatAvatar } from '../../src/components/RankGlyphAvatar';
import {
  BackArrowIcon,
  ChevronDownIcon,
  ChevronUpIcon,
} from '../../src/components/UiIcons';
import { computeCrewPositions } from '../../src/crew-layout';
import {
  customPackToQuestion,
  getCustomPackById,
  type CustomPromptPack,
} from '../../src/custom-packs';
import { hapticImpact, hapticNotify, hapticSelect } from '../../src/haptics';
import { recordDrawnOnceDiscovery } from '../../src/ledger';
import { DEFAULT_LOCKER, loadLockerSelection, resolveActiveDeskTheme } from '../../src/locker';
import { recordMatchHistory, type MatchOutcomeBadge } from '../../src/match-history';
import { recordProgressEvent } from '../../src/progress-store';
import { loadGuestProfile, saveGuestProfile, type GuestProfile } from '../../src/profile';
import {
  getServerBaseUrls,
  syncGlobalOlaStanding,
  validateAnswerOnline,
} from '../../src/server-client';
import { loadSettings, type TypingAssistMode } from '../../src/settings';
import { playSound, setSoundEnabled } from '../../src/sound';
import { CATEGORY_META, COLORS } from '../../src/theme';

const EXTRA_BOT_ROSTER: Array<{ id: string; name: string; ola: number }> = [
  { id: 'bot_amina', name: 'Amina', ola: 1840 },
  { id: 'bot_kofi', name: 'Kofi', ola: 1380 },
  { id: 'bot_nadia', name: 'Nadia', ola: 1620 },
  { id: 'bot_sam', name: 'Sam', ola: 1140 },
  { id: 'bot_bola', name: 'Bola', ola: 2110 },
  { id: 'bot_zara', name: 'Zara', ola: 980 },
  { id: 'bot_dev', name: 'Dev', ola: 1450 },
  { id: 'bot_maya', name: 'Maya', ola: 1710 },
  { id: 'bot_leo', name: 'Leo', ola: 1210 },
];

export default function CircleBoardScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    code?: string;
    practice?: string;
    mode?: TurnMode;
    cats?: string;
    spectate?: string;
    customPackId?: string;
  }>();
  const { width, height } = useWindowDimensions();
  const isDesktopWeb = Platform.OS === 'web' && width >= 900;
  const isLandscape = width > height;

  const code = (params.code ?? 'K7M2').toUpperCase();
  const initialMode: TurnMode = params.mode === 'random' ? 'random' : 'sequence';
  const initialCategories = useMemo<CategoryId[]>(() => {
    if (!params.cats) return ['countries', 'sports', 'movies', 'superheroes'];
    const parsed = params.cats.split(',').filter((c): c is CategoryId => c in CATEGORY_META);
    return parsed.length > 0 ? parsed : ['countries', 'korea', 'movies'];
  }, [params.cats]);

  const [mode, setMode] = useState<TurnMode>(initialMode);
  const [categories, setCategories] = useState<CategoryId[]>(initialCategories);
  const [customPack, setCustomPack] = useState<CustomPromptPack | null>(null);
  const [botDifficulty, setBotDifficulty] = useState<'casual' | 'sharp' | 'grandmaster'>('sharp');
  const [showQrDrawer, setShowQrDrawer] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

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

  const [profile, setProfile] = useState<GuestProfile | null>(null);
  const [matchStatus, setMatchStatus] = useState<'waiting' | 'playing' | 'finished'>(
    params.spectate === '1' ? 'playing' : 'waiting',
  );
  const [isSpectator, setIsSpectator] = useState(params.spectate === '1');
  const [hostId, setHostId] = useState<string | null>(null);
  const [seats, setSeats] = useState<PlayerSeat[]>([]);
  const [activePlayerId, setActivePlayerId] = useState<string>('');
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
  const [topDrawerTab, setTopDrawerTab] = useState<'standings' | 'history'>('standings');
  const [drawnHistory, setDrawnHistory] = useState<DrawnWordEntry[]>([]);
  const [locker, setLocker] = useState(DEFAULT_LOCKER);
  const [reactions, setReactions] = useState<ActiveReactionBurst[]>([]);
  const lastUrgentSecRef = useRef<number>(-1);
  const lastPromptIdRef = useRef<string | null>(null);

  // Exact full-circle clock + grace period state
  const [totalTurnMs, setTotalTurnMs] = useState(30_000);
  const [remainingMs, setRemainingMs] = useState(30_000);
  const [totalGraceMs, setTotalGraceMs] = useState(2_200);
  const [graceRemainingMs, setGraceRemainingMs] = useState(2_200);
  const [lossTrigger, setLossTrigger] = useState(0);

  const [arenaSize, setArenaSize] = useState({ width: 320, height: 320 });
  const [stampBanner, setStampBanner] = useState<{
    title: string;
    sub: string;
    color: string;
  } | null>(null);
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
      setTypingAssist(s.typingAssist);
      setSoundEnabled(s.soundEnabled);
      setUseSystemKeyboard(s.defaultSystemKeyboard);
    });
    void loadLockerSelection(AsyncStorage).then(setLocker);
    void loadGuestProfile(AsyncStorage).then((p) => {
      setProfile(p);

      if (params.spectate === '1') {
        // Spectating an already-running table
        const runningSeats: PlayerSeat[] = EXTRA_BOT_ROSTER.slice(0, 4).map((b, i) => ({
          playerId: b.id,
          username: b.name,
          mascot: 'owl',
          ola: b.ola,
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

      const initialSeats: PlayerSeat[] = [
        {
          playerId: p.playerId,
          username: p.username,
          mascot: p.mascot,
          ola: p.ola,
          joinedAt: 1,
          connected: true,
          readyForNext: true,
          leaves: 3,
          points: 0,
          lastWord: null,
          lastTier: null,
          liveTyping: '',
        },
        // In practice sandbox, start with 1 friend seated so host can immediately hit Start or add up to 10!
        ...(params.practice === '1'
          ? [
              {
                playerId: EXTRA_BOT_ROSTER[0]!.id,
                username: EXTRA_BOT_ROSTER[0]!.name,
                mascot: 'owl' as const,
                ola: EXTRA_BOT_ROSTER[0]!.ola,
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
        void loadSettings(AsyncStorage).then((appSettings) => {
          try {
            const { ws } = getServerBaseUrls(appSettings.serverHost);
            const socket = new WebSocket(`${ws}/?code=${code}`);
            wsRef.current = socket;
            socket.onopen = () => {
              setWsConnected(true);
              socket.send(
                JSON.stringify({
                  type: 'join',
                  playerId: p.playerId,
                  username: p.username,
                  mascot: p.mascot,
                }),
              );
            };
            socket.onclose = () => {
              setWsConnected(false);
            };
            socket.onerror = () => {
              setWsConnected(false);
            };
            socket.onmessage = (evt) => {
              try {
                const data = JSON.parse(String(evt.data));
                if (data.type === 'room_state' && data.snapshot) {
                  const snap = data.snapshot;
                  setSeats(snap.seats);
                  setHostId(snap.hostId);
                  setMatchStatus(snap.status);
                  if (Array.isArray(snap.config?.categories) && snap.config.categories.length > 0) {
                    setCategories(snap.config.categories);
                  }
                  if (snap.config?.mode === 'sequence' || snap.config?.mode === 'random') {
                    setMode(snap.config.mode);
                  }
                  if (snap.activePlayerId) setActivePlayerId(snap.activePlayerId);
                  if (snap.turnDurationMs) {
                    setTotalTurnMs(snap.turnDurationMs);
                    setRemainingMs(snap.turnDurationMs);
                  }
                  if (snap.graceDurationMs) {
                    setTotalGraceMs(snap.graceDurationMs);
                    setGraceRemainingMs(snap.graceDurationMs);
                  }
                  if (snap.currentQuestion?.id) {
                    if (lastPromptIdRef.current && lastPromptIdRef.current !== snap.currentQuestion.id) {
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
                    snap.status === 'playing' &&
                    !snap.seats.some((s: PlayerSeat) => s.playerId === p.playerId);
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
                    setRetryNotice(
                      data.reason === 'duplicate'
                        ? `"${data.word}" already drawn. Try another.`
                        : `"${data.word}" did not match. Keep trying.`,
                    );
                  } else if (data.valid) {
                    usedKeysRef.current.add(normalizeGuess(String(data.word ?? '')));
                    playSound(data.leavesInkMark ? 'rareStamp' : 'accept');
                    setDrawnHistory((prev) => [
                      ...prev,
                      {
                        id: `${normalizeGuess(String(data.word ?? ''))}-${Date.now()}`,
                        word: String(data.word ?? ''),
                        tier: (data.tier as RarityTier) ?? 'common',
                        points: Number(data.points ?? 1),
                        playerName: String(data.username ?? data.playerId ?? 'Player'),
                      },
                    ]);
                    if (data.playerId === p.playerId) {
                      setDraft('');
                      setRetryNotice(null);
                    }
                    if (data.leavesInkMark && data.tier) {
                      hapticNotify(Haptics.NotificationFeedbackType.Success);
                      const col = COLORS.rarity[data.tier as keyof typeof COLORS.rarity] ?? COLORS.rarity.phantom;
                      showStamp(
                        String(data.tier).replace('_', ' ').toUpperCase(),
                        `${data.word} · +${data.points} pts`,
                        col,
                      );
                    }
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
        });
      }
    });

    return () => {
      wsRef.current?.close();
    };
  }, [code, params.practice, params.spectate]);

  // Add another seat while waiting in lobby (lets host test 2 up to 10 players!)
  const handleAddSeat = () => {
    if (matchStatus !== 'waiting' || seats.length >= 10) return;
    const nextBot = EXTRA_BOT_ROSTER.find((b) => !seats.some((s) => s.playerId === b.id));
    if (!nextBot) return;
    // Adding local practice bots switches cleanly out of live server room mode
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.close();
      setWsConnected(false);
      setServerPrompt(null);
    }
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
    lastUrgentSecRef.current = -1;
    const firstPrompt = freshDeck[0] ?? currentPrompt;

    const freshLifecycle = createQuestionLifecycle({
      alivePlayers: seats.length,
      poolSize: firstPrompt.poolSize,
      estimatedAnswerCount: firstPrompt.estimatedAnswerCount,
      seed: Date.now(),
    });
    setLifecycle(freshLifecycle);

    const firstId = seats[0]!.playerId;
    setActivePlayerId(firstId);
    armTurnClock(firstId, firstPrompt.poolSize, 0, seats);
    setMatchStatus('playing');
  };

  const armTurnClock = (
    playerId: string,
    poolSize: 'tight' | 'medium' | 'open',
    validAnswersSoFar: number,
    currentSeats: PlayerSeat[],
  ) => {
    const alivePlayers = Math.max(2, currentSeats.filter((s) => s.leaves > 0).length);
    const hasTop40Bonus = lbRef.current.hasBonusTime(playerId);
    const targetSeat = currentSeats.find((s) => s.playerId === playerId);

    const plan = computeTurnTimerPlan({
      poolSize,
      validAnswersSoFar,
      alivePlayers,
      hasTop40Bonus,
    });
    const graceMs = computeGraceDurationMs({
      leaves: targetSeat?.leaves ?? 1,
      hasTop40Bonus,
    });

    expiredHandledRef.current = false;
    setTotalTurnMs(plan.turnDurationMs);
    setRemainingMs(plan.turnDurationMs);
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

  // Smooth 100ms ticker for full-circle short hand + grace period countdown
  useEffect(() => {
    if (matchStatus !== 'playing') return;
    const interval = setInterval(() => {
      setRemainingMs((prev) => {
        if (prev > 100) return prev - 100;
        if (prev > 0) return 0;
        // Main 360° circle finished -> drain explicit GRACE window!
        setGraceRemainingMs((g) => (g > 100 ? g - 100 : 0));
        return 0;
      });
    }, 100);
    return () => clearInterval(interval);
  }, [matchStatus]);

  const clockPhase = getClockUrgencyPhase(remainingMs, totalTurnMs, graceRemainingMs);

  // Brass urgent ticks during final 3 seconds
  useEffect(() => {
    if (matchStatus !== 'playing') return;
    if (remainingMs > 0 && remainingMs <= 3500) {
      const sec = Math.ceil(remainingMs / 1000);
      if (sec !== lastUrgentSecRef.current) {
        lastUrgentSecRef.current = sec;
        playSound('urgentTick');
      }
    } else if (remainingMs > 3500) {
      lastUrgentSecRef.current = -1;
    }
  }, [matchStatus, remainingMs]);

  // ONLY when grace fully expires -> wild dual-hand spin & lose clover leaf! (local mode only; server handles live WS timeouts)
  useEffect(() => {
    if (wsConnected || matchStatus !== 'playing' || clockPhase !== 'expired' || expiredHandledRef.current) {
      return;
    }
    expiredHandledRef.current = true;
    playSound('bell');
    setLossTrigger((n) => n + 1);

    setSeats((prev) =>
      prev.map((s) =>
        s.playerId === activePlayerId
          ? {
              ...s,
              leaves: Math.max(0, s.leaves - 1),
              liveTyping: '',
              lastWord: s.leaves <= 1 ? 'Out · 0s' : 'Time up',
            }
          : s,
      ),
    );
    showStamp('TIME UP', 'Both hands locked on seat', COLORS.rarity.drawn_once);

    const timer = setTimeout(() => {
      advanceTurn(lifecycle);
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
    setStampBanner({ title, sub, color });
    setTimeout(() => setStampBanner(null), 1600);
  };

  const finalizeMatchAndUpdateOla = (finalSeats: PlayerSeat[]) => {
    const winners = resolveMatchWinners(
      finalSeats.map((s) => ({ playerId: s.playerId, leaves: s.leaves, points: s.points })),
    );
    setMatchWinners(winners);

    const byRarity = [...finalSeats].sort((a, b) => b.points - a.points);
    const bySurvival = [...finalSeats].sort((a, b) => b.leaves - a.leaves || b.points - a.points);

    const deltas = computeMultiplayerOlaDeltas(
      finalSeats.map((s) => ({
        playerId: s.playerId,
        currentOla: s.ola ?? 1000,
        matchesPlayed: 5,
        rarityRank: byRarity.findIndex((x) => x.playerId === s.playerId) + 1,
        survivalRank: bySurvival.findIndex((x) => x.playerId === s.playerId) + 1,
        drawnOnceCount: s.playerId === profile?.playerId ? myDrawnOnceCountRef.current : 0,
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
            },
            s.serverHost,
          );
        });
      });
    }
    setMatchStatus('finished');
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
    setRetryNotice(null);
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

  const advanceTurn = (activeLifecycle = lifecycle) => {
    setSeats((currentSeats) => {
      const alive = currentSeats.filter((s) => s.leaves > 0);
      if (alive.length <= 1) {
        finalizeMatchAndUpdateOla(currentSeats);
        return currentSeats;
      }

      const nextId =
        pickNextTurnPlayer({
          mode,
          seats: currentSeats.map((s) => ({ playerId: s.playerId, alive: s.leaves > 0 })),
          currentPlayerId: activePlayerId,
        }) ?? alive[0]!.playerId;

      setActivePlayerId(nextId);
      armTurnClock(
        nextId,
        currentPrompt.poolSize,
        activeLifecycle.validAnswers,
        currentSeats,
      );
      return currentSeats;
    });
  };

  // Bot turn simulation (streams realistic live keystrokes on their slip!)
  useEffect(() => {
    if (matchStatus !== 'playing' || !activePlayerId.startsWith('bot_')) return;

    const pool = currentPrompt.answers.filter(
      (a) => !usedKeysRef.current.has(normalizeGuess(a.canonical)),
    );
    const tierPool =
      botDifficulty === 'casual'
        ? pool.filter((a) => a.baseRarityScore <= 0.55)
        : botDifficulty === 'grandmaster'
          ? pool.filter((a) => a.baseRarityScore >= 0.6)
          : pool;
    const effectivePool = tierPool.length > 0 ? tierPool : pool;
    const chosen = effectivePool[Math.floor(Math.random() * effectivePool.length)];
    const thinkMs = botDifficulty === 'grandmaster' ? 950 : botDifficulty === 'casual' ? 2300 : 1550;
    const keystrokeMs = botDifficulty === 'grandmaster' ? 115 : botDifficulty === 'casual' ? 210 : 160;

    if (!chosen) {
      // Let them think and run into grace/timeout naturally
      return;
    }

    const thinkDelay = setTimeout(() => {
      let i = 0;
      const typeInterval = setInterval(() => {
        i += 1;
        const slice = chosen.canonical.slice(0, i);
        setSeats((prev) =>
          prev.map((s) => (s.playerId === activePlayerId ? { ...s, liveTyping: slice } : s)),
        );
        if (i >= chosen.canonical.length) {
          clearInterval(typeInterval);
          setTimeout(() => {
            commitWordForPlayer(activePlayerId, chosen.canonical, chosen.baseRarityScore);
          }, 280);
        }
      }, keystrokeMs);
      return () => clearInterval(typeInterval);
    }, thinkMs);

    return () => clearTimeout(thinkDelay);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePlayerId, matchStatus, promptIdx]);

  const commitWordForPlayer = (playerId: string, canonical: string, baseScore: number) => {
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
    playSound(scored.leavesInkMark ? 'rareStamp' : 'accept');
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

    setSeats((prev) =>
      prev.map((s) =>
        s.playerId === playerId
          ? {
              ...s,
              points: s.points + scored.points,
              lastWord: canonical,
              lastTier: scored.tier,
              liveTyping: '',
            }
          : s,
      ),
    );

    if (scored.leavesInkMark) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const color = COLORS.rarity[scored.tier];
      showStamp(
        scored.label.toUpperCase(),
        `${canonical} · +${scored.points} pts${scored.tier === 'drawn_once' ? ` · First by ${player?.username ?? 'You'}` : ''}`,
        color,
      );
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
      const isObscurePlus =
        scored.tier === 'obscure' || scored.tier === 'phantom' || scored.tier === 'drawn_once';
      if (isObscurePlus && !wsConnected) {
        const botPeer = seats.find((s) => s.playerId.startsWith('bot_'));
        if (botPeer) {
          setTimeout(() => {
            playSound('reaction');
            spawnReactionBurst(
              botPeer.username,
              scored.tier === 'drawn_once' || scored.tier === 'phantom' ? 'respect' : 'spark',
            );
          }, 480);
        }
      }
      void recordProgressEvent(AsyncStorage, {
        categoryPlayed: currentPrompt.category,
        obscureOrRarer: isObscurePlus ? 1 : 0,
        drawnOnce: scored.tier === 'drawn_once' ? 1 : 0,
      });
    }

    const nextLifecycle = recordQuestionOutcome(lifecycle, 'valid');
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
      const fresh = createQuestionLifecycle({
        alivePlayers: Math.max(2, seats.filter((s) => s.leaves > 0).length),
        poolSize: nextP.poolSize,
        estimatedAnswerCount: nextP.estimatedAnswerCount,
        seed: Date.now(),
      });
      setLifecycle(fresh);
      advanceTurn(fresh);
    } else {
      setLifecycle(nextLifecycle);
      advanceTurn(nextLifecycle);
    }
  };

  // Players can ALWAYS pre-type; only broadcast live keystrokes when it's YOUR turn!
  const handleTypingChange = (next: string) => {
    setDraft(next);
    if (retryNotice) setRetryNotice(null);
    if (!isYourTurn || !profile) return;
    setSeats((prev) =>
      prev.map((s) => (s.playerId === profile.playerId ? { ...s, liveTyping: next } : s)),
    );
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'typing', text: next }));
    }
  };

  const handleSubmit = async (overrideText?: string) => {
    if (!isYourTurn || !profile) return;
    const raw = (overrideText ?? draft).trim();
    if (!raw) {
      hapticNotify(Haptics.NotificationFeedbackType.Error);
      return;
    }

    if (wsConnected && wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'submit_answer', text: raw }));
      return;
    }

    let match = findCuratedMatch(currentPrompt, raw, usedKeysRef.current);
    if (!match) {
      const appSettings = await loadSettings(AsyncStorage);
      const remote = await validateAnswerOnline(
        {
          questionId: currentPrompt.id,
          text: raw,
          usedKeys: Array.from(usedKeysRef.current),
          playerName: profile.username,
          remainingMs: remainingMs + graceRemainingMs,
        },
        appSettings.serverHost,
      );
      if (remote?.valid && remote.canonical) {
        const isExact = normalizeGuess(remote.canonical) === normalizeGuess(raw);
        match = {
          canonicalKey: normalizeGuess(remote.canonical),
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
      // Fast (<5ms) rejection: player keeps their turn and keeps trying until the clock expires!
      hapticNotify(Haptics.NotificationFeedbackType.Warning);
      playSound('wrong');
      setDraft('');
      setSeats((prev) =>
        prev.map((s) => (s.playerId === profile.playerId ? { ...s, liveTyping: '' } : s)),
      );
      setRetryNotice(
        match
          ? `"${match.answer.canonical}" already drawn. Try another.`
          : `"${raw}" did not match. Keep trying.`,
      );
      return;
    }

    setDraft('');
    setRetryNotice(
      match.rescued ? `Rescued "${raw}" -> ${match.answer.canonical}` : null,
    );
    commitWordForPlayer(profile.playerId, match.answer.canonical, match.answer.baseRarityScore);
  };

  const crewPoints = useMemo(
    () =>
      computeCrewPositions(
        seats.length,
        arenaSize.width,
        arenaSize.height,
        seats.length >= 7 ? 42 : 48,
        seats.length >= 7 ? 42 : 48,
      ),
    [seats.length, arenaSize.width, arenaSize.height],
  );

  const activeIdx = Math.max(
    0,
    seats.findIndex((s) => s.playerId === activePlayerId),
  );
  const pointerAngle = crewPoints[activeIdx]?.pointerAngleDeg ?? 0;
  const standings = lbRef.current.getStandings();
  const compactAvatars = seats.length >= 7 || isLandscape;
  const clockDiameter = isLandscape
    ? Math.max(92, Math.min(118, arenaSize.height * 0.56))
    : Math.max(112, Math.min(156, Math.min(arenaSize.width, arenaSize.height) * 0.42));

  const handleShareInvite = async () => {
    const webUrl =
      Platform.OS === 'web' && typeof window !== 'undefined'
        ? `${window.location.origin}/c/${code}`
        : `https://deepcut.app/c/${code}`;
    if (
      Platform.OS === 'web' &&
      typeof navigator !== 'undefined' &&
      navigator.clipboard?.writeText
    ) {
      try {
        await navigator.clipboard.writeText(webUrl);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2200);
        return;
      } catch {
        // Fallback to Share below
      }
    }
    await Share.share({
      message: `Join my Deepcut Circle! Code: ${code} · ${webUrl}`,
    });
  };

  // Desktop Web physical keyboard shortcuts: Esc clears draft, Alt+1/2/3 fire SVG Chalk Reactions
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleTypingChange('');
        return;
      }
      if (matchStatus === 'playing' && e.altKey) {
        if (e.key === '1') {
          e.preventDefault();
          handleSendReaction('clap');
        } else if (e.key === '2') {
          e.preventDefault();
          handleSendReaction('spark');
        } else if (e.key === '3') {
          e.preventDefault();
          handleSendReaction('respect');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [matchStatus]);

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
  const inviteUrl = `https://deepcut.app/c/${code}`;
  const allCats = Object.keys(CATEGORY_META) as CategoryId[];

  return (
    <PushBottomDrawer
      open={bottomDrawerOpen}
      onClose={() => {
        if (showQrDrawer) setShowQrDrawer(false);
        else handleNextRound();
      }}
      drawerHeight={showQrDrawer ? 390 : Math.min(660, Math.round(height * 0.86))}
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
        style={[
          styles.deskBg,
          { backgroundColor: isYourTurn ? activeTheme.wood.deskActiveBg : activeTheme.wood.deskBg },
        ]}
      >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        enabled={useSystemKeyboard}
      >
      <View
        style={[
          styles.root,
          isDesktopWeb || (isLandscape && matchStatus !== 'playing')
            ? styles.rootLandscape
            : styles.rootPortrait,
        ]}
      >
        {/* FULL-SCREEN CLASSROOM BOARD */}
        <View style={styles.boardCard}>
          <CategoryBoardArt
            activeCategory={currentPrompt.category}
            categories={categories}
            showStickers={!isLandscape || isDesktopWeb}
          />

          {/* Quiet floating corner controls (zero top bar!) */}
          <View style={styles.floatingRow}>
            <Pressable onPress={() => router.back()} style={styles.floatBtn}>
              <BackArrowIcon size={16} color={COLORS.ink} />
            </Pressable>
            <Pressable onPress={handleShareInvite} style={[styles.floatBtn, styles.floatPill]}>
              <Text style={styles.floatBtnText}>
                {copiedLink
                  ? 'Invite Link Copied!'
                  : `#${code} · ${wsConnected ? 'LIVE' : 'DESK'}`}
              </Text>
            </Pressable>
            {isLandscape && !isDesktopWeb && matchStatus === 'playing' && (
              <View style={styles.landscapePromptDock}>
                <Text style={styles.landscapePromptMeta} numberOfLines={1}>
                  {CATEGORY_META[currentPrompt.category].label.toUpperCase()} · {Math.round(totalTurnMs / 1000)}s
                </Text>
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
            <Pressable
              onPress={() => setShowStandingsDrawer((v) => !v)}
              style={[styles.floatBtn, styles.floatPill, { marginLeft: 'auto', flexDirection: 'row', gap: 4 }]}
            >
              <Text style={styles.floatBtnText}>
                {showStandingsDrawer ? 'Hide' : 'Standings'}
              </Text>
              {showStandingsDrawer ? (
                <ChevronUpIcon size={13} color={COLORS.ink} />
              ) : (
                <ChevronDownIcon size={13} color={COLORS.ink} />
              )}
            </Pressable>
          </View>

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
            style={styles.arena}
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
              rimColor={activeTheme.clock.rimColor}
              tickColor={activeTheme.clock.tickColor}
            />

            {seats.map((seat, idx) => {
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

          {/* Wax-Seal / Rarity Stamp Overlay */}
          {stampBanner && (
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

          {/* Live SVG Chalk Reactions */}
          <ChalkReactionOverlay bursts={reactions} />
          {matchStatus === 'playing' && <ChalkReactionBar onReact={handleSendReaction} />}
        </View>

        {/* CONTROLS RAIL: Waiting Lobby Start OR Split-Thumb Landscape / Portrait / Desktop Web Dock */}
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
                    )}
                  </View>

                  {seats.length > 1 && (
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
                    <Text style={styles.poolBadge}>
                      {currentPrompt.poolSize} · {Math.round(totalTurnMs / 1000)}s clock
                    </Text>
                  </View>
                  <Text style={styles.chalkPrompt}>{currentPrompt.text}</Text>
                  <View style={styles.notches}>
                    {Array.from({ length: Math.min(12, lifecycle.maxAnswers) }).map((_, i) => (
                      <View
                        key={i}
                        style={[styles.notch, i < lifecycle.validAnswers && styles.notchUsed]}
                      />
                    ))}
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
                  {retryNotice && (
                    <View style={styles.retryPill}>
                      <Text style={styles.retryText}>{retryNotice}</Text>
                    </View>
                  )}
                  <DrawnHistoryStrip
                    entries={drawnHistory}
                    compact={isLandscape && !isDesktopWeb}
                    onOpenFullHistory={() => {
                      hapticSelect();
                      setTopDrawerTab('history');
                      setShowStandingsDrawer(true);
                    }}
                  />
                  <DeskKeyboard
                    value={draft}
                    onChangeText={handleTypingChange}
                    onSubmit={() => handleSubmit()}
                    useSystemKeyboard={useSystemKeyboard}
                    onToggleSystemKeyboard={() => setUseSystemKeyboard((v) => !v)}
                    canSubmit={isYourTurn}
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
                </>
              )}
            </>
          )}
        </View>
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
  pressed: { transform: [{ scale: 0.97 }] },
});
