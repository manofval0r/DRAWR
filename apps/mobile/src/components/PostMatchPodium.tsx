import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import {
  getOlaRank,
  getOlaRankProgress,
  type MatchWinners,
  type OlaDeltaResult,
  type PlayerSeat,
} from '@deepcut/shared';
import { COLORS } from '../theme';
import { LivingClover } from './LivingClover';
import { MatchOverIllustration, type MatchOverVariant } from './MatchOverIllustration';
import { RankGlyph } from './RankGlyphAvatar';
import { ForwardArrowIcon } from './UiIcons';

interface PostMatchPodiumProps {
  seats: PlayerSeat[];
  winners: MatchWinners;
  myPlayerId: string | null;
  myOlaDelta: OlaDeltaResult | null;
  inkMarks: Array<{ id: string; text: string; color: string }>;
  isHost: boolean;
  inkAccentColor?: string;
  onNextRound: () => void;
  onLeaveDesk: () => void;
  /** Render directly inside PushBottomDrawer without a blocking dark overlay */
  embedded?: boolean;
}

function MiniCrownIcon({ size = 14, color = COLORS.brassDark }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 18L5 8l4.5 4L12 5l2.5 7L19 8l2 10H3z"
        fill={color}
        stroke={COLORS.ink}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/**
 * Pinned Home Desk / Play Next Round action row. Rendered in the PushBottomDrawer's
 * footer slot so both buttons stay 100% visible on every phone height and orientation.
 */
export function PostMatchActions({
  isHost,
  onNextRound,
  onLeaveDesk,
}: {
  isHost: boolean;
  onNextRound: () => void;
  onLeaveDesk: () => void;
}) {
  return (
    <View style={styles.actionsRow}>
      <Pressable
        onPress={onLeaveDesk}
        accessibilityRole="button"
        style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
      >
        <Text style={styles.secondaryText}>Home Desk</Text>
      </Pressable>

      <Pressable
        onPress={onNextRound}
        accessibilityRole="button"
        style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
      >
        <Text style={styles.primaryText} numberOfLines={1}>
          {isHost ? 'Play Next Round' : 'Ready for Next'}
        </Text>
        <ForwardArrowIcon size={16} color="#fffdf7" />
      </Pressable>
    </View>
  );
}

/**
 * Illustrated tabletop Match Over report celebrating BOTH Last Clover Standing
 * and Master of Rarity, unified Double Crown Sweep card, visual 60/40 Ola
 * progress track, rare ink stamps, and final desk standings.
 */
export function PostMatchPodium({
  seats,
  winners,
  myPlayerId,
  myOlaDelta,
  inkMarks,
  isHost,
  inkAccentColor,
  onNextRound,
  onLeaveDesk,
  embedded = false,
}: PostMatchPodiumProps) {
  const survivor = seats.find((s) => s.playerId === winners.survivorWinnerId);
  const rarityChamp = seats.find((s) => s.playerId === winners.rarityWinnerId);
  const sorted = [...seats].sort((a, b) => b.points - a.points || b.leaves - a.leaves);

  const isSweep =
    Boolean(winners.survivorWinnerId) && winners.survivorWinnerId === winners.rarityWinnerId;
  const iWonSurvivor = Boolean(myPlayerId && winners.survivorWinnerId === myPlayerId);
  const iWonRarity = Boolean(myPlayerId && winners.rarityWinnerId === myPlayerId);

  let variant: MatchOverVariant = 'bell_rang';
  let headline = 'The Bell Has Rung';
  let subtitle = 'Two crowns on every classroom table.';

  if (iWonSurvivor && iWonRarity) {
    variant = 'double_crown';
    headline = 'Double Crown Sweep';
    subtitle = 'You outlasted the clock and claimed the rarest words at the desk.';
  } else if (iWonRarity) {
    variant = 'rarity_win';
    headline = 'Rarity Crown Yours';
    subtitle = survivor
      ? `${survivor.username} kept the last clover · Your rare words still took #1.`
      : 'Your rare words topped the desk.';
  } else if (iWonSurvivor) {
    variant = 'survivor_win';
    headline = 'Last Clover Standing';
    subtitle = rarityChamp
      ? `You beat the clock · ${rarityChamp.username} took the Rarity Crown.`
      : 'You outlasted every player at the desk.';
  } else if (isSweep && survivor) {
    variant = 'double_crown';
    headline = `${survivor.username} Swept the Desk`;
    subtitle = 'Took both Last Clover Standing and the Rarity Crown.';
  } else if (rarityChamp && survivor) {
    variant = 'bell_rang';
    headline = 'Split Crowns on the Desk';
    subtitle = `${rarityChamp.username} claimed Rarity · ${survivor.username} kept the last clover.`;
  }

  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const isLandscape = windowWidth > windowHeight && windowWidth >= 560;
  const modalMaxHeight = Math.max(340, Math.min(680, Math.round(windowHeight * 0.9)));
  const isCompactScreen = windowHeight < 700 || isLandscape;

  const myRank = myOlaDelta ? getOlaRank(myOlaDelta.nextOla) : null;
  const myOlaProg = myOlaDelta ? getOlaRankProgress(myOlaDelta.nextOla) : null;

  // Embedded in PushBottomDrawer: the drawer owns scrolling + the pinned footer
  // (PostMatchActions), so the body simply flows at natural height.
  const Body: React.ElementType = embedded ? View : ScrollView;
  const bodyProps = embedded
    ? { style: styles.bodyScrollContent }
    : {
        style: styles.bodyScroll,
        contentContainerStyle: styles.bodyScrollContent,
        showsVerticalScrollIndicator: false,
        nestedScrollEnabled: true,
      };

  const content = (
    <View
      style={[
        styles.card,
        embedded ? styles.cardEmbedded : { maxHeight: modalMaxHeight },
      ]}
    >
      <Body {...bodyProps}>
        <View style={isLandscape ? styles.landscapeGrid : styles.portraitStack}>
          <View style={isLandscape ? styles.landscapeColLeft : styles.portraitStack}>
            {/* Bespoke Illustrated Header */}
            <MatchOverIllustration
              variant={variant}
              accentColor={inkAccentColor}
              compact={isCompactScreen}
            />

            <View style={styles.titleBlock}>
              <Text style={styles.heading}>{headline}</Text>
              <Text style={styles.sub}>{subtitle}</Text>
            </View>

            {/* Grand Unified Sweep Card OR Dual Split-Crown Podium */}
            {isSweep && survivor ? (
          <View style={styles.sweepCard}>
            <View style={styles.sweepBadges}>
              <View style={styles.goldPill}>
                <MiniCrownIcon size={12} color="#fff7d6" />
                <Text style={styles.goldPillText}>RARITY · {survivor.points} PTS</Text>
              </View>
              <View style={styles.cloverPill}>
                <Text style={styles.cloverPillText}>
                  LAST CLOVER · {survivor.leaves} {survivor.leaves === 1 ? 'LEAF' : 'LEAVES'}
                </Text>
              </View>
            </View>
            <View style={styles.sweepHero}>
              <RankGlyph ola={survivor.ola ?? 1000} size={54} isActive />
              <View style={{ flex: 1 }}>
                <Text style={styles.sweepName} numberOfLines={1}>
                  {survivor.username}
                  {survivor.playerId === myPlayerId ? ' (You)' : ''}
                </Text>
                <Text style={styles.sweepCaption}>
                  Swept both crowns for maximum VP gain
                </Text>
              </View>
              <LivingClover leaves={Math.max(1, survivor.leaves)} size={32} />
            </View>
          </View>
        ) : (
          <View style={styles.crownsRow}>
            <View style={[styles.crownBox, styles.rarityBox]}>
              <View style={styles.crownHeader}>
                <MiniCrownIcon size={13} color={COLORS.brass} />
                <Text style={styles.crownTag}>RARITY · 60%</Text>
              </View>
              {rarityChamp && (
                <>
                  <RankGlyph ola={rarityChamp.ola ?? 1000} size={46} isActive={iWonRarity} />
                  <Text style={styles.winnerName} numberOfLines={1}>
                    {rarityChamp.username}
                  </Text>
                  <View style={styles.goldPill}>
                    <Text style={styles.goldPillText}>{rarityChamp.points} pts</Text>
                  </View>
                  <Text style={styles.winnerStat}>
                    {rarityChamp.leaves > 0 ? 'Still standing' : 'Eliminated · Still #1'}
                  </Text>
                </>
              )}
            </View>

            <View style={[styles.crownBox, styles.survivorBox]}>
              <View style={styles.crownHeader}>
                <LivingClover leaves={Math.max(1, survivor?.leaves ?? 1)} size={18} />
                <Text style={styles.crownTag}>SURVIVAL · 40%</Text>
              </View>
              {survivor && (
                <>
                  <RankGlyph ola={survivor.ola ?? 1000} size={46} isActive={iWonSurvivor} />
                  <Text style={styles.winnerName} numberOfLines={1}>
                    {survivor.username}
                  </Text>
                  <View style={styles.cloverPill}>
                    <Text style={styles.cloverPillText}>
                      {survivor.leaves} {survivor.leaves === 1 ? 'leaf' : 'leaves'}
                    </Text>
                  </View>
                  <Text style={styles.winnerStat}>{survivor.points} rarity pts</Text>
                </>
              )}
            </View>
          </View>
        )}

        {/* Visual Valoran Points (VP) & Rank Progress Banner */}
        {myOlaDelta && myRank && myOlaProg && (
          <View style={styles.olaBanner}>
            <View style={styles.olaTopRow}>
              <RankGlyph ola={myOlaDelta.nextOla} size={42} />
              <View style={{ flex: 1 }}>
                <Text style={styles.olaBannerTitle}>
                  {myOlaDelta.nextOla} VP · {myRank.label}
                </Text>
                <Text style={styles.olaBannerSub}>
                  {myOlaProg.nextRank
                    ? `${myOlaProg.pointsToNext} VP to ${myOlaProg.nextRank.label} · Valoran Points (60/40)`
                    : 'Top Classroom Rank · Valoran Points (60/40)'}
                </Text>
              </View>
              <View
                style={[
                  styles.deltaPill,
                  myOlaDelta.delta >= 0 ? styles.deltaPos : styles.deltaNeg,
                ]}
              >
                <Text style={styles.deltaText}>
                  {myOlaDelta.delta >= 0 ? `+${myOlaDelta.delta} VP` : `${myOlaDelta.delta} VP`}
                </Text>
              </View>
            </View>
            <View style={styles.olaTrack}>
              <View
                style={[
                  styles.olaFill,
                  { width: `${Math.max(8, Math.round(myOlaProg.ratio * 100))}%` },
                ]}
              />
            </View>
          </View>
        )}
          </View>

          <View style={isLandscape ? styles.landscapeColRight : styles.portraitStack}>
            {/* Drawn Once / Phantom Ink Highlights */}
        {inkMarks.length > 0 && (
          <View style={styles.highlightsBox}>
            <Text style={styles.sectionTitle}>Rare Ink Etched on This Desk</Text>
            <View style={styles.stampsWrap}>
              {inkMarks.map((m, idx) => (
                <View
                  key={m.id}
                  style={[
                    styles.stampChip,
                    {
                      borderColor: m.color,
                      transform: [{ rotate: idx % 2 === 0 ? '-2deg' : '2deg' }],
                    },
                  ]}
                >
                  <Text style={[styles.stampChipText, { color: m.color }]}>{m.text}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Final Table Ledger */}
        <View style={styles.standingsBox}>
          <Text style={styles.sectionTitle}>Final Desk Ledger</Text>
          {sorted.map((s, idx) => (
            <View
              key={s.playerId}
              style={[styles.row, s.playerId === myPlayerId && styles.rowMe]}
            >
              <Text style={styles.rank}>#{idx + 1}</Text>
              <RankGlyph ola={s.ola ?? 1000} size={26} />
              <Text style={styles.rowName} numberOfLines={1}>
                {s.username}
                {s.playerId === myPlayerId ? ' (You)' : ''}
              </Text>
              {s.leaves > 0 ? (
                <LivingClover leaves={s.leaves} size={18} />
              ) : (
                <Text style={styles.outTag}>OUT</Text>
              )}
              <Text style={styles.rowPts}>{s.points} pts</Text>
            </View>
          ))}
        </View>
          </View>
        </View>
      </Body>

      {/* Standalone modal keeps its own pinned footer; embedded uses the drawer's footer slot */}
      {!embedded && (
        <View style={styles.stickyFooter}>
          <PostMatchActions isHost={isHost} onNextRound={onNextRound} onLeaveDesk={onLeaveDesk} />
        </View>
      )}
    </View>
  );

  if (embedded) return content;

  return (
    <View style={styles.overlay}>
      <View style={styles.modalCenter}>{content}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(30, 18, 8, 0.72)',
    zIndex: 60,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCenter: {
    width: '100%',
    maxWidth: 460,
  },
  card: {
    backgroundColor: COLORS.boardPaper,
    borderWidth: 3,
    borderColor: COLORS.ink,
    borderRadius: 24,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 12,
    overflow: 'hidden',
  },
  cardEmbedded: {
    borderWidth: 0,
    borderRadius: 0,
    paddingHorizontal: 0,
    paddingTop: 0,
    paddingBottom: 0,
    backgroundColor: 'transparent',
  },
  bodyScroll: {
    flex: 1,
    flexShrink: 1,
  },
  bodyScrollContent: {
    gap: 9,
    paddingBottom: 10,
  },
  portraitStack: {
    gap: 9,
  },
  landscapeGrid: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  landscapeColLeft: {
    flex: 1.05,
    gap: 8,
  },
  landscapeColRight: {
    flex: 0.95,
    gap: 9,
  },
  stickyFooter: {
    borderTopWidth: 1.5,
    borderTopColor: '#d9cbb3',
    backgroundColor: COLORS.boardPaper,
    paddingTop: 10,
    paddingBottom: 2,
  },
  stickyFooterEmbedded: {
    paddingBottom: 4,
  },
  titleBlock: {
    gap: 1,
    alignItems: 'center',
  },
  heading: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.ink,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  sub: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.inkSoft,
    textAlign: 'center',
    lineHeight: 16,
  },
  sweepCard: {
    backgroundColor: '#fff9e6',
    borderWidth: 2.5,
    borderColor: COLORS.brass,
    borderRadius: 16,
    padding: 10,
    gap: 7,
  },
  sweepBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  sweepHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  sweepName: {
    fontSize: 17,
    fontWeight: '900',
    color: COLORS.ink,
  },
  sweepCaption: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.inkSoft,
    marginTop: 1,
  },
  crownsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  crownBox: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 2,
    padding: 10,
    alignItems: 'center',
    gap: 5,
  },
  crownHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  survivorBox: {
    backgroundColor: '#eef8f0',
    borderColor: COLORS.clover,
  },
  rarityBox: {
    backgroundColor: '#fff9e6',
    borderColor: COLORS.brass,
  },
  crownTag: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.7,
    color: COLORS.inkSoft,
  },
  goldPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.brass,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
  },
  goldPillText: {
    fontSize: 10.5,
    fontWeight: '900',
    color: COLORS.ink,
  },
  cloverPill: {
    backgroundColor: COLORS.clover,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
  },
  cloverPillText: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#fffdf7',
  },
  winnerName: {
    fontSize: 15,
    fontWeight: '900',
    color: COLORS.ink,
  },
  winnerStat: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.inkSoft,
    textAlign: 'center',
  },
  olaBanner: {
    backgroundColor: COLORS.chalkBg,
    borderWidth: 2,
    borderColor: COLORS.brass,
    borderRadius: 14,
    padding: 9,
    gap: 6,
  },
  olaTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  olaBannerTitle: {
    color: COLORS.chalkText,
    fontSize: 15,
    fontWeight: '900',
  },
  olaBannerSub: {
    color: COLORS.chalkDim,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  olaTrack: {
    height: 6,
    borderRadius: 99,
    backgroundColor: 'rgba(244,241,230,0.2)',
    overflow: 'hidden',
  },
  olaFill: {
    height: '100%',
    backgroundColor: COLORS.brass,
    borderRadius: 99,
  },
  deltaPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  deltaPos: { backgroundColor: COLORS.clover },
  deltaNeg: { backgroundColor: COLORS.rarity.drawn_once },
  deltaText: {
    color: '#fffdf7',
    fontSize: 14,
    fontWeight: '900',
  },
  highlightsBox: {
    gap: 6,
  },
  sectionTitle: {
    fontSize: 11.5,
    fontWeight: '900',
    color: COLORS.inkSoft,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  stampsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  stampChip: {
    borderWidth: 2,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
    backgroundColor: '#fffdf8',
  },
  stampChipText: {
    fontSize: 11,
    fontWeight: '900',
  },
  standingsBox: {
    gap: 5,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fffdf8',
    borderWidth: 1.5,
    borderColor: '#d9cbb3',
    borderRadius: 11,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  rowMe: {
    borderColor: COLORS.clover,
    backgroundColor: '#eef8f0',
  },
  rank: {
    fontSize: 11.5,
    fontWeight: '900',
    color: COLORS.inkSoft,
    width: 22,
  },
  rowName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.ink,
  },
  outTag: {
    fontSize: 9.5,
    fontWeight: '900',
    color: COLORS.rarity.drawn_once,
    backgroundColor: '#fdf0ed',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  rowPts: {
    fontSize: 12.5,
    fontWeight: '900',
    color: COLORS.ink,
    minWidth: 44,
    textAlign: 'right',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  secondaryBtn: {
    flex: 1,
    backgroundColor: '#efe3ce',
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 13,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.ink,
  },
  primaryBtn: {
    flex: 1.4,
    backgroundColor: COLORS.clover,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 13,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  primaryText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#fffdf7',
  },
  pressed: { transform: [{ scale: 0.97 }] },
});
