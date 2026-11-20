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
  createQuestionLifecycle,
  getEffectiveTurnDurationMs,
  pickNextTurnPlayer,
  recordQuestionOutcome,
  scoreAnswer,
  TOP_40_BONUS_TIME_MS,
  type CategoryId,
  type PlayerSeat,
  type RarityTier,
  type TurnMode,
} from '@drawr/shared';
import { CategoryBoardArt } from '../../src/components/CategoryBoardArt';
import { DeskKeyboard } from '../../src/components/DeskKeyboard';
import { MechanicalClock } from '../../src/components/MechanicalClock';
import { SeatNameplate } from '../../src/components/SeatNameplate';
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

export default function CircleBoardScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    code?: string;
    practice?: string;
    mode?: TurnMode;
    cats?: string;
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
  const [seats, setSeats] = useState<PlayerSeat[]>([]);
  const [activePlayerId, setActivePlayerId] = useState<string>('you');
  const [promptIdx, setPromptIdx] = useState(0);
  const [lifecycle, setLifecycle] = useState(() =>
    createQuestionLifecycle({
      alivePlayers: 4,
      poolSize: PRACTICE_PROMPTS[0]!.poolSize,
      estimatedAnswerCount: PRACTICE_PROMPTS[0]!.estimatedAnswerCount,
      seed: 42,
    }),
  );
  const [typed, setTyped] = useState('');
  const [useSystemKeyboard, setUseSystemKeyboard] = useState(false);
  const [showLeaderboardModal, setShowLeaderboardModal] = useState(false);
  const [remainingMs, setRemainingMs] = useState(12_000);
  const [turnTotalMs, setTurnTotalMs] = useState(12_000);
  const [timeoutTrigger, setTimeoutTrigger] = useState(0);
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

  const currentPrompt = PRACTICE_PROMPTS[promptIdx % PRACTICE_PROMPTS.length]!;

  // Load local guest profile & seed seats
  useEffect(() => {
    void loadGuestProfile(AsyncStorage).then((p) => {
      setProfile(p);
      const initialSeats: PlayerSeat[] = [
        {
          playerId: p.playerId,
          username: p.username,
          mascot: p.mascot,
          joinedAt: 1,
          connected: true,
          readyForNext: true,
          leaves: 3,
          points: 0,
          lastWord: null,
          lastTier: null,
          liveTyping: '',
        },
        {
          playerId: 'bot_aisha',
          username: 'Aisha',
          mascot: 'owl',
          joinedAt: 2,
          connected: true,
          readyForNext: true,
          leaves: 3,
          points: 16,
          lastWord: 'Russia',
          lastTier: 'obscure',
          liveTyping: '',
        },
        {
          playerId: 'bot_kofi',
          username: 'Kofi',
          mascot: 'eraser',
          joinedAt: 3,
          connected: true,
          readyForNext: true,
          leaves: 3,
          points: 3,
          lastWord: 'China',
          lastTier: 'clever',
          liveTyping: '',
        },
        {
          playerId: 'bot_nadia',
          username: 'Nadia',
          mascot: 'cassette',
          joinedAt: 4,
          connected: true,
          readyForNext: true,
          leaves: 2,
          points: 8,
          lastWord: 'Malaysia',
          lastTier: 'obscure',
          liveTyping: '',
        },
      ];

      lbRef.current = new CachedLeaderboard(
        initialSeats.map((s) => ({ playerId: s.playerId, joinedAt: s.joinedAt })),
      );
      lbRef.current.addPoints('bot_aisha', 16);
      lbRef.current.addPoints('bot_nadia', 8);
      lbRef.current.addPoints('bot_kofi', 3);

      setSeats(initialSeats);
      setActivePlayerId(p.playerId);

      // Attempt live WebSocket sync if not explicitly in offline practice mode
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
              if (data.type === 'typing_update') {
                setSeats((prev) =>
                  prev.map((s) =>
                    s.playerId === data.playerId ? { ...s, liveTyping: data.text } : s,
                  ),
                );
              }
            } catch {
              // ignore malformed message
            }
          };
        } catch {
          // Stay seamlessly in local practice desk
        }
      }
    });

    return () => {
      wsRef.current?.close();
    };
  }, [code, params.practice]);

  // Countdown tick
  useEffect(() => {
    const interval = setInterval(() => {
      setRemainingMs((prev) => {
        if (prev <= 100) {
          return 0;
        }
        return prev - 100;
      });
    }, 100);
    return () => clearInterval(interval);
  }, []);

  // Trigger dramatic timeout when clock hits 0
  useEffect(() => {
    if (remainingMs !== 0 || seats.length === 0) return;

    setTimeoutTrigger((n) => n + 1);
    setSeats((prev) =>
      prev.map((s) =>
        s.playerId === activePlayerId
          ? {
              ...s,
              leaves: Math.max(0, s.leaves - 1),
              liveTyping: '',
              lastWord: s.leaves <= 1 ? 'Out · 0s' : 'Time out',
            }
          : s,
      ),
    );
    showStamp('TIME OUT', 'Both hands locked on seat', COLORS.rarity.drawn_once);

    const timer = setTimeout(() => {
      advanceTurn();
    }, 1150);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remainingMs]);

  const showStamp = (title: string, sub: string, color: string) => {
    setStampBanner({ title, sub, color });
    setTimeout(() => setStampBanner(null), 1600);
  };

  const advanceTurn = () => {
    setSeats((currentSeats) => {
      const nextId =
        pickNextTurnPlayer({
          mode,
          seats: currentSeats.map((s) => ({ playerId: s.playerId, alive: s.leaves > 0 })),
          currentPlayerId: activePlayerId,
        }) ?? currentSeats[0]?.playerId ?? activePlayerId;

      setActivePlayerId(nextId);
      const bonus = lbRef.current.hasBonusTime(nextId) ? TOP_40_BONUS_TIME_MS : 0;
      const dur = getEffectiveTurnDurationMs(lifecycle, 12_000, bonus);
      setTurnTotalMs(dur);
      setRemainingMs(dur);
      return currentSeats;
    });
  };

  // Practice bot auto-play when it's a bot's turn
  useEffect(() => {
    if (!activePlayerId.startsWith('bot_')) return;
    const pool = currentPrompt.answers.filter(
      (a) => !usedKeysRef.current.has(a.canonical.toLowerCase()),
    );
    const chosen = pool[Math.floor(Math.random() * pool.length)];

    if (!chosen) {
      const t = setTimeout(() => setRemainingMs(0), 900);
      return () => clearTimeout(t);
    }

    // Stream live bot keystrokes onto their desk slip!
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
        }, 280);
      }
    }, 150);

    return () => clearInterval(typeInterval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePlayerId, promptIdx]);

  const commitWordForPlayer = (playerId: string, canonical: string, baseScore: number) => {
    const key = canonical.toLowerCase();
    usedKeysRef.current.add(key);
    const prevCount = globalDrawsRef.current.get(key) ?? 0;
    globalDrawsRef.current.set(key, prevCount + 1);

    const scored = scoreAnswer({
      baseRarityScore: baseScore,
      globalDrawCount: prevCount,
      remainingMs,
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
      setPromptIdx(nextIdx);
      setLifecycle(
        createQuestionLifecycle({
          alivePlayers: Math.max(2, seats.filter((s) => s.leaves > 0).length),
          poolSize: nextP.poolSize,
          estimatedAnswerCount: nextP.estimatedAnswerCount,
        }),
      );
    } else {
      setLifecycle(nextLifecycle);
    }

    advanceTurn();
  };

  const handleTypingChange = (next: string) => {
    setTyped(next);
    if (!profile || activePlayerId !== profile.playerId) return;
    setSeats((prev) =>
      prev.map((s) => (s.playerId === profile.playerId ? { ...s, liveTyping: next } : s)),
    );
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'typing', text: next }));
    }
  };

  const handleSubmit = () => {
    if (!profile || activePlayerId !== profile.playerId) return;
    const raw = typed.trim();
    setTyped('');
    if (!raw) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    const lower = raw.toLowerCase();
    const matched = currentPrompt.answers.find(
      (a) => a.canonical.toLowerCase() === lower || a.canonical.toLowerCase().startsWith(lower),
    );

    if (!matched || usedKeysRef.current.has(matched.canonical.toLowerCase())) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setTimeoutTrigger((n) => n + 1);
      setSeats((prev) =>
        prev.map((s) =>
          s.playerId === profile.playerId
            ? { ...s, leaves: Math.max(0, s.leaves - 1), liveTyping: '' }
            : s,
        ),
      );
      showStamp(
        matched ? 'DUPLICATE!' : 'NOT VALID',
        'Lost a clover leaf',
        COLORS.rarity.drawn_once,
      );
      setLifecycle((prev) => recordQuestionOutcome(prev, 'fail'));
      advanceTurn();
      return;
    }

    commitWordForPlayer(profile.playerId, matched.canonical, matched.score);
  };

  const activeIdx = Math.max(
    0,
    seats.findIndex((s) => s.playerId === activePlayerId),
  );
  const pointerAngle = seats.length > 0 ? activeIdx * (360 / seats.length) : 0;
  const isYourTurn = Boolean(profile && activePlayerId === profile.playerId);
  const standings = lbRef.current.getStandings();

  const boardSize = isLandscape
    ? Math.min(height - 150, width * 0.56)
    : Math.min(width - 42, height * 0.42);
  const seatRadius = Math.max(92, boardSize * 0.42);
  const clockDiameter = Math.max(106, Math.min(144, boardSize * 0.42));

  const handleShareInvite = async () => {
    await Share.share({
      message: `Join my Drawr Circle! Code: ${code} · drawr://c/${code}`,
    });
  };

  return (
    <SafeAreaView style={styles.deskBg}>
      <View style={[styles.root, isLandscape ? styles.rootLandscape : styles.rootPortrait]}>
        {/* Classroom Board Area */}
        <View style={styles.boardCard}>
          <CategoryBoardArt activeCategory={currentPrompt.category} categories={categories} />

          {/* Minimal Floating Corner Buttons (zero topbar clutter!) */}
          <View style={styles.floatingRow}>
            <Pressable onPress={() => router.back()} style={styles.floatBtn}>
              <Text style={styles.floatBtnText}>←</Text>
            </Pressable>
            <Pressable onPress={handleShareInvite} style={[styles.floatBtn, styles.floatPill]}>
              <Text style={styles.floatBtnText}>#{code}</Text>
            </Pressable>
            {!isLandscape && (
              <Pressable
                onPress={() => setShowLeaderboardModal(true)}
                style={[styles.floatBtn, styles.floatPill, { marginLeft: 'auto' }]}
              >
                <Text style={styles.floatBtnText}>Standings</Text>
              </Pressable>
            )}
          </View>

          {/* Permanent ink marks left from Phantom / Drawn Once */}
          {inkMarks.map((m, idx) => (
            <View
              key={m.id}
              pointerEvents="none"
              style={[
                styles.inkMark,
                {
                  borderColor: m.color,
                  top: 52 + idx * 24,
                  right: 16,
                  transform: [{ rotate: idx % 2 === 0 ? '8deg' : '-7deg' }],
                },
              ]}
            >
              <Text style={[styles.inkMarkText, { color: m.color }]}>{m.text}</Text>
            </View>
          ))}

          {/* Circle Arena + Oversized Brass Clock */}
          <View style={styles.arena}>
            <View style={{ width: seatRadius * 2 + 40, height: seatRadius * 2 + 40, alignItems: 'center', justifyContent: 'center' }}>
              <MechanicalClock
                targetAngleDeg={pointerAngle}
                remainingSeconds={remainingMs / 1000}
                progress={turnTotalMs > 0 ? remainingMs / turnTotalMs : 0}
                hasBonusTime={lbRef.current.hasBonusTime(activePlayerId)}
                timeoutTrigger={timeoutTrigger}
                size={clockDiameter}
              />

              {seats.map((seat, idx) => {
                const angleDeg = idx * (360 / seats.length) - 90;
                const rad = (angleDeg * Math.PI) / 180;
                const cx = seatRadius + 20;
                const cy = seatRadius + 20;
                const x = cx + seatRadius * Math.cos(rad);
                const y = cy + seatRadius * Math.sin(rad);
                const perk =
                  standings[0]?.playerId === seat.playerId
                    ? '#1'
                    : lbRef.current.hasBonusTime(seat.playerId)
                      ? '+2.5s'
                      : undefined;

                return (
                  <View
                    key={seat.playerId}
                    style={[
                      styles.seatPos,
                      { left: x - 56, top: y - 28 },
                    ]}
                  >
                    <SeatNameplate
                      seat={seat}
                      isActive={seat.playerId === activePlayerId}
                      perkLabel={perk}
                    />
                  </View>
                );
              })}
            </View>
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

        {/* Side Rail (Landscape) or Stacked Chalkboard + Keyboard (Portrait) */}
        <View style={[styles.sideRail, isLandscape && styles.sideRailLandscape]}>
          {/* Chalkboard Question Card */}
          <View style={styles.chalkboard}>
            <View style={styles.chalkMeta}>
              <Text style={styles.chalkMetaText}>
                {CATEGORY_META[currentPrompt.category].label.toUpperCase()}
              </Text>
              <Text style={styles.poolBadge}>
                {currentPrompt.poolSize} · {lifecycle.validAnswers}/{lifecycle.maxAnswers}
              </Text>
            </View>
            <Text style={styles.chalkPrompt}>{currentPrompt.text}</Text>
            <View style={styles.notches}>
              {Array.from({ length: Math.min(12, lifecycle.maxAnswers) }).map((_, i) => (
                <View
                  key={i}
                  style={[
                    styles.notch,
                    i < lifecycle.validAnswers && styles.notchUsed,
                  ]}
                />
              ))}
            </View>
          </View>

          {/* Always-visible Cached Leaderboard in Landscape */}
          {isLandscape && (
            <View style={styles.ledger}>
              <Text style={styles.ledgerTitle}>Rarity Standings</Text>
              {standings.map((entry, idx) => {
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

          {/* Adaptive Custom Desk-Tray Keyboard */}
          <DeskKeyboard
            value={typed}
            onChangeText={handleTypingChange}
            onSubmit={handleSubmit}
            useSystemKeyboard={useSystemKeyboard}
            onToggleSystemKeyboard={() => setUseSystemKeyboard((v) => !v)}
            disabled={!isYourTurn}
            compact={isLandscape}
          />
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
            <Text style={styles.ledgerTitle}>Rarity Standings (Top 40% +2.5s)</Text>
            {standings.map((entry, idx) => {
              const seat = seats.find((s) => s.playerId === entry.playerId);
              return (
                <View
                  key={entry.playerId}
                  style={[styles.lbRow, idx < 2 && styles.lbRowTop]}
                >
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
  root: {
    flex: 1,
    padding: 8,
    gap: 8,
  },
  rootLandscape: {
    flexDirection: 'row',
  },
  rootPortrait: {
    flexDirection: 'column',
  },
  boardCard: {
    flex: 1,
    backgroundColor: COLORS.boardPaper,
    borderWidth: 3,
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatPill: {
    paddingHorizontal: 10,
  },
  floatBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.ink,
  },
  inkMark: {
    position: 'absolute',
    borderWidth: 2,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    opacity: 0.24,
    zIndex: 2,
  },
  inkMarkText: {
    fontSize: 9.5,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  arena: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seatPos: {
    position: 'absolute',
    width: 112,
    alignItems: 'center',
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
    zIndex: 30,
    transform: [{ rotate: '-5deg' }],
  },
  stampTitle: {
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  stampSub: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.ink,
    marginTop: 2,
  },
  sideRail: {
    gap: 8,
  },
  sideRailLandscape: {
    width: 315,
    justifyContent: 'space-between',
  },
  chalkboard: {
    backgroundColor: COLORS.chalkBg,
    borderWidth: 3.5,
    borderColor: COLORS.chalkFrame,
    borderRadius: 16,
    padding: 10,
    gap: 6,
  },
  chalkMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  chalkMetaText: {
    color: COLORS.chalkDim,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  poolBadge: {
    color: '#f4e6b4',
    fontSize: 10,
    fontWeight: '800',
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
  },
  chalkPrompt: {
    color: COLORS.chalkText,
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 20,
  },
  notches: {
    flexDirection: 'row',
    gap: 4,
  },
  notch: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(244,241,230,0.22)',
  },
  notchUsed: {
    backgroundColor: '#f0e8d0',
  },
  ledger: {
    flex: 1,
    backgroundColor: COLORS.boardPaper,
    borderWidth: 2,
    borderColor: '#c9b799',
    borderRadius: 15,
    padding: 10,
    gap: 5,
  },
  ledgerTitle: {
    fontSize: 13.5,
    fontWeight: '900',
    color: COLORS.ink,
    marginBottom: 2,
  },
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
  lbRowTop: {
    backgroundColor: '#fff9e5',
    borderColor: '#e2be5f',
  },
  lbRank: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.inkSoft,
    width: 22,
  },
  lbName: {
    flex: 1,
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.ink,
  },
  lbPts: {
    fontSize: 12,
    fontWeight: '900',
    color: COLORS.ink,
  },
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
});
