import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { PlayerSeat } from '@deepcut/shared';
import { COLORS } from '../theme';
import { LivingClover } from './LivingClover';
import { MascotIcon } from './MascotIcon';

interface SeatNameplateProps {
  seat: PlayerSeat;
  isActive: boolean;
  perkLabel?: string;
}

export function SeatNameplate({ seat, isActive, perkLabel }: SeatNameplateProps) {
  const eliminated = seat.leaves <= 0;
  const isLiveTyping = isActive && seat.liveTyping.length > 0;
  const slipText = isLiveTyping ? seat.liveTyping : seat.lastWord;
  const tierColor = seat.lastTier ? COLORS.rarity[seat.lastTier] : COLORS.ink;

  return (
    <View style={[styles.wrap, eliminated && styles.eliminated]}>
      <View style={[styles.card, isActive && styles.cardActive]}>
        {/* Brass thumbtack */}
        <View style={styles.tack} />

        {perkLabel && !eliminated && (
          <View style={styles.perkChip}>
            <Text style={styles.perkText}>{perkLabel}</Text>
          </View>
        )}

        <View style={styles.mascotBox}>
          <MascotIcon mascot={seat.mascot} size={18} />
        </View>

        <View style={styles.meta}>
          <Text style={styles.name} numberOfLines={1}>
            {seat.username}
          </Text>
          <Text style={styles.pts}>{eliminated ? 'Out' : `${seat.points} pts`}</Text>
        </View>

        <LivingClover leaves={seat.leaves} size={24} />
      </View>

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
  },
  eliminated: {
    opacity: 0.36,
  },
  card: {
    minWidth: 102,
    maxWidth: 124,
    backgroundColor: '#fffdf8',
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: '#b9a789',
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    shadowColor: '#22303e',
    shadowOpacity: 0.16,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  cardActive: {
    borderColor: COLORS.rarity.drawn_once,
    backgroundColor: '#fff7f0',
    transform: [{ scale: 1.06 }],
  },
  tack: {
    position: 'absolute',
    top: -5,
    left: '50%',
    marginLeft: -4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.brass,
    borderWidth: 1.5,
    borderColor: COLORS.brassDark,
  },
  perkChip: {
    position: 'absolute',
    top: -9,
    right: -6,
    backgroundColor: '#f5d87a',
    borderWidth: 1.2,
    borderColor: '#c5911f',
    borderRadius: 6,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  perkText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#5b3e06',
  },
  mascotBox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    backgroundColor: '#efe3cb',
    borderWidth: 1,
    borderColor: '#c9b799',
    alignItems: 'center',
    justifyContent: 'center',
  },
  meta: {
    flex: 1,
  },
  name: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.ink,
  },
  pts: {
    fontSize: 9.5,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  slip: {
    marginTop: -3,
    backgroundColor: '#fff9d6',
    borderWidth: 1.5,
    borderColor: '#d6c278',
    borderRadius: 7,
    paddingHorizontal: 7,
    paddingVertical: 2,
    maxWidth: 118,
  },
  slipLive: {
    backgroundColor: COLORS.chalkBg,
    borderColor: COLORS.brass,
  },
  slipText: {
    fontSize: 11,
    fontWeight: '800',
  },
  slipTextLive: {
    color: COLORS.chalkText,
  },
});
