import React, { useEffect } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { COLORS } from '../theme';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const VALOR_PORTRAIT = require('../../assets/bots/valor.jpg');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const LOKI_PORTRAIT = require('../../assets/bots/loki.jpg');

export type BotRivalId = 'valor' | 'loki';

export interface BotPortraitAvatarProps {
  bot: BotRivalId;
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
  /** Compact archival dossier strip docked cleanly below top controls */
  integrated?: boolean;
  /** Left-side rival portrait card for tablet/mobile landscape play */
  landscapeStrip?: boolean;
  /** Renders layered physical playing-deck stack + dealer stamp for Solo mode */
  soloDeck?: boolean;
  /** Optional live deck card / wave counter (e.g. "CARD 1/5" or "WAVE 3") */
  deckMetaLabel?: string | null;
  /** Optional rule modifier tag (e.g. "1.25× DEEP CUTS" or "STEADY CLOCK") */
  deckRuleLabel?: string | null;
  /** Optional top margin below floating pills */
  topClearance?: number;
  /** Collapses strip slightly when Android keyboard is open */
  ultraCompact?: boolean;
  /** Extra right margin to stay clear of floating reaction buttons */
  rightClearance?: number;
  /** Optional secondary pace badge (e.g. Solo Past-You pace) */
  paceBadge?: string | null;
}

function ClockSiphonGlyph({ size = 11, color = '#f6d57a' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M11.5 2L4.5 11H10L8.5 18L15.5 9H10L11.5 2Z"
        fill={color}
        stroke="#221712"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/**
 * Unified hand-inked archival portrait for Valor (scholar owl) and Loki (clockwork mask).
 * Event-driven spring feedback ONLY when active/siphon changes — zero idle battery loops.
 */
export function BotPortraitAvatar({
  bot,
  size = 48,
  active = false,
  siphonActive = false,
}: BotPortraitAvatarProps) {
  const isLoki = bot === 'loki';
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);

  useEffect(() => {
    if (reducedMotion) {
      scale.value = 1;
      return;
    }
    if (siphonActive || active) {
      scale.value = withSequence(
        withSpring(1.07, { damping: 14, stiffness: 220 }),
        withSpring(1.02, { damping: 16, stiffness: 180 }),
      );
    } else {
      scale.value = withTiming(1, { duration: 180 });
    }
  }, [active, reducedMotion, scale, siphonActive]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const ringColor = isLoki
    ? siphonActive
      ? COLORS.rarity.drawn_once
      : active
        ? COLORS.brass
        : '#8b5e34'
    : active
      ? COLORS.clover
      : COLORS.brass;

  return (
    <Animated.View
      style={[
        styles.portraitOuter,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: ringColor,
          backgroundColor: isLoki ? '#1b1e23' : '#f7f1e1',
        },
        siphonActive && styles.portraitSiphonShadow,
        animStyle,
      ]}
    >
      <Image
        source={isLoki ? LOKI_PORTRAIT : VALOR_PORTRAIT}
        style={{
          width: size - 4,
          height: size - 4,
          borderRadius: (size - 4) / 2,
        }}
        resizeMode="cover"
        accessibilityLabel={isLoki ? 'Loki portrait' : 'Valor portrait'}
      />
    </Animated.View>
  );
}

/**
 * Illustrated Archival Rival Dossier Card for Home & Spar Setup Drawer.
 * Harmonizes directly with Deepcut's warm parchment, brass clockwork, and slate-crimson palette.
 */
export function BotDossierCard({
  bot,
  active = false,
}: {
  bot: BotRivalId;
  active?: boolean;
}) {
  const isLoki = bot === 'loki';

  return (
    <View style={[styles.dossierInner, isLoki ? styles.dossierLoki : styles.dossierValor]}>
      <View style={styles.dossierTop}>
        <BotPortraitAvatar bot={bot} size={42} active={active} />
        <View style={styles.dossierMeta}>
          <Text
            style={[styles.dossierName, isLoki ? styles.dossierNameLoki : styles.dossierNameValor]}
            numberOfLines={1}
          >
            {isLoki ? 'Loki' : 'Valor'}
          </Text>
        </View>
      </View>

      <View
        style={[
          styles.dossierPill,
          isLoki ? styles.dossierPillLoki : styles.dossierPillValor,
        ]}
      >
        {isLoki && <ClockSiphonGlyph size={9} color="#f6d57a" />}
        <Text
          style={[
            styles.dossierPillText,
            isLoki ? styles.dossierPillTextLoki : styles.dossierPillTextValor,
          ]}
          numberOfLines={1}
        >
          {isLoki ? '1950 VP · 1.35×' : 'CHILL · 1.0×'}
        </Text>
      </View>

      <Text
        style={[styles.dossierHook, isLoki ? styles.dossierHookLoki : styles.dossierHookValor]}
        numberOfLines={2}
      >
        {isLoki ? 'Steals seconds when you get hot' : 'Steady mentor, full turn clock'}
      </Text>
    </View>
  );
}

/**
 * Dynamic 2D Vinyl Record Turntable glyph for Desk Audio & BGM Settings.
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
 * Opposing Seat Rival Dossier Strip / Landscape Portrait Card for Solo & Circle.
 * Replaces the old oversized slime/scallop header so speech stays 100% readable,
 * zero dead vertical space is wasted, and reaction buttons never overlap.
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
  soloDeck = false,
  deckMetaLabel = null,
  deckRuleLabel = null,
  topClearance = 44,
  ultraCompact = false,
  rightClearance = 0,
  paceBadge = null,
}: BotDeskSidePanelProps) {
  const isLoki = bot === 'loki';
  const displayName = name ?? (isLoki ? 'Loki' : 'Valor');
  const statusTag = siphonActive
    ? 'SIPHON'
    : isThinking
      ? 'DEALING...'
      : soloDeck
        ? isLoki
          ? 'SIPHON DECK'
          : 'STUDY DECK'
        : isLoki
          ? 'RIVAL'
          : 'MENTOR';
  const bodyLine =
    speechText?.trim() ||
    (isThinking
      ? isLoki
        ? 'Lining up a deep cut...'
        : 'Weighing a clean word...'
      : title ?? (isLoki ? 'Clockwork Trickster' : 'Steady Desk Mentor'));

  // Landscape / Tablet: dedicated vertical left-side portrait dossier card
  if (landscapeStrip) {
    return (
      <View style={soloDeck ? styles.deckStackWrapLandscape : undefined}>
        {soloDeck && (
          <>
            <View
              pointerEvents="none"
              style={[
                styles.deckBackSheet,
                styles.deckBackSheetOuter,
                isLoki ? styles.deckBackLokiOuter : styles.deckBackValorOuter,
              ]}
            />
            <View
              pointerEvents="none"
              style={[
                styles.deckBackSheet,
                styles.deckBackSheetMid,
                isLoki ? styles.deckBackLokiMid : styles.deckBackValorMid,
              ]}
            />
          </>
        )}
        <View
          style={[
            styles.landscapeCard,
            isLoki ? styles.stripLoki : styles.stripValor,
            isLoki && siphonActive && styles.stripLokiSiphon,
          ]}
        >
          <View style={styles.landscapeHeader}>
            <BotPortraitAvatar bot={bot} size={46} active={isThinking} siphonActive={siphonActive} />
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text
                style={[styles.stripName, isLoki ? styles.stripNameLoki : styles.stripNameValor]}
                numberOfLines={1}
              >
                {displayName}
              </Text>
              <View style={styles.badgeRow}>
                <View
                  style={[
                    styles.roleChip,
                    isLoki
                      ? siphonActive
                        ? styles.roleChipSiphon
                        : styles.roleChipLoki
                      : styles.roleChipValor,
                  ]}
                >
                  {isLoki && (siphonActive || soloDeck) && (
                    <ClockSiphonGlyph size={9} color="#fff2c2" />
                  )}
                  <Text
                    style={[
                      styles.roleChipText,
                      isLoki ? styles.roleChipTextLoki : styles.roleChipTextValor,
                    ]}
                  >
                    {statusTag}
                  </Text>
                </View>
                {typeof score === 'number' && (
                  <Text style={[styles.statText, isLoki ? styles.statTextLoki : styles.statTextValor]}>
                    {score}p
                  </Text>
                )}
              </View>
            </View>
          </View>
          {deckRuleLabel ? (
            <View style={[styles.deckRulePill, isLoki ? styles.deckRuleLoki : styles.deckRuleValor]}>
              <Text
                style={[styles.deckRuleText, isLoki ? styles.deckRuleTextLoki : styles.deckRuleTextValor]}
                numberOfLines={1}
              >
                {deckRuleLabel}
              </Text>
            </View>
          ) : null}
          <Animated.Text
            key={bodyLine}
            entering={FadeInDown.duration(180).easing(Easing.out(Easing.cubic))}
            style={[styles.landscapeSpeech, isLoki ? styles.speechLoki : styles.speechValor]}
            numberOfLines={3}
          >
            {bodyLine}
          </Animated.Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
            {deckMetaLabel ? (
              <View style={[styles.deckCountChip, isLoki ? styles.deckCountLoki : styles.deckCountValor]}>
                <Text
                  style={[styles.deckCountText, isLoki ? styles.deckCountTextLoki : styles.deckCountTextValor]}
                  numberOfLines={1}
                >
                  {deckMetaLabel}
                </Text>
              </View>
            ) : null}
            {paceBadge ? (
              <View style={[styles.pacePill, isLoki ? styles.pacePillLoki : styles.pacePillValor]}>
                <Text
                  style={[styles.pacePillText, isLoki ? styles.pacePillTextLoki : styles.pacePillTextValor]}
                  numberOfLines={1}
                >
                  {paceBadge}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>
    );
  }

  const avatarSize = ultraCompact ? 34 : compact ? 42 : 46;

  return (
    <View
      style={[
        soloDeck && styles.deckStackWrap,
        integrated && {
          marginTop: topClearance,
          marginLeft: 10,
          marginRight: Math.max(10, rightClearance),
        },
      ]}
    >
      {soloDeck && !ultraCompact && (
        <>
          <View
            pointerEvents="none"
            style={[
              styles.deckBackSheet,
              styles.deckBackSheetOuter,
              isLoki ? styles.deckBackLokiOuter : styles.deckBackValorOuter,
            ]}
          />
          <View
            pointerEvents="none"
            style={[
              styles.deckBackSheet,
              styles.deckBackSheetMid,
              isLoki ? styles.deckBackLokiMid : styles.deckBackValorMid,
            ]}
          />
        </>
      )}

      <View
        style={[
          styles.stripCard,
          soloDeck && styles.stripCardDeck,
          isLoki ? styles.stripLoki : styles.stripValor,
          isLoki && siphonActive && styles.stripLokiSiphon,
          ultraCompact && styles.stripCardCompact,
        ]}
      >
        <BotPortraitAvatar
          bot={bot}
          size={avatarSize}
          active={isThinking}
          siphonActive={siphonActive}
        />

        <View style={styles.stripBody}>
          <View style={styles.stripTopRow}>
            <Text
              style={[styles.stripName, isLoki ? styles.stripNameLoki : styles.stripNameValor]}
              numberOfLines={1}
            >
              {displayName}
            </Text>

            <View
              style={[
                styles.roleChip,
                isLoki
                  ? siphonActive
                    ? styles.roleChipSiphon
                    : styles.roleChipLoki
                  : styles.roleChipValor,
              ]}
            >
              {isLoki && (siphonActive || soloDeck) && (
                <ClockSiphonGlyph size={9} color="#fff2c2" />
              )}
              <Text
                style={[
                  styles.roleChipText,
                  isLoki ? styles.roleChipTextLoki : styles.roleChipTextValor,
                ]}
              >
                {statusTag}
              </Text>
            </View>

            {deckRuleLabel && !ultraCompact ? (
              <View style={[styles.deckRulePill, isLoki ? styles.deckRuleLoki : styles.deckRuleValor]}>
                <Text
                  style={[styles.deckRuleText, isLoki ? styles.deckRuleTextLoki : styles.deckRuleTextValor]}
                  numberOfLines={1}
                >
                  {deckRuleLabel}
                </Text>
              </View>
            ) : null}

            {typeof score === 'number' && (
              <Text style={[styles.statText, isLoki ? styles.statTextLoki : styles.statTextValor]}>
                {score} pts
              </Text>
            )}
            {typeof leaves === 'number' && !ultraCompact && (
              <Text style={[styles.statText, isLoki ? styles.statTextLoki : styles.statTextValor]}>
                {leaves}L
              </Text>
            )}

            <View style={{ marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              {deckMetaLabel ? (
                <View
                  style={[styles.deckCountChip, isLoki ? styles.deckCountLoki : styles.deckCountValor]}
                >
                  <Text
                    style={[
                      styles.deckCountText,
                      isLoki ? styles.deckCountTextLoki : styles.deckCountTextValor,
                    ]}
                    numberOfLines={1}
                  >
                    {deckMetaLabel}
                  </Text>
                </View>
              ) : null}
              {paceBadge && (
                <View style={[styles.pacePill, isLoki ? styles.pacePillLoki : styles.pacePillValor]}>
                  <Text
                    style={[
                      styles.pacePillText,
                      isLoki ? styles.pacePillTextLoki : styles.pacePillTextValor,
                    ]}
                    numberOfLines={1}
                  >
                    {paceBadge}
                  </Text>
                </View>
              )}
            </View>
          </View>

          <Animated.Text
            key={bodyLine}
            entering={FadeInDown.duration(180).easing(Easing.out(Easing.cubic))}
            style={[
              styles.stripSpeech,
              ultraCompact && styles.stripSpeechCompact,
              isLoki ? styles.speechLoki : styles.speechValor,
            ]}
            numberOfLines={2}
          >
            {bodyLine}
          </Animated.Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  portraitOuter: {
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
    shadowColor: '#1a140d',
    shadowOpacity: 0.22,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  portraitSiphonShadow: {
    shadowColor: '#b82e1e',
    shadowOpacity: 0.48,
    shadowRadius: 8,
  },
  // Home & Spar Setup Illustrated Dossier Cards
  dossierInner: {
    flex: 1,
    gap: 6,
    justifyContent: 'space-between',
  },
  dossierValor: {},
  dossierLoki: {},
  dossierTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dossierMeta: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  dossierName: {
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  dossierNameValor: {
    color: '#1b3a29',
  },
  dossierNameLoki: {
    color: '#f6efe1',
  },
  dossierPill: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  dossierPillValor: {
    backgroundColor: '#e7f2e8',
    borderColor: '#7eb28e',
  },
  dossierPillLoki: {
    backgroundColor: '#3a1b18',
    borderColor: '#c56b32',
  },
  dossierPillText: {
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 0.15,
    flexShrink: 1,
  },
  dossierPillTextValor: {
    color: '#1f4f35',
  },
  dossierPillTextLoki: {
    color: '#f6d57a',
  },
  dossierHook: {
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 14.5,
  },
  dossierHookValor: {
    color: '#465c4e',
  },
  dossierHookLoki: {
    color: '#d4c8b4',
  },
  // Compact Archival Rival Strip (Solo & Circle Portrait)
  stripCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1.5,
    shadowColor: '#1d1812',
    shadowOpacity: 0.14,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  stripCardCompact: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 8,
  },
  stripValor: {
    backgroundColor: 'rgba(252, 248, 238, 0.96)',
    borderColor: 'rgba(181, 138, 60, 0.65)',
  },
  stripLoki: {
    backgroundColor: 'rgba(25, 29, 34, 0.96)',
    borderColor: 'rgba(213, 163, 66, 0.65)',
  },
  stripLokiSiphon: {
    backgroundColor: 'rgba(42, 20, 18, 0.97)',
    borderColor: COLORS.rarity.drawn_once,
  },
  stripBody: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  stripTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 5,
  },
  stripName: {
    fontSize: 13.5,
    fontWeight: '900',
    letterSpacing: -0.2,
  },
  stripNameValor: { color: '#1b3a29' },
  stripNameLoki: { color: '#f7f1e3' },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  roleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
    borderWidth: 1,
  },
  roleChipValor: {
    backgroundColor: '#e4f0e6',
    borderColor: '#7eb28e',
  },
  roleChipLoki: {
    backgroundColor: '#2d323a',
    borderColor: 'rgba(213, 163, 66, 0.55)',
  },
  roleChipSiphon: {
    backgroundColor: '#8e2318',
    borderColor: '#f6d57a',
  },
  roleChipText: {
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  roleChipTextValor: { color: '#1d4d32' },
  roleChipTextLoki: { color: '#f6d57a' },
  statText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  statTextValor: { color: '#54685b' },
  statTextLoki: { color: '#c9beaa' },
  stripSpeech: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
  },
  stripSpeechCompact: {
    fontSize: 11.2,
    lineHeight: 14.5,
  },
  speechValor: { color: '#27382e' },
  speechLoki: { color: '#eee5d5' },
  // Landscape / Tablet Left-Side Portrait Card
  landscapeCard: {
    width: 198,
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 10,
    gap: 7,
    shadowColor: '#1d1812',
    shadowOpacity: 0.16,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  landscapeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  landscapeSpeech: {
    fontSize: 11.5,
    lineHeight: 15.5,
    fontWeight: '700',
  },
  pacePill: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
    borderWidth: 1,
    maxWidth: 120,
  },
  pacePillValor: {
    backgroundColor: '#f3ead6',
    borderColor: '#cbb78e',
  },
  pacePillLoki: {
    backgroundColor: '#252a32',
    borderColor: '#5c5243',
  },
  pacePillText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  pacePillTextValor: { color: '#4d412c' },
  pacePillTextLoki: { color: '#dfd2bb' },
  // Physical Stacked Playing-Deck Treatment (Solo Mode)
  deckStackWrap: {
    position: 'relative',
    paddingBottom: 5,
    paddingRight: 4,
  },
  deckStackWrapLandscape: {
    position: 'relative',
    paddingBottom: 6,
    paddingRight: 5,
  },
  deckBackSheet: {
    position: 'absolute',
    borderRadius: 14,
    borderWidth: 1.2,
  },
  deckBackSheetOuter: {
    top: 6,
    left: 8,
    right: 0,
    bottom: 0,
  },
  deckBackSheetMid: {
    top: 3,
    left: 4,
    right: 2,
    bottom: 2.5,
  },
  deckBackValorOuter: {
    backgroundColor: '#e4d6bb',
    borderColor: 'rgba(138, 96, 32, 0.45)',
  },
  deckBackValorMid: {
    backgroundColor: '#efe4cd',
    borderColor: 'rgba(53, 138, 74, 0.42)',
  },
  deckBackLokiOuter: {
    backgroundColor: '#2d1615',
    borderColor: 'rgba(197, 58, 39, 0.5)',
  },
  deckBackLokiMid: {
    backgroundColor: '#232730',
    borderColor: 'rgba(213, 163, 66, 0.45)',
  },
  stripCardDeck: {
    borderWidth: 1.8,
  },
  deckRulePill: {
    paddingHorizontal: 5.5,
    paddingVertical: 1.5,
    borderRadius: 5,
    borderWidth: 1,
  },
  deckRuleValor: {
    backgroundColor: '#f3ead5',
    borderColor: '#cab587',
  },
  deckRuleLoki: {
    backgroundColor: '#3b1c19',
    borderColor: '#c55b39',
  },
  deckRuleText: {
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 0.35,
  },
  deckRuleTextValor: { color: '#5c4620' },
  deckRuleTextLoki: { color: '#ffd89a' },
  deckCountChip: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
    borderWidth: 1,
  },
  deckCountValor: {
    backgroundColor: '#1f4f35',
    borderColor: '#163826',
  },
  deckCountLoki: {
    backgroundColor: '#8f2519',
    borderColor: '#e3a84b',
  },
  deckCountText: {
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 0.5,
    fontVariant: ['tabular-nums'],
  },
  deckCountTextValor: { color: '#f6efe1' },
  deckCountTextLoki: { color: '#fff3db' },
});
