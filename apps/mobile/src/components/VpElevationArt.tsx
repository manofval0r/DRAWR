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
  G,
  Line,
  LinearGradient,
  Path,
  Polygon,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { VP_FLOOR, VP_RANKS, getOlaRankProgress } from '@deepcut/shared';
import { COLORS } from '../theme';

interface VpElevationArtProps {
  currentVp: number;
}

const PEAK_VP = VP_RANKS[VP_RANKS.length - 1]?.minVp ?? 2400;

// 6 ascending ridge coordinates across a 360x188 elevation canvas
const RIDGE_POINTS: ReadonlyArray<{ x: number; y: number }> = [
  { x: 28, y: 152 },  // Freshman (900)
  { x: 88, y: 132 },  // Front Row (1200)
  { x: 148, y: 108 }, // Honor Roll (1450)
  { x: 210, y: 84 },  // Dean's List (1750)
  { x: 272, y: 58 },  // Valedictorian (2050)
  { x: 332, y: 28 },  // Deskmaster (2400)
];

function interpolateElevation(vp: number): { x: number; y: number } {
  const clamped = Math.max(VP_FLOOR, Math.min(PEAK_VP, vp));
  for (let i = 0; i < VP_RANKS.length - 1; i++) {
    const a = VP_RANKS[i]!;
    const b = VP_RANKS[i + 1]!;
    if (clamped >= a.minVp && clamped <= b.minVp) {
      const t = (clamped - a.minVp) / Math.max(1, b.minVp - a.minVp);
      const pA = RIDGE_POINTS[i]!;
      const pB = RIDGE_POINTS[i + 1]!;
      return {
        x: pA.x + (pB.x - pA.x) * t,
        y: pA.y + (pB.y - pA.y) * t,
      };
    }
  }
  return RIDGE_POINTS[RIDGE_POINTS.length - 1]!;
}

/**
 * Illustrated 2D Elevation Ascent Art from Freshman (900 VP) up to Deskmaster (2400 VP).
 * Shows the full ridge, climbed emerald/gold fill, exact VP milestones, and live player beacon.
 */
export function VpElevationArt({ currentVp }: VpElevationArtProps) {
  const prog = getOlaRankProgress(currentVp);
  const marker = interpolateElevation(currentVp);
  const reducedMotion = useReducedMotion();
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) return;
    pulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
  }, [pulse, reducedMotion]);

  const beaconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + pulse.value * 0.28 }],
    opacity: 0.72 - pulse.value * 0.42,
  }));

  // Build full ridge polyline + climbed area polygon
  const fullLineD = RIDGE_POINTS.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join(' ');
  const fullAreaD = `${fullLineD} L356 176 L4 176 L4 158 Z`;

  const climbedPoints: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < VP_RANKS.length; i++) {
    if (currentVp >= VP_RANKS[i]!.minVp) {
      climbedPoints.push(RIDGE_POINTS[i]!);
    }
  }
  climbedPoints.push(marker);
  const climbedLineD = climbedPoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const climbedAreaD = `${climbedLineD} L${marker.x.toFixed(1)} 176 L4 176 L4 158 Z`;

  return (
    <View style={styles.wrap}>
      <View style={styles.canvasCard}>
        <Svg
          width="100%"
          viewBox="0 0 360 194"
          style={{ width: '100%', aspectRatio: 360 / 194, maxHeight: 240 }}
        >
          <Defs>
            <LinearGradient id="elevSky" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#162820" />
              <Stop offset="65%" stopColor="#1d352a" />
              <Stop offset="100%" stopColor="#264436" />
            </LinearGradient>
            <LinearGradient id="elevUnclimbed" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#355546" stopOpacity="0.65" />
              <Stop offset="100%" stopColor="#13221b" stopOpacity="0.95" />
            </LinearGradient>
            <LinearGradient id="elevClimbed" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#e8c362" stopOpacity="0.58" />
              <Stop offset="55%" stopColor="#3fa163" stopOpacity="0.46" />
              <Stop offset="100%" stopColor="#183826" stopOpacity="0.92" />
            </LinearGradient>
          </Defs>

          {/* Chalk-slate night sky backdrop */}
          <Path d="M0 0 H360 V188 H0 Z" fill="url(#elevSky)" />

          {/* Subtle altitude contour guide lines */}
          {[42, 78, 114, 150].map((y) => (
            <Line
              key={y}
              x1={8}
              y1={y}
              x2={352}
              y2={y}
              stroke="#f4e6b4"
              strokeOpacity={0.09}
              strokeDasharray="3 5"
              strokeWidth={1}
            />
          ))}

          {/* Summit star & crown pennant at Deskmaster peak (above label) */}
          <Polygon
            points="332,2 333.7,6.2 338.2,6.4 334.6,9.1 335.9,13.4 332,10.8 328.1,13.4 329.4,9.1 325.8,6.4 330.3,6.2"
            fill="#f6d57a"
          />

          {/* Full mountain silhouette + climbed progress fill */}
          <Path d={fullAreaD} fill="url(#elevUnclimbed)" />
          <Path d={climbedAreaD} fill="url(#elevClimbed)" />

          {/* Unclimbed ridge dashed line + climbed glowing gold ridge line */}
          <Path
            d={fullLineD}
            fill="none"
            stroke="#8cb09c"
            strokeOpacity={0.45}
            strokeWidth={2.2}
            strokeDasharray="4 4"
          />
          <Path
            d={climbedLineD}
            fill="none"
            stroke="#f5d87a"
            strokeWidth={3.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* 6 Rank Elevation Milestones */}
          {VP_RANKS.map((r, idx) => {
            const pt = RIDGE_POINTS[idx]!;
            const reached = currentVp >= r.minVp;
            const isApex = idx === VP_RANKS.length - 1;
            return (
              <G key={r.id}>
                <Line
                  x1={pt.x}
                  y1={pt.y + 6}
                  x2={pt.x}
                  y2={174}
                  stroke={reached ? '#f5d87a' : '#7a9e8b'}
                  strokeOpacity={reached ? 0.24 : 0.14}
                  strokeWidth={1}
                />
                <Circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isApex ? 6 : 4.8}
                  fill={reached ? r.accent : '#1f362b'}
                  stroke={reached ? '#fff8e1' : '#6c8f7d'}
                  strokeWidth={isApex ? 2 : 1.6}
                />
                <SvgText
                  x={pt.x}
                  y={pt.y - 10}
                  fill={reached ? '#fff8e1' : '#9eb8aa'}
                  fontSize={isApex ? 8.8 : 8}
                  fontWeight="800"
                  textAnchor="middle"
                >
                  {r.label}
                </SvgText>
                <SvgText
                  x={pt.x}
                  y={184}
                  fill={reached ? '#f5d87a' : '#7f9e8e'}
                  fontSize={8}
                  fontWeight="800"
                  textAnchor="middle"
                >
                  {r.minVp}
                </SvgText>
              </G>
            );
          })}

          {/* Player's Exact Altitude Node */}
          <Circle cx={marker.x} cy={marker.y} r={7.5} fill="#4ade80" fillOpacity={0.28} />
          <Circle cx={marker.x} cy={marker.y} r={4.6} fill="#4ade80" stroke="#081a11" strokeWidth={1.6} />
        </Svg>

        {/* Subtle animated pulse ring positioned over player's current elevation */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.pulseHalo,
            {
              left: `${(marker.x / 360) * 100}%`,
              top: `${(marker.y / 188) * 100}%`,
            },
            beaconStyle,
          ]}
        />
      </View>

      {/* Current Altitude Readout Strip */}
      <View style={styles.summaryStrip}>
        <View style={{ flex: 1 }}>
          <Text style={styles.summaryRank}>
            {prog.currentRank.label} · {prog.currentOla} VP
          </Text>
          <Text style={styles.summaryNext}>
            {prog.nextRank
              ? `${prog.pointsToNext} VP needed to reach ${prog.nextRank.label} (${prog.nextRank.minVp} VP)`
              : 'Summit Reached · Deskmaster Peak'}
          </Text>
        </View>
        <View style={styles.altitudeBadge}>
          <Text style={styles.altitudeBadgeText}>
            {Math.min(100, Math.round(((prog.currentOla - VP_FLOOR) / (PEAK_VP - VP_FLOOR)) * 100))}%
          </Text>
        </View>
      </View>

      {/* Compact 2-Column Milestone Legend (never truncates on wide Android fonts) */}
      <View style={styles.legendGrid}>
        {VP_RANKS.map((r) => {
          const reached = currentVp >= r.minVp;
          const isCurrent = prog.currentRank.id === r.id;
          return (
            <View
              key={r.id}
              style={[
                styles.legendChip,
                reached && styles.legendChipReached,
                isCurrent && styles.legendChipCurrent,
              ]}
            >
              <View style={[styles.legendDot, { backgroundColor: r.accent }]} />
              <Text
                style={[styles.legendName, reached && styles.legendNameReached]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.1}
              >
                {r.label}
              </Text>
              <Text style={styles.legendVp} maxFontSizeMultiplier={1.08}>
                {r.minVp} VP
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 10,
  },
  canvasCard: {
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: COLORS.brass,
    backgroundColor: '#162820',
    position: 'relative',
  },
  pulseHalo: {
    position: 'absolute',
    width: 18,
    height: 18,
    marginLeft: -9,
    marginTop: -9,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#86efac',
  },
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#fffdf8',
    borderWidth: 1.5,
    borderColor: '#d9cbb3',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  summaryRank: {
    fontSize: 15,
    fontWeight: '900',
    color: COLORS.ink,
    fontVariant: ['tabular-nums'],
  },
  summaryNext: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.inkSoft,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  altitudeBadge: {
    backgroundColor: COLORS.chalkBg,
    borderWidth: 1.4,
    borderColor: COLORS.brass,
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  altitudeBadgeText: {
    color: '#f5d87a',
    fontSize: 12,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  legendGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  legendChip: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#f5efe1',
    borderWidth: 1.2,
    borderColor: '#dacbb0',
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 6.5,
  },
  legendChipReached: {
    backgroundColor: '#fffdf8',
    borderColor: '#c7b493',
  },
  legendChipCurrent: {
    backgroundColor: '#edf7f0',
    borderColor: COLORS.clover,
    borderWidth: 1.8,
  },
  legendDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  legendName: {
    flex: 1,
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.inkSoft,
  },
  legendNameReached: {
    color: COLORS.ink,
  },
  legendVp: {
    fontSize: 9.5,
    fontWeight: '900',
    color: COLORS.inkSoft,
    fontVariant: ['tabular-nums'],
  },
});
