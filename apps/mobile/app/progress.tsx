import React, { useCallback, useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DEFAULT_STARTING_VP,
  EMPTY_PROGRESS_STATS,
  evaluateAchievements,
  getOlaRankProgress,
  VP_RANKS,
  type PlayerProgressStats,
} from '@deepcut/shared';
import { RankGlyph } from '../src/components/RankGlyphAvatar';
import { WebScreenFrame } from '../src/components/ObservatoryShell';
import {
  BackArrowIcon,
  CheckMarkIcon,
  StarSealIcon,
} from '../src/components/UiIcons';
import { loadGuestProfile, type GuestProfile } from '../src/profile';
import { loadProgressStats } from '../src/progress-store';
import { DEFAULT_LOCKER, loadLockerSelection, resolveActiveDeskTheme } from '../src/locker';
import { COLORS } from '../src/theme';

export default function ProgressAndAchievementsScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height && width >= 560;
  const [profile, setProfile] = useState<GuestProfile | null>(null);
  const [stats, setStats] = useState<PlayerProgressStats>(EMPTY_PROGRESS_STATS);
  const [locker, setLocker] = useState(DEFAULT_LOCKER);

  useEffect(() => {
    void loadGuestProfile(AsyncStorage).then(setProfile);
    void loadProgressStats(AsyncStorage).then(setStats);
    void loadLockerSelection(AsyncStorage).then(setLocker);
  }, []);

  const navigateBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  }, [router]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const active = document.activeElement;
      if (
        active instanceof HTMLElement &&
        (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable)
      ) {
        return;
      }
      navigateBack();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigateBack]);

  const vp = profile?.ola ?? DEFAULT_STARTING_VP;
  const activeTheme = resolveActiveDeskTheme(locker);
  const vpProgress = getOlaRankProgress(vp);
  const achievements = evaluateAchievements(stats);
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  return (
    <WebScreenFrame activeTab="profile">
    <SafeAreaView
      style={[
        styles.deskBg,
        { backgroundColor: Platform.OS === 'web' ? 'transparent' : activeTheme.wood.deskBg },
      ]}
    >
      <ScrollView
        contentContainerStyle={[styles.wrap, isLandscape && styles.wrapLandscape]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to Home Desk"
            onPress={navigateBack}
            style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
          >
            <BackArrowIcon size={16} color={COLORS.ink} />
            <Text style={styles.backText}>Home Desk</Text>
          </Pressable>
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <Pressable
              onPress={() => router.push('/profile' as Href)}
              style={({ pressed }) => [styles.lockerBtn, pressed && styles.pressed]}
            >
              <Text style={styles.lockerBtnText}>Dossier</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/locker' as Href)}
              style={({ pressed }) => [styles.lockerBtn, pressed && styles.pressed]}
            >
              <Text style={styles.lockerBtnText}>Locker</Text>
            </Pressable>
            <View style={styles.pillCount}>
              <Text style={styles.pillCountText}>
                {unlockedCount}/{achievements.length}
              </Text>
            </View>
          </View>
        </View>

        <View style={isLandscape ? styles.landscapeGrid : styles.portraitStack}>
          {/* VALORAN POINTS RANK TRACK */}
          <View style={[styles.card, isLandscape && styles.landscapeColLeft]}>
          <Text style={styles.heading}>Valoran Points Track</Text>
          <Text style={styles.sub}>
            Floor 900 VP · Start at 1200 VP · Solo climbs up to 1500, Circles climb all the way to Deskmaster.
          </Text>

          <View style={styles.trackHero}>
            <View style={styles.rankSide}>
              <RankGlyph ola={vpProgress.currentOla} size={50} />
              <Text style={styles.rankSideName}>{vpProgress.currentRank.label}</Text>
              <Text style={styles.rankSideVal}>{vpProgress.currentOla} VP</Text>
            </View>

            <View style={styles.barWrap}>
              <Text style={styles.barCaption}>
                {vpProgress.nextRank
                  ? `${vpProgress.pointsToNext} VP to ${vpProgress.nextRank.label}`
                  : 'Top Classroom Rank Reached'}
              </Text>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    { width: `${Math.max(8, Math.round(vpProgress.ratio * 100))}%` },
                  ]}
                />
              </View>
            </View>

            {vpProgress.nextRank && (
              <View style={[styles.rankSide, { opacity: 0.72 }]}>
                <RankGlyph ola={vpProgress.nextRank.minOla} size={46} />
                <Text style={styles.rankSideName}>{vpProgress.nextRank.label}</Text>
                <Text style={styles.rankSideVal}>{vpProgress.nextRank.minVp}+ VP</Text>
              </View>
            )}
          </View>

          {/* 6-Rank Visual Ladder */}
          <View style={styles.ladderRow}>
            {VP_RANKS.map((r) => {
              const reached = vp >= r.minVp;
              return (
                <View
                  key={r.id}
                  style={[styles.ladderChip, reached && styles.ladderChipOn]}
                >
                  <Text style={[styles.ladderName, reached && styles.ladderNameOn]}>
                    {r.label}
                  </Text>
                  <Text style={styles.ladderMin}>{r.minVp} VP</Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* ACHIEVEMENTS BOOK */}
        <View style={[styles.card, isLandscape && styles.landscapeColRight]}>
          <Text style={styles.heading}>Table Milestones</Text>
          <View style={styles.achList}>
            {achievements.map((a) => (
              <View
                key={a.id}
                style={[styles.achRow, a.unlocked && styles.achRowDone]}
              >
                <View style={[styles.achBadge, a.unlocked && styles.achBadgeDone]}>
                  {a.unlocked ? (
                    <CheckMarkIcon size={15} color="#fffdf7" />
                  ) : (
                    <StarSealIcon size={16} color={COLORS.brassDark} />
                  )}
                </View>

                <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                  <View style={styles.achHead}>
                    <Text style={styles.achTitle}>{a.title}</Text>
                    <Text style={styles.achFrac}>
                      {a.current}/{a.target}
                    </Text>
                  </View>
                  <Text style={styles.achDesc}>{a.description}</Text>
                  <View style={styles.achTrack}>
                    <View
                      style={[
                        styles.achFill,
                        a.unlocked && styles.achFillDone,
                        { width: `${Math.round(a.ratio * 100)}%` },
                      ]}
                    />
                  </View>
                </View>
              </View>
            ))}
          </View>
        </View>
        </View>
      </ScrollView>
    </SafeAreaView>
    </WebScreenFrame>
  );
}

const styles = StyleSheet.create({
  deskBg: { flex: 1, backgroundColor: COLORS.woodMid },
  wrap: { padding: 14, gap: 14, width: '100%', maxWidth: 1020, alignSelf: 'center' },
  wrapLandscape: { paddingHorizontal: 22, paddingVertical: 12 },
  portraitStack: { gap: 14 },
  landscapeGrid: { flexDirection: 'row', gap: 16, alignItems: 'flex-start' },
  landscapeColLeft: { flex: 0.95, minWidth: 0 },
  landscapeColRight: { flex: 1.05, minWidth: 0 },
  pressed: { transform: [{ scale: 0.97 }], opacity: 0.9 },
  topRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    backgroundColor: COLORS.boardPaper,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  backText: { fontSize: 13, fontWeight: '900', color: COLORS.ink },
  lockerBtn: {
    minHeight: 44,
    justifyContent: 'center',
    backgroundColor: COLORS.clover,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 7,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  lockerBtnText: { color: '#fffdf7', fontSize: 11.5, fontWeight: '900' },
  pillCount: {
    backgroundColor: COLORS.chalkBg,
    borderWidth: 1.5,
    borderColor: COLORS.brass,
    borderRadius: 99,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  pillCountText: { color: '#f4e6b4', fontSize: 11.5, fontWeight: '900' },
  card: {
    backgroundColor: COLORS.boardPaper,
    borderWidth: 3,
    borderColor: COLORS.ink,
    borderRadius: 22,
    padding: 16,
    gap: 12,
  },
  heading: { fontSize: 22, fontWeight: '900', color: COLORS.ink, letterSpacing: -0.4 },
  sub: { fontSize: 12.5, fontWeight: '600', color: COLORS.inkSoft, marginTop: -6 },
  trackHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#fffdf8',
    borderWidth: 2,
    borderColor: '#cbb99e',
    borderRadius: 16,
    padding: 12,
  },
  rankSide: { alignItems: 'center', width: 68 },
  rankSideName: { fontSize: 11, fontWeight: '900', color: COLORS.ink, marginTop: 2, textAlign: 'center' },
  rankSideVal: { fontSize: 10, fontWeight: '800', color: COLORS.inkSoft },
  barWrap: { flex: 1, minWidth: 0, gap: 6 },
  barCaption: { fontSize: 11.5, fontWeight: '900', color: COLORS.ink, textAlign: 'center' },
  barTrack: {
    height: 10,
    borderRadius: 99,
    backgroundColor: '#e9dec9',
    borderWidth: 1,
    borderColor: '#cbb99e',
    overflow: 'hidden',
  },
  barFill: { height: '100%', backgroundColor: COLORS.clover, borderRadius: 99 },
  ladderRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  ladderChip: {
    backgroundColor: '#efe5d3',
    borderWidth: 1.5,
    borderColor: '#d3c2a6',
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 5,
    alignItems: 'center',
  },
  ladderChipOn: {
    backgroundColor: '#eef8f0',
    borderColor: COLORS.clover,
  },
  ladderName: { fontSize: 11, fontWeight: '800', color: COLORS.inkSoft },
  ladderNameOn: { color: COLORS.cloverDeep },
  ladderMin: { fontSize: 9.5, fontWeight: '700', color: COLORS.inkSoft },
  achList: { gap: 9 },
  achRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#fffdf8',
    borderWidth: 1.5,
    borderColor: '#d3c4ab',
    borderRadius: 14,
    padding: 11,
  },
  achRowDone: {
    backgroundColor: '#eef8f0',
    borderColor: COLORS.clover,
  },
  achBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#efe3ce',
    borderWidth: 1.5,
    borderColor: '#cbb99e',
    alignItems: 'center',
    justifyContent: 'center',
  },
  achBadgeDone: {
    backgroundColor: COLORS.clover,
    borderColor: COLORS.cloverDeep,
  },
  achHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  achTitle: { fontSize: 14, fontWeight: '900', color: COLORS.ink, flexShrink: 1 },
  achFrac: { fontSize: 11.5, fontWeight: '900', color: COLORS.inkSoft },
  achDesc: { fontSize: 11.5, fontWeight: '600', color: COLORS.inkSoft },
  achTrack: {
    height: 6,
    borderRadius: 99,
    backgroundColor: '#e9dec9',
    overflow: 'hidden',
    marginTop: 2,
  },
  achFill: { height: '100%', backgroundColor: COLORS.brass, borderRadius: 99 },
  achFillDone: { backgroundColor: COLORS.clover },
});
