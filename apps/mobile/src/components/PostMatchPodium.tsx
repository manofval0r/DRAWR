import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  getOlaRank,
  type MatchWinners,
  type OlaDeltaResult,
  type PlayerSeat,
} from '@drawr/shared';
import { COLORS } from '../theme';
import { LivingClover } from './LivingClover';
import { RankGlyph } from './RankGlyphAvatar';

interface PostMatchPodiumProps {
  seats: PlayerSeat[];
  winners: MatchWinners;
  myPlayerId: string | null;
  myOlaDelta: OlaDeltaResult | null;
  inkMarks: Array<{ id: string; text: string; color: string }>;
  isHost: boolean;
  onNextRound: () => void;
  onLeaveDesk: () => void;
  /** Render directly inside PushBottomDrawer without a blocking dark overlay */
  embedded?: boolean;
}

/**
 * Dual-winner tabletop podium celebrating BOTH Last Clover Standing (Survivor)
 * and Master of Rarity (Leaderboard Crown), plus animated Ola Elo delta and
 * Drawn Once highlights from the match.
 */
export function PostMatchPodium({
  seats,
  winners,
  myPlayerId,
  myOlaDelta,
  inkMarks,
  isHost,
  onNextRound,
  onLeaveDesk,
  embedded = false,
}: PostMatchPodiumProps) {
  const survivor = seats.find((s) => s.playerId === winners.survivorWinnerId);
  const rarityChamp = seats.find((s) => s.playerId === winners.rarityWinnerId);
  const sorted = [...seats].sort((a, b) => b.points - a.points);
  const myRank = myOlaDelta ? getOlaRank(myOlaDelta.nextOla) : null;

  const content = (
    <View style={[styles.card, embedded && styles.cardEmbedded]}>
          <Text style={styles.heading}>Match Complete</Text>
          <Text style={styles.sub}>Two crowns on every classroom table.</Text>

          {/* Dual Winners Row */}
          <View style={styles.crownsRow}>
            <View style={[styles.crownBox, styles.survivorBox]}>
              <Text style={styles.crownTag}>LAST CLOVER</Text>
              {survivor && (
                <>
                  <LivingClover leaves={Math.max(1, survivor.leaves)} size={28} />
                  <RankGlyph ola={survivor.ola ?? 1000} size={48} />
                  <Text style={styles.winnerName} numberOfLines={1}>
                    {survivor.username}
                  </Text>
                  <Text style={styles.winnerStat}>{survivor.leaves} leaves left</Text>
                </>
              )}
            </View>

            <View style={[styles.crownBox, styles.rarityBox]}>
              <Text style={styles.crownTag}>RARITY CROWN</Text>
              {rarityChamp && (
                <>
                  <View style={styles.goldPill}>
                    <Text style={styles.goldPillText}>{rarityChamp.points} pts</Text>
                  </View>
                  <RankGlyph ola={rarityChamp.ola ?? 1000} size={48} />
                  <Text style={styles.winnerName} numberOfLines={1}>
                    {rarityChamp.username}
                  </Text>
                  <Text style={styles.winnerStat}>
                    {rarityChamp.leaves > 0 ? 'Still standing' : 'Eliminated · Still #1'}
                  </Text>
                </>
              )}
            </View>
          </View>

          {/* Personal Ola Elo Delta Banner */}
          {myOlaDelta && myRank && (
            <View style={styles.olaBanner}>
              <RankGlyph ola={myOlaDelta.nextOla} size={40} />
              <View style={{ flex: 1 }}>
                <Text style={styles.olaBannerTitle}>
                  {myOlaDelta.nextOla} Ola · {myRank.label}
                </Text>
                <Text style={styles.olaBannerSub}>60% Rarity · 40% Survival rating</Text>
              </View>
              <View
                style={[
                  styles.deltaPill,
                  myOlaDelta.delta >= 0 ? styles.deltaPos : styles.deltaNeg,
                ]}
              >
                <Text style={styles.deltaText}>
                  {myOlaDelta.delta >= 0 ? `+${myOlaDelta.delta}` : myOlaDelta.delta}
                </Text>
              </View>
            </View>
          )}

          {/* Drawn Once / Phantom Ink Highlights */}
          {inkMarks.length > 0 && (
            <View style={styles.highlightsBox}>
              <Text style={styles.sectionTitle}>Rare Stamps Left on Board</Text>
              <View style={styles.stampsWrap}>
                {inkMarks.map((m) => (
                  <View key={m.id} style={[styles.stampChip, { borderColor: m.color }]}>
                    <Text style={[styles.stampChipText, { color: m.color }]}>{m.text}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Final Table Standings */}
          <View style={styles.standingsBox}>
            <Text style={styles.sectionTitle}>Final Rarity Standings</Text>
            {sorted.map((s, idx) => (
              <View
                key={s.playerId}
                style={[
                  styles.row,
                  s.playerId === myPlayerId && styles.rowMe,
                ]}
              >
                <Text style={styles.rank}>#{idx + 1}</Text>
                <Text style={styles.rowName} numberOfLines={1}>
                  {s.username}
                </Text>
                <Text style={styles.rowPts}>{s.points} pts</Text>
              </View>
            ))}
          </View>

          {/* Actions */}
          <View style={styles.actionsRow}>
            <Pressable
              onPress={onLeaveDesk}
              style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
            >
              <Text style={styles.secondaryText}>Home Desk</Text>
            </Pressable>

            <Pressable
              onPress={onNextRound}
              style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
            >
              <Text style={styles.primaryText}>
                {isHost ? 'Play Next Round' : 'Ready for Next'}
              </Text>
            </Pressable>
          </View>
        </View>
  );

  if (embedded) return content;

  return (
    <View style={styles.overlay}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {content}
      </ScrollView>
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
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    backgroundColor: COLORS.boardPaper,
    borderWidth: 3,
    borderColor: COLORS.ink,
    borderRadius: 24,
    padding: 16,
    gap: 12,
  },
  cardEmbedded: {
    borderWidth: 0,
    borderRadius: 0,
    padding: 4,
    backgroundColor: 'transparent',
  },
  heading: {
    fontSize: 24,
    fontWeight: '900',
    color: COLORS.ink,
    textAlign: 'center',
  },
  sub: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.inkSoft,
    textAlign: 'center',
    marginTop: -6,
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
    backgroundColor: COLORS.brass,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
  },
  goldPillText: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.ink,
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.chalkBg,
    borderWidth: 2,
    borderColor: COLORS.brass,
    borderRadius: 14,
    padding: 10,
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
    fontSize: 12,
    fontWeight: '900',
    color: COLORS.inkSoft,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  stampsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  stampChip: {
    borderWidth: 1.5,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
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
    borderWidth: 1,
    borderColor: '#d9cbb3',
    borderRadius: 9,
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
    width: 24,
  },
  rowName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.ink,
  },
  rowPts: {
    fontSize: 12.5,
    fontWeight: '900',
    color: COLORS.ink,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  secondaryBtn: {
    flex: 1,
    backgroundColor: '#efe3ce',
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 13,
    paddingVertical: 12,
    alignItems: 'center',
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
    alignItems: 'center',
  },
  primaryText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#fffdf7',
  },
  pressed: { transform: [{ scale: 0.97 }] },
});
