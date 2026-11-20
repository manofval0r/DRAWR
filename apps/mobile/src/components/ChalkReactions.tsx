import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path, Polygon } from 'react-native-svg';
import type { ReactionId } from '@drawr/shared';
import { COLORS } from '../theme';

export interface ActiveReactionBurst {
  id: string;
  username: string;
  reactionId: ReactionId;
  offsetX: number;
}

export function ReactionStampIcon({
  id,
  size = 15,
  color = COLORS.ink,
}: {
  id: ReactionId;
  size?: number;
  color?: string;
}) {
  if (id === 'clap') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
          d="M5 13l5-7 3 2-3 4 5-4 2 2-6 8a4 4 0 0 1-5.6.2L5 17a3 3 0 0 1 0-4z"
          stroke={color}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <Path d="M12 2v3M17 4l-1.5 2.5M20 8l-2.5 1" stroke={color} strokeWidth={2} strokeLinecap="round" />
      </Svg>
    );
  }
  if (id === 'spark') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Polygon
          points="12,2 14.8,9.2 22,12 14.8,14.8 12,22 9.2,14.8 2,12 9.2,9.2"
          fill={color}
        />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 18L5 8l4.5 4L12 5l2.5 7L19 8l2 10H3z"
        stroke={color}
        strokeWidth={2.1}
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

const REACTION_META: Record<ReactionId, { label: string; color: string }> = {
  clap: { label: 'Bravo', color: COLORS.cloverDeep },
  spark: { label: 'Sharp', color: COLORS.brassDark },
  respect: { label: 'Crown', color: COLORS.rarity.drawn_once },
};

function FloatingReactionBubble({ burst }: { burst: ActiveReactionBurst }) {
  const translateY = useSharedValue(0);
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.7);
  const meta = REACTION_META[burst.reactionId];

  useEffect(() => {
    opacity.value = withSequence(
      withTiming(1, { duration: 150 }),
      withTiming(1, { duration: 750 }),
      withTiming(0, { duration: 420, easing: Easing.out(Easing.quad) }),
    );
    scale.value = withSpring(1, { damping: 14, stiffness: 220 });
    translateY.value = withTiming(-68, { duration: 1320, easing: Easing.out(Easing.cubic) });
  }, [opacity, scale, translateY]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }, { scale: scale.value }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.bubble,
        { borderColor: meta.color, right: 12 + burst.offsetX },
        animStyle,
      ]}
    >
      <ReactionStampIcon id={burst.reactionId} size={14} color={meta.color} />
      <Text style={[styles.bubbleLabel, { color: meta.color }]}>{meta.label}</Text>
      <Text style={styles.bubbleUser} numberOfLines={1}>
        {burst.username}
      </Text>
    </Animated.View>
  );
}

export function ChalkReactionOverlay({ bursts }: { bursts: ActiveReactionBurst[] }) {
  if (bursts.length === 0) return null;
  return (
    <View pointerEvents="none" style={styles.overlayWrap}>
      {bursts.map((b) => (
        <FloatingReactionBubble key={b.id} burst={b} />
      ))}
    </View>
  );
}

export function ChalkReactionBar({
  onReact,
}: {
  onReact: (reactionId: ReactionId) => void;
}) {
  return (
    <View style={styles.bar}>
      {(['clap', 'spark', 'respect'] as ReactionId[]).map((id) => {
        const meta = REACTION_META[id];
        return (
          <Pressable
            key={id}
            accessibilityLabel={`Send ${meta.label} chalk reaction`}
            onPress={() => onReact(id)}
            style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
          >
            <ReactionStampIcon id={id} size={13} color={meta.color} />
            <Text style={[styles.chipText, { color: meta.color }]}>{meta.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  overlayWrap: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    height: 90,
    zIndex: 35,
  },
  bubble: {
    position: 'absolute',
    bottom: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 253, 247, 0.96)',
    borderWidth: 2,
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 5,
    shadowColor: '#22303e',
    shadowOpacity: 0.16,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  bubbleLabel: {
    fontSize: 11,
    fontWeight: '900',
  },
  bubbleUser: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.inkSoft,
    maxWidth: 74,
  },
  bar: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    flexDirection: 'row',
    gap: 5,
    zIndex: 26,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(248, 242, 230, 0.94)',
    borderWidth: 1.5,
    borderColor: 'rgba(34, 48, 62, 0.25)',
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  chipText: {
    fontSize: 10.5,
    fontWeight: '900',
  },
  pressed: { transform: [{ scale: 0.94 }] },
});
