import React from 'react';
import { Image, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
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

export type BotRivalId = 'valor' | 'loki';

const BOT_PORTRAIT_SOURCES: Record<BotRivalId, ImageSourcePropType> = {
  valor: require('../../assets/bots/valor.jpg'),
  loki: require('../../assets/bots/loki.jpg'),
};

function BotSketchbookPortrait({
  bot,
  size,
  active = false,
  siphonActive = false,
}: {
  bot: BotRivalId;
  size: number;
  active?: boolean;
  siphonActive?: boolean;
}) {
  const isLoki = bot === 'loki';
  const borderColor = isLoki
    ? siphonActive
      ? '#ff5940'
      : active
        ? '#f3cb6c'
        : '#b88635'
    : active
      ? '#f5d87a'
      : '#2d5d44';
  return (
    <View
      style={[
        styles.portraitFrame,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor,
        },
      ]}
    >
      <Image
        source={BOT_PORTRAIT_SOURCES[bot]}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        resizeMode="cover"
      />
    </View>
  );
}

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
 * Valor: Warm forest-green & antique-brass scholar crest with calm owl & fountain quill motif.
 */
export function ValorAvatarSvg({ size = 56, active = false }: ValorAvatarSvgProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 96 96" fill="none">
      <Defs>
        <LinearGradient id="valorCrestBg" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#1e4432" />
          <Stop offset="55%" stopColor="#2b5d44" />
          <Stop offset="100%" stopColor="#173225" />
        </LinearGradient>
        <RadialGradient id="valorGlow" cx="50%" cy="42%" r="52%">
          <Stop offset="0%" stopColor="#f3d482" stopOpacity="0.32" />
          <Stop offset="100%" stopColor="#f3d482" stopOpacity="0" />
        </RadialGradient>
        <LinearGradient id="valorBrass" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#f0ca70" />
          <Stop offset="55%" stopColor="#d5a342" />
          <Stop offset="100%" stopColor="#94681c" />
        </LinearGradient>
      </Defs>

      {/* Active desk-turn brass aura */}
      {active && (
        <Circle
          cx="48"
          cy="48"
          r="46"
          fill="none"
          stroke="#f0ca70"
          strokeWidth="2.5"
          strokeOpacity="0.85"
        />
      )}

      {/* Scholar Shield Medallion */}
      <Circle
        cx="48"
        cy="48"
        r="42"
        fill="url(#valorCrestBg)"
        stroke="url(#valorBrass)"
        strokeWidth="4"
      />
      <Circle cx="48" cy="48" r="39" fill="url(#valorGlow)" />
      <Circle
        cx="48"
        cy="48"
        r="35.5"
        fill="none"
        stroke="#e8cf91"
        strokeOpacity="0.34"
        strokeWidth="1.1"
        strokeDasharray="3.5 3.5"
      />

      {/* Subtle Olive Laurel Sprigs flanking bottom */}
      <G opacity="0.9">
        <Path
          d="M24 68 C17 58 17 44 24 34"
          stroke="#6eb883"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <Ellipse cx="18" cy="56" rx="4.2" ry="2.2" transform="rotate(-32 18 56)" fill="#79c990" />
        <Ellipse cx="18" cy="45" rx="4.2" ry="2.2" transform="rotate(-12 18 45)" fill="#79c990" />
        <Path
          d="M72 68 C79 58 79 44 72 34"
          stroke="#6eb883"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <Ellipse cx="78" cy="56" rx="4.2" ry="2.2" transform="rotate(32 78 56)" fill="#79c990" />
        <Ellipse cx="78" cy="45" rx="4.2" ry="2.2" transform="rotate(12 78 45)" fill="#79c990" />
      </G>

      {/* Calm Scholar Owl Silhouette */}
      <G>
        {/* Ear tufts + head dome */}
        <Path
          d="M31 33 L27 22 L39 27 C42 25.5 54 25.5 57 27 L69 22 L65 33 C69 39 69 49 64 56 C59 62 54 65 48 65 C42 65 37 62 32 56 C27 49 27 39 31 33 Z"
          fill="#f4ebd6"
          stroke="#192a21"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* Warm olive brow mask */}
        <Path
          d="M33 34 C38 30 44 31 48 36 C52 31 58 30 63 34 C64 41 61 48 54 50 C51 51 49 49 48 47 C47 49 45 51 42 50 C35 48 32 41 33 34 Z"
          fill="#d9ceb2"
          stroke="#274736"
          strokeWidth="1.4"
        />
        {/* Brass scholar spectacles */}
        <Circle cx="39.5" cy="41.5" r="7.2" fill="#fbf7eb" stroke="url(#valorBrass)" strokeWidth="2.2" />
        <Circle cx="56.5" cy="41.5" r="7.2" fill="#fbf7eb" stroke="url(#valorBrass)" strokeWidth="2.2" />
        <Line x1="46.7" y1="41.5" x2="49.3" y2="41.5" stroke="#94681c" strokeWidth="2" />
        {/* Calm amber-ink eyes */}
        <Circle cx="39.5" cy="41.5" r="3.4" fill="#1d3326" />
        <Circle cx="56.5" cy="41.5" r="3.4" fill="#1d3326" />
        <Circle cx="40.8" cy="40.2" r="1.2" fill="#fff7dc" />
        <Circle cx="57.8" cy="40.2" r="1.2" fill="#fff7dc" />
        {/* Sculpted antique-brass beak */}
        <Polygon
          points="48,45.5 44.5,51.5 48,55 51.5,51.5"
          fill="#d5a342"
          stroke="#192a21"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </G>

      {/* Fountain Quill Motif across bottom crest */}
      <G transform="translate(48, 72)">
        <Path
          d="M-21 3 C-9 -4 7 -4 21 3 C11 6 -11 6 -21 3 Z"
          fill="#f4ebd6"
          stroke="#192a21"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <Path d="M-19 3 L19 3" stroke="#94681c" strokeWidth="1.3" strokeLinecap="round" />
        <Polygon points="18,3 25,0.5 22,5.5" fill="#d5a342" stroke="#192a21" strokeWidth="1.1" />
      </G>
    </Svg>
  );
}

/**
 * Loki: Sharp obsidian, crimson & burnished-gold trickster crest with
 * stylized horned crown and lightning-quill motif.
 */
export function LokiAvatarSvg({
  size = 56,
  active = false,
  siphonActive = false,
}: LokiAvatarSvgProps) {
  const showGlow = active || siphonActive;
  return (
    <Svg width={size} height={size} viewBox="0 0 96 96" fill="none">
      <Defs>
        <LinearGradient id="lokiCrestBg" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#14111b" />
          <Stop offset="52%" stopColor="#261522" />
          <Stop offset="100%" stopColor="#110e15" />
        </LinearGradient>
        <RadialGradient id="lokiCrimsonGlow" cx="50%" cy="46%" r="54%">
          <Stop offset="0%" stopColor="#e63e2e" stopOpacity={siphonActive ? '0.46' : '0.26'} />
          <Stop offset="68%" stopColor="#c53a27" stopOpacity="0.08" />
          <Stop offset="100%" stopColor="#c53a27" stopOpacity="0" />
        </RadialGradient>
        <LinearGradient id="lokiGold" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#f6d173" />
          <Stop offset="50%" stopColor="#d99f38" />
          <Stop offset="100%" stopColor="#8d5c14" />
        </LinearGradient>
      </Defs>

      {/* Glowing crimson-gold aura when Clock Siphon or active turn */}
      {showGlow && (
        <Circle
          cx="48"
          cy="48"
          r="46"
          fill="none"
          stroke={siphonActive ? '#ff5940' : '#e6b74c'}
          strokeWidth={siphonActive ? '2.8' : '2.2'}
          strokeOpacity="0.92"
        />
      )}

      {/* Obsidian Crest Medallion */}
      <Circle
        cx="48"
        cy="48"
        r="42"
        fill="url(#lokiCrestBg)"
        stroke={siphonActive ? '#e64935' : 'url(#lokiGold)'}
        strokeWidth="3.8"
      />
      <Circle cx="48" cy="48" r="39" fill="url(#lokiCrimsonGlow)" />
      <Circle
        cx="48"
        cy="48"
        r="35.5"
        fill="none"
        stroke="#e6b74c"
        strokeOpacity="0.28"
        strokeWidth="1.1"
        strokeDasharray="6 3"
      />

      {/* Stylized Sweeping Burnished-Gold Horned Crown */}
      <G>
        {/* Left sweeping horn */}
        <Path
          d="M36 40 C26 36 20 26 23 15 C27 22 33 27 42 30 Z"
          fill="url(#lokiGold)"
          stroke="#120d14"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Right sweeping horn */}
        <Path
          d="M60 40 C70 36 76 26 73 15 C69 22 63 27 54 30 Z"
          fill="url(#lokiGold)"
          stroke="#120d14"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Central crown diadem */}
        <Path
          d="M34 39 L40 27 L48 33 L56 27 L62 39 L48 43 Z"
          fill="url(#lokiGold)"
          stroke="#120d14"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <Polygon points="48,30 45.5,35 48,39 50.5,35" fill="#d93829" stroke="#120d14" strokeWidth="1.1" />
      </G>

      {/* Sharp Trickster Mask & Sly Crimson Eyes */}
      <G>
        <Path
          d="M31 41 L48 45 L65 41 L61 58 L48 66 L35 58 Z"
          fill="#221926"
          stroke="#e6b74c"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {/* Sharp angled crimson eyes */}
        <Polygon points="36,48 45,51 43,54 36.5,52" fill="#ff543d" />
        <Polygon points="60,48 51,51 53,54 59.5,52" fill="#ff543d" />
        {/* Eye glints */}
        <Circle cx="41.5" cy="51.2" r="1.1" fill="#fff3d1" />
        <Circle cx="54.5" cy="51.2" r="1.1" fill="#fff3d1" />
        {/* Sharp trickster smirk */}
        <Path
          d="M41 58.5 Q48 62.5 55 57.5"
          stroke="#f3cb6c"
          strokeWidth="1.8"
          strokeLinecap="round"
          fill="none"
        />
      </G>

      {/* Jagged Lightning-Quill Motif across lower crest */}
      <G>
        <Path
          d="M25 73 L41 67 L38 72 L55 66 L52 71 L71 67 L55 77 L58 72 L40 78 L43 73 Z"
          fill={siphonActive ? '#ff5940' : '#d93829'}
          stroke="#f3cb6c"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </G>
    </Svg>
  );
}

/**
 * Authored SVG hourglass/lightning glyph for Loki's Clock Siphon badge.
 */
function ClockSiphonGlyph({ size = 12, color = '#ffe8a3' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M11.5 2L4.5 11H10L8.5 18L15.5 9H10L11.5 2Z"
        fill={color}
        stroke="#240b0a"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/**
 * Authored SVG quill-spark glyph for Valor's Scholar badge.
 */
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
 * Desk-side Rival Banner / Crest Panel for Valor and Loki.
 * Renders the bespoke portrait, theme crest accent, Clock Siphon indicator (Loki),
 * optional live score/leaves readout, and character speech bubble slot.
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
  const displayTitle = title ?? (isLoki ? 'Clock Trickster' : 'Desk Scholar');
  const avatarSize = landscapeStrip ? 30 : integrated ? 40 : compact ? 44 : 54;

  // Compact translucent desk-margin strip for landscape play
  if (landscapeStrip) {
    return (
      <View
        style={[
          styles.landscapeStrip,
          isLoki ? styles.landscapeStripLoki : styles.landscapeStripValor,
          isLoki && siphonActive && styles.landscapeStripSiphon,
        ]}
      >
        <BotSketchbookPortrait
          bot={bot}
          size={avatarSize}
          active={isThinking}
          siphonActive={siphonActive}
        />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={styles.nameBadgeRow}>
            <Text
              style={[
                styles.landscapeName,
                isLoki ? styles.botNameLoki : styles.botNameValor,
              ]}
              numberOfLines={1}
            >
              {displayName}
            </Text>
            {isLoki && siphonActive && (
              <View style={styles.siphonBadge}>
                <ClockSiphonGlyph size={9} color="#fff2c2" />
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
              style={[
                styles.landscapeSpeech,
                isLoki ? styles.speechTextLoki : styles.speechTextValor,
              ]}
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
      {/* Subtle etched sketchbook portrait integrated directly into the desk background */}
      {integrated && (
        <View pointerEvents="none" style={styles.inlayWatermark}>
          <Image
            source={BOT_PORTRAIT_SOURCES[bot]}
            style={styles.inlayWatermarkImg}
            resizeMode="cover"
          />
        </View>
      )}
      {integrated && (
        <>
          <View style={[styles.inlayRivet, styles.rivetBL, isLoki && styles.rivetLoki]} />
          <View style={[styles.inlayRivet, styles.rivetBR, isLoki && styles.rivetLoki]} />
        </>
      )}
      <View style={styles.topRow}>
        <BotSketchbookPortrait
          bot={bot}
          size={avatarSize}
          active={isThinking}
          siphonActive={siphonActive}
        />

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
                  <ClockSiphonGlyph size={11} color="#fff2c2" />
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
                <Text style={styles.scholarBadgeText}>SCHOLAR</Text>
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
                  ? 'Plotting a sharp draw...'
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
    backgroundColor: 'rgba(244, 239, 224, 0.78)',
    borderBottomColor: 'rgba(181, 138, 60, 0.65)',
  },
  integratedLoki: {
    backgroundColor: 'rgba(22, 15, 24, 0.82)',
    borderBottomColor: 'rgba(217, 159, 56, 0.6)',
  },
  integratedLokiSiphon: {
    backgroundColor: 'rgba(40, 12, 16, 0.86)',
    borderBottomColor: '#e64935',
  },
  inlayWatermark: {
    position: 'absolute',
    right: -6,
    bottom: -14,
    opacity: 0.16,
  },
  inlayWatermarkImg: {
    width: 108,
    height: 108,
    borderRadius: 54,
  },
  portraitFrame: {
    borderWidth: 2.2,
    overflow: 'hidden',
    backgroundColor: '#f3ede0',
  },
  inlayRivet: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.brass,
    borderWidth: 1,
    borderColor: '#7a571e',
    opacity: 0.8,
  },
  rivetLoki: {
    backgroundColor: '#e54d42',
    borderColor: '#f3cb6c',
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
    backgroundColor: 'rgba(244, 239, 224, 0.86)',
    borderColor: 'rgba(45, 93, 68, 0.55)',
  },
  landscapeStripLoki: {
    backgroundColor: 'rgba(24, 16, 28, 0.88)',
    borderColor: 'rgba(217, 159, 56, 0.65)',
  },
  landscapeStripSiphon: {
    borderColor: '#e64935',
    backgroundColor: 'rgba(48, 14, 18, 0.92)',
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
    backgroundColor: '#f3efe0',
    borderColor: '#2d5d44',
    shadowColor: '#1a3828',
    shadowOpacity: 0.16,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  panelLoki: {
    backgroundColor: '#1a1420',
    borderColor: '#946224',
    shadowColor: '#0e0812',
    shadowOpacity: 0.34,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  panelLokiSiphon: {
    borderColor: '#e64935',
    shadowColor: '#c53a27',
    shadowOpacity: 0.48,
    shadowRadius: 12,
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
    color: '#f8ebd2',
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
    backgroundColor: '#2d1c2b',
    borderWidth: 1,
    borderColor: '#d99f38',
    borderRadius: 99,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  tricksterBadgeText: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.7,
    color: '#f3cb6c',
  },
  siphonBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#c53a27',
    borderWidth: 1.2,
    borderColor: '#ffd46b',
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    shadowColor: '#ff5940',
    shadowOpacity: 0.65,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
  },
  siphonBadgeText: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.75,
    color: '#fff8e1',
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
    color: '#c9b3c4',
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
    backgroundColor: '#2e1d2c',
    color: '#f3cb6c',
  },
  speechBubble: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderRadius: 10,
    borderWidth: 1.2,
    overflow: 'hidden',
  },
  speechBubbleValor: {
    backgroundColor: '#fbf8ee',
    borderColor: '#cfc4a5',
  },
  speechBubbleLoki: {
    backgroundColor: '#261a28',
    borderColor: '#5c3340',
  },
  speechAccentBar: {
    width: 3.5,
  },
  speechBarValor: {
    backgroundColor: COLORS.brass,
  },
  speechBarLoki: {
    backgroundColor: '#d99f38',
  },
  speechBarSiphon: {
    backgroundColor: '#ff5940',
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
    color: '#f5e7dc',
  },
});
