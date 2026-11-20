import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { RarityTier } from '@deepcut/shared';
import { COLORS } from '../theme';

export interface DrawnWordEntry {
  id: string;
  word: string;
  tier: RarityTier;
  points: number;
  playerName: string;
}

interface DrawnHistoryStripProps {
  entries: DrawnWordEntry[];
  onOpenFullHistory?: () => void;
  compact?: boolean;
}

/**
 * Compact fading drawn-word ticker along the chalkboard edge showing the most
 * recent valid answers with rarity dots so players never burn time on duplicates.
 */
export function DrawnHistoryStrip({
  entries,
  onOpenFullHistory,
  compact = false,
}: DrawnHistoryStripProps) {
  if (entries.length === 0) return null;

  const recent = entries.slice(-6).reverse();

  return (
    <View style={[styles.wrap, compact && styles.wrapCompact]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {recent.map((item) => {
          const dotColor = COLORS.rarity[item.tier] ?? COLORS.rarity.common;
          return (
            <View key={item.id} style={styles.pill}>
              <View style={[styles.dot, { backgroundColor: dotColor }]} />
              <Text style={styles.word} numberOfLines={1}>
                {item.word}
              </Text>
              <Text style={styles.pts}>+{item.points}</Text>
            </View>
          );
        })}
      </ScrollView>

      {onOpenFullHistory && (
        <Pressable
          onPress={onOpenFullHistory}
          style={({ pressed }) => [styles.allBtn, pressed && styles.pressed]}
        >
          <Text style={styles.allText}>History ({entries.length})</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  wrapCompact: {
    marginTop: -2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 1,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#fffdf7',
    borderWidth: 1.5,
    borderColor: '#d4c5aa',
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 99,
  },
  word: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.ink,
    maxWidth: 118,
  },
  pts: {
    fontSize: 10,
    fontWeight: '900',
    color: COLORS.inkSoft,
  },
  allBtn: {
    backgroundColor: COLORS.chalkBg,
    borderWidth: 1.5,
    borderColor: COLORS.brass,
    borderRadius: 99,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  allText: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#f4e6b4',
  },
  pressed: { transform: [{ scale: 0.96 }] },
});
