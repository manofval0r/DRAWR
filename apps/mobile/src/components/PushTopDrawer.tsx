import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { hapticImpact, hapticSelect } from '../haptics';
import { COLORS } from '../theme';

interface PushTopDrawerProps {
  open: boolean;
  onClose: () => void;
  drawerHeight?: number;
  drawerContent: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Push-down Top Drawer: pulls down from the top edge and physically pushes
 * the active screen downward so the desk/board remains visible below.
 * Swipe up or tap the pushed screen to slide everything cleanly back into frame.
 */
export function PushTopDrawer({
  open,
  onClose,
  drawerHeight = 320,
  drawerContent,
  children,
}: PushTopDrawerProps) {
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const maxAllowedHeight = Math.max(220, Math.floor((windowHeight - insets.bottom - 56) * 0.84));
  const effectiveHeight = Math.min(drawerHeight, maxAllowedHeight);

  const reducedMotion = useReducedMotion();
  const [rendered, setRendered] = useState(open);
  const progress = useSharedValue(open ? 1 : 0);
  const dragOffsetY = useSharedValue(0);

  useEffect(() => {
    dragOffsetY.value = 0;
    if (open) setRendered(true);
    if (reducedMotion) {
      progress.value = withTiming(open ? 1 : 0, {
        duration: 180,
        easing: Easing.out(Easing.cubic),
      });
      if (!open) {
        const t = setTimeout(() => setRendered(false), 190);
        return () => clearTimeout(t);
      }
      return;
    }
    if (open) {
      hapticImpact(Haptics.ImpactFeedbackStyle.Light);
      progress.value = withSpring(1, {
        duration: 360,
        dampingRatio: 0.88,
      });
    } else {
      progress.value = withTiming(0, {
        duration: 210,
        easing: Easing.bezier(0.23, 1, 0.32, 1),
      });
      const t = setTimeout(() => setRendered(false), 220);
      return () => clearTimeout(t);
    }
  }, [open, reducedMotion, progress, dragOffsetY]);

  const dismissFromGesture = () => {
    hapticSelect();
    onClose();
  };

  const panGesture = Gesture.Pan()
    .enabled(open)
    .runOnJS(true)
    .onUpdate((e) => {
      if (e.translationY > 0) {
        dragOffsetY.value = e.translationY * 0.22;
      } else {
        dragOffsetY.value = Math.max(-effectiveHeight, e.translationY);
      }
    })
    .onEnd((e) => {
      const shouldClose =
        e.translationY < -effectiveHeight * 0.28 || e.velocityY < -420;
      if (shouldClose) {
        dragOffsetY.value = 0;
        progress.value = withTiming(0, {
          duration: 190,
          easing: Easing.bezier(0.23, 1, 0.32, 1),
        });
        dismissFromGesture();
      } else {
        dragOffsetY.value = withSpring(0, { duration: 280, dampingRatio: 0.85 });
      }
    });

  const drawerAnimatedStyle = useAnimatedStyle(() => {
    const baseY = interpolate(
      progress.value,
      [0, 1],
      [-effectiveHeight - 24, 0],
      Extrapolation.CLAMP,
    );
    return {
      transform: [{ translateY: baseY + dragOffsetY.value }],
      opacity: interpolate(progress.value, [0, 0.25, 1], [0.6, 1, 1], Extrapolation.CLAMP),
    };
  });

  const screenPushAnimatedStyle = useAnimatedStyle(() => {
    const pushY =
      interpolate(progress.value, [0, 1], [0, effectiveHeight - 10], Extrapolation.CLAMP) +
      dragOffsetY.value;
    const scale = interpolate(progress.value, [0, 1], [1, 0.965], Extrapolation.CLAMP);
    const radius = interpolate(progress.value, [0, 1], [0, 22], Extrapolation.CLAMP);

    return {
      transform: [{ translateY: Math.max(0, pushY) }, { scale }],
      borderTopLeftRadius: radius,
      borderTopRightRadius: radius,
    };
  });

  const scrimAnimatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0, 0.22], Extrapolation.CLAMP),
  }));

  return (
    <View style={styles.root}>
      {/* Pushed-down main screen */}
      <Animated.View style={[styles.screenWrap, screenPushAnimatedStyle]}>
        {children}
        {open && (
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose}>
            <Animated.View style={[styles.scrim, scrimAnimatedStyle]} />
          </Pressable>
        )}
      </Animated.View>

      {/* Top Desk Drawer — only mounted while open/closing */}
      {rendered && (
        <GestureDetector gesture={panGesture}>
          <Animated.View
            pointerEvents={open ? 'auto' : 'none'}
            style={[styles.drawer, { height: effectiveHeight }, drawerAnimatedStyle]}
          >
            <ScrollView
              style={styles.drawerScroll}
              contentContainerStyle={[
                styles.drawerInner,
                { paddingTop: Math.max(42, insets.top + 10) },
              ]}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {drawerContent}
            </ScrollView>
            {/* Tactile brass pull-handle at bottom lip */}
            <Pressable onPress={onClose} style={styles.handleZone}>
              <View style={styles.handleBar} />
            </Pressable>
          </Animated.View>
        </GestureDetector>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#3a220c',
    overflow: 'hidden',
  },
  screenWrap: {
    flex: 1,
    overflow: 'hidden',
  },
  scrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#1d1208',
  },
  drawer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: COLORS.boardPaper,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    borderBottomWidth: 3.5,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderColor: COLORS.ink,
    shadowColor: '#1f1207',
    shadowOpacity: 0.36,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
    zIndex: 50,
  },
  drawerScroll: {
    flex: 1,
  },
  drawerInner: {
    paddingTop: 46,
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  handleZone: {
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handleBar: {
    width: 44,
    height: 5,
    borderRadius: 99,
    backgroundColor: COLORS.brass,
    borderWidth: 1,
    borderColor: COLORS.brassDark,
  },
});
