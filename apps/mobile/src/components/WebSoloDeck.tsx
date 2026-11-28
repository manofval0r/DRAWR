import React, { useEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import type {
  CategoryId,
  ClockUrgencyPhase,
  CuratedQuestion,
  PlayerSeat,
  RarityTier,
} from '@deepcut/shared';
import Svg, { Ellipse, Path } from 'react-native-svg';
import { CATEGORY_META, WEB_ATLAS } from '../theme';
import { CategoryBoardArt } from './CategoryBoardArt';
import { DeskPickerPopover } from './DeskPickerPopover';
import { MechanicalClock, type ClockRarityStamp } from './MechanicalClock';
import { ObservatoryShell } from './ObservatoryShell';
import { CrewSeatAvatar } from './RankGlyphAvatar';
import { TableBanterPanel, type BanterMessage } from './TableBanterPanel';
import { UrgencyVignette } from './UrgencyVignette';

export interface WebSoloDeckProps {
  username: string;
  userOla: number;
  soloBot: 'valor' | 'loki';
  soloMode: 'endless' | 'daily';
  dateKey: string;
  phaseState: 'ready' | 'playing' | 'ended';
  wave: number;
  waveAnswers: number;
  effectiveMinAnswers: number;
  wavePoints: number;
  waveQuotaPoints: number;
  isBossWave: boolean;
  totalPoints: number;
  leaves: number;
  drawnOnceCount: number;
  phantomCount: number;
  bestScore: number | null;
  ghostPaceLabel: string;
  selectedCategories: CategoryId[];
  currentPrompt: CuratedQuestion;
  lastWord?: string;
  lastTier?: RarityTier;
  remainingMs: number;
  totalTurnMs: number;
  graceRemainingMs: number;
  clockPhase: ClockUrgencyPhase;
  lossTrigger: number;
  beatNonce: number;
  vignetteColor: string;
  vignetteMaxOpacity: number;
  dialBg: string;
  rimColor: string;
  tickColor: string;
  rarityStamp: ClockRarityStamp | null;
  botWhisperText: string | null;
  draft: string;
  suggestions: string[];
  isValidating: boolean;
  notice: string | null;
  sayonaraBanner: string | null;
  olaSummary: { nextOla: number; delta: number; capped: boolean } | null;
  streakAwardNote: string | null;
  dailyShareFeedback: string | null;
  onBack: () => void;
  onSwitchBot: () => void;
  onToggleCategory: (cat: CategoryId) => void;
  onSetCategories: (cats: CategoryId[]) => void;
  onStartRun: (mode: 'endless' | 'daily') => void;
  onChangeDraft: (text: string) => void;
  onSubmitAnswer: (override?: string) => void;
  onSkipQuestion: () => void;
  onSayonara: () => void;
  onShareDaily: () => void;
  onOpenLeaderboard: () => void;
}

/**
 * Unified 1v1 Solo Duel Web Deck:
 * - Same strict 100dvh Nocturnal Observatory + Illuminated Painted Category School Desk circle as Live Circle,
 *   seated with ONLY You (6 o'clock) + Valor or Loki (12 o'clock) — zero Relics UI.
 * - Multi-category DeskPickerPopover, ephemeral fading dark-ink bot whispers below Valor/Loki,
 *   and responsive TableBanterPanel (middle-right on >=1160px, top-right drawer on <1160px).
 */
export function WebSoloDeck({
  username,
  userOla,
  soloBot,
  soloMode,
  dateKey,
  phaseState,
  wave,
  waveAnswers,
  effectiveMinAnswers,
  wavePoints,
  waveQuotaPoints,
  isBossWave,
  totalPoints,
  leaves,
  drawnOnceCount,
  phantomCount,
  ghostPaceLabel,
  selectedCategories,
  currentPrompt,
  lastWord,
  lastTier,
  remainingMs,
  totalTurnMs,
  graceRemainingMs,
  clockPhase,
  lossTrigger,
  beatNonce,
  vignetteColor,
  vignetteMaxOpacity,
  dialBg,
  rimColor,
  tickColor,
  rarityStamp,
  botWhisperText,
  draft,
  suggestions,
  isValidating,
  notice,
  sayonaraBanner,
  olaSummary,
  streakAwardNote,
  dailyShareFeedback,
  onBack,
  onSwitchBot,
  onToggleCategory,
  onSetCategories,
  onStartRun,
  onChangeDraft,
  onSubmitAnswer,
  onSkipQuestion,
  onSayonara,
  onShareDaily,
  onOpenLeaderboard,
}: WebSoloDeckProps) {
  const { width: winW } = useWindowDimensions();
  const isWide = winW >= 1160;
  const isOverlayCorners = winW >= 1220;
  const isMobile = winW < 640;
  const isPlaying = phaseState === 'playing';

  const [arenaSize, setArenaSize] = useState({ width: 740, height: 420 });
  const [chatOpen, setChatOpen] = useState(() => winW >= 1160);
  const [visibleWhisper, setVisibleWhisper] = useState<string | null>(botWhisperText);
  const whisperTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [chatLog, setChatLog] = useState<BanterMessage[]>([
    {
      id: 'solo-init',
      author: soloBot === 'loki' ? 'Loki' : 'Valor',
      text:
        soloBot === 'loki'
          ? 'Just you, me, and the sweeping hand.'
          : 'Steady rhythm. Dig past the first answer that comes to mind.',
      tone: 'bot',
    },
  ]);

  const prevWideRef = useRef(isWide);
  useEffect(() => {
    if (prevWideRef.current !== isWide) {
      prevWideRef.current = isWide;
      setChatOpen(isWide);
    }
  }, [isWide]);

  useEffect(() => {
    if (!botWhisperText) return;
    setVisibleWhisper(botWhisperText);
    if (whisperTimerRef.current) clearTimeout(whisperTimerRef.current);
    whisperTimerRef.current = setTimeout(() => setVisibleWhisper(null), 3600);
    return () => {
      if (whisperTimerRef.current) clearTimeout(whisperTimerRef.current);
    };
  }, [botWhisperText]);

  const minArenaDim = Math.min(arenaSize.width, arenaSize.height);
  const clockDiameter = Math.round(Math.max(106, Math.min(168, minArenaDim * 0.38)));
  const compactAvatars = isMobile || arenaSize.height < 350;

  const botSeat: PlayerSeat = {
    playerId: soloBot === 'loki' ? 'bot_loki' : 'bot_valor',
    username: soloBot === 'loki' ? 'Loki' : 'Valor',
    mascot: 'owl',
    joinedAt: 0,
    connected: true,
    readyForNext: true,
    ola: soloBot === 'loki' ? 1950 : 1580,
    points: waveQuotaPoints,
    leaves: 3,
    liveTyping: '',
    lastWord: isBossWave ? 'BOSS WAVE' : soloBot === 'loki' ? '-1.5s / 1.25×' : 'Steady 1.0×',
    lastTier: soloBot === 'loki' ? 'drawn_once' : 'clever',
  };

  const mySeat: PlayerSeat = {
    playerId: 'solo_me',
    username,
    mascot: 'owl',
    joinedAt: 0,
    connected: true,
    readyForNext: true,
    ola: userOla,
    points: totalPoints,
    leaves,
    liveTyping: phaseState === 'playing' ? draft : '',
    lastWord: lastWord ?? '',
    lastTier: lastTier ?? null,
  };

  const handleBanterSend = (text: string) => {
    setChatLog((prev) => [
      ...prev.slice(-24),
      { id: `solo-me-${Date.now()}`, author: 'You', text, tone: 'me' },
    ]);
    const reply =
      soloBot === 'loki'
        ? 'Less typing in chat, more deep cuts on the desk.'
        : 'Stay calm — your next word is worth the climb.';
    setVisibleWhisper(reply);
    if (whisperTimerRef.current) clearTimeout(whisperTimerRef.current);
    whisperTimerRef.current = setTimeout(() => setVisibleWhisper(null), 3200);
  };

  return (
    <ObservatoryShell showNav={false} fullViewport>
      <View style={[styles.shell, isMobile && styles.shellMobile]}>
        {/* FLOATING CORNER CONTROLS (NO TOP BAR — ONLY ESSENTIAL BACK/DESK LEFT & CHAT RIGHT) */}
        <View
          pointerEvents="box-none"
          style={[styles.cornerRails, isOverlayCorners && styles.cornerRailsOverlay]}
        >
          <View style={styles.cornerGroup}>
            <Pressable
              onPress={onBack}
              style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Back to Lobby"
            >
              <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M19 12H5M12 19l-7-7 7-7"
                  stroke={WEB_ATLAS.inkPrimary}
                  strokeWidth={2.1}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </Pressable>

            {soloMode !== 'daily' && (
              <DeskPickerPopover
                activeCategory={currentPrompt.category}
                selectedCategories={selectedCategories}
                onToggleCategory={onToggleCategory}
                onSetCategories={onSetCategories}
                readOnly={isPlaying}
              />
            )}
          </View>

          <View style={styles.cornerGroup}>
            <Pressable
              onPress={() => setChatOpen((v) => !v)}
              style={({ pressed }) => [
                styles.hudBtn,
                styles.chatBtn,
                chatOpen && styles.chatBtnActive,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Toggle Deck Banter chat"
            >
              <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"
                  stroke={WEB_ATLAS.brassBright}
                  strokeWidth={1.9}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
              <Text style={styles.hudBtnText}>
                {isMobile ? `${chatLog.length}` : `Chat (${chatLog.length})`}
              </Text>
            </Pressable>

            {!isMobile && (
              <View style={styles.paceChip}>
                <Text style={styles.paceChipText}>{ghostPaceLabel}</Text>
              </View>
            )}
          </View>
        </View>

        {/* MAIN 100dvh 1v1 CIRCLE STAGE + CHAT RAIL */}
        <View style={styles.stage}>
          <View style={styles.deckCol}>
            {/* PROMPT SLATE */}
            <View style={[styles.promptSlate, isMobile && styles.promptSlateMobile]}>
              <Text style={[styles.promptText, isMobile && styles.promptTextMobile]} numberOfLines={2}>
                {phaseState === 'ready'
                  ? `Solo 1v1 vs ${soloBot === 'loki' ? 'Loki' : 'Valor'} — Ready on the Desk`
                  : currentPrompt.text}
              </Text>
              <Text style={styles.promptMeta} numberOfLines={1}>
                {phaseState === 'ready'
                  ? `${selectedCategories.length} ${selectedCategories.length === 1 ? 'category' : 'categories'} selected · Beat each wave quota before the hand stops`
                  : `${CATEGORY_META[currentPrompt.category].label} · ${
                      isBossWave ? 'BOSS WAVE (No Commons) · ' : ''
                    }${waveAnswers}/${effectiveMinAnswers} ans · Quota ${wavePoints}/${waveQuotaPoints} pts`}
              </Text>
            </View>

            {/* ILLUMINATED PAINTED CATEGORY SCHOOL DESK — 1v1 CIRCLE */}
            <View
              style={[styles.orbitArena, isMobile && styles.orbitArenaMobile]}
              onLayout={(e) => {
                const { width: w, height: h } = e.nativeEvent.layout;
                if (w > 40 && h > 40) setArenaSize({ width: w, height: h });
              }}
            >
              <CategoryBoardArt
                activeCategory={currentPrompt.category}
                categories={soloMode === 'daily' ? [currentPrompt.category] : selectedCategories}
                showStickers={phaseState === 'ready'}
              />

              <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                <Svg width="100%" height="100%" viewBox="0 0 820 520" fill="none">
                  <Ellipse
                    cx={410}
                    cy={260}
                    rx={260}
                    ry={188}
                    stroke="rgba(22,35,56,0.18)"
                    strokeWidth={1.3}
                    strokeDasharray="5 7"
                  />
                  <Ellipse
                    cx={410}
                    cy={260}
                    rx={178}
                    ry={130}
                    stroke="rgba(142,100,25,0.16)"
                    strokeWidth={1}
                  />
                </Svg>
              </View>

              <UrgencyVignette
                color={vignetteColor}
                maxOpacity={vignetteMaxOpacity}
                beatNonce={beatNonce}
              />

              {/* 12 O'CLOCK: VALOR OR LOKI SEAT + EPHEMERAL DARK-INK WHISPER */}
              <View style={styles.topSeat}>
                <CrewSeatAvatar
                  seat={botSeat}
                  isActive={phaseState === 'playing' && isBossWave}
                  compact={compactAvatars}
                  whisperText={visibleWhisper}
                />
              </View>

              {/* CENTER: DYNAMIC MECHANICAL ASTROLABE CLOCK */}
              <View style={styles.clockCenter}>
                <MechanicalClock
                  targetAngleDeg={180}
                  remainingMs={remainingMs}
                  totalTurnMs={totalTurnMs}
                  graceRemainingMs={graceRemainingMs}
                  totalGraceMs={2_000}
                  phase={clockPhase}
                  lossTrigger={lossTrigger}
                  isWaiting={phaseState !== 'playing'}
                  size={clockDiameter}
                  dialBg={dialBg}
                  rimColor={rimColor}
                  tickColor={tickColor}
                  rarityStamp={rarityStamp}
                  beatNonce={beatNonce}
                />
              </View>

              {/* 6 O'CLOCK: YOUR SEAT + DEFINITIVE FALLING-LEAF CLOVER */}
              <View style={styles.bottomSeat}>
                <CrewSeatAvatar
                  seat={mySeat}
                  isActive={phaseState === 'playing'}
                  isMe
                  compact={compactAvatars}
                />
              </View>

              {sayonaraBanner && (
                <View style={styles.sayonaraOverlay} pointerEvents="none">
                  <Text style={styles.sayonaraTitle}>SAYONARA</Text>
                  <Text style={styles.sayonaraSub}>{sayonaraBanner}</Text>
                </View>
              )}

              {notice && phaseState === 'playing' && (
                <View style={styles.noticeWrap} pointerEvents="none">
                  <View style={styles.noticePill}>
                    <Text style={styles.noticeText}>{notice}</Text>
                  </View>
                </View>
              )}

              {/* ENDED SUMMARY OVERLAY */}
              {phaseState === 'ended' && (
                <View style={styles.endedOverlay}>
                  <View style={styles.endedCard}>
                    <Text style={styles.endedTitle}>
                      {soloMode === 'daily'
                        ? `Daily Chalkboard Complete (${dateKey})`
                        : `Bell Rang on Wave ${wave}`}
                    </Text>
                    <Text style={styles.endedStats}>
                      {totalPoints.toLocaleString()} pts · {drawnOnceCount} Drawn Once · {phantomCount} Phantom
                    </Text>
                    {olaSummary && (
                      <View style={styles.endedVpPill}>
                        <Text style={styles.endedVpText}>
                          {olaSummary.nextOla} VP ({olaSummary.delta >= 0 ? `+${olaSummary.delta}` : olaSummary.delta})
                          {olaSummary.capped ? ' · Solo Cap 1500 VP' : ''}
                        </Text>
                      </View>
                    )}
                    {streakAwardNote && (
                      <Text style={styles.endedStreak}>{streakAwardNote}</Text>
                    )}
                    <View style={styles.endedActions}>
                      <Pressable
                        onPress={() => onStartRun(soloMode)}
                        style={({ pressed }) => [styles.btnBrass, pressed && styles.pressed]}
                      >
                        <Text style={styles.btnBrassText}>Run Again</Text>
                      </Pressable>
                      {soloMode === 'daily' && (
                        <Pressable
                          onPress={onShareDaily}
                          style={({ pressed }) => [styles.hudBtn, pressed && styles.pressed]}
                        >
                          <Text style={styles.hudBtnText}>
                            {dailyShareFeedback ?? 'Share Card'}
                          </Text>
                        </Pressable>
                      )}
                      <Pressable
                        onPress={onOpenLeaderboard}
                        style={({ pressed }) => [styles.hudBtn, pressed && styles.pressed]}
                      >
                        <Text style={styles.hudBtnText}>Standings</Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              )}
            </View>

            {/* BOTTOM ACTION / ANSWER INPUT DOCK */}
            <View style={styles.bottomDock}>
              {phaseState === 'ready' ? (
                <View style={styles.readyActions}>
                  <Pressable
                    onPress={() => onStartRun('endless')}
                    style={({ pressed }) => [styles.btnBrass, pressed && styles.pressed]}
                  >
                    <Text style={styles.btnBrassText}>
                      Start Solo Duel ({selectedCategories.length}{' '}
                      {selectedCategories.length === 1 ? 'Desk' : 'Desks'})
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => onStartRun('daily')}
                    style={({ pressed }) => [styles.dailyStartBtn, pressed && styles.pressed]}
                  >
                    <Text style={styles.hudBtnText}>Play Daily 5 ({dateKey})</Text>
                  </Pressable>
                </View>
              ) : phaseState === 'playing' ? (
                <View style={{ width: '100%', gap: 6 }}>
                  {suggestions.length > 0 && (
                    <View style={styles.suggestRow}>
                      {suggestions.slice(0, 4).map((s) => (
                        <Pressable
                          key={s}
                          onPress={() => {
                            onChangeDraft(s);
                            onSubmitAnswer(s);
                          }}
                          style={({ pressed }) => [styles.suggestPill, pressed && styles.pressed]}
                        >
                          <Text style={styles.suggestText}>{s}</Text>
                        </Pressable>
                      ))}
                    </View>
                  )}
                  <View style={styles.inputRow}>
                    <TextInput
                      value={draft}
                      onChangeText={onChangeDraft}
                      onSubmitEditing={() => onSubmitAnswer()}
                      placeholder="Type a rare answer and press Enter..."
                      placeholderTextColor={WEB_ATLAS.inkMuted}
                      returnKeyType="send"
                      autoFocus
                      style={styles.answerInput}
                    />
                    <Pressable
                      onPress={() => onSubmitAnswer()}
                      disabled={isValidating}
                      style={({ pressed }) => [
                        styles.submitBtn,
                        isValidating && { opacity: 0.5 },
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={styles.btnBrassText}>
                        {isValidating ? 'Checking...' : 'Lock In'}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={onSkipQuestion}
                      style={({ pressed }) => [styles.skipBtn, pressed && styles.pressed]}
                    >
                      <Text style={styles.hudBtnText}>Skip</Text>
                    </Pressable>
                    {leaves === 1 && (
                      <Pressable
                        onPress={onSayonara}
                        style={({ pressed }) => [styles.byeBtn, pressed && styles.pressed]}
                      >
                        <Text style={styles.byeBtnText}>Bye</Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              ) : null}

              {/* PRE-GAME RIVAL / MODE TRAY — ONLY VISIBLE WHEN NOT IN A GAME */}
              {!isPlaying && (
                <View style={styles.preGameTray}>
                  <View style={styles.modeChip}>
                    <Text style={styles.modeChipText}>
                      {soloMode === 'daily'
                        ? `DAILY ${wave}/5 · vs ${soloBot.toUpperCase()}`
                        : `vs ${soloBot.toUpperCase()} (${soloBot === 'loki' ? '-1.5s / 1.25×' : '1.0×'})`}
                    </Text>
                  </View>
                  <Pressable
                    onPress={onSwitchBot}
                    style={({ pressed }) => [styles.hudBtn, pressed && styles.pressed]}
                  >
                    <Text style={styles.hudBtnText}>
                      Switch to {soloBot === 'loki' ? 'Valor' : 'Loki'}
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>
          </View>

          <TableBanterPanel
            title="Deck Banter"
            messages={chatLog}
            onSendMessage={handleBanterSend}
            open={chatOpen}
            onClose={() => setChatOpen(false)}
          />
        </View>
      </View>
    </ObservatoryShell>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.86, transform: [{ scale: 0.97 }] },
  shell: {
    flex: 1,
    minHeight: 0,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 9,
  },
  shellMobile: {
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 10,
    gap: 7,
  },
  cornerRails: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    zIndex: 25,
  },
  cornerRailsOverlay: {
    position: 'absolute',
    top: 12,
    left: 18,
    right: 18,
  },
  cornerGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: WEB_ATLAS.surfaceFolio,
    borderWidth: 1,
    borderColor: WEB_ATLAS.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  preGameTray: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 8,
  },
  modeChip: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 99,
    backgroundColor: WEB_ATLAS.goldBg,
    borderWidth: 1,
    borderColor: WEB_ATLAS.goldBorder,
    justifyContent: 'center',
  },
  modeChipText: {
    color: WEB_ATLAS.goldInk,
    fontSize: 12,
    fontWeight: '700',
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontMono } }),
  },
  paceChip: {
    minHeight: 34,
    paddingHorizontal: 11,
    borderRadius: 99,
    backgroundColor: WEB_ATLAS.emeraldBg,
    borderWidth: 1,
    borderColor: WEB_ATLAS.emeraldBorder,
    justifyContent: 'center',
  },
  paceChipText: { color: WEB_ATLAS.emeraldInk, fontSize: 11.5, fontWeight: '700' },
  hudBtn: {
    minHeight: 34,
    paddingHorizontal: 11,
    borderRadius: 10,
    backgroundColor: WEB_ATLAS.surfaceFolio,
    borderWidth: 1,
    borderColor: WEB_ATLAS.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  chatBtn: { borderColor: WEB_ATLAS.brassBorder },
  chatBtnActive: { backgroundColor: WEB_ATLAS.goldBg, borderColor: WEB_ATLAS.brassBright },
  hudBtnText: { color: WEB_ATLAS.inkPrimary, fontSize: 12, fontWeight: '600' },
  stage: {
    flex: 1,
    minHeight: 0,
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'center',
    gap: 16,
    maxWidth: 1380,
    width: '100%',
    alignSelf: 'center',
  },
  deckCol: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
    alignItems: 'center',
    gap: 9,
  },
  promptSlate: {
    width: '100%',
    maxWidth: 740,
    paddingHorizontal: 20,
    paddingVertical: 9,
    borderRadius: 15,
    backgroundColor: WEB_ATLAS.surfaceFolio,
    borderWidth: 1.5,
    borderColor: WEB_ATLAS.brass,
    alignItems: 'center',
    gap: 2,
  },
  promptSlateMobile: { paddingHorizontal: 12, paddingVertical: 7 },
  promptText: {
    color: WEB_ATLAS.inkPrimary,
    fontSize: 24,
    lineHeight: 28,
    fontWeight: '700',
    textAlign: 'center',
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontEditorial } }),
  },
  promptTextMobile: { fontSize: 18, lineHeight: 22 },
  promptMeta: { color: WEB_ATLAS.inkSecondary, fontSize: 12, fontWeight: '500' },
  orbitArena: {
    flex: 1,
    minHeight: 0,
    width: '100%',
    maxWidth: 840,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: WEB_ATLAS.brass,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#f3e8d2',
    shadowColor: '#000',
    shadowOpacity: 0.48,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 14 },
  },
  orbitArenaMobile: { borderRadius: 16 },
  topSeat: {
    position: 'absolute',
    top: '6%',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  bottomSeat: {
    position: 'absolute',
    bottom: '5%',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  clockCenter: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 6,
    pointerEvents: 'none',
  },
  sayonaraOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(10, 18, 34, 0.86)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 40,
    gap: 6,
  },
  sayonaraTitle: {
    color: WEB_ATLAS.brassBright,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: 3,
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontDisplay } }),
  },
  sayonaraSub: { color: WEB_ATLAS.inkPrimary, fontSize: 15, fontWeight: '600' },
  noticeWrap: {
    position: 'absolute',
    bottom: 10,
    left: 14,
    right: 14,
    alignItems: 'center',
    zIndex: 30,
  },
  noticePill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: 'rgba(10, 18, 34, 0.94)',
    borderWidth: 1,
    borderColor: WEB_ATLAS.brass,
  },
  noticeText: { color: WEB_ATLAS.inkPrimary, fontSize: 12, fontWeight: '600' },
  endedOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(6, 12, 24, 0.86)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    zIndex: 50,
  },
  endedCard: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 18,
    backgroundColor: WEB_ATLAS.surfaceSolid,
    borderWidth: 1.5,
    borderColor: WEB_ATLAS.brass,
    padding: 22,
    alignItems: 'center',
    gap: 12,
  },
  endedTitle: {
    color: WEB_ATLAS.inkPrimary,
    fontSize: 26,
    fontWeight: '700',
    textAlign: 'center',
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontEditorial } }),
  },
  endedStats: { color: WEB_ATLAS.inkSecondary, fontSize: 14, fontWeight: '600' },
  endedVpPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: WEB_ATLAS.goldBg,
    borderWidth: 1,
    borderColor: WEB_ATLAS.goldBorder,
  },
  endedVpText: { color: WEB_ATLAS.goldInk, fontSize: 13, fontWeight: '700' },
  endedStreak: { color: WEB_ATLAS.emeraldInk, fontSize: 12.5, fontWeight: '600', textAlign: 'center' },
  endedActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 4 },
  bottomDock: {
    width: '100%',
    maxWidth: 680,
    alignItems: 'center',
  },
  readyActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  btnBrass: {
    minHeight: 44,
    paddingHorizontal: 22,
    borderRadius: 12,
    backgroundColor: WEB_ATLAS.brass,
    borderWidth: 1,
    borderColor: WEB_ATLAS.brassBright,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  btnBrassText: { color: '#0b1220', fontSize: 14, fontWeight: '700' },
  dailyStartBtn: {
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: WEB_ATLAS.surfaceFolio,
    borderWidth: 1,
    borderColor: WEB_ATLAS.brassBorder,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  suggestRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  suggestPill: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: WEB_ATLAS.surfaceFolio,
    borderWidth: 1,
    borderColor: WEB_ATLAS.brassBorder,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  suggestText: { color: WEB_ATLAS.goldInk, fontSize: 12, fontWeight: '600' },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8, width: '100%' },
  answerInput: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 15,
    borderRadius: 12,
    backgroundColor: WEB_ATLAS.surfaceFolio,
    borderWidth: 1.5,
    borderColor: WEB_ATLAS.brassBright,
    color: WEB_ATLAS.inkPrimary,
    fontSize: 14.5,
    fontWeight: '600',
  },
  submitBtn: {
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: WEB_ATLAS.brass,
    borderWidth: 1,
    borderColor: WEB_ATLAS.brassBright,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  skipBtn: {
    minHeight: 44,
    paddingHorizontal: 13,
    borderRadius: 12,
    backgroundColor: WEB_ATLAS.surfaceFolio,
    borderWidth: 1,
    borderColor: WEB_ATLAS.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  byeBtn: {
    minHeight: 44,
    paddingHorizontal: 13,
    borderRadius: 12,
    backgroundColor: WEB_ATLAS.crimsonBg,
    borderWidth: 1,
    borderColor: WEB_ATLAS.crimsonBorder,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  byeBtnText: { color: WEB_ATLAS.crimsonInk, fontSize: 13, fontWeight: '700' },
});
