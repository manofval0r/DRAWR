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
  /** Optional hint for max height; drawer auto-sizes to content up to viewport cap */
  drawerHeight?: number;
  drawerContent: React.ReactNode;
  /** Optional sticky footer pinned below the scroll area (never clipped on short phones) */
  drawerFooter?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Overlay Bottom Drawer: slides smoothly up OVER the active screen with subtle
 * backdrop depth (no jarring screen push-off). Automatically sizes to fit its
 * content on tall devices and becomes natively scrollable whenever content
 * overflows on compact screens. Drag-to-dismiss lives strictly on the brass
 * handle lip so vertical scrolling inside the drawer is never stolen.
 */
export function PushBottomDrawer({
  open,
  onClose,
  drawerHeight,
  drawerContent,
  drawerFooter,
  children,
}: PushBottomDrawerProps) {
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const viewportCap = Math.max(280, Math.floor((windowHeight - insets.top - 32) * 0.88));
  const maxDrawerHeight = drawerHeight
    ? Math.min(Math.max(drawerHeight, viewportCap * 0.72), viewportCap)
    : viewportCap;

  const reducedMotion = useReducedMotion();
  const [rendered, setRendered] = useState(open);
  const progress = useSharedValue(open ? 1 : 0);
  const dragOffsetY = useSharedValue(0);
  const measuredHeight = useSharedValue(Math.min(maxDrawerHeight, Math.round(windowHeight * 0.56)));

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

  // Drag down on the brass handle lip to dismiss (never steals ScrollView touches)
  const panGesture = Gesture.Pan()
    .enabled(open)
    .runOnJS(true)
    .onUpdate((e) => {
      if (e.translationY < 0) {
        dragOffsetY.value = e.translationY * 0.18;
      } else {
        dragOffsetY.value = Math.min(maxDrawerHeight, e.translationY);
      }
    })
    .onEnd((e) => {
      const shouldClose =
        e.translationY > 72 || e.velocityY > 420;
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
      [maxDrawerHeight + 32, 0],
      Extrapolation.CLAMP,
    );
    return {
      transform: [{ translateY: baseY + dragOffsetY.value }],
      opacity: interpolate(progress.value, [0, 0.25, 1], [0.7, 1, 1], Extrapolation.CLAMP),
    };
  });

  // Signature Push-Up effect: shifts the active screen cleanly upward as the bottom drawer rises
  const screenPushStyle = useAnimatedStyle(() => {
    const pushCap = Math.min(measuredHeight.value, Math.round(windowHeight * 0.52));
    const effective = Math.max(0, progress.value * pushCap - Math.max(0, dragOffsetY.value) * 0.6);
    return {
      transform: [{ translateY: -effective }],
    };
  });

  const scrimAnimatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0, 0.28], Extrapolation.CLAMP),
  }));

  return (
    <View style={styles.root}>
      {/* Main screen pushes smoothly upward when bottom drawer opens */}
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

      {/* Push Bottom Sheet — auto-sizes to content up to maxDrawerHeight, auto-scrolls on overflow */}
      {rendered && (
        <Animated.View
          pointerEvents={open ? 'auto' : 'none'}
          onLayout={(e) => {
            const h = e.nativeEvent.layout.height;
            if (h > 0) measuredHeight.value = Math.min(h, maxDrawerHeight);
          }}
          style={[styles.drawer, { maxHeight: maxDrawerHeight }, drawerAnimatedStyle]}
        >
          {/* GestureDetector scoped strictly to the brass pull-handle lip */}
          <GestureDetector gesture={panGesture}>
            <Pressable onPress={onClose} style={styles.handleZone}>
              <View style={styles.handleBar} />
            </Pressable>
          </GestureDetector>

          <ScrollView
            style={styles.drawerScroll}
            contentContainerStyle={[
              styles.drawerInner,
              { paddingBottom: drawerFooter ? 12 : Math.max(24, insets.bottom + 14) },
            ]}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
            bounces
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
    shadowOpacity: 0.42,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: -8 },
    elevation: 14,
    zIndex: 50,
    overflow: 'hidden',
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
  drawerScroll: {
    flexShrink: 1,
  },
  drawerInner: {
    paddingHorizontal: 16,
    paddingTop: 2,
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
