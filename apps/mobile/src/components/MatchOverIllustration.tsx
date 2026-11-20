import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { COLORS } from '../theme';

export type MatchOverVariant =
  | 'double_crown'
  | 'rarity_win'
  | 'survivor_win'
  | 'bell_rang';

interface MatchOverIllustrationProps {
  variant: MatchOverVariant;
  stampLabel?: string;
  ribbonText?: string;
  accentColor?: string;
  compact?: boolean;
}

const VARIANT_DEFAULTS: Record<
  MatchOverVariant,
  { stamp: string; ribbon: string; glow: string; stampBg: string }
> = {
  double_crown: {
    stamp: 'DOUBLE CROWN',
    ribbon: 'TABLE SWEEP',
    glow: '#f3cb62',
    stampBg: '#c53a27',
  },
  rarity_win: {
    stamp: 'RARITY CROWN',
    ribbon: 'MASTER OF RARITY',
    glow: '#f0be52',
    stampBg: '#7a3fa6',
  },
  survivor_win: {
    stamp: 'LAST CLOVER',
    ribbon: 'STILL STANDING',
    glow: '#5cd184',
    stampBg: '#277a45',
  },
  bell_rang: {
    stamp: 'BELL RANG',
    ribbon: 'CLASS DISMISSED',
    glow: '#e4a653',
    stampBg: '#c53a27',
  },
};

/**
 * Bespoke classroom tabletop SVG illustration for Match Over screens.
 * Combines deep chalkboard slate, drafted compass rings, brass school bell,
 * botanical 4-leaf clover laurels, fountain pen nibs, and an animated wax seal.
 */
export function MatchOverIllustration({
  variant,
  stampLabel,
  ribbonText,
  accentColor,
  compact = false,
}: MatchOverIllustrationProps) {
  const reducedMotion = useReducedMotion();
  const meta = VARIANT_DEFAULTS[variant];
  const finalStamp = stampLabel ?? meta.stamp;
  const finalRibbon = ribbonText ?? meta.ribbon;
  const sealColor = accentColor ?? meta.stampBg;

  const emblemScale = useSharedValue(reducedMotion ? 1 : 0.9);
  const emblemTilt = useSharedValue(0);
  const stampScale = useSharedValue(reducedMotion ? 1 : 1.32);
  const stampOpacity = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) return;
    emblemScale.value = withSpring(1, { duration: 420, dampingRatio: 0.78 });
    emblemTilt.value = withSequence(
      withTiming(-6, { duration: 120, easing: Easing.out(Easing.quad) }),
      withTiming(5, { duration: 150, easing: Easing.inOut(Easing.quad) }),
      withTiming(-2.5, { duration: 130, easing: Easing.inOut(Easing.quad) }),
      withSpring(0, { duration: 240, dampingRatio: 0.8 }),
    );
    stampOpacity.value = withDelay(180, withTiming(1, { duration: 140 }));
    stampScale.value = withDelay(
      180,
      withSpring(1, { duration: 320, dampingRatio: 0.72 }),
    );
  }, [variant, reducedMotion, emblemScale, emblemTilt, stampScale, stampOpacity]);

  const emblemAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: emblemScale.value }, { rotate: `${emblemTilt.value}deg` }],
  }));

  const stampAnimStyle = useAnimatedStyle(() => ({
    opacity: stampOpacity.value,
    transform: [{ rotate: '-9deg' }, { scale: stampScale.value }],
  }));

  const height = compact ? 120 : 138;

  return (
    <View style={[styles.frame, { height }]}>
      {/* Background Chalkboard Slate + Drafted Compass Geometry + Desk Props */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%" viewBox="0 0 360 158" preserveAspectRatio="xMidYMid slice">
          <Defs>
            <LinearGradient id="chalkSky" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor="#1b372e" />
              <Stop offset="52%" stopColor="#274b3e" />
              <Stop offset="100%" stopColor="#182e26" />
            </LinearGradient>
            <RadialGradient id="centerGlow" cx="50%" cy="48%" r="48%">
              <Stop offset="0%" stopColor={meta.glow} stopOpacity="0.34" />
              <Stop offset="62%" stopColor={meta.glow} stopOpacity="0.08" />
              <Stop offset="100%" stopColor={meta.glow} stopOpacity="0" />
            </RadialGradient>
          </Defs>

          <Rect width="360" height="158" fill="url(#chalkSky)" />
          <Rect width="360" height="158" fill="url(#centerGlow)" />

          {/* Subtle drafted compass rings & notebook hairlines */}
          <Circle cx="180" cy="74" r="58" fill="none" stroke="#f4e6b4" strokeOpacity="0.16" strokeWidth="1.2" strokeDasharray="4 5" />
          <Circle cx="180" cy="74" r="82" fill="none" stroke="#f4e6b4" strokeOpacity="0.09" strokeWidth="1" />
          <Line x1="18" y1="126" x2="342" y2="126" stroke="#f4e6b4" strokeOpacity="0.18" strokeWidth="1.2" />

          {/* Radiant golden chalk rays */}
          <G stroke={meta.glow} strokeOpacity="0.28" strokeLinecap="round" strokeWidth="1.6">
            <Line x1="180" y1="12" x2="180" y2="23" />
            <Line x1="126" y1="26" x2="134" y2="35" />
            <Line x1="234" y1="26" x2="226" y2="35" />
            <Line x1="96" y1="68" x2="108" y2="70" />
            <Line x1="264" y1="68" x2="252" y2="70" />
          </G>

          {/* Left Desk Prop: Wooden Pencil & Pressed Botanical Leaf */}
          <G opacity="0.85" transform="translate(22, 74) rotate(-24)">
            <Rect x="0" y="0" width="52" height="9" rx="2" fill="#e5b84b" stroke="#18221e" strokeWidth="1.4" />
            <Rect x="0" y="0" width="9" height="9" rx="2" fill="#d97b74" stroke="#18221e" strokeWidth="1.4" />
            <Rect x="9" y="0" width="5" height="9" fill="#d4d7dc" stroke="#18221e" strokeWidth="1.2" />
            <Polygon points="52,0 64,4.5 52,9" fill="#f3dfc1" stroke="#18221e" strokeWidth="1.4" strokeLinejoin="round" />
            <Polygon points="60,3 64,4.5 60,6" fill="#22303e" />
          </G>
          {/* Floating clover petal left */}
          <Path
            d="M42 38 C38 30 48 25 51 34 C58 30 62 40 53 43 C48 45 43 43 42 38 Z"
            fill="#48b36d"
            fillOpacity="0.85"
            stroke="#162920"
            strokeWidth="1.3"
          />

          {/* Right Desk Prop: Classic Inkwell & Crossed Chalk Spark */}
          <G opacity="0.88" transform="translate(284, 72)">
            <Rect x="10" y="18" width="28" height="24" rx="5" fill="#22303e" stroke="#f4e6b4" strokeWidth="1.4" />
            <Rect x="15" y="12" width="18" height="7" rx="2" fill="#c99738" stroke="#18221e" strokeWidth="1.3" />
            <Ellipse cx="24" cy="28" rx="9" ry="4" fill="#c53a27" fillOpacity="0.65" />
            {/* Fountain pen nib resting out of inkwell */}
            <Path d="M26 14 L44 -8 L48 -4 L30 16 Z" fill="#f4e6b4" stroke="#18221e" strokeWidth="1.3" />
          </G>
          {/* Chalk stars */}
          <Polygon points="76,30 78,35 83,37 78,39 76,44 74,39 69,37 74,35" fill="#f4e6b4" fillOpacity="0.7" />
          <Polygon points="286,34 288,38 292,40 288,42 286,46 284,42 280,40 284,38" fill="#f4e6b4" fillOpacity="0.7" />
          <Circle cx="94" cy="108" r="2.2" fill="#f4e6b4" fillOpacity="0.45" />
          <Circle cx="268" cy="106" r="2.2" fill="#f4e6b4" fillOpacity="0.45" />
        </Svg>
      </View>

      {/* Centerpiece Animated Emblem */}
      <Animated.View style={[styles.emblemWrap, emblemAnimStyle]}>
        <Svg width={156} height={104} viewBox="0 0 172 116">
          {/* Outer Medallion Backing Ring */}
          <Circle cx="86" cy="58" r="44" fill="#f8f1e2" stroke={COLORS.brass} strokeWidth="4.5" />
          <Circle cx="86" cy="58" r="37" fill="none" stroke={COLORS.brassDark} strokeWidth="1.3" strokeDasharray="3 3" />

          {/* Botanical Clover Wreath flanking both sides for Victory variants */}
          {(variant === 'double_crown' || variant === 'survivor_win') && (
            <G>
              {/* Left emerald laurel */}
              <Path d="M40 82 C26 66 26 42 42 28" fill="none" stroke="#3ea863" strokeWidth="2.8" strokeLinecap="round" />
              <Ellipse cx="27" cy="64" rx="7" ry="4" transform="rotate(-35 27 64)" fill="#49bd72" stroke="#1b3a29" strokeWidth="1.2" />
              <Ellipse cx="26" cy="48" rx="7" ry="4" transform="rotate(-12 26 48)" fill="#49bd72" stroke="#1b3a29" strokeWidth="1.2" />
              <Ellipse cx="34" cy="34" rx="6.5" ry="3.8" transform="rotate(24 34 34)" fill="#49bd72" stroke="#1b3a29" strokeWidth="1.2" />
              {/* Right emerald laurel */}
              <Path d="M132 82 C146 66 146 42 130 28" fill="none" stroke="#3ea863" strokeWidth="2.8" strokeLinecap="round" />
              <Ellipse cx="145" cy="64" rx="7" ry="4" transform="rotate(35 145 64)" fill="#49bd72" stroke="#1b3a29" strokeWidth="1.2" />
              <Ellipse cx="146" cy="48" rx="7" ry="4" transform="rotate(12 146 48)" fill="#49bd72" stroke="#1b3a29" strokeWidth="1.2" />
              <Ellipse cx="138" cy="34" rx="6.5" ry="3.8" transform="rotate(-24 138 34)" fill="#49bd72" stroke="#1b3a29" strokeWidth="1.2" />
            </G>
          )}

          {/* VARIANT 1: Double Crown Sweep (Crown + Brass Bell + 4-Leaf Emblem) */}
          {variant === 'double_crown' && (
            <G>
              {/* Sculpted Gold Crown */}
              <Path
                d="M58 46 L63 26 L75 37 L86 21 L97 37 L109 26 L114 46 Z"
                fill="#f0c14b"
                stroke={COLORS.ink}
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              <Rect x="58" y="45" width="56" height="8" rx="3" fill="#c99738" stroke={COLORS.ink} strokeWidth="2.2" />
              <Circle cx="86" cy="21" r="3.2" fill="#c53a27" stroke={COLORS.ink} strokeWidth="1.4" />
              <Circle cx="63" cy="26" r="2.6" fill="#49bd72" stroke={COLORS.ink} strokeWidth="1.3" />
              <Circle cx="109" cy="26" r="2.6" fill="#49bd72" stroke={COLORS.ink} strokeWidth="1.3" />
              {/* Centered 4-Leaf Clover Seal below Crown */}
              <G transform="translate(86, 74)">
                <Circle cx="-7" cy="-6" r="7.2" fill="#3a9e5c" stroke={COLORS.ink} strokeWidth="1.8" />
                <Circle cx="7" cy="-6" r="7.2" fill="#3a9e5c" stroke={COLORS.ink} strokeWidth="1.8" />
                <Circle cx="-7" cy="6" r="7.2" fill="#2d7a47" stroke={COLORS.ink} strokeWidth="1.8" />
                <Circle cx="7" cy="6" r="7.2" fill="#2d7a47" stroke={COLORS.ink} strokeWidth="1.8" />
                <Circle cx="0" cy="0" r="3.4" fill="#f4e6b4" stroke={COLORS.ink} strokeWidth="1.3" />
              </G>
            </G>
          )}

          {/* VARIANT 2: Rarity Crown Win (Gold Crown + Fountain Nib + Sparkle) */}
          {variant === 'rarity_win' && (
            <G>
              <Path
                d="M56 58 L62 34 L75 46 L86 27 L97 46 L110 34 L116 58 Z"
                fill="#f0c14b"
                stroke={COLORS.ink}
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              <Rect x="56" y="57" width="60" height="9" rx="3" fill="#c99738" stroke={COLORS.ink} strokeWidth="2.2" />
              <Circle cx="86" cy="27" r="3.6" fill="#7a3fa6" stroke={COLORS.ink} strokeWidth="1.5" />
              <Circle cx="62" cy="34" r="2.8" fill="#c53a27" stroke={COLORS.ink} strokeWidth="1.3" />
              <Circle cx="110" cy="34" r="2.8" fill="#c53a27" stroke={COLORS.ink} strokeWidth="1.3" />
              {/* Nib emblem below */}
              <Polygon points="86,88 78,73 86,69 94,73" fill="#22303e" stroke={COLORS.ink} strokeWidth="1.6" />
              <Line x1="86" y1="88" x2="86" y2="77" stroke="#f8f1e2" strokeWidth="1.4" />
              <Circle cx="86" cy="76" r="1.8" fill="#f0c14b" />
            </G>
          )}

          {/* VARIANT 3: Last Clover Standing (Blooming 4-Leaf Clover in Brass Ring) */}
          {variant === 'survivor_win' && (
            <G transform="translate(86, 56)">
              <Path d="M0 16 C0 26 5 32 11 35" fill="none" stroke="#225e37" strokeWidth="3.5" strokeLinecap="round" />
              <Path d="M0 0 C-18 -20 -26 2 -4 4 Z" fill="#46b86e" stroke={COLORS.ink} strokeWidth="2" />
              <Path d="M0 0 C18 -20 26 2 4 4 Z" fill="#3a9e5c" stroke={COLORS.ink} strokeWidth="2" />
              <Path d="M0 0 C-22 18 -2 28 -3 4 Z" fill="#2f854d" stroke={COLORS.ink} strokeWidth="2" />
              <Path d="M0 0 C22 18 2 28 3 4 Z" fill="#3a9e5c" stroke={COLORS.ink} strokeWidth="2" />
              <Circle cx="0" cy="0" r="4.5" fill="#f4e6b4" stroke={COLORS.ink} strokeWidth="1.6" />
            </G>
          )}

          {/* VARIANT 4: Bell Rang (Antique Brass Classroom Handbell mid-ring!) */}
          {variant === 'bell_rang' && (
            <G transform="translate(86, 58) rotate(-14)">
              {/* Acoustic ring arcs */}
              <Path d="M-36 -8 C-42 0 -42 12 -36 20" fill="none" stroke={COLORS.brassDark} strokeWidth="2.4" strokeLinecap="round" />
              <Path d="M36 -8 C42 0 42 12 36 20" fill="none" stroke={COLORS.brassDark} strokeWidth="2.4" strokeLinecap="round" />
              {/* Mahogany handle */}
              <Rect x="-5" y="-36" width="10" height="19" rx="4.5" fill="#6b3b22" stroke={COLORS.ink} strokeWidth="2.1" />
              <Rect x="-7" y="-20" width="14" height="5" rx="2" fill="#c99738" stroke={COLORS.ink} strokeWidth="1.8" />
              {/* Brass bell dome */}
              <Path
                d="M-16 -15 C-19 2 -25 14 -30 22 L30 22 C25 14 19 2 16 -15 Z"
                fill="#ebb84b"
                stroke={COLORS.ink}
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              {/* Specular brass highlight */}
              <Path d="M-10 -9 C-12 2 -16 11 -19 17" fill="none" stroke="#fff6d6" strokeWidth="3" strokeLinecap="round" opacity="0.85" />
              {/* Bell rim + clapper */}
              <Ellipse cx="0" cy="22" rx="30" ry="6" fill="#c99738" stroke={COLORS.ink} strokeWidth="2.2" />
              <Circle cx="6" cy="26" r="5" fill="#22303e" stroke={COLORS.ink} strokeWidth="1.6" />
            </G>
          )}
        </Svg>
      </Animated.View>

      {/* Tilted Wax Seal Stamp */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.waxSeal,
          { backgroundColor: sealColor },
          stampAnimStyle,
        ]}
      >
        <Text style={styles.waxSealText}>{finalStamp}</Text>
      </Animated.View>

      {/* Bottom Hand-Lettered Crest Ribbon */}
      <View style={styles.ribbon}>
        <Text style={styles.ribbonText}>{finalRibbon}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    borderRadius: 18,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    backgroundColor: COLORS.chalkBg,
  },
  emblemWrap: {
    marginTop: -12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waxSeal: {
    position: 'absolute',
    top: 10,
    right: 10,
    borderWidth: 2,
    borderColor: '#fff6e0',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    shadowColor: '#120b05',
    shadowOpacity: 0.3,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  waxSealText: {
    color: '#fffdf7',
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  ribbon: {
    position: 'absolute',
    bottom: 8,
    backgroundColor: '#f8f1e2',
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 99,
    paddingHorizontal: 14,
    paddingVertical: 3.5,
  },
  ribbonText: {
    color: COLORS.ink,
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 1.1,
  },
});
