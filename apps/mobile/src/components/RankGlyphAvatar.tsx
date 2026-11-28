import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Polygon, Rect } from 'react-native-svg';
import { getOlaRank, type PlayerSeat } from '@deepcut/shared';
import { COLORS, WEB_ATLAS } from '../theme';
import { BotPortraitAvatar } from './BotRivalArt';
import { LivingClover } from './LivingClover';

interface RankGlyphProps {
  ola: number;
  size?: number;
  isActive?: boolean;
  eliminated?: boolean;
}

/**
 * Unified iconic Deepcut glyphic character whose attire and emblem evolve
 * across the 6 Ola ranks (Doodler -> Front Row -> Chalkhand -> Clockmaker -> Phantom -> Drawn Once).
 */
export function RankGlyph({
  ola,
  size = 42,
  isActive = false,
  eliminated = false,
}: RankGlyphProps) {
  const rank = getOlaRank(ola);

  const bodyFill =
    rank.id === 'phantom'
      ? '#4b2d63'
      : rank.id === 'drawn_once'
        ? '#9e2a1c'
        : rank.id === 'chalkhand'
          ? '#2c5e3b'
          : rank.id === 'clockmaker'
            ? '#7c5620'
            : rank.id === 'front_row'
              ? '#2e5578'
              : '#3b4a59';

  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      {/* Halo / aura for active turn or top ranks */}
      {(isActive || rank.id === 'drawn_once' || rank.id === 'clockmaker') && !eliminated && (
        <Circle
          cx={24}
          cy={26}
          r={20}
          fill={isActive ? 'rgba(197, 58, 39, 0.16)' : 'rgba(213, 163, 66, 0.14)'}
          stroke={isActive ? COLORS.rarity.drawn_once : rank.accent}
          strokeWidth={isActive ? 2 : 1.2}
          strokeDasharray={rank.id === 'clockmaker' ? '3 3' : undefined}
        />
      )}

      {/* Shoulders / tunic */}
      <Path
        d="M11 43 C11 33, 16 29, 24 29 C32 29, 37 33, 37 43 Z"
        fill={bodyFill}
        stroke={COLORS.ink}
        strokeWidth={2}
        strokeLinejoin="round"
      />

      {/* Head */}
      <Circle
        cx={24}
        cy={21}
        r={10.5}
        fill="#fbf4e6"
        stroke={COLORS.ink}
        strokeWidth={2}
      />

      {/* Eyes */}
      {eliminated ? (
        <G stroke={COLORS.inkSoft} strokeWidth={1.8} strokeLinecap="round">
          <Path d="M18.5 19.5 L21.5 22.5 M21.5 19.5 L18.5 22.5" />
          <Path d="M26.5 19.5 L29.5 22.5 M29.5 19.5 L26.5 22.5" />
        </G>
      ) : (
        <G fill={COLORS.ink}>
          <Circle cx={20.2} cy={20.5} r={1.6} />
          <Circle cx={27.8} cy={20.5} r={1.6} />
          <Path
            d="M21 25 Q24 27.5 27 25"
            stroke={COLORS.ink}
            strokeWidth={1.6}
            strokeLinecap="round"
            fill="none"
          />
        </G>
      )}

      {/* Rank 1: Doodler — yellow #2 pencil tucked behind ear */}
      {rank.id === 'doodler' && (
        <G rotation={-26} originX={34} originY={15}>
          <Rect x={30} y={8} width={4.2} height={15} rx={1} fill="#f2c43d" stroke={COLORS.ink} strokeWidth={1.3} />
          <Polygon points="30,23 34.2,23 32.1,26.8" fill="#f3dec0" stroke={COLORS.ink} strokeWidth={1} />
          <Rect x={30} y={6.5} width={4.2} height={2.5} rx={0.8} fill="#e89494" stroke={COLORS.ink} strokeWidth={1} />
        </G>
      )}

      {/* Rank 2: Front Row — crisp glasses + brass star */}
      {rank.id === 'front_row' && (
        <G>
          <Circle cx={20.2} cy={20.5} r={3.6} stroke={COLORS.ink} strokeWidth={1.5} fill="rgba(255,255,255,0.25)" />
          <Circle cx={27.8} cy={20.5} r={3.6} stroke={COLORS.ink} strokeWidth={1.5} fill="rgba(255,255,255,0.25)" />
          <Path d="M23.8 20.5 H24.2" stroke={COLORS.ink} strokeWidth={1.5} />
          <Circle cx={30} cy={36} r={2.4} fill={COLORS.brass} stroke={COLORS.ink} strokeWidth={1} />
        </G>
      )}

      {/* Rank 3: Chalkhand — green scarf & chalk dust */}
      {rank.id === 'chalkhand' && (
        <G>
          <Path d="M15 30 Q24 34 33 30 L32 35 Q24 38 16 35 Z" fill="#358a4a" stroke={COLORS.ink} strokeWidth={1.4} />
          <Ellipse cx={17.5} cy={23.5} rx={2} ry={1.1} fill="#ffffff" opacity={0.85} />
        </G>
      )}

      {/* Rank 4: Clockmaker — brass monocle + gear pin */}
      {rank.id === 'clockmaker' && (
        <G>
          <Circle cx={27.8} cy={20.5} r={4.2} stroke={COLORS.brass} strokeWidth={2} fill="rgba(213,163,66,0.18)" />
          <Path d="M32 21 L34 31" stroke={COLORS.brassDark} strokeWidth={1.2} />
        </G>
      )}

      {/* Rank 5: Phantom — dark ink hood + gold wax crest */}
      {rank.id === 'phantom' && (
        <G>
          <Path
            d="M12 22 C12 10, 36 10, 36 22 C33 14, 15 14, 12 22 Z"
            fill="#4b2d63"
            stroke={COLORS.ink}
            strokeWidth={1.6}
          />
          <Circle cx={24} cy={36} r={3.2} fill={COLORS.brass} stroke={COLORS.ink} strokeWidth={1.2} />
        </G>
      )}

      {/* Rank 6: Drawn Once — crimson & gold crown */}
      {rank.id === 'drawn_once' && (
        <Polygon
          points="15,12 18,5 24,10 30,5 33,12"
          fill={COLORS.brass}
          stroke={COLORS.ink}
          strokeWidth={1.6}
          strokeLinejoin="round"
        />
      )}
    </Svg>
  );
}

interface CrewSeatAvatarProps {
  seat: PlayerSeat;
  isActive: boolean;
  isMe?: boolean;
  perkLabel?: string;
  compact?: boolean;
  /** Ephemeral fading dark-ink whisper rendered directly on the parchment desk below Valor/Loki */
  whisperText?: string | null;
  /** Live standing rank (1, 2, 3...) displayed as a floating badge next to the clover */
  standingRank?: number;
  /** True when seated inside the Top 40% bonus clock / extra-life threshold */
  inBonusZone?: boolean;
  /** 0..1 rarity points progress relative to the #1 leader */
  rarityProgressRatio?: number;
}

/**
 * Full-screen crew member: floating HD clover on TOP, evolving Ola glyphic character,
 * always-legible name pill underneath with live rarity-progress hairline, compact live
 * keystroke/answer slip, and optional ephemeral dark-ink whisper below bot avatars.
 */
export function CrewSeatAvatar({
  seat,
  isActive,
  isMe = false,
  perkLabel,
  compact = false,
  whisperText = null,
  standingRank,
  inBonusZone = false,
  rarityProgressRatio,
}: CrewSeatAvatarProps) {
  const eliminated = seat.leaves <= 0;
  const isLiveTyping = isActive && seat.liveTyping.length > 0;
  const slipText = isLiveTyping ? seat.liveTyping : seat.lastWord;
  const tierColor = seat.lastTier ? COLORS.rarity[seat.lastTier] : COLORS.ink;
  const avatarSize = compact ? 38 : Platform.OS === 'web' ? 50 : 46;
  const isWeb = Platform.OS === 'web';
  const showFloatingRank = !eliminated && typeof standingRank === 'number' && standingRank > 0;
  const progressPct =
    typeof rarityProgressRatio === 'number'
      ? Math.max(0, Math.min(100, Math.round(rarityProgressRatio * 100)))
      : null;

  return (
    <View style={[styles.wrap, isWeb && styles.wrapWeb, eliminated && styles.eliminated]}>
      {/* Floating Clover + live Standing / Top-40% Perk Badge directly on top of the character */}
      <View style={styles.floatingTop}>
        <LivingClover leaves={seat.leaves} size={compact ? 24 : isWeb ? 32 : 26} />
        {showFloatingRank ? (
          <View
            style={[
              styles.perkBadge,
              standingRank === 1
                ? styles.perkBadgeLeader
                : inBonusZone
                  ? styles.perkBadgeBonus
                  : styles.perkBadgeNeutral,
            ]}
          >
            <Text
              style={[
                styles.perkText,
                standingRank === 1
                  ? styles.perkTextLeader
                  : inBonusZone
                    ? styles.perkTextBonus
                    : styles.perkTextNeutral,
              ]}
            >
              #{standingRank}
              {inBonusZone ? ' · +3s' : ''}
            </Text>
          </View>
        ) : (
          perkLabel &&
          !eliminated && (
            <View style={styles.perkBadge}>
              <Text style={styles.perkText}>{perkLabel}</Text>
            </View>
          )
        )}
      </View>

      {/* Unified Bot Portrait for Valor/Loki, or Rank-Evolving Glyph for human players */}
      <View style={[styles.glyphWrap, isActive && styles.glyphActive]}>
        {seat.playerId === 'bot_loki' || seat.playerId === 'bot_valor' ? (
          <BotPortraitAvatar
            bot={seat.playerId === 'bot_loki' ? 'loki' : 'valor'}
            size={avatarSize}
            active={isActive}
          />
        ) : (
          <RankGlyph
            ola={seat.ola ?? 1000}
            size={avatarSize}
            isActive={isActive}
            eliminated={eliminated}
          />
        )}
      </View>

      {/* Always-legible name + score pill with live rarity-points progress hairline */}
      <View
        style={[
          styles.namePill,
          isWeb && styles.namePillWeb,
          isMe && (isWeb ? styles.namePillMeWeb : styles.namePillMe),
          isActive && styles.namePillActive,
        ]}
      >
        <View style={styles.namePillRow}>
          <Text
            style={[
              styles.nameText,
              isWeb && styles.nameTextWeb,
              isActive && styles.nameTextActive,
            ]}
            numberOfLines={1}
          >
            {seat.username}
          </Text>
          <Text
            style={[
              styles.ptsText,
              isWeb && styles.ptsTextWeb,
              isActive && styles.ptsTextActive,
            ]}
          >
            {eliminated ? 'OUT' : `${seat.points}`}
          </Text>
        </View>
        {isWeb && progressPct !== null && !eliminated && (
          <View style={styles.progressHairlineTrack}>
            <View
              style={[
                styles.progressHairlineFill,
                {
                  width: `${Math.max(progressPct > 0 ? 10 : 0, progressPct)}%`,
                  backgroundColor:
                    standingRank === 1
                      ? WEB_ATLAS.brassBright
                      : inBonusZone
                        ? WEB_ATLAS.emeraldInk
                        : WEB_ATLAS.inkSecondary,
                },
              ]}
            />
          </View>
        )}
      </View>

      {/* Live keystroke / latest answer sticky-note slip */}
      {Boolean(slipText) && (
        <View
          style={[
            styles.slip,
            isWeb && styles.slipWeb,
            isLiveTyping && styles.slipLive,
            !isLiveTyping && seat.lastTier ? { borderColor: tierColor } : null,
          ]}
        >
          <Text
            numberOfLines={1}
            style={[
              styles.slipText,
              isLiveTyping ? styles.slipTextLive : { color: tierColor },
            ]}
          >
            {isLiveTyping ? `• ${slipText}` : slipText}
          </Text>
        </View>
      )}

      {/* Ephemeral fading dark-ink parchment whisper below bot avatar */}
      {Boolean(whisperText) && (
        <View pointerEvents="none" style={styles.whisperBubble}>
          <Text style={styles.whisperText} numberOfLines={2}>
            &ldquo;{whisperText}&rdquo;
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    minWidth: 74,
    maxWidth: 96,
  },
  wrapWeb: {
    minWidth: 86,
    maxWidth: 124,
  },
  eliminated: {
    opacity: 0.34,
  },
  floatingTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: -6,
    zIndex: 5,
  },
  perkBadge: {
    marginLeft: -4,
    backgroundColor: '#f5d87a',
    borderWidth: 1.2,
    borderColor: '#b9831e',
    borderRadius: 7,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  perkBadgeLeader: {
    backgroundColor: '#f4d37e',
    borderColor: '#9e6b14',
  },
  perkBadgeBonus: {
    backgroundColor: '#123824',
    borderColor: '#48c278',
  },
  perkBadgeNeutral: {
    backgroundColor: 'rgba(13, 23, 44, 0.92)',
    borderColor: 'rgba(184, 197, 220, 0.35)',
  },
  perkText: {
    fontSize: 8.5,
    fontWeight: '900',
    color: '#523605',
  },
  perkTextLeader: {
    color: '#1b1102',
  },
  perkTextBonus: {
    color: '#8ef0b2',
  },
  perkTextNeutral: {
    color: '#d8e2f2',
  },
  glyphWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyphActive: {
    transform: [{ scale: 1.1 }],
  },
  namePill: {
    marginTop: -4,
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 2,
    backgroundColor: '#fffdf8',
    borderWidth: 1.5,
    borderColor: '#b9a789',
    borderRadius: 99,
    paddingHorizontal: 7,
    paddingVertical: 2,
    shadowColor: '#22303e',
    shadowOpacity: 0.14,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  namePillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  progressHairlineTrack: {
    height: 2.5,
    borderRadius: 99,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    overflow: 'hidden',
    marginHorizontal: 3,
    marginBottom: 1,
  },
  progressHairlineFill: {
    height: '100%',
    borderRadius: 99,
  },
  namePillWeb: {
    backgroundColor: 'rgba(11, 20, 38, 0.94)',
    borderColor: WEB_ATLAS.brassBorder,
    paddingHorizontal: 9,
    paddingVertical: 2.5,
  },
  namePillMe: {
    borderColor: COLORS.clover,
  },
  namePillMeWeb: {
    borderColor: '#48c278',
  },
  namePillActive: {
    backgroundColor: COLORS.rarity.drawn_once,
    borderColor: '#f6b3a8',
  },
  nameText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.ink,
    maxWidth: 66,
  },
  nameTextWeb: {
    color: WEB_ATLAS.inkPrimary,
    fontSize: 11,
  },
  nameTextActive: {
    color: '#fffdf8',
  },
  ptsText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: COLORS.inkSoft,
  },
  ptsTextWeb: {
    color: WEB_ATLAS.goldInk,
    fontSize: 10.5,
  },
  ptsTextActive: {
    color: '#fde6b2',
  },
  slip: {
    marginTop: 2,
    backgroundColor: '#fff9d6',
    borderWidth: 1.5,
    borderColor: '#d6c278',
    borderRadius: 7,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    maxWidth: 92,
  },
  slipWeb: {
    backgroundColor: 'rgba(255, 250, 236, 0.96)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    maxWidth: 116,
  },
  slipLive: {
    backgroundColor: COLORS.chalkBg,
    borderColor: COLORS.brass,
  },
  slipText: {
    fontSize: 10,
    fontWeight: '800',
  },
  slipTextLive: {
    color: COLORS.chalkText,
  },
  whisperBubble: {
    marginTop: 4,
    maxWidth: 210,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: 'rgba(255, 249, 236, 0.90)',
    borderWidth: 1,
    borderColor: 'rgba(138, 91, 50, 0.28)',
    shadowColor: '#1a120a',
    shadowOpacity: 0.14,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  whisperText: {
    color: '#221810',
    fontSize: Platform.OS === 'web' ? 13 : 11.5,
    fontWeight: '600',
    fontStyle: 'italic',
    textAlign: 'center',
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontEditorial } }),
  },
});
