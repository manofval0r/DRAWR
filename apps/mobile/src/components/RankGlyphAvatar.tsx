import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Polygon, Rect } from 'react-native-svg';
import { getOlaRank, type PlayerSeat } from '@deepcut/shared';
import { COLORS } from '../theme';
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
}

/**
 * Full-screen crew member: floating HD clover on TOP, evolving Ola glyphic character,
 * always-legible name pill underneath, and compact live keystroke/answer slip.
 */
export function CrewSeatAvatar({
  seat,
  isActive,
  isMe = false,
  perkLabel,
  compact = false,
}: CrewSeatAvatarProps) {
  const eliminated = seat.leaves <= 0;
  const isLiveTyping = isActive && seat.liveTyping.length > 0;
  const slipText = isLiveTyping ? seat.liveTyping : seat.lastWord;
  const tierColor = seat.lastTier ? COLORS.rarity[seat.lastTier] : COLORS.ink;
  const avatarSize = compact ? 38 : 46;

  return (
    <View style={[styles.wrap, eliminated && styles.eliminated]}>
      {/* Floating Clover directly on top of the character */}
      <View style={styles.floatingTop}>
        <LivingClover leaves={seat.leaves} size={compact ? 22 : 26} />
        {perkLabel && !eliminated && (
          <View style={styles.perkBadge}>
            <Text style={styles.perkText}>{perkLabel}</Text>
          </View>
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

      {/* Always-legible name + score pill (never clipped!) */}
      <View style={[styles.namePill, isActive && styles.namePillActive, isMe && styles.namePillMe]}>
        <Text style={[styles.nameText, isActive && styles.nameTextActive]} numberOfLines={1}>
          {seat.username}
        </Text>
        <Text style={[styles.ptsText, isActive && styles.ptsTextActive]}>
          {eliminated ? 'OUT' : `${seat.points}`}
        </Text>
      </View>

      {/* Live keystroke / latest answer sticky-note slip */}
      {Boolean(slipText) && (
        <View
          style={[
            styles.slip,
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
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    minWidth: 74,
    maxWidth: 96,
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
    borderRadius: 6,
    paddingHorizontal: 4,
    paddingVertical: 0.5,
  },
  perkText: {
    fontSize: 8.5,
    fontWeight: '900',
    color: '#523605',
  },
  glyphWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyphActive: {
    transform: [{ scale: 1.12 }],
  },
  namePill: {
    marginTop: -4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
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
  namePillMe: {
    borderColor: COLORS.clover,
  },
  namePillActive: {
    backgroundColor: COLORS.rarity.drawn_once,
    borderColor: '#7b1e12',
  },
  nameText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.ink,
    maxWidth: 56,
  },
  nameTextActive: {
    color: '#fffdf8',
  },
  ptsText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: COLORS.inkSoft,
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
});
