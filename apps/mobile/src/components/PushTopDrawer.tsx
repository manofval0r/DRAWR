import React, { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardInset } from '../useKeyboardInset';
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

/** Comfortable max sheet width on tablets, desktop web, and wide landscape phones. */
const SHEET_MAX_WIDTH = 640;

interface PushTopDrawerProps {
  open: boolean;
  onClose: () => void;
  /** Optional hint for max height; drawer auto-sizes to content up to viewport cap */
  drawerHeight?: number;
  drawerContent: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Overlay Top Drawer: slides smoothly down OVER the active screen with subtle
 * backdrop depth (no jarring screen push-off). Auto-sizes to fit content on
 * tall devices and becomes natively scrollable whenever content overflows on
 * compact screens. Drag-to-dismiss is scoped strictly to the bottom brass handle
 * lip so scrolling inside the drawer is never stolen.
 */
export function PushTopDrawer({
  open,
  onClose,
  drawerHeight,
  drawerContent,
  children,
}: PushTopDrawerProps) {
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const keyboardInset = useKeyboardInset();
  const isLandscape = windowWidth > windowHeight;
  // Keyboard (iOS) can rise into a tall top sheet that hosts text fields (Settings): cap above it.
  const usableHeight = windowHeight - keyboardInset;
  const viewportCap = Math.max(
    isLandscape ? 200 : 240,
    Math.floor((usableHeight - insets.bottom - (isLandscape ? 12 : 40)) * (isLandscape ? 0.94 : 0.86)),
  );
  const maxDrawerHeight = drawerHeight
    ? Math.min(Math.max(drawerHeight, viewportCap * 0.72), viewportCap)
    : viewportCap;
  const sideInset = Math.max(0, Math.round((windowWidth - SHEET_MAX_WIDTH) / 2));

  const reducedMotion = useReducedMotion();
  const [rendered, setRendered] = useState(open);
  const progress = useSharedValue(open ? 1 : 0);
  const dragOffsetY = useSharedValue(0);
  // Real drawer height drives both sheet travel and screen push (lockstep edges).
  const measuredHeight = useSharedValue(maxDrawerHeight);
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
        duration: 320,
        dampingRatio: 0.9,
      });
    } else {
      progress.value = withTiming(0, {
        duration: 200,
        easing: Easing.bezier(0.23, 1, 0.32, 1),
      });
      const t = setTimeout(() => setRendered(false), 210);
      return () => clearTimeout(t);
    }
  }, [open, reducedMotion, progress, dragOffsetY]);

  const dismissFromGesture = () => {
    hapticSelect();
    onClose();
  };

  // Drag up on the bottom brass handle lip to dismiss (never steals ScrollView touches)
  const panGesture = Gesture.Pan()
    .enabled(open)
    .runOnJS(true)
    .onUpdate((e) => {
      if (e.translationY > 0) {
        dragOffsetY.value = e.translationY * 0.18;
      } else {
        dragOffsetY.value = Math.max(-maxDrawerHeight, e.translationY);
      }
    })
    .onEnd((e) => {
      const shouldClose =
        e.translationY < -72 || e.velocityY < -420;
      if (shouldClose) {
        dragOffsetY.value = 0;
        progress.value = withTiming(0, {
          duration: 190,
          easing: Easing.bezier(0.23, 1, 0.32, 1),
        });
        dismissFromGesture();
      } else {
        dragOffsetY.value = withSpring(0, { duration: 260, dampingRatio: 0.88 });
      }
    });

  const drawerAnimatedStyle = useAnimatedStyle(() => {
    const baseY = interpolate(
      progress.value,
      [0, 1],
      [-(measuredHeight.value + 36), 0],
      Extrapolation.CLAMP,
    );
    return {
      transform: [{ translateY: baseY + dragOffsetY.value }],
      opacity: interpolate(progress.value, [0, 0.25, 1], [0.7, 1, 1], Extrapolation.CLAMP),
    };
  });

  // Signature Push-Down effect: shifts the active screen cleanly downward as the top drawer descends
  const screenPushStyle = useAnimatedStyle(() => {
    const pushCap = Math.min(measuredHeight.value, Math.round(windowHeight * 0.5));
    const pushed = progress.value * pushCap;
    // Dragging the sheet up eases the screen back in proportion (edges stay attached).
    const ratio = pushCap / Math.max(1, measuredHeight.value);
    const dragRelief = Math.min(pushed, Math.max(0, -dragOffsetY.value) * ratio);
    const effective = Math.max(0, pushed - dragRelief);
    return {
      transform: [{ translateY: effective }],
    };
  });

  const scrimAnimatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0, 0.28], Extrapolation.CLAMP),
  }));

  return (
    <View style={styles.root}>
      {/* Main screen pushes smoothly downward when top drawer opens */}
      <Animated.View style={[styles.screenWrap, screenPushStyle]}>
        {children}
      </Animated.View>

      {rendered && (
        <Pressable
          pointerEvents={open ? 'auto' : 'none'}
          style={StyleSheet.absoluteFill}
          onPress={onClose}
        >
          <Animated.View style={[styles.scrim, scrimAnimatedStyle]} />
        </Pressable>
      )}

      {/* Push Top Sheet â€” auto-sizes to content up to maxDrawerHeight, auto-scrolls on overflow */}
      {rendered && (
        <Animated.View
          pointerEvents={open ? 'auto' : 'none'}
          onLayout={(e) => {
            const h = Math.min(e.nativeEvent.layout.height, maxDrawerHeight);
            if (h <= 0) return;
            measuredHeight.value = open && !reducedMotion
              ? withTiming(h, { duration: 160, easing: Easing.out(Easing.cubic) })
              : h;
          }}
          style={[
            styles.drawer,
            {
              maxHeight: maxDrawerHeight,
              left: Math.max(sideInset, insets.left),
              right: Math.max(sideInset, insets.right),
            },
            sideInset > 0 && styles.drawerFloating,
            drawerAnimatedStyle,
          ]}
        >
          <ScrollView
            style={styles.drawerScroll}
            contentContainerStyle={[
              styles.drawerInner,
              { paddingTop: Math.max(42, insets.top + 10) },
            ]}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
            bounces
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          >
            {drawerContent}
          </ScrollView>

          {/* GestureDetector scoped strictly to the bottom brass pull-handle lip */}
          <GestureDetector gesture={panGesture}>
            <Pressable
              onPress={onClose}
              hitSlop={{ top: 8, bottom: 8 }}
              style={styles.handleZone}
            >
              <View style={styles.handleBar} />
            </Pressable>
          </GestureDetector>
        </Animated.View>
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
    backgroundColor: '#1a1007',
    zIndex: 40,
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
    shadowOpacity: 0.42,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 14,
    zIndex: 50,
    overflow: 'hidden',
  },
  drawerScroll: {
    flexShrink: 1,
  },
  drawerFloating: {
    borderLeftWidth: 3.5,
    borderRightWidth: 3.5,
  },
  drawerInner: {
    paddingTop: 44,
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  handleZone: {
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handleBar: {
    width: 46,
    height: 5,
    borderRadius: 99,
    backgroundColor: COLORS.brass,
    borderWidth: 1,
    borderColor: COLORS.brassDark,
  },
});
