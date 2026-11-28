import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  BotPersonaId,
  CategoryId,
  ClockUrgencyPhase,
  CuratedQuestion,
  MatchWinners,
  OlaDeltaResult,
  PlayerSeat,
  ReactionId,
  TurnMode,
} from '@deepcut/shared';
import Svg, { Ellipse, Path } from 'react-native-svg';
import { CATEGORY_META, COLORS, WEB_ATLAS } from '../theme';
import { computeCrewPositions } from '../crew-layout';
import { CategoryBoardArt } from './CategoryBoardArt';
import { ChalkReactionOverlay, type ActiveReactionBurst } from './ChalkReactions';
import { DeskPickerPopover } from './DeskPickerPopover';
import { MechanicalClock, type ClockRarityStamp } from './MechanicalClock';
import { ObservatoryShell } from './ObservatoryShell';
import { PostMatchActions, PostMatchPodium } from './PostMatchPodium';
import { CrewSeatAvatar } from './RankGlyphAvatar';
import { TableBanterPanel, type BanterMessage } from './TableBanterPanel';
import { UrgencyVignette } from './UrgencyVignette';

export interface WebCircleDeckProps {
  code: string;
  inviteUrl: string;
  shortJoinPath: string;
  justCreated: boolean;
  wsConnected: boolean;
  wsReconnecting: boolean;
  wsReconnectAttempt: number;
  matchStatus: 'waiting' | 'playing' | 'finished';
  isHost: boolean;
  isSpectator: boolean;
  isProjectorMode: boolean;
  isYourTurn: boolean;
  isValidating: boolean;
  myPlayerId?: string;
  myLeaves: number;
  hostId?: string;
  mode: TurnMode;
  categories: CategoryId[];
  currentPrompt: CuratedQuestion;
  displaySeats: PlayerSeat[];
  activePlayerId: string;
  standings: Array<{ playerId: string; points: number }>;
  remainingMs: number;
  totalTurnMs: number;
  graceRemainingMs: number;
  totalGraceMs: number;
  clockPhase: ClockUrgencyPhase;
  hasBonusTime: boolean;
  lossTrigger: number;
  beatNonce: number;
  vignetteColor: string;
  vignetteMaxOpacity: number;
  dialBg: string;
  rimColor: string;
  tickColor: string;
  rarityStamp: ClockRarityStamp | null;
  botWhisperText: string | null;
  primaryBotId: BotPersonaId;
  draft: string;
  suggestions: string[];
  retryNotice: string | null;
  sayonaraBanner: string | null;
  copiedLink: boolean;
  reactions: ActiveReactionBurst[];
  winners: MatchWinners | null;
  olaDelta: OlaDeltaResult | null;
  inkMarks: Array<{ id: string; text: string; color: string }>;
  lifecycleValid: number;
  lifecycleMax: number;
  onBack: () => void;
  onShareInvite: () => void;
  onCopyCode: () => void;
  onToggleProjector: (enable: boolean) => void;
  onToggleCategory: (cat: CategoryId) => void;
  onSetCategories: (cats: CategoryId[]) => void;
  onToggleMode: () => void;
  onAddSeat: () => void;
  onHostStart: () => void;
  onChangeDraft: (text: string) => void;
  onSubmitAnswer: (override?: string) => void;
  onSkipTurn: () => void;
  onSayonara: () => void;
  onSendReaction: (id: ReactionId) => void;
  onPlayAgain: () => void;
}

export function WebCircleDeck({
  code,
  shortJoinPath,
  justCreated,
  wsConnected,
  wsReconnecting,
  wsReconnectAttempt,
  matchStatus,
  isHost,
  isSpectator,
  isProjectorMode,
  isYourTurn,
  isValidating,
  myPlayerId,
  myLeaves,
  hostId,
  mode,
  categories,
  currentPrompt,
  displaySeats,
  activePlayerId,
  standings,
  remainingMs,
  totalTurnMs,
  graceRemainingMs,
  totalGraceMs,
  clockPhase,
  hasBonusTime,
  lossTrigger,
  beatNonce,
  vignetteColor,
  vignetteMaxOpacity,
  dialBg,
  rimColor,
  tickColor,
  rarityStamp,
  botWhisperText,
  primaryBotId,
  draft,
  suggestions,
  retryNotice,
  sayonaraBanner,
  copiedLink,
  reactions,
  winners,
  olaDelta,
  inkMarks,
  lifecycleValid,
  lifecycleMax,
  onBack,
  onShareInvite,
  onCopyCode,
  onToggleProjector,
  onToggleCategory,
  onSetCategories,
  onToggleMode,
  onAddSeat,
  onHostStart,
  onChangeDraft,
  onSubmitAnswer,
  onSkipTurn,
  onSayonara,
  onSendReaction,
  onPlayAgain,
}: WebCircleDeckProps) {
  const { width: winW } = useWindowDimensions();
  const isWide = winW >= 1160;
  const isMobile = winW < 640;

  const [arenaSize, setArenaSize] = useState({ width: 740, height: 420 });
  const [chatOpen, setChatOpen] = useState(() => winW >= 1160);
  const [showShareBanner, setShowShareBanner] = useState(
    () => justCreated || (isHost && matchStatus === 'waiting'),
  );
  const [visibleWhisper, setVisibleWhisper] = useState<string | null>(botWhisperText);
  const whisperTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [chatLog, setChatLog] = useState<BanterMessage[]>([
    {
      id: 'init-1',
      author: primaryBotId === 'loki' ? 'Loki' : 'Valor',
      text:
        primaryBotId === 'loki'
          ? 'Tick-tock... show this table a real deep cut.'
          : 'Welcome to the table. Aim past the obvious picks.',
      tone: 'bot',
    },
  ]);

  // Keep desktop wide chat synced cleanly when crossing the 1160px breakpoint
  const prevWideRef = useRef(isWide);
  useEffect(() => {
    if (prevWideRef.current !== isWide) {
      prevWideRef.current = isWide;
      setChatOpen(isWide);
    }
  }, [isWide]);

  // Ephemeral fading whisper below Valor/Loki avatar on the parchment desk
  useEffect(() => {
    if (!botWhisperText) return;
    setVisibleWhisper(botWhisperText);
    if (whisperTimerRef.current) clearTimeout(whisperTimerRef.current);
    whisperTimerRef.current = setTimeout(() => setVisibleWhisper(null), 3600);
    return () => {
      if (whisperTimerRef.current) clearTimeout(whisperTimerRef.current);
    };
  }, [botWhisperText]);

  const padX = isMobile ? 42 : displaySeats.length >= 8 ? 52 : 64;
  const padY = isMobile ? 42 : displaySeats.length >= 8 ? 48 : 56;

  const crewPoints = useMemo(
    () => computeCrewPositions(displaySeats.length, arenaSize.width, arenaSize.height, padX, padY),
    [displaySeats.length, arenaSize.width, arenaSize.height, padX, padY],
  );

  const activeIdx = Math.max(
    0,
    displaySeats.findIndex((s) => s.playerId === activePlayerId),
  );
  const pointerAngle = crewPoints[activeIdx]?.pointerAngleDeg ?? 180;
  const minArenaDim = Math.min(arenaSize.width, arenaSize.height);
  const clockDiameter = Math.round(
    Math.max(102, Math.min(isProjectorMode ? 196 : 164, minArenaDim * (displaySeats.length >= 8 ? 0.34 : 0.38))),
  );
  const compactAvatars = !isProjectorMode && (displaySeats.length >= 8 || isMobile || arenaSize.height < 360);

  const handleBanterSend = (text: string) => {
    setChatLog((prev) => [
      ...prev.slice(-24),
      { id: `me-${Date.now()}`, author: 'You', text, tone: 'me' },
    ]);
    const hasBot = displaySeats.some((s) => s.playerId === 'bot_loki' || s.playerId === 'bot_valor');
    if (hasBot) {
      const reply =
        primaryBotId === 'loki'
          ? 'Big talk with the hand sweeping down.'
          : 'Good spirit — trust the rarer pull.';
      setVisibleWhisper(reply);
      if (whisperTimerRef.current) clearTimeout(whisperTimerRef.current);
      whisperTimerRef.current = setTimeout(() => setVisibleWhisper(null), 3200);
    }
  };

  return (
    <ObservatoryShell showNav={false} fullViewport>
      <View style={[styles.shell, isMobile && styles.shellMobile]}>
        {/* TOP HUD BAR */}
        <View style={styles.hud}>
          <View style={styles.hudGroup}>
            <View style={styles.roomChip}>
              <Text style={styles.roomChipText}>
                {wsReconnecting
                  ? `#${code} · Reconnecting (${wsReconnectAttempt}/5)`
                  : `CIRCLE #${code}${wsConnected ? ' · LIVE' : ''}`}
              </Text>
            </View>

            <DeskPickerPopover
              activeCategory={currentPrompt.category}
              selectedCategories={categories}
              onToggleCategory={onToggleCategory}
              onSetCategories={onSetCategories}
              readOnly={!isHost || matchStatus === 'playing'}
            />

            {matchStatus === 'waiting' && isHost && (
              <>
                <Pressable
                  onPress={onToggleMode}
                  style={({ pressed }) => [styles.hudBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.hudBtnText}>
                    {mode === 'sequence' ? 'Clockwise' : 'Random'}
                  </Text>
                </Pressable>
                {displaySeats.length < 10 && (
                  <Pressable
                    onPress={onAddSeat}
                    style={({ pressed }) => [styles.hudBtn, pressed && styles.pressed]}
                  >
                    <Text style={styles.hudBtnText}>+ Seat ({displaySeats.length}/10)</Text>
                  </Pressable>
                )}
              </>
            )}
          </View>

          <View style={styles.hudGroup}>
            {!isProjectorMode && (
              <Pressable
                onPress={() => setChatOpen((v) => !v)}
                style={({ pressed }) => [
                  styles.hudBtn,
                  styles.chatBtn,
                  chatOpen && styles.chatBtnActive,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Toggle Table Banter chat"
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
                <Text style={styles.hudBtnText}>Chat ({chatLog.length})</Text>
              </Pressable>
            )}

            <Pressable
              onPress={onShareInvite}
              style={({ pressed }) => [styles.hudBtn, pressed && styles.pressed]}
            >
              <Text style={styles.hudBtnText}>
                {copiedLink ? 'Copied!' : 'Share Link'}
              </Text>
            </Pressable>

            {!isMobile && (
              <Pressable
                onPress={() => onToggleProjector(!isProjectorMode)}
                style={({ pressed }) => [styles.hudBtn, pressed && styles.pressed]}
              >
                <Text style={styles.hudBtnText}>
                  {isProjectorMode ? 'Exit Projector' : 'Projector'}
                </Text>
              </Pressable>
            )}

            <Pressable
              onPress={onBack}
              style={({ pressed }) => [styles.hudBtn, pressed && styles.pressed]}
            >
              <Text style={styles.hudBtnText}>Leave</Text>
            </Pressable>
          </View>
        </View>

        {/* MAIN 100dvh STAGE: ILLUMINATED SCHOOL DESK CIRCLE + OPTIONAL CHAT RAIL */}
        <View style={styles.stage}>
          <View style={styles.deckCol}>
            {/* INLINE SHARE BAR RIGHT AFTER HOSTING A NEW CIRCLE */}
            {showShareBanner && !isProjectorMode && (
              <View style={styles.shareBanner}>
                <View style={styles.shareLeft}>
                  <Text style={styles.shareCodeText}>CODE: {code}</Text>
                  <Text style={styles.shareUrlText} numberOfLines={1}>
                    {shortJoinPath}
                  </Text>
                </View>
                <View style={styles.shareActions}>
                  <Pressable
                    onPress={onCopyCode}
                    style={({ pressed }) => [styles.shareGhostBtn, pressed && styles.pressed]}
                  >
                    <Text style={styles.shareGhostText}>Copy Code</Text>
                  </Pressable>
                  <Pressable
                    onPress={onShareInvite}
                    style={({ pressed }) => [styles.shareBrassBtn, pressed && styles.pressed]}
                  >
                    <Text style={styles.shareBrassText}>
                      {copiedLink ? 'Copied!' : 'Copy Link'}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setShowShareBanner(false)}
                    style={({ pressed }) => [styles.shareCloseBtn, pressed && styles.pressed]}
                    accessibilityLabel="Dismiss share banner"
                  >
                    <Text style={styles.shareGhostText}>×</Text>
                  </Pressable>
                </View>
              </View>
            )}

            {/* PROMPT SLATE */}
            <View style={[styles.promptSlate, isMobile && styles.promptSlateMobile]}>
              <Text style={[styles.promptText, isMobile && styles.promptTextMobile]} numberOfLines={2}>
                {matchStatus === 'waiting'
                  ? `Waiting around #${code} — ${displaySeats.length} seated`
                  : currentPrompt.text}
              </Text>
              <Text style={styles.promptMeta} numberOfLines={1}>
                {matchStatus === 'waiting'
                  ? `${categories.map((c) => CATEGORY_META[c].label).join(' · ')} · ${mode === 'sequence' ? 'Clockwise' : 'Random'}`
                  : `${CATEGORY_META[currentPrompt.category].label} · ${lifecycleValid}/${lifecycleMax} drawn · ${Math.round(totalTurnMs / 1000)}s dial`}
              </Text>
            </View>

            {/* ILLUMINATED PAINTED CATEGORY SCHOOL DESK PLAYING ARENA */}
            <View
              style={[styles.orbitArena, isMobile && styles.orbitArenaMobile]}
              onLayout={(e) => {
                const { width: w, height: h } = e.nativeEvent.layout;
                if (w > 40 && h > 40) setArenaSize({ width: w, height: h });
              }}
            >
              <CategoryBoardArt
                activeCategory={currentPrompt.category}
                categories={isProjectorMode ? [currentPrompt.category] : categories}
                showStickers={matchStatus === 'waiting'}
              />

              {/* Subtle Orbit Guide Rings over the Parchment Desk */}
              <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                <Svg width="100%" height="100%" viewBox="0 0 820 520" fill="none">
                  <Ellipse
                    cx={410}
                    cy={260}
                    rx={310}
                    ry={188}
                    stroke="rgba(22,35,56,0.18)"
                    strokeWidth={1.3}
                    strokeDasharray="5 7"
                  />
                  <Ellipse
                    cx={410}
                    cy={260}
                    rx={218}
                    ry={132}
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

              {/* Center Dynamic Mechanical Astrolabe Clock */}
              <View style={styles.clockCenter}>
                <MechanicalClock
                  targetAngleDeg={pointerAngle}
                  remainingMs={remainingMs}
                  totalTurnMs={totalTurnMs}
                  graceRemainingMs={graceRemainingMs}
                  totalGraceMs={totalGraceMs}
                  phase={clockPhase}
                  hasBonusTime={hasBonusTime}
                  lossTrigger={lossTrigger}
                  isWaiting={matchStatus !== 'playing'}
                  size={clockDiameter}
                  dialBg={dialBg}
                  rimColor={rimColor}
                  tickColor={tickColor}
                  rarityStamp={rarityStamp}
                  beatNonce={beatNonce}
                />
              </View>

              {/* Radial Crew Seats */}
              {displaySeats.map((seat, idx) => {
                const pt = crewPoints[idx];
                if (!pt) return null;
                const isBot = seat.playerId === 'bot_loki' || seat.playerId === 'bot_valor';
                const perk =
                  matchStatus === 'playing'
                    ? standings[0]?.playerId === seat.playerId && seat.points > 0
                      ? '#1'
                      : undefined
                    : seat.playerId === hostId
                      ? 'HOST'
                      : undefined;

                return (
                  <View
                    key={seat.playerId}
                    style={[
                      styles.seatAnchor,
                      {
                        left: pt.x - 56,
                        top: pt.y - 46,
                      },
                    ]}
                  >
                    <CrewSeatAvatar
                      seat={seat}
                      isActive={matchStatus === 'playing' && seat.playerId === activePlayerId}
                      isMe={seat.playerId === myPlayerId}
                      perkLabel={perk}
                      compact={compactAvatars}
                      whisperText={isBot ? visibleWhisper : null}
                    />
                  </View>
                );
              })}

              {/* Sayonara Overlay */}
              {sayonaraBanner && (
                <View style={styles.sayonaraOverlay} pointerEvents="none">
                  <Text style={styles.sayonaraTitle}>SAYONARA</Text>
                  <Text style={styles.sayonaraSub}>{sayonaraBanner}</Text>
                </View>
              )}

              {/* Retry Notice Pill */}
              {retryNotice && (
                <View style={styles.noticeWrap} pointerEvents="none">
                  <View style={styles.noticePill}>
                    <Text style={styles.noticeText}>{retryNotice}</Text>
                  </View>
                </View>
              )}

              <ChalkReactionOverlay bursts={reactions} />

              {/* Finished Podium Overlay inside Arena */}
              {matchStatus === 'finished' && winners && (
                <View style={styles.podiumOverlay}>
                  <View style={styles.podiumCard}>
                    <PostMatchPodium
                      embedded
                      seats={displaySeats}
                      winners={winners}
                      myPlayerId={myPlayerId ?? null}
                      myOlaDelta={olaDelta}
                      inkMarks={inkMarks}
                      isHost={isHost}
                      inkAccentColor={COLORS.rarity.drawn_once}
                      onNextRound={onPlayAgain}
                      onLeaveDesk={onBack}
                    />
                    <PostMatchActions
                      isHost={isHost}
                      onNextRound={onPlayAgain}
                      onLeaveDesk={onBack}
                    />
                  </View>
                </View>
              )}
            </View>

            {/* BOTTOM ACTION / ANSWER INPUT DOCK */}
            {!isProjectorMode && (
              <View style={styles.bottomDock}>
                {matchStatus === 'waiting' ? (
                  <View style={styles.waitingRow}>
                    {isHost ? (
                      <Pressable
                        onPress={onHostStart}
                        disabled={displaySeats.length < 2}
                        style={({ pressed }) => [
                          styles.btnBrassWide,
                          displaySeats.length < 2 && { opacity: 0.5 },
                          pressed && styles.pressed,
                        ]}
                      >
                        <Text style={styles.btnBrassText}>
                          {displaySeats.length < 2
                            ? 'Waiting for 2+ Players (or click + Seat to add bot)'
                            : `Start Circle (${displaySeats.length} seated)`}
                        </Text>
                      </Pressable>
                    ) : (
                      <View style={styles.spectatorChip}>
                        <Text style={styles.spectatorText}>
                          Seated at #{code} — waiting for host to start the clock...
                        </Text>
                      </View>
                    )}
                  </View>
                ) : isSpectator ? (
                  <View style={styles.spectatorChip}>
                    <Text style={styles.spectatorText}>
                      Spectating live Circle — you&apos;ll automatically take a seat next round.
                    </Text>
                  </View>
                ) : (
                  <View style={{ width: '100%', gap: 6 }}>
                    {suggestions.length > 0 && isYourTurn && (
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
                        placeholder={
                          isYourTurn
                            ? 'Type a rare answer and press Enter...'
                            : 'Pre-type your answer while the hand moves...'
                        }
                        placeholderTextColor={WEB_ATLAS.inkMuted}
                        editable={matchStatus === 'playing'}
                        returnKeyType="send"
                        autoFocus
                        style={[styles.answerInput, isYourTurn && styles.answerInputActive]}
                      />
                      <Pressable
                        onPress={() => onSubmitAnswer()}
                        disabled={!isYourTurn || isValidating}
                        style={({ pressed }) => [
                          styles.submitBtn,
                          (!isYourTurn || isValidating) && styles.submitBtnDisabled,
                          pressed && isYourTurn && styles.pressed,
                        ]}
                      >
                        <Text style={styles.btnBrassText}>
                          {isValidating ? 'Checking...' : 'Submit'}
                        </Text>
                      </Pressable>
                      {!wsConnected && isYourTurn && (
                        <Pressable
                          onPress={onSkipTurn}
                          style={({ pressed }) => [styles.skipBtn, pressed && styles.pressed]}
                        >
                          <Text style={styles.hudBtnText}>Skip</Text>
                        </Pressable>
                      )}
                      {myLeaves === 1 && (
                        <Pressable
                          onPress={onSayonara}
                          style={({ pressed }) => [styles.byeBtn, pressed && styles.pressed]}
                        >
                          <Text style={styles.byeBtnText}>Bye</Text>
                        </Pressable>
                      )}
                    </View>
                  </View>
                )}
              </View>
            )}
          </View>

          {/* MIDDLE-RIGHT QUICK-CHAT RAIL (WIDE) / TOP-RIGHT DRAWER (COMPACT & MOBILE) */}
          {!isProjectorMode && (
            <TableBanterPanel
              title="Table Banter"
              messages={chatLog}
              onSendMessage={handleBanterSend}
              onTriggerReaction={(id, label) => {
                onSendReaction(id);
                setChatLog((prev) => [
                  ...prev.slice(-24),
                  { id: `rx-${Date.now()}`, author: 'You', text: label, tone: 'me' },
                ]);
              }}
              open={chatOpen}
              onClose={() => setChatOpen(false)}
            />
          )}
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
  hud: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
    zIndex: 20,
  },
  hudGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  roomChip: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 99,
    backgroundColor: WEB_ATLAS.surfaceFolio,
    borderWidth: 1,
    borderColor: WEB_ATLAS.brassBorder,
    justifyContent: 'center',
  },
  roomChipText: {
    color: WEB_ATLAS.goldInk,
    fontSize: 12,
    fontWeight: '700',
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontMono } }),
  },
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
  chatBtn: {
    borderColor: WEB_ATLAS.brassBorder,
  },
  chatBtnActive: {
    backgroundColor: WEB_ATLAS.goldBg,
    borderColor: WEB_ATLAS.brassBright,
  },
  hudBtnText: {
    color: WEB_ATLAS.inkPrimary,
    fontSize: 12,
    fontWeight: '600',
  },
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
  shareBanner: {
    width: '100%',
    maxWidth: 740,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: WEB_ATLAS.emeraldBg,
    borderWidth: 1,
    borderColor: WEB_ATLAS.emeraldBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  shareLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 160 },
  shareCodeText: {
    color: WEB_ATLAS.emeraldInk,
    fontSize: 13,
    fontWeight: '700',
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontMono } }),
  },
  shareUrlText: {
    color: WEB_ATLAS.inkPrimary,
    fontSize: 12,
    flex: 1,
  },
  shareActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  shareGhostBtn: {
    minHeight: 28,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: WEB_ATLAS.surfaceSubtle,
    borderWidth: 1,
    borderColor: WEB_ATLAS.hairline,
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  shareGhostText: { color: WEB_ATLAS.inkPrimary, fontSize: 11.5, fontWeight: '600' },
  shareBrassBtn: {
    minHeight: 28,
    paddingHorizontal: 11,
    borderRadius: 8,
    backgroundColor: WEB_ATLAS.brass,
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  shareBrassText: { color: '#0b1220', fontSize: 11.5, fontWeight: '700' },
  shareCloseBtn: {
    width: 26,
    height: 26,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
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
  promptSlateMobile: {
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  promptText: {
    color: WEB_ATLAS.inkPrimary,
    fontSize: 24,
    lineHeight: 28,
    fontWeight: '700',
    textAlign: 'center',
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontEditorial } }),
  },
  promptTextMobile: {
    fontSize: 18,
    lineHeight: 22,
  },
  promptMeta: {
    color: WEB_ATLAS.inkSecondary,
    fontSize: 12,
    fontWeight: '500',
  },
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
  orbitArenaMobile: {
    borderRadius: 16,
  },
  clockCenter: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
    pointerEvents: 'none',
  },
  seatAnchor: {
    position: 'absolute',
    width: 112,
    alignItems: 'center',
    zIndex: 8,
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
  podiumOverlay: {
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
  podiumCard: {
    width: '100%',
    maxWidth: 480,
    borderRadius: 18,
    backgroundColor: '#f6efe1',
    padding: 16,
    gap: 12,
  },
  bottomDock: {
    width: '100%',
    maxWidth: 680,
    alignItems: 'center',
  },
  waitingRow: { width: '100%', alignItems: 'center' },
  btnBrassWide: {
    minHeight: 44,
    paddingHorizontal: 24,
    borderRadius: 12,
    backgroundColor: WEB_ATLAS.brass,
    borderWidth: 1,
    borderColor: WEB_ATLAS.brassBright,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  btnBrassText: { color: '#0b1220', fontSize: 14, fontWeight: '700' },
  spectatorChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: WEB_ATLAS.surfaceFolio,
    borderWidth: 1,
    borderColor: WEB_ATLAS.hairline,
  },
  spectatorText: { color: WEB_ATLAS.inkSecondary, fontSize: 13, fontWeight: '600' },
  suggestRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'center',
  },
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
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
  },
  answerInput: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 15,
    borderRadius: 12,
    backgroundColor: WEB_ATLAS.surfaceFolio,
    borderWidth: 1.5,
    borderColor: WEB_ATLAS.hairline,
    color: WEB_ATLAS.inkPrimary,
    fontSize: 14.5,
    fontWeight: '600',
  },
  answerInputActive: {
    borderColor: WEB_ATLAS.brassBright,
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
  submitBtnDisabled: {
    opacity: 0.45,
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
