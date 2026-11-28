import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { WEB_ATLAS } from '../theme';

export type ObservatoryNavTab = 'home' | 'categories' | 'daily' | 'ledger' | 'locker' | 'profile';

interface ObservatoryShellProps {
  children: React.ReactNode;
  activeTab?: ObservatoryNavTab;
  showNav?: boolean;
  /** Locks the outer container to exact 100dvh with overflow hidden (for Live Circle & Solo Duel) */
  fullViewport?: boolean;
  rightMeta?: React.ReactNode;
}

const NAV_ITEMS: ReadonlyArray<{ id: ObservatoryNavTab; label: string; href: Href }> = [
  { id: 'home', label: 'Lobby', href: '/' as Href },
  { id: 'categories', label: 'Atlas', href: '/categories' as Href },
  { id: 'daily', label: 'Daily', href: '/daily-leaderboard' as Href },
  { id: 'ledger', label: 'Ledger', href: '/ledger' as Href },
  { id: 'locker', label: 'Locker', href: '/locker' as Href },
];

function WaywardBrandGlyph() {
  return (
    <Svg width={28} height={28} viewBox="0 0 36 36" fill="none">
      <Circle cx={18} cy={18} r={15.5} fill="#0f1d38" stroke={WEB_ATLAS.brass} strokeWidth={1.8} />
      <Circle cx={18} cy={18} r={11} stroke="rgba(226,180,79,0.42)" strokeWidth={1} strokeDasharray="2 3" />
      <Path d="M18 6 L20.5 16 L18 20 L15.5 16 Z" fill="#d94434" />
      <Path d="M18 30 L16 20 L18 16 L20 20 Z" fill={WEB_ATLAS.brass} />
      <Circle cx={18} cy={18} r={2.3} fill={WEB_ATLAS.inkPrimary} />
    </Svg>
  );
}

/**
 * Nocturnal Celestial Star-Atlas & Illuminated Observatory outer shell for Web.
 * Provides deep indigo star-atlas backdrop, engraved brass meridian lines,
 * top navigation on desktop/tablet, and a clean bottom dock on narrow mobile viewports.
 */
export function ObservatoryShell({
  children,
  activeTab = 'home',
  showNav = true,
  fullViewport = false,
  rightMeta,
}: ObservatoryShellProps) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isCompact = width < 760;

  return (
    <View
      style={[
        styles.root,
        fullViewport && Platform.OS === 'web' && ({ height: '100dvh', maxHeight: '100dvh', overflow: 'hidden' } as object),
      ]}
    >
      {/* Celestial Star-Atlas Background Layer */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
          <Defs>
            <LinearGradient id="obsBg" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#070d1a" />
              <Stop offset="55%" stopColor="#0e192f" />
              <Stop offset="100%" stopColor="#162644" />
            </LinearGradient>
            <RadialGradient id="obsZenith" cx="50%" cy="14%" r="60%">
              <Stop offset="0%" stopColor="#284a82" stopOpacity={0.34} />
              <Stop offset="100%" stopColor="#070d1a" stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id="obsBrassGlow" cx="86%" cy="88%" r="48%">
              <Stop offset="0%" stopColor="#e2b44f" stopOpacity={0.09} />
              <Stop offset="100%" stopColor="#070d1a" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x={0} y={0} width={1440} height={900} fill="url(#obsBg)" />
          <Rect x={0} y={0} width={1440} height={900} fill="url(#obsZenith)" />
          <Rect x={0} y={0} width={1440} height={900} fill="url(#obsBrassGlow)" />
          {/* Engraved brass astrolabe arcs */}
          <Circle cx={720} cy={450} r={390} stroke="rgba(226,180,79,0.14)" strokeWidth={1} strokeDasharray="4 8" fill="none" />
          <Circle cx={720} cy={450} r={545} stroke="rgba(226,180,79,0.09)" strokeWidth={1} fill="none" />
          <Path
            d="M110 175 L205 122 L292 164 L350 94 L424 140 M205 122 L245 236 L158 282"
            stroke="rgba(226,180,79,0.22)"
            strokeWidth={0.85}
            fill="none"
          />
          <Path
            d="M1040 132 L1142 94 L1232 148 L1322 108 M1142 94 L1176 216 L1278 260"
            stroke="rgba(226,180,79,0.22)"
            strokeWidth={0.85}
            fill="none"
          />
          <Path
            d="M90 662 L195 620 L272 714 L366 690 M1076 680 L1172 634 L1286 710 L1362 648"
            stroke="rgba(226,180,79,0.18)"
            strokeWidth={0.85}
            fill="none"
          />
          {/* Subtle starfield pins */}
          <Circle cx={205} cy={122} r={1.8} fill="#f4d37e" opacity={0.75} />
          <Circle cx={350} cy={94} r={1.4} fill="#f5f0e4" opacity={0.65} />
          <Circle cx={1142} cy={94} r={1.9} fill="#f4d37e" opacity={0.75} />
          <Circle cx={1232} cy={148} r={1.3} fill="#f5f0e4" opacity={0.6} />
          <Circle cx={195} cy={620} r={1.6} fill="#f4d37e" opacity={0.65} />
          <Circle cx={1172} cy={634} r={1.6} fill="#f4d37e" opacity={0.65} />
          <Circle cx={640} cy={140} r={1.2} fill="#f5f0e4" opacity={0.45} />
          <Circle cx={880} cy={760} r={1.2} fill="#f5f0e4" opacity={0.45} />
        </Svg>
      </View>

      {/* Top Observatory Navigation Bar */}
      {showNav && (
        <View style={[styles.topNav, isCompact && styles.topNavCompact]}>
          <Pressable
            onPress={() => router.replace('/' as Href)}
            style={({ pressed }) => [styles.brandBtn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Wayward Home Lobby"
          >
            <WaywardBrandGlyph />
            <Text style={[styles.brandWord, isCompact && styles.brandWordCompact]}>WAYWARD</Text>
          </Pressable>

          {!isCompact && (
            <View style={styles.navLinks}>
              {NAV_ITEMS.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => {
                      if (item.id === 'home') router.replace(item.href);
                      else router.push(item.href);
                    }}
                    style={({ pressed }) => [
                      styles.navBtn,
                      isActive && styles.navBtnActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={[styles.navBtnText, isActive && styles.navBtnTextActive]}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          <View style={styles.topMeta}>
            {rightMeta}
            <Pressable
              onPress={() => router.push('/profile' as Href)}
              style={({ pressed }) => [
                styles.profileBtn,
                activeTab === 'profile' && styles.navBtnActive,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.profileBtnText}>Profile</Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Main Content Slot */}
      <View style={[styles.bodySlot, showNav && isCompact && !fullViewport && styles.bodyPadBottom]}>
        {children}
      </View>

      {/* Mobile Bottom Dock (shown only on narrow non-playing screens) */}
      {showNav && isCompact && !fullViewport && (
        <View style={styles.mobileDock}>
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => {
                  if (item.id === 'home') router.replace(item.href);
                  else router.push(item.href);
                }}
                style={({ pressed }) => [
                  styles.dockBtn,
                  isActive && styles.dockBtnActive,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.dockLabel, isActive && styles.dockLabelActive]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

/**
 * Lightweight conditional wrapper: on web renders children inside the Nocturnal Star-Atlas
 * ObservatoryShell; on native iOS/Android passes children through untouched.
 */
export function WebScreenFrame({
  activeTab,
  showNav = true,
  children,
}: {
  activeTab: ObservatoryNavTab;
  showNav?: boolean;
  children: React.ReactNode;
}) {
  if (Platform.OS !== 'web') return <>{children}</>;
  return (
    <ObservatoryShell activeTab={activeTab} showNav={showNav}>
      {children}
    </ObservatoryShell>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: WEB_ATLAS.bgDeep,
    position: 'relative',
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
  topNav: {
    zIndex: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 24,
    paddingVertical: 11,
    backgroundColor: WEB_ATLAS.surfaceNav,
    borderBottomWidth: 1,
    borderBottomColor: WEB_ATLAS.hairline,
    ...Platform.select({
      web: { backdropFilter: 'blur(14px)' } as object,
    }),
  },
  topNavCompact: {
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  brandBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  brandWord: {
    color: WEB_ATLAS.inkPrimary,
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 2.4,
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontDisplay } }),
  },
  brandWordCompact: {
    fontSize: 15,
    letterSpacing: 1.8,
  },
  navLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  navBtn: {
    minHeight: 34,
    paddingHorizontal: 13,
    borderRadius: 9,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  navBtnActive: {
    backgroundColor: WEB_ATLAS.goldBg,
    borderColor: WEB_ATLAS.goldBorder,
  },
  navBtnText: {
    color: WEB_ATLAS.inkSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  navBtnTextActive: {
    color: WEB_ATLAS.goldInk,
  },
  topMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  profileBtn: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: WEB_ATLAS.hairline,
    backgroundColor: WEB_ATLAS.surfaceSubtle,
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  profileBtnText: {
    color: WEB_ATLAS.inkPrimary,
    fontSize: 12.5,
    fontWeight: '600',
  },
  bodySlot: {
    flex: 1,
    zIndex: 2,
    minHeight: 0,
  },
  bodyPadBottom: {
    paddingBottom: 60,
  },
  mobileDock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 60,
    flexDirection: 'row',
    backgroundColor: 'rgba(8, 15, 30, 0.97)',
    borderTopWidth: 1,
    borderTopColor: WEB_ATLAS.hairline,
    paddingVertical: 6,
    paddingHorizontal: 8,
    gap: 4,
  },
  dockBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  dockBtnActive: {
    backgroundColor: WEB_ATLAS.goldBg,
  },
  dockLabel: {
    color: WEB_ATLAS.inkSecondary,
    fontSize: 11.5,
    fontWeight: '600',
  },
  dockLabelActive: {
    color: WEB_ATLAS.goldInk,
    fontWeight: '700',
  },
});
