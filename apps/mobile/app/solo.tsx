import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import {
  ALL_QUESTION_PACKS,
  applyCloverReward,
  canAcceptSoloTier,
  computeBankedMs,
  computeSoloOlaUpdate,
  findCuratedMatch,
  formatDailyShareCard,
  getClockUrgencyPhase,
  getDailyChalkboardPrompts,
  getGhostEventAtTime,
  getSoloWaveSpec,
  scoreAnswer,
  type GhostEvent,
  type SoloGhostRun,
} from '@drawr/shared';
import { CategoryBoardArt } from '../src/components/CategoryBoardArt';
import { DeskKeyboard } from '../src/components/DeskKeyboard';
import { LivingClover } from '../src/components/LivingClover';
import { MechanicalClock } from '../src/components/MechanicalClock';
import { RankGlyph } from '../src/components/RankGlyphAvatar';
import { recordDrawnOnceDiscovery } from '../src/ledger';
import { loadGuestProfile, saveGuestProfile, type GuestProfile } from '../src/profile';
import { CATEGORY_META, COLORS } from '../src/theme';

const GHOST_STORAGE_KEY = 'drawr.solo_ghost.v1';

export default function SoloAfterHoursScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;

  const dateKey = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const dailyDeck = useMemo(
    () => getDailyChalkboardPrompts(ALL_QUESTION_PACKS, dateKey, 5),
    [dateKey],
  );

  const [profile, setProfile] = useState<GuestProfile | null>(null);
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
  const [notice, setNotice] = useState<string | null>(null);
  const [olaSummary, setOlaSummary] = useState<{ nextOla: number; delta: number; capped: boolean } | null>(null);

  const usedKeysRef = useRef<Set<string>>(new Set());
  const globalDrawsRef = useRef<Map<string, number>>(new Map());
  const runEventsRef = useRef<GhostEvent[]>([]);
  const expiredGuardRef = useRef(false);

  const waveSpec = useMemo(() => getSoloWaveSpec(wave, bankedMs), [wave, bankedMs]);
  const deck = soloMode === 'daily' ? dailyDeck : ALL_QUESTION_PACKS;
  const currentPrompt = deck[(wave - 1) % deck.length] ?? ALL_QUESTION_PACKS[0]!;

  useEffect(() => {
    void loadGuestProfile(AsyncStorage).then(setProfile);
    void AsyncStorage.getItem(GHOST_STORAGE_KEY).then((raw) => {
      if (raw) {
        try {
          setGhost(JSON.parse(raw) as SoloGhostRun);
        } catch {}
      }
    });
  }, []);

  const startRun = (selectedMode: 'endless' | 'daily') => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSoloMode(selectedMode);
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
    setDraft('');
    setTotalTurnMs(w1.baseDurationMs);
    setRemainingMs(w1.baseDurationMs);
    setGraceRemainingMs(2_000);
    setPhaseState('playing');
  };

  // Wave timer ticker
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

  // Time up on current wave
  useEffect(() => {
    if (phaseState !== 'playing' || clockPhase !== 'expired' || expiredGuardRef.current) return;
    expiredGuardRef.current = true;
    setLossTrigger((n) => n + 1);

    const nextLeaves = Math.max(0, leaves - 1);
    setLeaves(nextLeaves);

    if (nextLeaves <= 0) {
      setTimeout(() => {
        void finishSoloRun(totalPoints, Math.max(0, wave - 1), drawnOnceCount);
      }, 950);
    } else {
      setNotice('Bell rang! Lost a clover leaf — fresh wave.');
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
    expiredGuardRef.current = false;
    const nextW = wave + 1;
    const spec = getSoloWaveSpec(nextW, nextBanked);
    setWave(nextW);
    setBankedMs(nextBanked);
    setWavePoints(0);
    setLeaves(currentLeaves);
    setTotalTurnMs(spec.baseDurationMs);
    setRemainingMs(spec.baseDurationMs);
    setGraceRemainingMs(2_000);
  };

  const handleSubmit = () => {
    if (phaseState !== 'playing') return;
    const raw = draft.trim();
    if (!raw) return;

    const match = findCuratedMatch(currentPrompt, raw);
    if (!match || usedKeysRef.current.has(match.canonicalKey)) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      setDraft('');
      setNotice(match ? `"${match.answer.canonical}" already drawn!` : `"${raw}" didn't match — keep trying!`);
      return;
    }

    const prevDraws = globalDrawsRef.current.get(match.canonicalKey) ?? 0;
    const scored = scoreAnswer({
      baseRarityScore: match.answer.baseRarityScore,
      globalDrawCount: prevDraws,
      remainingMs,
    });

    if (!canAcceptSoloTier(waveSpec, scored.tier)) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      setDraft('');
      setNotice('Boss Wave: Common words are locked out! Go rarer.');
      return;
    }

    usedKeysRef.current.add(match.canonicalKey);
    globalDrawsRef.current.set(match.canonicalKey, prevDraws + 1);
    setDraft('');
    setNotice(`${match.answer.canonical} · ${scored.label} (+${scored.points} pts)`);

    runEventsRef.current.push({
      wave,
      elapsedMs: Math.max(0, totalTurnMs - remainingMs),
      word: match.answer.canonical,
      tier: scored.tier,
      points: scored.points,
    });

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
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const banked = computeBankedMs(remainingMs);
      const rewardedLeaves = waveSpec.isBossWave ? applyCloverReward(leaves) : leaves;
      setNotice(
        waveSpec.isBossWave
          ? `Boss cleared! +1 Clover Leaf & +${(banked / 1000).toFixed(1)}s banked`
          : `Wave ${wave} cleared! +${(banked / 1000).toFixed(1)}s banked`,
      );
      advanceWave(banked, rewardedLeaves);
    }
  };

  const elapsedMs = Math.max(0, totalTurnMs - remainingMs);
  const ghostEvt = getGhostEventAtTime(ghost, wave, elapsedMs);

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

  return (
    <SafeAreaView style={styles.deskBg}>
      <View style={[styles.root, isLandscape && styles.rootLandscape]}>
        {/* Classroom Tabletop */}
        <View style={styles.boardCard}>
          <CategoryBoardArt
            activeCategory={currentPrompt.category}
            categories={[currentPrompt.category]}
          />

          <View style={styles.floatingRow}>
            <Pressable onPress={() => router.back()} style={styles.floatBtn}>
              <Text style={styles.floatBtnText}>←</Text>
            </Pressable>
            <View style={[styles.floatBtn, styles.floatPill]}>
              <Text style={styles.floatBtnText}>
                {soloMode === 'daily' ? `Daily · ${wave}/5` : `Wave ${wave}`} · {totalPoints} pts
              </Text>
            </View>
          </View>

          <View style={styles.soloStage}>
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
              size={isLandscape ? 120 : 140}
            />

            {/* Your Seat + Living Clover */}
            <View style={styles.mySeat}>
              <LivingClover leaves={leaves} size={28} />
              <RankGlyph ola={profile?.ola ?? 1000} size={44} isActive={phaseState === 'playing'} />
              <Text style={styles.myName}>{profile?.username ?? 'You'}</Text>
            </View>
          </View>
        </View>

        {/* Controls Column */}
        <View style={[styles.controlsCol, isLandscape && styles.controlsColLandscape]}>
          {phaseState === 'ready' ? (
            <View style={styles.chalkCard}>
              <Text style={styles.title}>After Hours (Solo)</Text>
              <Text style={styles.sub}>
                Hit each wave&apos;s rarity quota before the bell rings. Bank leftover seconds, beat Boss Waves where Common words are locked out, and race your own Ghost Seat.
              </Text>
              <Pressable
                onPress={() => startRun('endless')}
                style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
              >
                <Text style={styles.primaryBtnText}>Start Beat the Bell (Endless)</Text>
              </Pressable>
              <Pressable
                onPress={() => startRun('daily')}
                style={({ pressed }) => [styles.dailyBtn, pressed && styles.pressed]}
              >
                <Text style={styles.dailyBtnText}>Play Daily Chalkboard ({dateKey})</Text>
              </Pressable>
            </View>
          ) : phaseState === 'ended' ? (
            <View style={styles.chalkCard}>
              <Text style={styles.title}>
                {soloMode === 'daily' ? 'Daily Chalkboard Done' : `Bell Rang on Wave ${wave}`}
              </Text>
              <Text style={styles.sub}>
                Final score: {totalPoints} pts · {drawnOnceCount} Drawn Once · {phantomCount} Phantom
              </Text>
              {olaSummary && (
                <View style={styles.olaBox}>
                  <Text style={styles.olaBoxText}>
                    {olaSummary.nextOla} Ola ({olaSummary.delta >= 0 ? `+${olaSummary.delta}` : olaSummary.delta})
                    {olaSummary.capped ? ' · Solo Cap 1500' : ''}
                  </Text>
                </View>
              )}
              {soloMode === 'daily' && (
                <Pressable onPress={shareDaily} style={styles.dailyBtn}>
                  <Text style={styles.dailyBtnText}>Share Daily Stamp Card</Text>
                </Pressable>
              )}
              <Pressable onPress={() => startRun(soloMode)} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>Run Again (Race Past You) →</Text>
              </Pressable>
            </View>
          ) : (
            <>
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

              {notice && (
                <View style={styles.noticePill}>
                  <Text style={styles.noticeText}>{notice}</Text>
                </View>
              )}

              <DeskKeyboard
                value={draft}
                onChangeText={setDraft}
                onSubmit={handleSubmit}
                useSystemKeyboard={useSystemKeyboard}
                onToggleSystemKeyboard={() => setUseSystemKeyboard((v) => !v)}
                canSubmit
                compact={isLandscape}
              />
            </>
          )}
        </View>
      </View>
    </SafeAreaView>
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatPill: { paddingHorizontal: 10 },
  floatBtnText: { fontSize: 12, fontWeight: '800', color: COLORS.ink },
  soloStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 38,
  },
  ghostSeat: { alignItems: 'center', gap: 2 },
  ghostLabel: { fontSize: 11, fontWeight: '800', color: COLORS.inkSoft },
  ghostSlip: {
    backgroundColor: 'rgba(32, 54, 42, 0.82)',
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  ghostSlipText: { color: '#f4e6b4', fontSize: 10.5, fontWeight: '800' },
  mySeat: { alignItems: 'center', gap: 2 },
  myName: { fontSize: 12, fontWeight: '900', color: COLORS.ink },
  controlsCol: { gap: 8 },
  controlsColLandscape: { width: 320, justifyContent: 'space-between' },
  chalkCard: {
    backgroundColor: COLORS.chalkBg,
    borderWidth: 3,
    borderColor: COLORS.chalkFrame,
    borderRadius: 16,
    padding: 12,
    gap: 8,
  },
  title: { color: COLORS.chalkText, fontSize: 20, fontWeight: '900' },
  sub: { color: COLORS.chalkDim, fontSize: 12.5, lineHeight: 18, fontWeight: '600' },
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
  promptText: { color: COLORS.chalkText, fontSize: 16.5, fontWeight: '800', lineHeight: 21 },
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
    alignItems: 'center',
  },
  primaryBtnText: { color: '#fffdf7', fontSize: 14.5, fontWeight: '900' },
  dailyBtn: {
    backgroundColor: COLORS.brass,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  dailyBtnText: { color: COLORS.ink, fontSize: 14, fontWeight: '900' },
  pressed: { transform: [{ scale: 0.97 }] },
});
