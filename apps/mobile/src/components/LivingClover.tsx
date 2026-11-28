import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Stop } from 'react-native-svg';

interface LivingCloverProps {
  leaves: number;
  size?: number;
}

/**
 * Single definitive botanical living clover (1 to 5 leaves).
 * - Leaves 1..3 are layered emerald green with veins & dew highlight;
 * - Bonus leaves 4+ bloom in metallic burnished gold;
 * - When leaves decrease (fail/timeout), a detached leaf physically tumbles off the stem.
 */
export function LivingClover({ leaves, size = 28 }: LivingCloverProps) {
  const reducedMotion = useReducedMotion();
  const prevLeavesRef = useRef(leaves);
  const [dropFx, setDropFx] = useState<{ nonce: number; wasGold: boolean } | null>(null);

  const dropProgress = useSharedValue(0);

  useEffect(() => {
    const prev = prevLeavesRef.current;
    prevLeavesRef.current = leaves;
    if (leaves < prev && prev > 0 && !reducedMotion) {
      setDropFx({ nonce: Date.now(), wasGold: prev >= 4 });
      dropProgress.value = 0;
      dropProgress.value = withTiming(1, {
        duration: 860,
        easing: Easing.out(Easing.cubic),
      });
      const t = setTimeout(() => setDropFx(null), 900);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [leaves, reducedMotion, dropProgress]);

  const fallingLeafStyle = useAnimatedStyle(() => ({
    opacity: 1 - Math.max(0, (dropProgress.value - 0.3) / 0.7),
    transform: [
      { translateX: dropProgress.value * 18 },
      { translateY: dropProgress.value * 54 },
      { rotate: `${dropProgress.value * 155}deg` },
      { scale: 1.05 - dropProgress.value * 0.25 },
    ],
  }));

  const angles =
    leaves === 1
      ? [0]
      : leaves === 2
        ? [-42, 42]
        : leaves === 3
          ? [-62, 0, 62]
          : leaves === 4
            ? [-65, -20, 25, 70]
            : [-72, -36, 0, 36, 72];

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      {leaves <= 0 ? (
        <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
          <Path d="M18 14 C18 23, 21 28, 25 32" stroke="#857a6b" strokeWidth={2.6} strokeLinecap="round" />
          <Circle cx={18} cy={13} r={2.2} fill="#9c9182" />
        </Svg>
      ) : (
        <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
          <Defs>
            <LinearGradient id="cloverGreen" x1="12" y1="4" x2="22" y2="20" gradientUnits="userSpaceOnUse">
              <Stop offset="0%" stopColor="#58bc6f" />
              <Stop offset="55%" stopColor="#358a4a" />
              <Stop offset="100%" stopColor="#20592f" />
            </LinearGradient>
            <LinearGradient id="cloverGold" x1="12" y1="4" x2="22" y2="20" gradientUnits="userSpaceOnUse">
              <Stop offset="0%" stopColor="#fae07c" />
              <Stop offset="50%" stopColor="#dfab2d" />
              <Stop offset="100%" stopColor="#a67210" />
            </LinearGradient>
          </Defs>

          <Path d="M18 19 C18 26, 21 30, 25 33" stroke="#235c31" strokeWidth={2.5} strokeLinecap="round" />

          {angles.map((ang, i) => {
            const isGold = i >= 3;
            return (
              <G key={ang} rotation={ang} originX={18} originY={19}>
                <Path
                  d="M18 19 C15 14, 10 9, 13.5 5.5 C15.8 3.5, 18 6.5, 18 8.2 C18 6.5, 20.2 3.5, 22.5 5.5 C26 9, 21 14, 18 19 Z"
                  fill={isGold ? 'url(#cloverGold)' : 'url(#cloverGreen)'}
                  stroke="#1d3824"
                  strokeWidth={1.25}
                  strokeLinejoin="round"
                />
                <Path
                  d="M18 17.5 L18 9.5"
                  stroke={isGold ? '#fff4c2' : '#8ae09c'}
                  strokeWidth={0.95}
                  strokeLinecap="round"
                  opacity={0.85}
                />
                <Ellipse cx={15.2} cy={8.2} rx={1.2} ry={0.7} fill="#ffffff" opacity={0.45} />
              </G>
            );
          })}

          <Circle cx={18} cy={19} r={1.8} fill="#1d4d28" />
        </Svg>
      )}

      {dropFx && (
        <Animated.View
          key={dropFx.nonce}
          pointerEvents="none"
          style={[styles.fallingLeaf, fallingLeafStyle]}
        >
          <Svg width={Math.max(15, size * 0.56)} height={Math.max(15, size * 0.56)} viewBox="0 0 20 20" fill="none">
            <Path
              d="M10 18 C7 13, 2.5 8.5, 5.5 4.8 C7.5 2.8, 10 5.6, 10 7.2 C10 5.6, 12.5 2.8, 14.5 4.8 C17.5 8.5, 13 13, 10 18 Z"
              fill={dropFx.wasGold ? '#dfab2d' : '#39b562'}
              stroke="#0d2218"
              strokeWidth={1.3}
            />
          </Svg>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  fallingLeaf: {
    position: 'absolute',
    top: 2,
    left: '35%',
    zIndex: 25,
  },
});
