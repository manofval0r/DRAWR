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

interface PushBottomDrawerProps {
  open: boolean;
  onClose: () => void;
  drawerHeight?: number;
  drawerContent: React.ReactNode;
  /** Optional sticky footer pinned below the scroll area (never clipped on short phones) */
  drawerFooter?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Push-up Bottom Drawer: symmetric companion to PushTopDrawer.
 * Pulls up from the bottom edge and physically slides the current screen
 * upward with spring physics, rounded bottom edge, and drag-down dismiss.
 * Automatically clamps height to the device viewport & safe-area insets.
 */
export function PushBottomDrawer({
  open,
  onClose,
  drawerHeight = 400,
  drawerContent,
  drawerFooter,
  children,
}: PushBottomDrawerProps) {
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const maxAllowedHeight = Math.max(260, Math.floor((windowHeight - insets.top - 44) * 0.88));
  const effectiveHeight = Math.min(drawerHeight, maxAllowedHeight);

  const reducedMotion = useReducedMotion();
  const [rendered, setRendered] = useState(open);
  const progress = useSharedValue(open ? 1 : 0);
  const dragOffsetY = useSharedValue(0);

  useEffect(() => {
    dragOffsetY.value = 0;
    if (open) {
      setRendered(true);
    }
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

  // Drag down to dismiss with velocity OR distance threshold + upward rubber-band resistance
  const panGesture = Gesture.Pan()
    .enabled(open)
    .runOnJS(true)
    .onUpdate((e) => {
      if (e.translationY < 0) {
        dragOffsetY.value = e.translationY * 0.22;
      } else {
        dragOffsetY.value = Math.min(effectiveHeight, e.translationY);
      }
    })
    .onEnd((e) => {
      const shouldClose =
        e.translationY > effectiveHeight * 0.26 || e.velocityY > 420;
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
      [effectiveHeight + 24, 0],
      Extrapolation.CLAMP,
    );
    return {
      transform: [{ translateY: baseY + dragOffsetY.value }],
      opacity: interpolate(progress.value, [0, 0.25, 1], [0.6, 1, 1], Extrapolation.CLAMP),
    };
  });

  const screenPushAnimatedStyle = useAnimatedStyle(() => {
    const pushY =
      interpolate(progress.value, [0, 1], [0, -(effectiveHeight - 10)], Extrapolation.CLAMP) +
      dragOffsetY.value;
    const scale = interpolate(progress.value, [0, 1], [1, 0.965], Extrapolation.CLAMP);
    const radius = interpolate(progress.value, [0, 1], [0, 22], Extrapolation.CLAMP);

    return {
      transform: [{ translateY: Math.min(0, pushY) }, { scale }],
      borderBottomLeftRadius: radius,
      borderBottomRightRadius: radius,
    };
  });

  const scrimAnimatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0, 0.22], Extrapolation.CLAMP),
  }));

  return (
    <View style={styles.root}>
      {/* Pushed-up main screen */}
      <Animated.View style={[styles.screenWrap, screenPushAnimatedStyle]}>
        {children}
        {open && (
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose}>
            <Animated.View style={[styles.scrim, scrimAnimatedStyle]} />
          </Pressable>
        )}
      </Animated.View>

      {/* Bottom Desk Drawer — only mounted while open/closing so closed drawers never extend viewport height */}
      {rendered && (
        <GestureDetector gesture={panGesture}>
          <Animated.View
            pointerEvents={open ? 'auto' : 'none'}
            style={[styles.drawer, { height: effectiveHeight }, drawerAnimatedStyle]}
          >
            {/* Tactile brass pull-handle at top lip */}
            <Pressable onPress={onClose} style={styles.handleZone}>
              <View style={styles.handleBar} />
            </Pressable>
            <ScrollView
              style={styles.drawerScroll}
              contentContainerStyle={[
                styles.drawerInner,
                { paddingBottom: drawerFooter ? 12 : Math.max(24, insets.bottom + 14) },
              ]}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {drawerContent}
            </ScrollView>
            {drawerFooter ? (
              <View
                style={[
                  styles.drawerFooter,
                  { paddingBottom: Math.max(14, insets.bottom + 8) },
                ]}
              >
                {drawerFooter}
              </View>
            ) : null}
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
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: COLORS.boardPaper,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 3.5,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderColor: COLORS.ink,
    shadowColor: '#1f1207',
    shadowOpacity: 0.36,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -8 },
    elevation: 10,
    zIndex: 50,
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
  drawerScroll: {
    flex: 1,
  },
  drawerInner: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 24,
  },
  drawerFooter: {
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1.5,
    borderTopColor: '#ded1b8',
    backgroundColor: COLORS.boardPaper,
  },
});
