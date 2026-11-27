import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

interface UrgencyVignetteProps {
  color: string;
  maxOpacity: number;
  beatNonce: number;
}

/**
 * Beat-synced screen-edge urgency frame (warm amber in rising phase, crimson in adrenaline/grace).
 * Pulses strictly on clock heartbeat beats — zero continuous idle animation loops.
 */
export function UrgencyVignette({ color, maxOpacity, beatNonce }: UrgencyVignetteProps) {
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (maxOpacity <= 0 || color === 'transparent') {
      pulse.value = withTiming(0, { duration: 180 });
      return;
    }
    if (reduceMotion) {
      pulse.value = maxOpacity * 0.65;
      return;
    }
    pulse.value = withSequence(
      withTiming(maxOpacity, { duration: 110, easing: Easing.out(Easing.cubic) }),
      withTiming(maxOpacity * 0.28, { duration: 240, easing: Easing.inOut(Easing.quad) }),
    );
  }, [beatNonce, color, maxOpacity, pulse, reduceMotion]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
  }));

  if (maxOpacity <= 0 || color === 'transparent') return null;

  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.frame, { borderColor: color }, animStyle]}
    >
      <View style={[styles.edgeTop, { backgroundColor: color }]} />
      <View style={[styles.edgeBottom, { backgroundColor: color }]} />
      <View style={[styles.edgeLeft, { backgroundColor: color }]} />
      <View style={[styles.edgeRight, { backgroundColor: color }]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  frame: {
    zIndex: 40,
    borderWidth: 5,
    borderRadius: 20,
    overflow: 'hidden',
  },
  edgeTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 14,
    opacity: 0.34,
  },
  edgeBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 14,
    opacity: 0.34,
  },
  edgeLeft: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: 10,
    opacity: 0.28,
  },
  edgeRight: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: 10,
    opacity: 0.28,
  },
});
