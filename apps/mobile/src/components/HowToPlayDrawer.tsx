import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { hapticSelect } from '../haptics';
import { COLORS } from '../theme';
import { LivingClover } from './LivingClover';
import { RankGlyph } from './RankGlyphAvatar';
import { ClockSmallIcon, TrophyIcon } from './UiIcons';

interface HowToPlayDrawerProps {
  onClose: () => void;
}

const STEPS = [
  {
    badge: '1 OF 4 · TWO CROWNS',
    title: 'Out-Think Everyone',
    body: 'The most points wins the match. Outlasting everyone earns the Last Clover award. The host can set the difficulty, which changes only how long the clock runs.',
  },
  {
    badge: '2 OF 4 · RARITY & RESCUE',
    title: 'Rare Words Beat Safe Ones',
    body: 'Common answers earn 1 pt, Clever 3 pts, Obscure 8 pts, Phantom 16 pts, and a first-ever Drawn Once earns 30 pts + permanent Ledger credit. Typos and shorthands rescue automatically on submit.',
  },
  {
    badge: '3 OF 4 · CLOCK & PRE-TYPING',
    title: 'Type Early, Strike on Your Turn',
    body: 'The long hand points at the active player while the short hand sweeps 360 degrees. Draft your word anytime while waiting, then hit DRAW! when the clock swings to you. Wrong guesses let you retry until time runs out.',
  },
  {
    badge: '4 OF 4 · LEAVES & PERKS',
    title: 'Fair Play Rules',
    body: 'In Same Prompt everyone answers at once: speed and rarity score, a shared answer pays half its rarity, and nobody is knocked out. In turn play: miss a turn, lose a leaf (5 is the most). Players near the top get +3s. On your last leaf you get extra grace. Stay on top for several questions to regrow a leaf. Knocked-out players hold no perk places, but can guess who goes next and vote on the next category. In live rooms, the first turn missed while disconnected is free.',
  },
];

export function HowToPlayDrawer({ onClose }: HowToPlayDrawerProps) {
  const [step, setStep] = useState(0);
  const current = STEPS[step]!;

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>How Wayward Works</Text>
        <Pressable onPress={onClose}>
          <Text style={styles.closeText}>Skip</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <View style={styles.visualRow}>
          {step === 0 && (
            <>
              <LivingClover leaves={4} size={34} />
              <RankGlyph ola={1650} size={46} isActive />
              <TrophyIcon size={30} color={COLORS.brassDark} />
            </>
          )}
          {step === 1 && (
            <View style={styles.tierRow}>
              {[
                { label: '1 pt', col: COLORS.rarity.common },
                { label: '3 pt', col: COLORS.rarity.clever },
                { label: '8 pt', col: COLORS.rarity.obscure },
                { label: '16 pt', col: COLORS.rarity.phantom },
                { label: '30 pt', col: COLORS.rarity.drawn_once },
              ].map((t) => (
                <View key={t.label} style={[styles.tierPill, { backgroundColor: t.col }]}>
                  <Text style={styles.tierPillText}>{t.label}</Text>
                </View>
              ))}
            </View>
          )}
          {step === 2 && (
            <>
              <ClockSmallIcon size={34} color={COLORS.brassDark} />
              <View style={styles.drawDemo}>
                <Text style={styles.drawDemoText}>DRAW!</Text>
              </View>
            </>
          )}
        </View>

        <Text style={styles.badge}>{current.badge}</Text>
        <Text style={styles.title}>{current.title}</Text>
        <Text style={styles.body}>{current.body}</Text>
      </View>

      <View style={styles.footer}>
        <View style={styles.dots}>
          {STEPS.map((_, idx) => (
            <Pressable
              key={idx}
              onPress={() => {
                hapticSelect();
                setStep(idx);
              }}
              style={[styles.dot, idx === step && styles.dotActive]}
            />
          ))}
        </View>

        <View style={styles.navBtns}>
          {step > 0 && (
            <Pressable
              onPress={() => {
                hapticSelect();
                setStep((s) => Math.max(0, s - 1));
              }}
              style={({ pressed }) => [styles.secBtn, pressed && styles.pressed]}
            >
              <Text style={styles.secBtnText}>Back</Text>
            </Pressable>
          )}
          <Pressable
            onPress={() => {
              hapticSelect();
              if (step < STEPS.length - 1) setStep((s) => s + 1);
              else onClose();
            }}
            style={({ pressed }) => [styles.priBtn, pressed && styles.pressed]}
          >
            <Text style={styles.priBtnText}>
              {step < STEPS.length - 1 ? 'Next' : 'Got It'}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: COLORS.ink,
  },
  closeText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.cloverDeep,
  },
  card: {
    backgroundColor: '#fffdf8',
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 16,
    padding: 14,
    gap: 8,
  },
  visualRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingVertical: 6,
  },
  tierRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
  },
  tierPill: {
    borderRadius: 99,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  tierPillText: {
    color: '#fffdf7',
    fontSize: 11,
    fontWeight: '900',
  },
  drawDemo: {
    backgroundColor: '#c53a27',
    borderWidth: 2,
    borderColor: COLORS.brass,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  drawDemoText: {
    color: '#fffdf7',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  badge: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.7,
    color: COLORS.brassDark,
  },
  title: {
    fontSize: 17,
    fontWeight: '900',
    color: COLORS.ink,
  },
  body: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.inkSoft,
    lineHeight: 18.5,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dots: {
    flexDirection: 'row',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 99,
    backgroundColor: '#d3c4ab',
  },
  dotActive: {
    width: 22,
    backgroundColor: COLORS.clover,
  },
  navBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  secBtn: {
    backgroundColor: '#efe3ce',
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  secBtnText: {
    fontSize: 13,
    fontWeight: '900',
    color: COLORS.ink,
  },
  priBtn: {
    backgroundColor: COLORS.clover,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 11,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  priBtnText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#fffdf7',
  },
  pressed: { transform: [{ scale: 0.96 }] },
});
