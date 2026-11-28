import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  getQuestionsForCategories,
  type CategoryId,
} from '@deepcut/shared';
import { CategoryBoardArt } from '../src/components/CategoryBoardArt';
import { LivingClover } from '../src/components/LivingClover';
import { WebScreenFrame } from '../src/components/ObservatoryShell';
import { PushBottomDrawer } from '../src/components/PushBottomDrawer';
import {
  BackArrowIcon,
  CheckMarkIcon,
  ForwardArrowIcon,
} from '../src/components/UiIcons';
import { hapticImpact, hapticSelect } from '../src/haptics';
import { resolveDeskComposition } from '../src/desk-composer';
import { CATEGORY_META, COLORS, WEB_ATLAS } from '../src/theme';

const ALL_CATEGORIES = Object.keys(CATEGORY_META) as CategoryId[];

const CATEGORY_BLURBS: Record<CategoryId, string> = {
  countries: 'Borders, bans, wartime alliances, and deep-cut geography.',
  sports: 'World Cup winners, rare stat feats, and multi-sport legends.',
  movies: 'One-word classics, Nolan twists, and animated worlds.',
  famous_people: 'Nobel minds, young rulers, and surnames turned into units.',
  music: 'Grammy trailblazers, halftime icons, and 30M-selling records.',
  superheroes: 'Powerless vigilantes, hammer-wielders, and comic deep cuts.',
  korea: 'K-Dramas, Joseon and Goryeo dynasties, royal titles, actors, and culture.',
  nigeria: 'States, Nollywood, Afrobeats icons, landmarks, and Nigerian heritage.',
  animals: 'Apex predators, ocean oddities, nocturnal hunters, and silhouette clues.',
  random: 'Wildcard grab-bag mixing unexpected trivia across every classroom desk.',
  computer_hardware: 'CPUs, GPUs, ports, memory architectures, and silicon legends.',
  computer_software: 'Languages, frameworks, OS kernels, protocols, and tech milestones.',
  history: 'World empires, African and Asian dynasties, treaties, and revolutions.',
  english: 'Synonyms, idioms, etymology, literary devices, and rare vocabulary.',
};

const NEW_CATEGORIES = new Set<CategoryId>([
  'nigeria',
  'animals',
  'random',
  'computer_hardware',
  'computer_software',
  'history',
  'english',
]);

const COMING_SOON_PACKS = [
  'Anime & Manga',
  'African Folklore',
  'Science & Space',
  'World Cuisine',
];

export default function CategoryGalleryScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height && width >= 560;
  const params = useLocalSearchParams<{ target?: 'solo' | 'circle'; cats?: string }>();

  const target = params.target === 'circle' ? 'circle' : 'solo';
  const initialSelected = useMemo<CategoryId[]>(() => {
    if (!params.cats) return ['countries', 'korea', 'movies'];
    const parsed = params.cats
      .split(',')
      .filter((c): c is CategoryId => c in CATEGORY_META);
    return parsed.length > 0 ? parsed : ['countries', 'korea'];
  }, [params.cats]);

  const [selected, setSelected] = useState<CategoryId[]>(initialSelected);
  const [focused, setFocused] = useState<CategoryId>(initialSelected[0] ?? 'korea');
  const [inspectOpen, setInspectOpen] = useState(false);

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
      if (inspectOpen) {
        setInspectOpen(false);
      } else {
        navigateBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspectOpen, navigateBack]);

  const focusedPrompts = useMemo(
    () => getQuestionsForCategories([focused]),
    [focused],
  );
  const samplePrompt = focusedPrompts[0];
  const totalFocusedAnswers = useMemo(
    () => focusedPrompts.reduce((sum, q) => sum + q.answers.length, 0),
    [focusedPrompts],
  );
  const deskComp = useMemo(
    () => resolveDeskComposition(selected, focused),
    [selected, focused],
  );

  const handleToggle = (cat: CategoryId) => {
    hapticSelect();
    setFocused(cat);
    setSelected((prev) => {
      if (prev.includes(cat)) {
        return prev.length > 1 ? prev.filter((c) => c !== cat) : prev;
      }
      return [...prev, cat];
    });
  };

  const handleLaunch = () => {
    hapticImpact(Haptics.ImpactFeedbackStyle.Medium);
    const catsParam = selected.join(',');
    if (target === 'solo') {
      router.replace({ pathname: '/solo', params: { cats: catsParam } });
    } else {
      router.replace({
        pathname: '/circle/[code]',
        params: { code: 'DESK', practice: '1', cats: catsParam },
      });
    }
  };

  const inspectorContent = (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View>
          <Text style={{ fontSize: 18, fontWeight: '900', color: COLORS.ink }}>
            {CATEGORY_META[focused].label} Prompts
          </Text>
          <Text style={{ fontSize: 12, fontWeight: '700', color: COLORS.inkSoft }}>
            {focusedPrompts.length} prompts · {totalFocusedAnswers}+ verified answers
          </Text>
        </View>
        <Pressable hitSlop={8} onPress={() => setInspectOpen(false)}>
          <Text style={{ fontSize: 13.5, fontWeight: '800', color: COLORS.clover }}>Done</Text>
        </Pressable>
      </View>

      {focusedPrompts.map((q) => (
        <View
          key={q.id}
          style={{
            backgroundColor: '#fffdf8',
            borderWidth: 1.5,
            borderColor: '#d3c4ab',
            borderRadius: 12,
            padding: 10,
            gap: 3,
          }}
        >
          <Text style={{ fontSize: 13, fontWeight: '900', color: COLORS.ink }}>{q.text}</Text>
          <Text style={{ fontSize: 11, fontWeight: '700', color: COLORS.inkSoft }}>
            {q.poolSize.toUpperCase()} POOL · {q.answers.length} curated answers
          </Text>
        </View>
      ))}
    </View>
  );

  return (
    <PushBottomDrawer
      open={inspectOpen}
      onClose={() => setInspectOpen(false)}
      drawerHeight={410}
      drawerContent={inspectorContent}
    >
    <WebScreenFrame activeTab="categories">
    <SafeAreaView style={[styles.deskBg, Platform.OS === 'web' && { backgroundColor: 'transparent' }]}>
      <View style={[styles.root, isLandscape && styles.rootLandscape]}>
        {/* LIVE BOARD PREVIEW PANE */}
        <View style={[styles.previewCol, isLandscape && styles.previewColLandscape]}>
          <View style={styles.topRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              onPress={navigateBack}
              style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
            >
              <BackArrowIcon size={16} color={COLORS.ink} />
              <Text style={styles.backText}>Back</Text>
            </Pressable>
            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <Pressable
                hitSlop={4}
                onPress={() => {
                  hapticSelect();
                  setSelected([focused]);
                }}
                style={styles.quickBtn}
              >
                <Text style={styles.quickBtnText}>1 Solo</Text>
              </Pressable>
              <Pressable
                hitSlop={4}
                onPress={() => {
                  hapticSelect();
                  setSelected(ALL_CATEGORIES);
                }}
                style={styles.quickBtn}
              >
                <Text style={styles.quickBtnText}>All {ALL_CATEGORIES.length}</Text>
              </Pressable>
              <View style={styles.countPill}>
                <Text style={styles.countText}>
                  {selected.length}/{ALL_CATEGORIES.length}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.miniBoard}>
            <CategoryBoardArt
              activeCategory={focused}
              categories={selected}
              showStickers
            />

            <View style={styles.previewCenter}>
              <View style={styles.previewBadgeRow}>
                <View
                  style={[
                    styles.previewCatTag,
                    { backgroundColor: CATEGORY_META[focused].tint },
                  ]}
                >
                  <Text style={styles.previewCatText}>{deskComp.title}</Text>
                </View>
                <LivingClover leaves={4} size={24} />
              </View>

              {samplePrompt && (
                <Pressable
                  onPress={() => {
                    hapticSelect();
                    setInspectOpen(true);
                  }}
                  style={styles.sampleChalk}
                >
                  <Text style={styles.sampleChalkMeta}>
                    {focusedPrompts.length} PROMPTS · {totalFocusedAnswers}+ ANSWERS · TAP TO INSPECT
                  </Text>
                  <Text style={styles.sampleChalkText}>{samplePrompt.text}</Text>
                </Pressable>
              )}
            </View>
          </View>
        </View>

        {/* SCROLLABLE CATEGORY DECK + COMING SOON BANNER */}
        <View style={styles.listCol}>
          <ScrollView
            contentContainerStyle={styles.listScroll}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.heading}>Choose Your Desks</Text>
            <Text style={styles.sub}>
              Pick 1 for a dedicated HD desk, 2 for a split blend, 3 to {ALL_CATEGORIES.length - 1} for a desk collage, or all {ALL_CATEGORIES.length} for the Grand Playing Desk.
            </Text>

            <View style={styles.deck}>
              {ALL_CATEGORIES.map((cat) => {
                const isSelected = selected.includes(cat);
                const isFocused = focused === cat;
                const promptCount = getQuestionsForCategories([cat]).length;
                const meta = CATEGORY_META[cat];

                return (
                  <Pressable
                    key={cat}
                    onPress={() => handleToggle(cat)}
                    style={({ pressed }) => [
                      styles.catRow,
                      isFocused && styles.catRowFocused,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View
                      style={[
                        styles.swatch,
                        { backgroundColor: meta.tint, borderColor: meta.accent },
                      ]}
                    >
                      <Text style={[styles.swatchLetter, { color: meta.accent }]}>
                        {meta.label.slice(0, 2).toUpperCase()}
                      </Text>
                    </View>

                    <View style={{ flex: 1, minWidth: 0 }}>
                      <View style={styles.catTitleRow}>
                        <Text style={styles.catTitle}>{meta.label}</Text>
                        {NEW_CATEGORIES.has(cat) && (
                          <View style={styles.newPill}>
                            <Text style={styles.newPillText}>NEW</Text>
                          </View>
                        )}
                        <Text style={styles.catCount}>{promptCount} packs</Text>
                      </View>
                      <Text style={styles.catBlurb}>{CATEGORY_BLURBS[cat]}</Text>
                    </View>

                    <View style={[styles.checkBox, isSelected && styles.checkBoxOn]}>
                      {isSelected && <CheckMarkIcon size={13} color="#fffdf7" />}
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {/* CUSTOM PROMPT DECK BUILDER CTA */}
            <Pressable
              onPress={() => {
                hapticSelect();
                router.push('/create-pack' as Href);
              }}
              style={({ pressed }) => [styles.customBuilderCard, pressed && styles.pressed]}
            >
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text style={styles.customBuilderKicker}>CREATE YOUR OWN</Text>
                <Text style={styles.customBuilderTitle}>Custom Prompt Deck Builder</Text>
                <Text style={styles.customBuilderSub}>
                  Write custom prompts & answers for friends or class, then play them in Solo or Practice Desk.
                </Text>
              </View>
              <View style={styles.customBuilderArrow}>
                <ForwardArrowIcon size={16} color="#f5d87a" />
              </View>
            </Pressable>

            {/* MORE COMING SOON BANNER */}
            <View style={styles.comingSoonBanner}>
              <View style={styles.comingSoonHeader}>
                <Text style={styles.comingSoonTitle}>More Categories Coming Soon</Text>
                <View style={styles.comingSoonStamp}>
                  <Text style={styles.comingSoonStampText}>IN THE WORKS</Text>
                </View>
              </View>
              <Text style={styles.comingSoonSub}>
                Fresh illustrated boards and deep-cut rarity packs are being drafted for future tables:
              </Text>
              <View style={styles.teaserRow}>
                {COMING_SOON_PACKS.map((name) => (
                  <View key={name} style={styles.teaserPill}>
                    <Text style={styles.teaserText}>{name}</Text>
                  </View>
                ))}
              </View>
            </View>
          </ScrollView>

          <Pressable
            onPress={handleLaunch}
            style={({ pressed }) => [styles.launchBtn, pressed && styles.pressed]}
          >
            <Text style={styles.launchText}>
              {target === 'solo'
                ? `Play Solo with ${selected.length} ${selected.length === 1 ? 'Category' : 'Categories'}`
                : `Open Desk with ${selected.length} ${selected.length === 1 ? 'Category' : 'Categories'}`}
            </Text>
            <ForwardArrowIcon size={18} color="#f5d87a" />
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
    </WebScreenFrame>
    </PushBottomDrawer>
  );
}

const styles = StyleSheet.create({
  deskBg: { flex: 1, backgroundColor: COLORS.woodMid },
  root: {
    flex: 1,
    width: '100%',
    maxWidth: 1020,
    alignSelf: 'center',
    padding: 12,
    gap: 12,
  },
  rootLandscape: { flexDirection: 'row' },
  previewCol: { gap: 8, minWidth: 0 },
  previewColLandscape: { width: '44%' },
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
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 8,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  backText: { fontSize: 13, fontWeight: '900', color: COLORS.ink },
  quickBtn: {
    minHeight: 34,
    justifyContent: 'center',
    borderBottomWidth: 1.5,
    borderBottomColor: Platform.OS === 'web' ? WEB_ATLAS.brassBorder : COLORS.ink,
    paddingHorizontal: 4,
    paddingVertical: 4,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  quickBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: Platform.OS === 'web' ? WEB_ATLAS.inkPrimary : COLORS.ink,
  },
  countPill: {
    borderBottomWidth: 1.5,
    borderBottomColor: WEB_ATLAS.brass,
    paddingHorizontal: 3,
    paddingVertical: 4,
  },
  countText: { color: Platform.OS === 'web' ? WEB_ATLAS.goldInk : '#f4e6b4', fontSize: 12, fontWeight: '800' },
  miniBoard: {
    height: 224,
    backgroundColor: COLORS.boardPaper,
    borderWidth: 3,
    borderColor: COLORS.ink,
    borderRadius: 20,
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'center',
    padding: 16,
  },
  previewCenter: {
    gap: 8,
    marginBottom: 22,
  },
  previewBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  previewCatTag: {
    borderWidth: 1.5,
    borderColor: COLORS.ink,
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  previewCatText: { fontSize: 11.5, fontWeight: '900', color: COLORS.ink },
  sampleChalk: {
    backgroundColor: COLORS.chalkBg,
    borderWidth: 2.5,
    borderColor: COLORS.chalkFrame,
    borderRadius: 13,
    padding: 10,
    gap: 3,
  },
  sampleChalkMeta: {
    color: '#f4e6b4',
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  sampleChalkText: {
    color: COLORS.chalkText,
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 18,
  },
  listCol: { flex: 1, minWidth: 0, gap: 10 },
  listScroll: { gap: 10, paddingBottom: 8 },
  heading: {
    fontSize: 22,
    fontWeight: '900',
    color: Platform.OS === 'web' ? WEB_ATLAS.inkPrimary : '#23170d',
    letterSpacing: -0.4,
  },
  sub: {
    fontSize: 12.5,
    fontWeight: '700',
    color: Platform.OS === 'web' ? WEB_ATLAS.inkSecondary : '#4e3118',
    marginTop: -6,
  },
  deck: { gap: 8 },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.boardPaper,
    borderWidth: 2,
    borderColor: '#b9a789',
    borderRadius: 15,
    padding: 10,
  },
  catRowFocused: {
    borderColor: COLORS.ink,
    backgroundColor: '#fffdf8',
  },
  swatch: {
    width: 40,
    height: 40,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchLetter: { fontSize: 13, fontWeight: '900' },
  catTitleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  catTitle: { fontSize: 14.5, fontWeight: '900', color: COLORS.ink },
  newPill: {
    backgroundColor: COLORS.rarity.drawn_once,
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  newPillText: { color: '#fffdf7', fontSize: 9, fontWeight: '900' },
  catCount: { fontSize: 11, fontWeight: '700', color: COLORS.inkSoft, marginLeft: 'auto' },
  catBlurb: { fontSize: 11.5, fontWeight: '600', color: COLORS.inkSoft, marginTop: 2 },
  checkBox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: '#b9a789',
    backgroundColor: '#efe7d8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxOn: {
    backgroundColor: COLORS.clover,
    borderColor: COLORS.cloverDeep,
  },
  customBuilderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.chalkBg,
    borderWidth: 2,
    borderColor: COLORS.brass,
    borderRadius: 16,
    padding: 14,
    marginTop: 4,
  },
  customBuilderKicker: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#f5d87a',
    letterSpacing: 1.2,
  },
  customBuilderTitle: { fontSize: 15.5, fontWeight: '900', color: '#fffdf7' },
  customBuilderSub: { fontSize: 12, fontWeight: '600', color: '#cfe0d4', lineHeight: 16 },
  customBuilderArrow: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(245, 216, 122, 0.16)',
    borderWidth: 1.5,
    borderColor: COLORS.brass,
    alignItems: 'center',
    justifyContent: 'center',
  },
  comingSoonBanner: {
    backgroundColor: '#efe3ce',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#8a5b32',
    borderRadius: 16,
    padding: 14,
    gap: 8,
    marginTop: 4,
  },
  comingSoonHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  comingSoonTitle: { fontSize: 15, fontWeight: '900', color: COLORS.ink },
  comingSoonStamp: {
    borderWidth: 1.5,
    borderColor: '#8a5b32',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  comingSoonStampText: { fontSize: 9, fontWeight: '900', color: '#6f4623' },
  comingSoonSub: { fontSize: 12, fontWeight: '600', color: COLORS.inkSoft, lineHeight: 17 },
  teaserRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  teaserPill: {
    backgroundColor: 'rgba(255, 253, 248, 0.72)',
    borderWidth: 1,
    borderColor: '#c9b799',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  teaserText: { fontSize: 11, fontWeight: '800', color: COLORS.inkSoft },
  launchBtn: {
    minHeight: 48,
    backgroundColor: COLORS.clover,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    borderRadius: 15,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  launchText: { color: '#fffdf7', fontSize: 15, fontWeight: '900' },
  pressed: { transform: [{ scale: 0.97 }] },
});
