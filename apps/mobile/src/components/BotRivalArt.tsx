import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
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
  /** Collapses integrated stage into a 1-line ribbon when vertical space is tight (e.g. Android keyboard open) */
  ultraCompact?: boolean;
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
 * Loki Trapped Card Art: Full-width black & emerald mist creature integrated
 * directly into the card background, visibly trapped inside the card walls—
 * lunging and pressing its tendrils against the borders to no avail.
 */
export function LokiTrappedCardArt({ active = false }: { active?: boolean }) {
  const reducedMotion = useReducedMotion();
  const pushX = useSharedValue(0);
  const pushY = useSharedValue(0);
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) return;
    pushX.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1350, easing: Easing.inOut(Easing.cubic) }),
        withTiming(-1, { duration: 1700, easing: Easing.inOut(Easing.cubic) }),
        withTiming(0.65, { duration: 950, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 1100, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
    pushY.value = withRepeat(
      withSequence(
        withTiming(-1, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.85, { duration: 1400, easing: Easing.inOut(Easing.cubic) }),
        withTiming(0, { duration: 1200, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
    pulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1250, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1250, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
  }, [pulse, pushX, pushY, reducedMotion]);

  const bodyStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: pushX.value * 8 },
      { translateY: pushY.value * 4.5 },
      { scaleX: 1 + Math.abs(pushX.value) * 0.045 },
      { scaleY: 1 + Math.abs(pushY.value) * 0.035 },
    ],
  }));

  const strainStyle = useAnimatedStyle(() => ({
    opacity: 0.35 + pulse.value * (active ? 0.5 : 0.32),
  }));

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* Static obsidian & emerald pressure-wall backdrop */}
      <Svg width="100%" height="100%" viewBox="0 0 220 96" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="lokiCardBg" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#040906" />
            <Stop offset="55%" stopColor="#081a11" />
            <Stop offset="100%" stopColor="#05110b" />
          </LinearGradient>
          <RadialGradient id="lokiEdgeStrain" cx="52%" cy="50%" r="60%">
            <Stop offset="45%" stopColor="#040906" stopOpacity="0" />
            <Stop offset="100%" stopColor="#22c55e" stopOpacity={active ? '0.32' : '0.18'} />
          </RadialGradient>
        </Defs>
        <Path d="M0 0 H220 V96 H0 Z" fill="url(#lokiCardBg)" />
        <Path d="M0 0 H220 V96 H0 Z" fill="url(#lokiEdgeStrain)" />
      </Svg>

      {/* Trapped mist creature pushing against all four borders */}
      <Animated.View style={[StyleSheet.absoluteFill, bodyStyle]}>
        <Svg width="100%" height="100%" viewBox="0 0 220 96" preserveAspectRatio="xMidYMid slice">
          <Defs>
            <RadialGradient id="lokiBodyGrad" cx="55%" cy="48%" r="52%">
              <Stop offset="0%" stopColor="#050b08" stopOpacity="0.98" />
              <Stop offset="68%" stopColor="#0a2417" stopOpacity="0.94" />
              <Stop offset="100%" stopColor="#22c55e" stopOpacity="0.24" />
            </RadialGradient>
          </Defs>

          {/* Heavy glossy black symbiote ink mass flattening against all 4 container walls */}
          <Path
            d="M3 46 C3 14 14 4 46 4 C84 4 114 9 144 4 C182 2 217 10 217 46 C217 82 204 92 168 92 C132 92 106 86 72 92 C28 94 3 82 3 46 Z"
            fill="url(#lokiBodyGrad)"
            stroke="#22c55e"
            strokeWidth="1.5"
            strokeOpacity="0.65"
          />

          {/* Glossy liquid symbiote specular highlights (wet ink sheen) */}
          <Path
            d="M24 22 C44 12 78 13 102 18 C78 19 46 20 26 28 Z"
            fill="#86efac"
            fillOpacity="0.16"
          />
          <Path
            d="M158 14 C178 11 198 18 206 32 C194 24 176 19 158 19 Z"
            fill="#4ade80"
            fillOpacity="0.18"
          />

          {/* Symbiote ink pseudopods & taut tendrils slammed flat against left, right, top & bottom glass */}
          <Path
            d="M5 26 C1 20 1 10 8 5 M5 70 C1 76 1 86 10 91"
            stroke="#4ade80"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeOpacity="0.78"
          />
          <Path
            d="M215 24 C219 16 219 8 210 4 M215 72 C219 80 219 88 210 92"
            stroke="#22c55e"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeOpacity="0.78"
          />
          <Path
            d="M72 4 C96 1 136 1 162 4 M64 92 C94 95 140 95 166 92"
            stroke="#4ade80"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeOpacity="0.64"
          />
          <Path
            d="M168 24 Q196 14 216 24 M176 48 Q202 46 217 50 M168 74 Q198 82 216 70"
            stroke="#22c55e"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeOpacity="0.6"
          />
          <Path
            d="M52 24 Q24 14 4 26 M48 72 Q22 80 4 68"
            stroke="#16a34a"
            strokeWidth="2"
            strokeLinecap="round"
            strokeOpacity="0.54"
          />
          {/* Ink droplets trapped near container corners */}
          <Circle cx="18" cy="14" r="3" fill="#071810" stroke="#4ade80" strokeWidth="1" />
          <Circle cx="202" cy="82" r="2.8" fill="#071810" stroke="#22c55e" strokeWidth="1" />
          <Circle cx="198" cy="14" r="2.2" fill="#4ade80" fillOpacity="0.75" />

          {/* Sharp glowing emerald trickster eyes */}
          <Path d="M114 34 L132 39 L119 45 Z" fill="#4ade80" />
          <Path d="M162 34 L144 39 L157 45 Z" fill="#4ade80" />
          <Circle cx="123" cy="40" r="1.6" fill="#040806" />
          <Circle cx="153" cy="40" r="1.6" fill="#040806" />

          {/* Wicked wide crescent grin */}
          <Path
            d="M112 52 C125 68 151 68 164 52 C154 61 122 61 112 52 Z"
            fill="#22c55e"
          />
          <Path
            d="M122 57 L122 61 M132 60 L132 64 M144 60 L144 64 M154 57 L154 61"
            stroke="#040806"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </Svg>
      </Animated.View>

      {/* Border impact glow pulses where mist hits the frame */}
      <Animated.View style={[StyleSheet.absoluteFill, strainStyle]}>
        <Svg width="100%" height="100%" viewBox="0 0 220 96" preserveAspectRatio="none">
          <Path
            d="M2 16 V80 M218 16 V80 M44 2 H176 M44 94 H176"
            stroke="#4ade80"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeOpacity="0.55"
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

/**
 * Valor Chill Card Art: Warm sunlit golden-cream & sage spirit aura floating
 * peacefully inside the card background.
 */
export function ValorChillCardArt({ active = false }: { active?: boolean }) {
  const reducedMotion = useReducedMotion();
  const drift = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) return;
    drift.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 2800, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 2800, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
  }, [drift, reducedMotion]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -drift.value * 2.5 },
      { scale: 1 + drift.value * 0.025 },
    ],
  }));

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 220 96" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="valorCardBg" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#fffdf6" />
            <Stop offset="58%" stopColor="#faf1d6" />
            <Stop offset="100%" stopColor="#e8f1e6" />
          </LinearGradient>
        </Defs>
        <Path d="M0 0 H220 V96 H0 Z" fill="url(#valorCardBg)" />
      </Svg>

      <Animated.View style={[StyleSheet.absoluteFill, animStyle]}>
        <Svg width="100%" height="100%" viewBox="0 0 220 96" preserveAspectRatio="xMidYMid slice">
          <Defs>
            <RadialGradient id="valorSoftHalo" cx="72%" cy="50%" r="44%">
              <Stop offset="0%" stopColor="#fff9e3" stopOpacity="1" />
              <Stop offset="58%" stopColor="#f4dc92" stopOpacity={active ? '0.88' : '0.72'} />
              <Stop offset="100%" stopColor="#6bbd8c" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx="152" cy="48" r="46" fill="url(#valorSoftHalo)" />
          <Path
            d="M120 55 C113 43 118 24 133 19 C144 15 159 16 170 22 C184 29 187 46 180 59 C175 69 165 77 152 79 C138 80 125 72 120 55 Z"
            fill="#fffdf4"
            fillOpacity="0.92"
            stroke="#2d5d44"
            strokeWidth="1.8"
            strokeOpacity="0.45"
          />
          <Path
            d="M126 28 C119 20 125 11 135 12"
            stroke="#d5a342"
            strokeWidth="2"
            strokeLinecap="round"
            strokeOpacity="0.78"
          />
          <Path
            d="M174 28 C182 21 178 12 168 14"
            stroke="#52a475"
            strokeWidth="2"
            strokeLinecap="round"
            strokeOpacity="0.78"
          />
          {/* Chill smiling eyes */}
          <Path
            d="M132 45 C135.5 39 142.5 39 146 45"
            stroke="#1b3a29"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <Path
            d="M156 45 C159.5 39 166.5 39 170 45"
            stroke="#1b3a29"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <Ellipse cx="131" cy="52" rx="4.5" ry="2.2" fill="#e8b85a" fillOpacity="0.45" />
          <Ellipse cx="171" cy="52" rx="4.5" ry="2.2" fill="#e8b85a" fillOpacity="0.45" />
          <Path
            d="M139 54 C144.5 62 157.5 62 163 54"
            stroke="#1b3a29"
            strokeWidth="2.9"
            strokeLinecap="round"
          />
          <Circle cx="114" cy="34" r="2.2" fill="#e8c362" />
          <Circle cx="192" cy="40" r="2" fill="#52a475" />
        </Svg>
      </Animated.View>
    </View>
  );
}

/**
 * Dynamic 2D Vinyl Record Turntable glyph for Desk Audio & BGM Settings.
 * Spins smoothly, switches center-label color by active record, and pivots the tonearm onto the groove.
 */
export function VinylRecordGlyph({
  size = 56,
  playing = false,
  track = 'study_desk',
}: {
  size?: number;
  playing?: boolean;
  track?: 'study_desk' | 'chalkboard_groove' | 'clock_sprint';
}) {
  const reducedMotion = useReducedMotion();
  const spin = useSharedValue(0);
  const arm = useSharedValue(playing ? 1 : 0);

  useEffect(() => {
    arm.value = withTiming(playing ? 1 : 0, {
      duration: reducedMotion ? 0 : 280,
      easing: Easing.out(Easing.cubic),
    });
    if (!playing || reducedMotion) {
      spin.value = 0;
      return;
    }
    const speedMs = track === 'clock_sprint' ? 3800 : track === 'chalkboard_groove' ? 5200 : 6800;
    spin.value = withRepeat(
      withTiming(360, { duration: speedMs, easing: Easing.linear }),
      -1,
      false,
    );
  }, [arm, playing, reducedMotion, spin, track]);

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value}deg` }],
  }));

  const armStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${-22 + arm.value * 24}deg` }],
  }));

  const labelColor = !playing
    ? '#4a3d31'
    : track === 'clock_sprint'
      ? '#c98a1a'
      : track === 'chalkboard_groove'
        ? '#245c3c'
        : '#8f221b';

  return (
    <View style={{ width: size + 10, height: size, justifyContent: 'center' }}>
      <Animated.View style={[{ width: size, height: size }, spinStyle]}>
        <Svg width={size} height={size} viewBox="0 0 72 72" fill="none">
          <Circle cx="36" cy="36" r="34" fill="#13100d" stroke="#c99a3b" strokeWidth="1.8" />
          <Circle cx="36" cy="36" r="27" stroke="#2d261f" strokeWidth="1.3" />
          <Circle cx="36" cy="36" r="21" stroke="#2d261f" strokeWidth="1.3" />
          <Circle cx="36" cy="36" r="15" stroke="#2d261f" strokeWidth="1.3" />
          <Path
            d="M15 24 A24 24 0 0 1 28 13"
            stroke="#ffffff"
            strokeOpacity="0.18"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <Circle cx="36" cy="36" r="11.5" fill={labelColor} />
          <Circle cx="36" cy="36" r="3.2" fill="#f7f1e3" />
        </Svg>
      </Animated.View>
      {/* Dynamic pivoting brass tonearm */}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            right: 0,
            top: 4,
            width: 18,
            height: 36,
          },
          armStyle,
        ]}
      >
        <Svg width={18} height={36} viewBox="0 0 18 36" fill="none">
          <Circle cx="12" cy="6" r="4" fill="#c99a3b" stroke="#181410" strokeWidth="1.4" />
          <Path d="M12 10 L7 29 L4 32" stroke="#e8c362" strokeWidth="2.2" strokeLinecap="round" />
        </Svg>
      </Animated.View>
    </View>
  );
}

/**
 * Full-bleed 2D background atmosphere SVG integrated into the Solo/Spar playing desk surface.
 * - Loki: Dark obsidian & glowing emerald mist currents.
 * - Valor: Warm sunlit cream & golden-sage luminous arcs.
 */
function DeskMistBackdrop({ isLoki, siphonActive }: { isLoki: boolean; siphonActive: boolean }) {
  const reducedMotion = useReducedMotion();
  const surge = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) return;
    surge.value = withRepeat(
      withSequence(
        withTiming(1, { duration: isLoki ? (siphonActive ? 1100 : 1900) : 2900, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: isLoki ? (siphonActive ? 1100 : 1900) : 2900, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
  }, [isLoki, reducedMotion, siphonActive, surge]);

  const inkSurgeStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: isLoki ? (surge.value - 0.5) * 10 : 0 },
      { scaleX: isLoki ? 1 + surge.value * 0.03 : 1 },
    ],
  }));

  if (isLoki) {
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%" viewBox="0 0 360 150" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="lokiDeskBg" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor="#040906" />
              <Stop offset="55%" stopColor="#081a11" />
              <Stop offset="100%" stopColor="#05110b" />
            </LinearGradient>
            <RadialGradient id="lokiDeskGlow" cx="85%" cy="35%" r="58%">
              <Stop offset="0%" stopColor={siphonActive ? '#4ade80' : '#22c55e'} stopOpacity={siphonActive ? '0.36' : '0.22'} />
              <Stop offset="100%" stopColor="#22c55e" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Path d="M0 0 H360 V150 H0 Z" fill="url(#lokiDeskBg)" />
          <Circle cx="305" cy="52" r="120" fill="url(#lokiDeskGlow)" />
        </Svg>
        {/* Symbiote ink tendrils straining against the desk container walls */}
        <Animated.View style={[StyleSheet.absoluteFill, inkSurgeStyle]}>
          <Svg width="100%" height="100%" viewBox="0 0 360 150" preserveAspectRatio="none">
            <Path
              d="M-6 118 C62 82 135 138 215 98 C278 68 324 108 366 80 L366 152 L-6 152 Z"
              fill="#0a2417"
              fillOpacity="0.82"
            />
            <Path
              d="M-6 132 C85 98 168 148 252 112 C308 90 342 120 366 104 L366 152 L-6 152 Z"
              fill="#22c55e"
              fillOpacity={siphonActive ? '0.24' : '0.14'}
            />
            <Path
              d="M14 28 C74 6 124 44 182 18 C236 -2 292 38 352 12"
              stroke="#4ade80"
              strokeOpacity="0.28"
              strokeWidth="2.4"
              fill="none"
            />
            <Path
              d="M4 18 V132 M356 18 V132"
              stroke="#4ade80"
              strokeOpacity={siphonActive ? '0.52' : '0.28'}
              strokeWidth="3"
              strokeLinecap="round"
            />
          </Svg>
        </Animated.View>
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

/** Ink-drip lower edge for Loki's stage: the symbiote ink hangs over the board below. */
const LOKI_DRIP_PATH =
  'M0 0 H360 V3 C350 3 348 12 338 12 C328 12 328 3 308 3 C290 3 288 8 278 8 C268 8 266 3 242 3 C222 3 220 14 208 14 C196 14 194 3 170 3 C152 3 150 9 140 9 C130 9 128 3 102 3 C86 3 84 12 72 12 C60 12 58 3 38 3 C22 3 20 7 10 7 C5 7 2 4 0 4 Z';

/** Gentle scalloped paper edge for Valor's sunlit stage. */
const VALOR_SCALLOP_PATH = (() => {
  const step = 15;
  let d = 'M0 0 H360 V3';
  for (let x = 360; x > 0; x -= step) {
    d += ` Q${x - step / 2} 11 ${x - step} 3`;
  }
  return `${d} Z`;
})();

/** Three drifting chalk-dust motes over Valor's desk (decorative, reduced-motion safe). */
function ValorMotes() {
  const reducedMotion = useReducedMotion();
  const t = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) return;
    t.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 3600, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 3600, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
  }, [reducedMotion, t]);

  const a = useAnimatedStyle(() => ({
    transform: [{ translateY: -t.value * 9 }, { translateX: t.value * 4 }],
    opacity: 0.35 + t.value * 0.4,
  }));
  const b = useAnimatedStyle(() => ({
    transform: [{ translateY: -(1 - t.value) * 11 }, { translateX: -t.value * 5 }],
    opacity: 0.7 - t.value * 0.4,
  }));

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View style={[styles.mote, { left: '46%', top: '58%' }, a]} />
      <Animated.View style={[styles.mote, styles.moteGreen, { left: '62%', top: '36%' }, b]} />
      <Animated.View style={[styles.mote, { left: '30%', top: '74%', width: 4, height: 4 }, b]} />
    </View>
  );
}

/**
 * Integrated solo-deck stage: the bot's side of the desk is one illustrated surface.
 * No badges, no bubbles. Loki is ink creeping across the desk edge and dripping over the
 * board; Valor is a sunlit paper stage with drifting chalk dust. Speech is written
 * directly into the art and glides in on change.
 */
function IntegratedBotStage({
  isLoki,
  displayName,
  statusText,
  speechText,
  siphonActive,
  isThinking,
  compact,
  topClearance,
  ultraCompact = false,
}: {
  isLoki: boolean;
  displayName: string;
  statusText: string;
  speechText?: string | null;
  siphonActive: boolean;
  isThinking: boolean;
  compact: boolean;
  topClearance: number;
  ultraCompact?: boolean;
}) {
  const avatar = ultraCompact ? 34 : compact ? 78 : 92;
  const ribbonLine = speechText || (siphonActive ? 'Siphoning your clock' : statusText);
  return (
    <View style={styles.stageOuter}>
      <View
        style={[
          styles.stageClip,
          isLoki ? styles.stageClipLoki : styles.stageClipValor,
          { paddingTop: ultraCompact ? Math.max(38, topClearance - 4) : topClearance },
          ultraCompact && { paddingBottom: 6 },
        ]}
      >
        <DeskMistBackdrop isLoki={isLoki} siphonActive={siphonActive} />
        {!isLoki && !ultraCompact && <ValorMotes />}

        {ultraCompact ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 }}>
            <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text
                style={[
                  styles.stageName,
                  { fontSize: 14.5 },
                  isLoki ? styles.stageNameLoki : styles.stageNameValor,
                ]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.08}
              >
                {displayName}
              </Text>
              <Text
                style={[
                  styles.stageSpeech,
                  { flex: 1, marginTop: 0, fontSize: 11.5 },
                  isLoki ? styles.stageSpeechLoki : styles.stageSpeechValor,
                ]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.08}
              >
                · {ribbonLine}
              </Text>
            </View>
            <View pointerEvents="none" style={{ flexShrink: 0 }}>
              {isLoki ? (
                <LokiAvatarSvg size={avatar} active={isThinking} siphonActive={siphonActive} />
              ) : (
                <ValorAvatarSvg size={avatar} active={isThinking} />
              )}
            </View>
          </View>
        ) : (
          <>
            {/* Avatar well: bleeds into the right edge instead of sitting in a box */}
            <View style={styles.avatarBleed} pointerEvents="none">
              {isLoki ? (
                <LokiAvatarSvg size={avatar} active={isThinking} siphonActive={siphonActive} />
              ) : (
                <ValorAvatarSvg size={avatar} active={isThinking} />
              )}
            </View>

            <View style={[styles.stageText, { paddingRight: avatar - 6 }]}>
              <Text
                style={[styles.stageName, isLoki ? styles.stageNameLoki : styles.stageNameValor]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.1}
              >
                {displayName}
              </Text>
              <View style={styles.stageStatusRow}>
                {isLoki && siphonActive && <ClockSiphonGlyph size={11} color="#d9f99d" />}
                <Text
                  style={[styles.stageStatus, isLoki ? styles.stageStatusLoki : styles.stageStatusValor]}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.08}
                >
                  {siphonActive ? 'Siphoning your clock' : statusText}
                </Text>
              </View>
              {Boolean(speechText) && (
                <Animated.Text
                  key={speechText}
                  entering={FadeInDown.duration(220).easing(Easing.out(Easing.cubic))}
                  style={[styles.stageSpeech, isLoki ? styles.stageSpeechLoki : styles.stageSpeechValor]}
                  numberOfLines={compact ? 2 : 3}
                  maxFontSizeMultiplier={1.1}
                >
                  {speechText}
                </Animated.Text>
              )}
            </View>
          </>
        )}
      </View>

      {/* Hand-cut lower edge that hangs over the board (outside the clipped stage) */}
      <View pointerEvents="none" style={styles.edgeWrap}>
        <Svg width="100%" height={16} viewBox="0 0 360 16" preserveAspectRatio="none">
          <Path
            d={isLoki ? LOKI_DRIP_PATH : VALOR_SCALLOP_PATH}
            fill={isLoki ? '#05110b' : '#faf6e8'}
            stroke={isLoki ? '#22c55e' : '#b58a3c'}
            strokeOpacity={isLoki ? (siphonActive ? 0.9 : 0.5) : 0.55}
            strokeWidth={1.4}
          />
        </Svg>
      </View>
    </View>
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
  ultraCompact = false,
}: BotDeskSidePanelProps) {
  const isLoki = bot === 'loki';
  const displayName = name ?? (isLoki ? 'Loki' : 'Valor');
  const displayTitle = title ?? (isLoki ? 'Mist Trickster' : 'Desk Spirit');
  const avatarSize = landscapeStrip ? 32 : integrated ? 44 : compact ? 46 : 56;

  if (integrated && !landscapeStrip) {
    return (
      <IntegratedBotStage
        isLoki={isLoki}
        displayName={displayName}
        statusText={
          isThinking
            ? isLoki
              ? 'Whispering a sharp draw...'
              : 'Weighing a rare word...'
            : displayTitle
        }
        speechText={speechText}
        siphonActive={siphonActive}
        isThinking={isThinking}
        compact={compact}
        topClearance={topClearance}
        ultraCompact={ultraCompact}
      />
    );
  }

  if (landscapeStrip) {
    return (
      <View
        style={[
          styles.landscapeStrip,
          isLoki ? styles.landscapeStripLoki : styles.landscapeStripValor,
          isLoki && siphonActive && styles.landscapeStripSiphon,
        ]}
      >
        <DeskMistBackdrop isLoki={isLoki} siphonActive={siphonActive} />
        <View style={{ flex: 1, minWidth: 0, paddingRight: 40 }}>
          <View style={styles.nameBadgeRow}>
            <Text
              style={[
                styles.landscapeName,
                isLoki ? styles.stageNameLoki : styles.stageNameValor,
              ]}
              numberOfLines={1}
            >
              {displayName}
            </Text>
            {isLoki && siphonActive && <ClockSiphonGlyph size={10} color="#d9f99d" />}
            {typeof score === 'number' && (
              <Text style={[styles.statPill, isLoki ? styles.statPillLoki : styles.statPillValor]}>
                {score}p
              </Text>
            )}
          </View>
          {Boolean(speechText) && (
            <Animated.Text
              key={speechText}
              entering={FadeInDown.duration(190).easing(Easing.out(Easing.cubic))}
              style={[
                styles.landscapeSpeech,
                isLoki ? styles.stageSpeechLoki : styles.stageSpeechValor,
              ]}
              numberOfLines={2}
            >
              {speechText}
            </Animated.Text>
          )}
        </View>
        <View pointerEvents="none" style={styles.landscapeAvatarBleed}>
          {isLoki ? (
            <LokiAvatarSvg size={44} active={isThinking} siphonActive={siphonActive} />
          ) : (
            <ValorAvatarSvg size={44} active={isThinking} />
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
  stageOuter: {
    position: 'relative',
    zIndex: 12,
  },
  stageClip: {
    overflow: 'hidden',
    paddingHorizontal: 14,
    paddingBottom: 14,
    minHeight: 120,
    justifyContent: 'flex-end',
    position: 'relative',
  },
  stageClipLoki: { backgroundColor: '#05110b' },
  stageClipValor: { backgroundColor: '#faf6e8' },
  avatarBleed: {
    position: 'absolute',
    right: -8,
    bottom: -6,
  },
  stageText: {
    gap: 2,
  },
  stageName: {
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: -0.6,
    lineHeight: 28,
  },
  stageNameLoki: {
    color: '#ecfdf5',
    textShadowColor: 'rgba(34, 197, 94, 0.55)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  stageNameValor: { color: '#1b3a29' },
  stageStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  stageStatus: {
    fontSize: 11.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  stageStatusLoki: { color: '#86efac' },
  stageStatusValor: { color: '#5a6f60' },
  stageSpeech: {
    marginTop: 5,
    fontSize: 13.5,
    lineHeight: 18,
    fontWeight: '700',
  },
  stageSpeechLoki: {
    color: '#bbf7d0',
    fontStyle: 'italic',
    textShadowColor: 'rgba(34, 197, 94, 0.5)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  stageSpeechValor: { color: '#2b3f31' },
  edgeWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: -13,
    height: 16,
  },
  mote: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#e8c362',
  },
  moteGreen: { backgroundColor: '#6bbd8c' },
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
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 15,
    borderWidth: 1.5,
    minWidth: 196,
    maxWidth: 276,
    overflow: 'hidden',
    position: 'relative',
  },
  landscapeAvatarBleed: {
    position: 'absolute',
    right: -4,
    bottom: -4,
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
