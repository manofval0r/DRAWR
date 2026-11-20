import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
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
  CachedLeaderboard,
  computeGraceDurationMs,
  computeTurnTimerPlan,
  createQuestionLifecycle,
  getClockUrgencyPhase,
  pickNextTurnPlayer,
  recordQuestionOutcome,
  scoreAnswer,
  type CategoryId,
  type PlayerSeat,
  type TurnMode,
} from '@drawr/shared';
import { CategoryBoardArt } from '../../src/components/CategoryBoardArt';
import { DeskKeyboard } from '../../src/components/DeskKeyboard';
import { MechanicalClock } from '../../src/components/MechanicalClock';
import { CrewSeatAvatar } from '../../src/components/RankGlyphAvatar';
import { computeCrewPositions } from '../../src/crew-layout';
import { loadGuestProfile, type GuestProfile } from '../../src/profile';
import { getServerBaseUrls } from '../../src/server-client';
import { CATEGORY_META, COLORS } from '../../src/theme';

const PRACTICE_PROMPTS: Array<{
  id: string;
  category: CategoryId;
  text: string;
  poolSize: 'tight' | 'medium' | 'open';
  estimatedAnswerCount: number;
  answers: Array<{ canonical: string; score: number }>;
}> = [
  {
    id: 'countries-banned-aot',
    category: 'countries',
    text: 'Countries that banned or censored Attack on Titan',
    poolSize: 'tight',
    estimatedAnswerCount: 6,
    answers: [
      { canonical: 'China', score: 0.25 },
      { canonical: 'Malaysia', score: 0.58 },
      { canonical: 'Russia', score: 0.66 },
      { canonical: 'North Korea', score: 0.74 },
      { canonical: 'South Korea', score: 0.86 },
      { canonical: 'Iran', score: 0.94 },
    ],
  },
  {
    id: 'countries-ending-a',
    category: 'countries',
    text: 'Countries ending with the letter A',
    poolSize: 'open',
    estimatedAnswerCount: 68,
    answers: [
      { canonical: 'China', score: 0.12 },
      { canonical: 'India', score: 0.15 },
      { canonical: 'Nigeria', score: 0.25 },
      { canonical: 'Ghana', score: 0.38 },
      { canonical: 'Kenya', score: 0.4 },
      { canonical: 'Croatia', score: 0.52 },
      { canonical: 'Estonia', score: 0.7 },
      { canonical: 'Namibia', score: 0.78 },
      { canonical: 'Eritrea', score: 0.93 },
      { canonical: 'Andorra', score: 0.96 },
      { canonical: 'Micronesia', score: 0.97 },
    ],
  },
  {
    id: 'heroes-no-superpowers',
    category: 'superheroes',
    text: 'Superheroes with no superpowers of their own',
    poolSize: 'medium',
    estimatedAnswerCount: 35,
    answers: [
      { canonical: 'Batman', score: 0.1 },
      { canonical: 'Iron Man', score: 0.14 },
      { canonical: 'Hawkeye', score: 0.22 },
      { canonical: 'Black Widow', score: 0.24 },
      { canonical: 'Green Arrow', score: 0.38 },
      { canonical: 'Punisher', score: 0.48 },
      { canonical: 'Blue Beetle', score: 0.8 },
      { canonical: 'Wildcat', score: 0.95 },
    ],
  },
];

const EXTRA_BOT_ROSTER: Array<{ id: string; name: string; ola: number }> = [
  { id: 'bot_aisha', name: 'Aisha', ola: 1840 },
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
  }>();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;

  const code = (params.code ?? 'K7M2').toUpperCase();
  const mode: TurnMode = params.mode === 'random' ? 'random' : 'sequence';
  const categories = useMemo<CategoryId[]>(() => {
    if (!params.cats) return ['countries', 'sports', 'movies', 'superheroes'];
    return params.cats.split(',').filter((c): c is CategoryId => c in CATEGORY_META);
  }, [params.cats]);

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
      poolSize: PRACTICE_PROMPTS[0]!.poolSize,
      estimatedAnswerCount: PRACTICE_PROMPTS[0]!.estimatedAnswerCount,
      seed: 42,
    }),
  );

  // Pre-typing draft works anytime — only submission is gated on isYourTurn!
  const [draft, setDraft] = useState('');
  const [useSystemKeyboard, setUseSystemKeyboard] = useState(false);
  const [showLeaderboardModal, setShowLeaderboardModal] = useState(false);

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

  const wsRef = useRef<WebSocket | null>(null);
  const usedKeysRef = useRef<Set<string>>(new Set());
  const globalDrawsRef = useRef<Map<string, number>>(new Map());
  const lbRef = useRef<CachedLeaderboard>(new CachedLeaderboard([]));
  const expiredHandledRef = useRef(false);

  const currentPrompt = PRACTICE_PROMPTS[promptIdx % PRACTICE_PROMPTS.length]!;
  const isHost = Boolean(profile && hostId === profile.playerId);
  const isYourTurn = Boolean(
    matchStatus === 'playing' && !isSpectator && profile && activePlayerId === profile.playerId,
  );

  // Load guest profile and seat ONLY the owner initially (waiting lobby — does NOT auto-start!)
  useEffect(() => {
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

      // Connect live WebSocket if not in offline practice sandbox
      if (params.practice !== '1') {
        try {
          const { ws } = getServerBaseUrls();
          const socket = new WebSocket(`${ws}/?code=${code}`);
          wsRef.current = socket;
          socket.onopen = () => {
            socket.send(
              JSON.stringify({
                type: 'join',
                playerId: p.playerId,
                username: p.username,
                mascot: p.mascot,
              }),
            );
          };
          socket.onmessage = (evt) => {
            try {
              const data = JSON.parse(String(evt.data));
              if (data.type === 'room_state' && data.snapshot) {
                const snap = data.snapshot;
                setSeats(snap.seats);
                setHostId(snap.hostId);
                setMatchStatus(snap.status);
                if (snap.activePlayerId) setActivePlayerId(snap.activePlayerId);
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
              }
            } catch {
              // ignore malformed payload
            }
          };
        } catch {
          // Stay in local waiting room
        }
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
    void Haptics.selectionAsync();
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

  // Host starts the match (strictly requires >1 player!)
  const handleHostStart = () => {
    if (!isHost || seats.length < 2) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'start_game' }));
    }

    const freshLifecycle = createQuestionLifecycle({
      alivePlayers: seats.length,
      poolSize: currentPrompt.poolSize,
      estimatedAnswerCount: currentPrompt.estimatedAnswerCount,
      seed: Date.now(),
    });
    setLifecycle(freshLifecycle);

    const firstId = seats[0]!.playerId;
    setActivePlayerId(firstId);
    armTurnClock(firstId, currentPrompt.poolSize, 0, seats);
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

  // ONLY when grace fully expires -> wild dual-hand spin & lose clover leaf!
  useEffect(() => {
    if (matchStatus !== 'playing' || clockPhase !== 'expired' || expiredHandledRef.current) {
      return;
    }
    expiredHandledRef.current = true;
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

  const showStamp = (title: string, sub: string, color: string) => {
    setStampBanner({ title, sub, color });
    setTimeout(() => setStampBanner(null), 1600);
  };

  const advanceTurn = (activeLifecycle = lifecycle) => {
    setSeats((currentSeats) => {
      const alive = currentSeats.filter((s) => s.leaves > 0);
      if (alive.length <= 1) {
        setMatchStatus('finished');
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
      (a) => !usedKeysRef.current.has(a.canonical.toLowerCase()),
    );
    const chosen = pool[Math.floor(Math.random() * pool.length)];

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
            commitWordForPlayer(activePlayerId, chosen.canonical, chosen.score);
          }, 320);
        }
      }, 170);
      return () => clearInterval(typeInterval);
    }, 1600);

    return () => clearTimeout(thinkDelay);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePlayerId, matchStatus, promptIdx]);

  const commitWordForPlayer = (playerId: string, canonical: string, baseScore: number) => {
    const key = canonical.toLowerCase();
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
    }

    const nextLifecycle = recordQuestionOutcome(lifecycle, 'valid');
    if (nextLifecycle.expired) {
      usedKeysRef.current.clear();
      const nextIdx = (promptIdx + 1) % PRACTICE_PROMPTS.length;
      const nextP = PRACTICE_PROMPTS[nextIdx]!;
      const fresh = createQuestionLifecycle({
        alivePlayers: Math.max(2, seats.filter((s) => s.leaves > 0).length),
        poolSize: nextP.poolSize,
        estimatedAnswerCount: nextP.estimatedAnswerCount,
      });
      setPromptIdx(nextIdx);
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
    if (!isYourTurn || !profile) return;
    setSeats((prev) =>
      prev.map((s) => (s.playerId === profile.playerId ? { ...s, liveTyping: next } : s)),
    );
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'typing', text: next }));
    }
  };

  const handleSubmit = () => {
    if (!isYourTurn || !profile) return;
    const raw = draft.trim();
    setDraft('');
    if (!raw) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    const lower = raw.toLowerCase();
    const matched = currentPrompt.answers.find(
      (a) => a.canonical.toLowerCase() === lower || a.canonical.toLowerCase().startsWith(lower),
    );

    if (!matched || usedKeysRef.current.has(matched.canonical.toLowerCase())) {
      setLossTrigger((n) => n + 1);
      setSeats((prev) =>
        prev.map((s) =>
          s.playerId === profile.playerId
            ? { ...s, leaves: Math.max(0, s.leaves - 1), liveTyping: '' }
            : s,
        ),
      );
      showStamp(
        matched ? 'DUPLICATE' : 'NOT VALID',
        'Lost a clover leaf',
        COLORS.rarity.drawn_once,
      );
      const nextLc = recordQuestionOutcome(lifecycle, 'fail');
      setLifecycle(nextLc);
      setTimeout(() => advanceTurn(nextLc), 950);
      return;
    }

    commitWordForPlayer(profile.playerId, matched.canonical, matched.score);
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
  const clockDiameter = Math.max(
    112,
    Math.min(156, Math.min(arenaSize.width, arenaSize.height) * 0.42),
  );

  const handleShareInvite = async () => {
    await Share.share({
      message: `Join my Drawr Circle! Code: ${code} · drawr://c/${code}`,
    });
  };

  return (
    <SafeAreaView style={[styles.deskBg, isYourTurn && styles.deskBgMyTurn]}>
      <View style={[styles.root, isLandscape ? styles.rootLandscape : styles.rootPortrait]}>
        {/* FULL-SCREEN CLASSROOM BOARD */}
        <View style={styles.boardCard}>
          <CategoryBoardArt activeCategory={currentPrompt.category} categories={categories} />

          {/* Quiet floating corner controls (zero top bar!) */}
          <View style={styles.floatingRow}>
            <Pressable onPress={() => router.back()} style={styles.floatBtn}>
              <Text style={styles.floatBtnText}>←</Text>
            </Pressable>
            <Pressable onPress={handleShareInvite} style={[styles.floatBtn, styles.floatPill]}>
              <Text style={styles.floatBtnText}>#{code}</Text>
            </Pressable>
            {matchStatus === 'waiting' && isHost && seats.length < 10 && (
              <Pressable
                onPress={handleAddSeat}
                style={[styles.floatBtn, styles.floatPill, styles.floatAdd]}
              >
                <Text style={styles.floatAddText}>+ Seat ({seats.length}/10)</Text>
              </Pressable>
            )}
            {!isLandscape && (
              <Pressable
                onPress={() => setShowLeaderboardModal(true)}
                style={[styles.floatBtn, styles.floatPill, { marginLeft: 'auto' }]}
              >
                <Text style={styles.floatBtnText}>Standings</Text>
              </Pressable>
            )}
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
            <View style={[styles.stampPopup, { borderColor: stampBanner.color }]}>
              <Text style={[styles.stampTitle, { color: stampBanner.color }]}>
                {stampBanner.title}
              </Text>
              <Text style={styles.stampSub}>{stampBanner.sub}</Text>
            </View>
          )}
        </View>

        {/* CONTROLS RAIL: Waiting Lobby Start OR Live Chalkboard + Pre-Typeable Keyboard */}
        <View style={[styles.sideRail, isLandscape && styles.sideRailLandscape]}>
          {matchStatus === 'waiting' ? (
            <View style={styles.lobbyPanel}>
              <Text style={styles.lobbyTitle}>
                {seats.length < 2
                  ? 'Waiting for friends to sit down'
                  : `${seats.length} seated around the desk`}
              </Text>
              <Text style={styles.lobbySub}>
                Share code #{code}. Once the host starts, late arrivals join as spectators.
              </Text>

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
              {/* Chalkboard Question Card */}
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

              {/* Landscape Live Leaderboard */}
              {isLandscape && (
                <View style={styles.ledger}>
                  <Text style={styles.ledgerTitle}>Rarity Standings</Text>
                  {standings.slice(0, 6).map((entry, idx) => {
                    const seat = seats.find((s) => s.playerId === entry.playerId);
                    return (
                      <View
                        key={entry.playerId}
                        style={[styles.lbRow, idx < 2 && styles.lbRowTop]}
                      >
                        <Text style={styles.lbRank}>#{idx + 1}</Text>
                        <Text style={styles.lbName} numberOfLines={1}>
                          {seat?.username ?? entry.playerId}
                        </Text>
                        <Text style={styles.lbPts}>{entry.points} pts</Text>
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
                    This table already started — you will automatically sit in next round.
                  </Text>
                </View>
              ) : (
                <DeskKeyboard
                  value={draft}
                  onChangeText={handleTypingChange}
                  onSubmit={handleSubmit}
                  useSystemKeyboard={useSystemKeyboard}
                  onToggleSystemKeyboard={() => setUseSystemKeyboard((v) => !v)}
                  canSubmit={isYourTurn}
                  typingLocked={matchStatus !== 'playing'}
                  compact={isLandscape}
                />
              )}
            </>
          )}
        </View>
      </View>

      {/* Portrait Floating Leaderboard Sheet */}
      <Modal
        visible={showLeaderboardModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLeaderboardModal(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setShowLeaderboardModal(false)}
        >
          <View style={styles.modalCard}>
            <Text style={styles.ledgerTitle}>Rarity Standings (Top 40% get +3s)</Text>
            {standings.map((entry, idx) => {
              const seat = seats.find((s) => s.playerId === entry.playerId);
              return (
                <View key={entry.playerId} style={[styles.lbRow, idx < 2 && styles.lbRowTop]}>
                  <Text style={styles.lbRank}>#{idx + 1}</Text>
                  <Text style={styles.lbName}>{seat?.username ?? entry.playerId}</Text>
                  <Text style={styles.lbPts}>{entry.points} pts</Text>
                </View>
              );
            })}
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 16, 12, 0.55)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    backgroundColor: COLORS.boardPaper,
    borderWidth: 3,
    borderColor: COLORS.ink,
    borderRadius: 20,
    padding: 16,
    gap: 8,
  },
  pressed: { transform: [{ scale: 0.97 }] },
});
