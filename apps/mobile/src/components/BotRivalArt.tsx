import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { COLORS } from '../theme';

export type BotRivalId = 'valor' | 'loki';

export interface ValorAvatarSvgProps {
  size?: number;
  active?: boolean;
}

export interface LokiAvatarSvgProps {
  size?: number;
  active?: boolean;
  siphonActive?: boolean;
}

export interface BotDeskSidePanelProps {
  bot: BotRivalId;
  name?: string;
  title?: string;
  speechText?: string | null;
  isThinking?: boolean;
  siphonActive?: boolean;
  score?: number;
  leaves?: number;
  compact?: boolean;
  /** Blends into the top playing desk background as a translucent blotter inlay harmonized with top floating pills */
  integrated?: boolean;
  /** Compact single-line translucent desk strip for landscape play */
  landscapeStrip?: boolean;
  /** Extra top padding when integrated under the floating controls row */
  topClearance?: number;
}

/**
 * Valor: Formless sunlit golden-cream & sage-emerald spirit aura with gentle
 * curved smiling eyes and a warm, welcoming smile — the calm luminous opposite of Loki.
 */
export function ValorAvatarSvg({ size = 56, active = false }: ValorAvatarSvgProps) {
  const reducedMotion = useReducedMotion();
  const breath = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) return;
    breath.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
  }, [breath, reducedMotion]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -breath.value * 1.6 },
      { scale: 1 + breath.value * (active ? 0.045 : 0.025) },
    ],
  }));

  return (
    <Animated.View style={[{ width: size, height: size }, animStyle]}>
      <Svg width={size} height={size} viewBox="0 0 96 96" fill="none">
        <Defs>
          <RadialGradient id="valorAuraOuter" cx="50%" cy="48%" r="50%">
            <Stop offset="0%" stopColor="#fff9e3" stopOpacity="1" />
            <Stop offset="55%" stopColor="#f4dc92" stopOpacity="0.92" />
            <Stop offset="88%" stopColor="#6bbd8c" stopOpacity="0.52" />
            <Stop offset="100%" stopColor="#2f6b4c" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id="valorWispCore" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#fffdf4" />
            <Stop offset="60%" stopColor="#faecc4" />
            <Stop offset="100%" stopColor="#d9ebd9" />
          </LinearGradient>
        </Defs>

        {/* Soft luminous sunlit halo */}
        <Circle cx="48" cy="48" r="45" fill="url(#valorAuraOuter)" />
        {active && (
          <Circle
            cx="48"
            cy="48"
            r="44"
            fill="none"
            stroke="#e8c362"
            strokeWidth="2.2"
            strokeOpacity="0.9"
          />
        )}

        {/* Flowing luminous spirit cloud */}
        <Path
          d="M24 54 C17 44 21 27 34 22 C43 18 55 18 64 23 C76 29 79 44 73 56 C69 65 61 73 50 75 C39 77 29 70 24 62 C21 58 25 56 24 54 Z"
          fill="url(#valorWispCore)"
          stroke="#2d5d44"
          strokeWidth="2"
          strokeOpacity="0.65"
        />
        {/* Rising golden wisp curls */}
        <Path
          d="M28 32 C22 25 27 16 35 17"
          stroke="#d5a342"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeOpacity="0.85"
        />
        <Path
          d="M68 31 C75 24 71 15 62 17"
          stroke="#52a475"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeOpacity="0.85"
        />

        {/* Warm happy smiling eyes */}
        <Path
          d="M32 45 C35 39.5 41 39.5 44 45"
          stroke="#1b3a29"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <Path
          d="M52 45 C55 39.5 61 39.5 64 45"
          stroke="#1b3a29"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        {/* Gentle rosy-gold cheek glow */}
        <Ellipse cx="31" cy="52" rx="4.5" ry="2.4" fill="#e8b85a" fillOpacity="0.45" />
        <Ellipse cx="65" cy="52" rx="4.5" ry="2.4" fill="#e8b85a" fillOpacity="0.45" />
        {/* Calm welcoming smile */}
        <Path
          d="M37 54 C42 62 54 62 59 54"
          stroke="#1b3a29"
          strokeWidth="3.1"
          strokeLinecap="round"
        />

        {/* Floating golden chalk sparks */}
        <Circle cx="20" cy="36" r="2.2" fill="#e8c362" />
        <Circle cx="76" cy="40" r="2" fill="#52a475" />
        <Circle cx="48" cy="14" r="2.2" fill="#e8c362" />
      </Svg>
    </Animated.View>
  );
}

/**
 * Loki: Formless black scary mist with swirling toxic-emerald wisps, sharp glowing
 * trickster eyes, and a wicked curving smile.
 */
export function LokiAvatarSvg({
  size = 56,
  active = false,
  siphonActive = false,
}: LokiAvatarSvgProps) {
  const reducedMotion = useReducedMotion();
  const drift = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) return;
    drift.value = withRepeat(
      withSequence(
        withTiming(1, { duration: siphonActive ? 950 : 1800, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: siphonActive ? 950 : 1800, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
  }, [drift, reducedMotion, siphonActive]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -drift.value * 2 },
      { scale: 1 + drift.value * (siphonActive ? 0.06 : active ? 0.04 : 0.025) },
    ],
  }));

  const eyeColor = siphonActive ? '#a3ff57' : '#4ade80';
  const grinColor = siphonActive ? '#86efac' : '#22c55e';

  return (
    <Animated.View style={[{ width: size, height: size }, animStyle]}>
      <Svg width={size} height={size} viewBox="0 0 96 96" fill="none">
        <Defs>
          <RadialGradient id="lokiMistGlow" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#050b08" stopOpacity="1" />
            <Stop offset="62%" stopColor="#0b2418" stopOpacity="0.95" />
            <Stop offset="86%" stopColor="#22c55e" stopOpacity={siphonActive ? '0.62' : '0.38'} />
            <Stop offset="100%" stopColor="#22c55e" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id="lokiSmokeCore" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#09130f" />
            <Stop offset="55%" stopColor="#040806" />
            <Stop offset="100%" stopColor="#0f291c" />
          </LinearGradient>
        </Defs>

        {/* Eerie emerald-black mist halo */}
        <Circle cx="48" cy="48" r="45" fill="url(#lokiMistGlow)" />
        {(active || siphonActive) && (
          <Circle
            cx="48"
            cy="48"
            r="43.5"
            fill="none"
            stroke={siphonActive ? '#86efac' : '#22c55e'}
            strokeWidth="2.2"
            strokeOpacity="0.88"
            strokeDasharray={siphonActive ? '6 3' : undefined}
          />
        )}

        {/* Swirling jagged black mist silhouette */}
        <Path
          d="M22 57 C13 48 16 32 25 25 C28 15 39 14 48 19 C57 12 69 16 72 26 C81 33 82 48 74 58 C76 66 66 76 54 76 C49 82 39 81 36 75 C24 76 17 67 22 57 Z"
          fill="url(#lokiSmokeCore)"
          stroke="#22c55e"
          strokeWidth="1.8"
          strokeOpacity="0.72"
        />

        {/* Drifting emerald-green smoke tendrils */}
        <Path
          d="M17 41 C11 32 17 20 27 18"
          stroke="#22c55e"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeOpacity="0.75"
        />
        <Path
          d="M79 42 C85 32 79 19 69 18"
          stroke="#4ade80"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeOpacity="0.75"
        />
        <Path
          d="M28 76 C36 83 56 83 68 75"
          stroke="#16a34a"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeOpacity="0.65"
        />

        {/* Sharp glowing angled trickster eyes */}
        <Path d="M29 40 L43 44 L33 48 Z" fill={eyeColor} />
        <Path d="M67 40 L53 44 L63 48 Z" fill={eyeColor} />
        <Circle cx="36" cy="44" r="1.4" fill="#040806" />
        <Circle cx="60" cy="44" r="1.4" fill="#040806" />

        {/* Wicked wide crescent trickster grin */}
        <Path
          d="M29 54 C38 66 58 66 67 54 C60 61 36 61 29 54 Z"
          fill={grinColor}
        />
        <Path
          d="M35 58 L35 61 M42 60 L42 63 M54 60 L54 63 M61 58 L61 61"
          stroke="#050b08"
          strokeWidth="1.4"
          strokeLinecap="round"
        />

        {/* Floating green mist embers */}
        <Circle cx="21" cy="24" r="2" fill="#4ade80" fillOpacity="0.85" />
        <Circle cx="76" cy="28" r="1.8" fill="#22c55e" fillOpacity="0.85" />
        <Circle cx="72" cy="68" r="1.6" fill="#86efac" fillOpacity="0.75" />
      </Svg>
    </Animated.View>
  );
}

/**
 * Full-bleed 2D background atmosphere SVG integrated into the Solo/Spar playing desk surface.
 * - Loki: Dark obsidian & glowing emerald mist currents.
 * - Valor: Warm sunlit cream & golden-sage luminous arcs.
 */
function DeskMistBackdrop({ isLoki, siphonActive }: { isLoki: boolean; siphonActive: boolean }) {
  if (isLoki) {
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%" viewBox="0 0 360 150" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="lokiDeskBg" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor="#050b08" />
              <Stop offset="55%" stopColor="#0a1c14" />
              <Stop offset="100%" stopColor="#06120c" />
            </LinearGradient>
            <RadialGradient id="lokiDeskGlow" cx="85%" cy="35%" r="55%">
              <Stop offset="0%" stopColor={siphonActive ? '#4ade80' : '#22c55e'} stopOpacity={siphonActive ? '0.32' : '0.2'} />
              <Stop offset="100%" stopColor="#22c55e" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Path d="M0 0 H360 V150 H0 Z" fill="url(#lokiDeskBg)" />
          <Circle cx="305" cy="52" r="115" fill="url(#lokiDeskGlow)" />
          <Path
            d="M-10 120 C60 88 135 140 215 104 C275 78 320 112 370 86 L370 150 L-10 150 Z"
            fill="#14532d"
            fillOpacity="0.34"
          />
          <Path
            d="M-10 134 C85 104 165 148 250 116 C305 96 340 122 370 108 L370 150 L-10 150 Z"
            fill="#22c55e"
            fillOpacity={siphonActive ? '0.2' : '0.12'}
          />
          <Path
            d="M18 38 C72 16 122 52 178 28 C230 8 285 44 345 18"
            stroke="#4ade80"
            strokeOpacity="0.22"
            strokeWidth="2"
            fill="none"
          />
        </Svg>
      </View>
    );
  }

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 360 150" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="valorDeskBg" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#fcf8eb" />
            <Stop offset="60%" stopColor="#f5eed8" />
            <Stop offset="100%" stopColor="#e8f0e4" />
          </LinearGradient>
          <RadialGradient id="valorDeskGlow" cx="84%" cy="32%" r="54%">
            <Stop offset="0%" stopColor="#f3d482" stopOpacity="0.4" />
            <Stop offset="100%" stopColor="#f3d482" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Path d="M0 0 H360 V150 H0 Z" fill="url(#valorDeskBg)" />
        <Circle cx="300" cy="48" r="110" fill="url(#valorDeskGlow)" />
        <Path
          d="M-10 124 C75 96 165 138 255 106 C305 88 338 106 370 94 L370 150 L-10 150 Z"
          fill="#6bbd8c"
          fillOpacity="0.16"
        />
        <Path
          d="M24 34 C90 12 162 44 234 22 C282 8 320 26 352 16"
          stroke="#d5a342"
          strokeOpacity="0.24"
          strokeWidth="2"
          fill="none"
        />
      </Svg>
    </View>
  );
}

function ClockSiphonGlyph({ size = 12, color = '#d9f99d' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M11.5 2L4.5 11H10L8.5 18L15.5 9H10L11.5 2Z"
        fill={color}
        stroke="#052e16"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function ScholarQuillGlyph({ size = 12, color = '#f6e3a8' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M16.5 3.5C12.2 4 8.2 6.8 6 11.2L4 16L8.8 14C13.2 11.8 16 7.8 16.5 3.5Z"
        fill={color}
        stroke="#163022"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <Path d="M4 16L10.5 9.5" stroke="#163022" strokeWidth="1.2" strokeLinecap="round" />
    </Svg>
  );
}

/**
 * Desk-side Rival Banner / Integrated Playing Desk Surface for Valor and Loki.
 */
export function BotDeskSidePanel({
  bot,
  name,
  title,
  speechText,
  isThinking = false,
  siphonActive = false,
  score,
  leaves,
  compact = false,
  integrated = false,
  landscapeStrip = false,
  topClearance = 44,
}: BotDeskSidePanelProps) {
  const isLoki = bot === 'loki';
  const displayName = name ?? (isLoki ? 'Loki' : 'Valor');
  const displayTitle = title ?? (isLoki ? 'Mist Trickster' : 'Desk Spirit');
  const avatarSize = landscapeStrip ? 32 : integrated ? 44 : compact ? 46 : 56;

  if (landscapeStrip) {
    return (
      <View
        style={[
          styles.landscapeStrip,
          isLoki ? styles.landscapeStripLoki : styles.landscapeStripValor,
          isLoki && siphonActive && styles.landscapeStripSiphon,
        ]}
      >
        {isLoki ? (
          <LokiAvatarSvg size={avatarSize} active={isThinking} siphonActive={siphonActive} />
        ) : (
          <ValorAvatarSvg size={avatarSize} active={isThinking} />
        )}
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={styles.nameBadgeRow}>
            <Text
              style={[styles.landscapeName, isLoki ? styles.botNameLoki : styles.botNameValor]}
              numberOfLines={1}
            >
              {displayName}
            </Text>
            {isLoki && siphonActive && (
              <View style={styles.siphonBadge}>
                <ClockSiphonGlyph size={9} color="#d9f99d" />
                <Text style={[styles.siphonBadgeText, { fontSize: 8.5 }]}>SIPHON</Text>
              </View>
            )}
            {typeof score === 'number' && (
              <Text style={[styles.statPill, isLoki ? styles.statPillLoki : styles.statPillValor]}>
                {score}p
              </Text>
            )}
          </View>
          {Boolean(speechText) && (
            <Text
              style={[styles.landscapeSpeech, isLoki ? styles.speechTextLoki : styles.speechTextValor]}
              numberOfLines={1}
            >
              {speechText}
            </Text>
          )}
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        integrated ? styles.integratedInlay : styles.panel,
        integrated
          ? isLoki
            ? styles.integratedLoki
            : styles.integratedValor
          : isLoki
            ? styles.panelLoki
            : styles.panelValor,
        isLoki && siphonActive && (integrated ? styles.integratedLokiSiphon : styles.panelLokiSiphon),
        !integrated && compact && styles.panelCompact,
        integrated && { paddingTop: topClearance },
      ]}
    >
      {/* Full-bleed 2D animated-feel mist / sunlit desk backdrop */}
      <DeskMistBackdrop isLoki={isLoki} siphonActive={siphonActive} />

      {integrated && (
        <>
          <View style={[styles.inlayRivet, styles.rivetBL, isLoki && styles.rivetLoki]} />
          <View style={[styles.inlayRivet, styles.rivetBR, isLoki && styles.rivetLoki]} />
        </>
      )}

      <View style={styles.topRow}>
        {isLoki ? (
          <LokiAvatarSvg size={avatarSize} active={isThinking} siphonActive={siphonActive} />
        ) : (
          <ValorAvatarSvg size={avatarSize} active={isThinking} />
        )}

        <View style={styles.identityCol}>
          <View style={styles.nameBadgeRow}>
            <Text
              style={[styles.botName, isLoki ? styles.botNameLoki : styles.botNameValor]}
              numberOfLines={1}
            >
              {displayName}
            </Text>

            {isLoki ? (
              siphonActive ? (
                <View style={styles.siphonBadge}>
                  <ClockSiphonGlyph size={11} color="#d9f99d" />
                  <Text style={styles.siphonBadgeText}>CLOCK SIPHON</Text>
                </View>
              ) : (
                <View style={styles.tricksterBadge}>
                  <Text style={styles.tricksterBadgeText}>TRICKSTER</Text>
                </View>
              )
            ) : (
              <View style={styles.scholarBadge}>
                <ScholarQuillGlyph size={11} color="#f6e3a8" />
                <Text style={styles.scholarBadgeText}>MENTOR</Text>
              </View>
            )}
          </View>

          <View style={styles.metaRow}>
            <Text
              style={[styles.botTitle, isLoki ? styles.botTitleLoki : styles.botTitleValor]}
              numberOfLines={1}
            >
              {isThinking
                ? isLoki
                  ? 'Whispering a sharp draw...'
                  : 'Weighing a rare word...'
                : displayTitle}
            </Text>

            {typeof score === 'number' && (
              <Text style={[styles.statPill, isLoki ? styles.statPillLoki : styles.statPillValor]}>
                {score} pts
              </Text>
            )}
            {typeof leaves === 'number' && (
              <Text style={[styles.statPill, isLoki ? styles.statPillLoki : styles.statPillValor]}>
                {leaves} {leaves === 1 ? 'leaf' : 'leaves'}
              </Text>
            )}
          </View>
        </View>
      </View>

      {Boolean(speechText) && (
        <View
          style={[
            styles.speechBubble,
            isLoki ? styles.speechBubbleLoki : styles.speechBubbleValor,
          ]}
        >
          <View
            style={[
              styles.speechAccentBar,
              isLoki
                ? siphonActive
                  ? styles.speechBarSiphon
                  : styles.speechBarLoki
                : styles.speechBarValor,
            ]}
          />
          <Text
            style={[styles.speechText, isLoki ? styles.speechTextLoki : styles.speechTextValor]}
            numberOfLines={compact ? 2 : 3}
          >
            {speechText}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderRadius: 16,
    borderWidth: 2,
    padding: 10,
    gap: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  integratedInlay: {
    paddingHorizontal: 14,
    paddingBottom: 10,
    gap: 6,
    borderBottomWidth: 1.5,
    overflow: 'hidden',
    position: 'relative',
  },
  integratedValor: {
    backgroundColor: '#faf6e8',
    borderBottomColor: 'rgba(181, 138, 60, 0.6)',
  },
  integratedLoki: {
    backgroundColor: '#07120d',
    borderBottomColor: 'rgba(34, 197, 94, 0.55)',
  },
  integratedLokiSiphon: {
    backgroundColor: '#051910',
    borderBottomColor: '#4ade80',
  },
  inlayRivet: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.brass,
    borderWidth: 1,
    borderColor: '#7a571e',
    opacity: 0.85,
  },
  rivetLoki: {
    backgroundColor: '#22c55e',
    borderColor: '#86efac',
  },
  rivetBL: { bottom: 5, left: 7 },
  rivetBR: { bottom: 5, right: 7 },
  landscapeStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1.5,
    maxWidth: 270,
  },
  landscapeStripValor: {
    backgroundColor: 'rgba(252, 248, 236, 0.92)',
    borderColor: 'rgba(45, 93, 68, 0.55)',
  },
  landscapeStripLoki: {
    backgroundColor: 'rgba(6, 17, 12, 0.94)',
    borderColor: 'rgba(34, 197, 94, 0.65)',
  },
  landscapeStripSiphon: {
    borderColor: '#86efac',
    backgroundColor: 'rgba(5, 28, 17, 0.96)',
  },
  landscapeName: {
    fontSize: 12,
    fontWeight: '900',
  },
  landscapeSpeech: {
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 1,
  },
  panelCompact: {
    padding: 8,
    gap: 6,
    borderRadius: 14,
  },
  panelValor: {
    backgroundColor: '#faf6e8',
    borderColor: '#2d5d44',
    shadowColor: '#1a3828',
    shadowOpacity: 0.16,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  panelLoki: {
    backgroundColor: '#07120d',
    borderColor: '#22c55e',
    shadowColor: '#04120a',
    shadowOpacity: 0.4,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
  panelLokiSiphon: {
    borderColor: '#86efac',
    shadowColor: '#22c55e',
    shadowOpacity: 0.55,
    shadowRadius: 14,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  identityCol: {
    flex: 1,
    gap: 3,
  },
  nameBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  botName: {
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: -0.2,
  },
  botNameValor: {
    color: '#1b3a29',
  },
  botNameLoki: {
    color: '#ecfdf5',
  },
  scholarBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#244e38',
    borderWidth: 1,
    borderColor: COLORS.brass,
    borderRadius: 99,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  scholarBadgeText: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.7,
    color: '#f6e3a8',
  },
  tricksterBadge: {
    backgroundColor: '#0d2b1d',
    borderWidth: 1,
    borderColor: '#4ade80',
    borderRadius: 99,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  tricksterBadgeText: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.7,
    color: '#86efac',
  },
  siphonBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#14532d',
    borderWidth: 1.2,
    borderColor: '#86efac',
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    shadowColor: '#22c55e',
    shadowOpacity: 0.65,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
  },
  siphonBadgeText: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.75,
    color: '#ecfdf5',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  botTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  botTitleValor: {
    color: '#4c6654',
  },
  botTitleLoki: {
    color: '#86efac',
  },
  statPill: {
    fontSize: 10.5,
    fontWeight: '900',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
    overflow: 'hidden',
  },
  statPillValor: {
    backgroundColor: '#e2ead9',
    color: '#214530',
  },
  statPillLoki: {
    backgroundColor: '#0e2b1d',
    color: '#86efac',
  },
  speechBubble: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderRadius: 10,
    borderWidth: 1.2,
    overflow: 'hidden',
  },
  speechBubbleValor: {
    backgroundColor: 'rgba(255, 253, 246, 0.92)',
    borderColor: '#d4c8a8',
  },
  speechBubbleLoki: {
    backgroundColor: 'rgba(10, 28, 20, 0.92)',
    borderColor: 'rgba(74, 222, 128, 0.35)',
  },
  speechAccentBar: {
    width: 3.5,
  },
  speechBarValor: {
    backgroundColor: COLORS.brass,
  },
  speechBarLoki: {
    backgroundColor: '#22c55e',
  },
  speechBarSiphon: {
    backgroundColor: '#86efac',
  },
  speechText: {
    flex: 1,
    paddingHorizontal: 9,
    paddingVertical: 6.5,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 16,
  },
  speechTextValor: {
    color: COLORS.ink,
  },
  speechTextLoki: {
    color: '#dcfce7',
  },
});
