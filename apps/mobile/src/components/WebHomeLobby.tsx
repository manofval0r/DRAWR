import React, { useEffect, useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter, type Href } from 'expo-router';
import {
  ALL_QUESTION_PACKS,
  type BotPersonaId,
  type CategoryId,
  type CircleSummary,
  type TurnMode,
} from '@deepcut/shared';
import Svg, { Path } from 'react-native-svg';
import { CATEGORY_META, WEB_ATLAS } from '../theme';
import { ObservatoryShell, WaywardBrandGlyph } from './ObservatoryShell';
import { CategoryDeskCarousel } from './web-bits/CategoryDeskCarousel';
import { PixelCard } from './web-bits/PixelCard';
import { ClickSparkLayer, DecryptedText, StarBorderButton } from './web-bits/TactileControls';

const VALOR_PORTRAIT = require('../../assets/bots/valor.jpg');
const LOKI_PORTRAIT = require('../../assets/bots/loki.jpg');
const ALL_CATEGORIES = Object.keys(CATEGORY_META) as CategoryId[];
const CORE_MIX: CategoryId[] = ['countries', 'korea', 'movies', 'nigeria', 'animals', 'sports'];

export interface WebHomeLobbyProps {
  username: string;
  vp: number;
  rankLabel: string;
  streakDays: number;
  freezeCount: number;
  serverStatus: 'checking' | 'live' | 'offline';
  publicCircles: CircleSummary[];
  joinCode: string;
  onChangeJoinCode: (v: string) => void;
  onJoinCode: () => void;
  selectedCats: CategoryId[];
  onToggleCategory: (cat: CategoryId) => void;
  onSetSelectedCats: (cats: CategoryId[]) => void;
  mode: TurnMode;
  onSetMode: (m: TurnMode) => void;
  maxPlayers: number;
  onSetMaxPlayers: (n: number) => void;
  isPublic: boolean;
  onSetIsPublic: (p: boolean) => void;
  creatingCircle: boolean;
  onHostCircle: () => void;
  onOpenRules: () => void;
  onOpenSettings: () => void;
  onStartSoloBot: (bot: BotPersonaId) => void;
}

export function WebHomeLobby({
  vp,
  rankLabel,
  streakDays,
  freezeCount,
  serverStatus,
  publicCircles,
  joinCode,
  onChangeJoinCode,
  onJoinCode,
  selectedCats,
  onToggleCategory,
  onSetSelectedCats,
  mode,
  onSetMode,
  maxPlayers,
  onSetMaxPlayers,
  isPublic,
  onSetIsPublic,
  creatingCircle,
  onHostCircle,
  onOpenRules,
  onOpenSettings,
  onStartSoloBot,
}: WebHomeLobbyProps) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 960;
  const isCompact = width < 640;
  const [hostModalOpen, setHostModalOpen] = useState(false);

  useEffect(() => {
    if (!hostModalOpen || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !creatingCircle) setHostModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hostModalOpen, creatingCircle]);

  const statusText =
    serverStatus === 'live'
      ? 'Edge Cloud Connected'
      : serverStatus === 'checking'
        ? 'Connecting to Edge Cloud...'
        : 'Reconnecting to Edge Cloud...';

  const statusDotColor =
    serverStatus === 'live' ? '#48c278' : serverStatus === 'checking' ? WEB_ATLAS.brass : '#e05a47';

  return (
    <ObservatoryShell activeTab="home">
      <ClickSparkLayer>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[styles.contentWrap, isCompact && styles.contentWrapCompact]}
          showsVerticalScrollIndicator={false}
        >
        {/* BORDERLESS INLINE IDENTITY + PROFILE ROW (NO TOP NAVBAR CHROME) */}
        <View style={styles.lobbyHeader}>
          <View style={styles.brandRow}>
            <WaywardBrandGlyph size={30} />
            <Text style={styles.brandWord}>WAYWARD</Text>
          </View>
          <View style={styles.topChipsRow}>
            <Pressable
              onPress={() => router.push('/progress' as Href)}
              style={({ pressed }) => [styles.chipGold, pressed && styles.pressed]}
            >
              <Text style={styles.chipGoldText}>
                {vp.toLocaleString()} VP · {rankLabel}
              </Text>
            </Pressable>
            {!isCompact && (
              <Pressable
                onPress={() => router.push('/daily-leaderboard' as Href)}
                style={({ pressed }) => [styles.chipEmerald, pressed && styles.pressed]}
              >
                <Text style={styles.chipEmeraldText}>{streakDays}d Streak</Text>
              </Pressable>
            )}
            <Pressable
              onPress={() => router.push('/profile' as Href)}
              style={({ pressed }) => [styles.profilePill, pressed && styles.pressed]}
            >
              <Text style={styles.profilePillText}>Profile</Text>
            </Pressable>
          </View>
        </View>
        {/* 2-COLUMN ASYMMETRIC HERO + RIVAL DUELS */}
        <View style={[styles.heroGrid, !isWide && styles.heroGridStack]}>
          {/* Left Hero Deck (2D Pixel-Shimmer Brass Folio) */}
          <PixelCard variant="brass" tilt={false} brackets style={{ flex: 1.15 }}>
            <View style={styles.heroDeckInner}>
              <View style={styles.heroTopRow}>
                <View style={styles.statusPill}>
                  <View style={[styles.statusDot, { backgroundColor: statusDotColor }]} />
                  <Text style={styles.statusText}>{statusText}</Text>
                </View>
                <Text style={styles.packMetaText}>
                  {ALL_QUESTION_PACKS.length} curated packs · 14 desks
                </Text>
              </View>

              <DecryptedText
                text="Beat the clock with answers nobody else thinks of."
                style={{
                  color: WEB_ATLAS.inkPrimary,
                  fontSize: isCompact ? 28 : 38,
                  lineHeight: isCompact ? '32px' : '43px',
                  fontWeight: 700,
                  fontFamily: WEB_ATLAS.fontEditorial,
                  letterSpacing: '-0.015em',
                }}
              />
              <Text style={styles.heroSub}>
                Pick one painted category desk or mix several together. Guard your living clover before the brass hand stops.
              </Text>

              <View style={[styles.heroActions, isCompact && styles.heroActionsStack]}>
                <StarBorderButton
                  label="Host a Circle"
                  onPress={() => setHostModalOpen(true)}
                  fullWidth={isCompact}
                  accessibilityLabel="Host a Circle"
                />

                <View style={styles.joinRow}>
                  <TextInput
                    value={joinCode}
                    onChangeText={onChangeJoinCode}
                    onSubmitEditing={onJoinCode}
                    placeholder="Room code (e.g. WYR4K)"
                    placeholderTextColor={WEB_ATLAS.inkMuted}
                    autoCapitalize="characters"
                    maxLength={6}
                    accessibilityLabel="Join room code"
                    style={styles.joinInput}
                  />
                  <Pressable
                    onPress={onJoinCode}
                    style={({ pressed }) => [styles.btnGhost, pressed && styles.pressed]}
                  >
                    <Text style={styles.btnGhostText}>Join</Text>
                  </Pressable>
                </View>
              </View>

              {/* Open Public Tables */}
              <View style={styles.tablesBlock}>
                <Text style={styles.sectionH3}>OPEN CIRCLES LIVE NOW</Text>
                {publicCircles.length === 0 ? (
                  <View style={styles.emptyTables}>
                    <Text style={styles.emptyTablesTitle}>No public circles seated right now</Text>
                    <Text style={styles.emptyTablesSub}>
                      Host a Circle above — you get an instant shareable code &amp; link in one tap.
                    </Text>
                  </View>
                ) : (
                  <View style={{ gap: 6 }}>
                    {publicCircles.slice(0, 4).map((table) => (
                      <Pressable
                        key={table.code}
                        onPress={() =>
                          router.push({ pathname: '/c/[code]', params: { code: table.code } } as Href)
                        }
                        style={({ pressed }) => [styles.tableRow, pressed && styles.pressed]}
                      >
                        <View style={styles.tableRowLeft}>
                          <View style={styles.liveDot} />
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={styles.tableTitle} numberOfLines={1}>
                              <Text style={styles.tableCode}>#{table.code}</Text> · {table.title}
                            </Text>
                            <Text style={styles.tableSub} numberOfLines={1}>
                              {table.categories
                                .slice(0, 3)
                                .map((c) => CATEGORY_META[c]?.label ?? c)
                                .join(' · ')}
                              {table.categories.length > 3 ? ` +${table.categories.length - 3}` : ''}
                            </Text>
                          </View>
                        </View>
                        <View style={styles.tableBadge}>
                          <Text style={styles.tableBadgeText}>
                            {table.playerCount}/{table.maxPlayers} seated
                          </Text>
                        </View>
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
            </View>
          </PixelCard>

          {/* Right Solo Rivals Panel */}
          <View style={styles.rivalsCol}>
            <View style={styles.rivalsHeader}>
              <Text style={styles.sectionH3}>SOLO DUEL — CHOOSE YOUR RIVAL</Text>
              <Pressable onPress={() => router.push('/solo' as Href)}>
                <Text style={styles.linkBrass}>Open Solo →</Text>
              </Pressable>
            </View>

            <View style={[styles.rivalsPair, isCompact && styles.rivalsPairStack]}>
              {/* Valor Card: 2D Emerald Pixel Mosaic + 3D Tilt + Cursor Spotlight */}
              <PixelCard
                variant="emerald"
                tilt
                brackets
                style={{ flex: 1 }}
                onPress={() => onStartSoloBot('valor')}
                accessibilityLabel="Duel Valor — Steady Clock 1.0x"
              >
                <View style={styles.rivalCardInner}>
                  <View style={styles.portraitRingValor}>
                    <Image source={VALOR_PORTRAIT} style={styles.portraitImg} resizeMode="cover" />
                  </View>
                  <Text style={styles.rivalName}>Valor</Text>
                  <View style={styles.chipEmerald}>
                    <Text style={styles.chipEmeraldText}>Steady Clock · 1.0×</Text>
                  </View>
                  <Text style={styles.rivalCopy}>
                    Patient 1v1 mentor on a painted desk. Full turn clock and calm feedback.
                  </Text>
                  <View style={styles.rivalCtaValor}>
                    <Text style={styles.rivalCtaText}>Duel Valor →</Text>
                  </View>
                </View>
              </PixelCard>

              {/* Loki Card: 2D Crimson Pixel Sparks + Crackling Electric Border + 3D Tilt */}
              <PixelCard
                variant="crimson"
                tilt
                electric
                brackets
                style={{ flex: 1 }}
                onPress={() => onStartSoloBot('loki')}
                accessibilityLabel="Duel Loki — Siphon -1.5s 1.25x"
              >
                <View style={styles.rivalCardInner}>
                  <View style={styles.portraitRingLoki}>
                    <Image source={LOKI_PORTRAIT} style={styles.portraitImg} resizeMode="cover" />
                  </View>
                  <Text style={styles.rivalName}>Loki</Text>
                  <View style={styles.chipCrimson}>
                    <Text style={styles.chipCrimsonText}>Siphon -1.5s · 1.25×</Text>
                  </View>
                  <Text style={styles.rivalCopy}>
                    Clockwork trickster who steals 1.5s off your dial on hot streaks.
                  </Text>
                  <View style={styles.rivalCtaLoki}>
                    <Text style={styles.rivalCtaText}>Duel Loki →</Text>
                  </View>
                </View>
              </PixelCard>
            </View>

            {/* Quick Utility Strip */}
            <View style={styles.utilityRow}>
              <Pressable
                onPress={() => router.push('/ledger' as Href)}
                style={({ pressed }) => [styles.utilBtn, pressed && styles.pressed]}
              >
                <Text style={styles.utilBtnText}>Ledger</Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/locker' as Href)}
                style={({ pressed }) => [styles.utilBtn, pressed && styles.pressed]}
              >
                <Text style={styles.utilBtnText}>Locker</Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/create-pack' as Href)}
                style={({ pressed }) => [styles.utilBtn, pressed && styles.pressed]}
              >
                <Text style={styles.utilBtnText}>Pack Studio</Text>
              </Pressable>
              <Pressable
                onPress={onOpenRules}
                style={({ pressed }) => [styles.utilBtn, pressed && styles.pressed]}
              >
                <Text style={styles.utilBtnText}>How to Play</Text>
              </Pressable>
              <Pressable
                onPress={onOpenSettings}
                style={({ pressed }) => [styles.utilBtn, pressed && styles.pressed]}
              >
                <Text style={styles.utilBtnText}>Settings</Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* DAILY CHALKBOARD SPOTLIGHT */}
        <PixelCard variant="brass" tilt={false} brackets>
          <View style={[styles.dailySpotlight, isCompact && styles.dailySpotlightStack]}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.sectionH3}>DAILY CHALKBOARD · 5 SHARED PROMPTS</Text>
              <Text style={styles.dailyTitle}>
                Today&apos;s Global Chalkboard
                {streakDays > 0 ? ` · ${streakDays}-Day Streak` : ''}
              </Text>
              <Text style={styles.dailySub}>
                Everyone gets the same 5 prompts. Hold a 4-leaf clover to earn streak freeze shields ({freezeCount} stored).
              </Text>
            </View>
            <View style={styles.dailyActions}>
              <StarBorderButton
                label="Play Today's 5"
                onPress={() =>
                  router.push({ pathname: '/solo', params: { mode: 'daily' } } as Href)
                }
              />
              <Pressable
                onPress={() => router.push('/daily-leaderboard' as Href)}
                style={({ pressed }) => [styles.btnGhost, pressed && styles.pressed]}
              >
                <Text style={styles.btnGhostText}>Standings</Text>
              </Pressable>
            </View>
          </View>
        </PixelCard>

        {/* INTERACTIVE 14-DESK PAINTED CATEGORY CAROUSEL */}
        <PixelCard variant="brass" tilt={false} brackets>
          <View style={styles.atlasBox}>
            <CategoryDeskCarousel
              onSelectCategory={(cat) =>
                router.push({ pathname: '/categories', params: { cats: cat } } as Href)
              }
              onExploreAll={() => router.push('/categories' as Href)}
            />
          </View>
        </PixelCard>
        </ScrollView>
      </ClickSparkLayer>

      {/* SIMPLE 1-PAGE MULTI-CATEGORY HOST CIRCLE MODAL */}
      <Modal
        visible={hostModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!creatingCircle) setHostModalOpen(false);
        }}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => !creatingCircle && setHostModalOpen(false)}
          />
          <View style={styles.hostSheet}>
            <View style={styles.hostHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.hostTitle}>Open a Circle</Text>
                <Text style={styles.hostSub}>
                  Pick one or more categories, then drop straight into your table with a shareable code &amp; link.
                </Text>
              </View>
              <Pressable
                disabled={creatingCircle}
                onPress={() => setHostModalOpen(false)}
                style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Close Host Circle modal"
              >
                <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M18 6L6 18M6 6l12 12"
                    stroke={WEB_ATLAS.inkSecondary}
                    strokeWidth={2.2}
                    strokeLinecap="round"
                  />
                </Svg>
              </Pressable>
            </View>

            {/* MULTI-CATEGORY PICKER */}
            <View style={{ gap: 8 }}>
              <View style={styles.catLabelRow}>
                <Text style={styles.fieldLabel}>
                  CATEGORIES ({selectedCats.length}/{ALL_CATEGORIES.length} SELECTED)
                </Text>
                <View style={styles.presetRow}>
                  <Pressable
                    onPress={() => onSetSelectedCats(CORE_MIX)}
                    style={({ pressed }) => [styles.miniPreset, pressed && styles.pressed]}
                  >
                    <Text style={styles.miniPresetText}>Core 6</Text>
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      onSetSelectedCats(
                        selectedCats.length === ALL_CATEGORIES.length
                          ? ['countries', 'movies', 'korea']
                          : [...ALL_CATEGORIES],
                      )
                    }
                    style={({ pressed }) => [styles.miniPreset, pressed && styles.pressed]}
                  >
                    <Text style={styles.miniPresetText}>
                      {selectedCats.length === ALL_CATEGORIES.length ? 'Reset 3' : 'Select All 14'}
                    </Text>
                  </Pressable>
                </View>
              </View>

              <View style={styles.segRow}>
                {ALL_CATEGORIES.map((cat) => {
                  const active = selectedCats.includes(cat);
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => onToggleCategory(cat)}
                      style={({ pressed }) => [
                        styles.segOpt,
                        active && styles.segOptActive,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={[styles.segOptText, active && styles.segOptTextActive]}>
                        {CATEGORY_META[cat].label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* TURN ORDER + ACCESS + SEATS */}
            <View style={styles.optionsGrid}>
              <View style={styles.optCol}>
                <Text style={styles.fieldLabel}>TURN ORDER</Text>
                <View style={styles.segRow}>
                  {(['sequence', 'random'] as const).map((m) => (
                    <Pressable
                      key={m}
                      onPress={() => onSetMode(m)}
                      style={({ pressed }) => [
                        styles.segOpt,
                        mode === m && styles.segOptActive,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={[styles.segOptText, mode === m && styles.segOptTextActive]}>
                        {m === 'sequence' ? 'Clockwise' : 'Random'}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <View style={styles.optCol}>
                <Text style={styles.fieldLabel}>ROOM ACCESS</Text>
                <View style={styles.segRow}>
                  <Pressable
                    onPress={() => onSetIsPublic(true)}
                    style={({ pressed }) => [
                      styles.segOpt,
                      isPublic && styles.segOptActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={[styles.segOptText, isPublic && styles.segOptTextActive]}>
                      Public
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => onSetIsPublic(false)}
                    style={({ pressed }) => [
                      styles.segOpt,
                      !isPublic && styles.segOptActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={[styles.segOptText, !isPublic && styles.segOptTextActive]}>
                      Code Only
                    </Text>
                  </Pressable>
                </View>
              </View>

              <View style={styles.optCol}>
                <Text style={styles.fieldLabel}>MAX SEATS</Text>
                <View style={styles.segRow}>
                  {[4, 6, 8, 10].map((n) => (
                    <Pressable
                      key={n}
                      onPress={() => onSetMaxPlayers(n)}
                      style={({ pressed }) => [
                        styles.segOpt,
                        maxPlayers === n && styles.segOptActive,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={[styles.segOptText, maxPlayers === n && styles.segOptTextActive]}>
                        {n}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            </View>

            {/* INSTANT SHARE PREVIEW */}
            <View style={styles.sharePreviewBox}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.sharePreviewLabel}>Your instant invite link</Text>
                <Text style={styles.sharePreviewUrl} numberOfLines={1}>
                  waywarrd.pages.dev/c/… (auto-copied on open)
                </Text>
              </View>
              <View style={styles.chipEmerald}>
                <Text style={styles.chipEmeraldText}>1-Tap Link</Text>
              </View>
            </View>

            <StarBorderButton
              disabled={creatingCircle}
              fullWidth
              label={creatingCircle ? 'Opening Circle...' : 'Open Circle & Copy Invite Link'}
              onPress={() => {
                setHostModalOpen(false);
                onHostCircle();
              }}
            />
          </View>
        </View>
      </Modal>
    </ObservatoryShell>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.88, transform: [{ scale: 0.98 }] },
  lobbyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandWord: {
    color: WEB_ATLAS.inkPrimary,
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: 2.6,
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontDisplay } }),
  },
  profilePill: {
    minHeight: 32,
    paddingHorizontal: 13,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: WEB_ATLAS.hairline,
    backgroundColor: WEB_ATLAS.surfaceSubtle,
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  profilePillText: { color: WEB_ATLAS.inkPrimary, fontSize: 12, fontWeight: '600' },
  topChipsRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  chipGold: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 99,
    backgroundColor: WEB_ATLAS.goldBg,
    borderWidth: 1,
    borderColor: WEB_ATLAS.goldBorder,
  },
  chipGoldText: { color: WEB_ATLAS.goldInk, fontSize: 12, fontWeight: '700' },
  chipEmerald: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: WEB_ATLAS.emeraldBg,
    borderWidth: 1,
    borderColor: WEB_ATLAS.emeraldBorder,
  },
  chipEmeraldText: { color: WEB_ATLAS.emeraldInk, fontSize: 11.5, fontWeight: '700' },
  chipCrimson: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: WEB_ATLAS.crimsonBg,
    borderWidth: 1,
    borderColor: WEB_ATLAS.crimsonBorder,
  },
  chipCrimsonText: { color: WEB_ATLAS.crimsonInk, fontSize: 11.5, fontWeight: '700' },

  contentWrap: {
    width: '100%',
    maxWidth: 1240,
    alignSelf: 'center',
    paddingHorizontal: 26,
    paddingVertical: 22,
    gap: 18,
  },
  contentWrapCompact: {
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 14,
  },
  folioPanel: {
    borderRadius: 18,
    backgroundColor: WEB_ATLAS.surfaceFolio,
    borderWidth: 1,
    borderColor: WEB_ATLAS.hairline,
    ...Platform.select({
      web: { backdropFilter: 'blur(14px)' } as object,
    }),
  },
  heroGrid: {
    flexDirection: 'row',
    gap: 18,
    alignItems: 'stretch',
  },
  heroGridStack: {
    flexDirection: 'column',
  },
  heroDeckInner: {
    flex: 1,
    padding: 24,
    gap: 16,
  },
  rivalCardInner: {
    flex: 1,
    padding: 18,
    alignItems: 'center',
    gap: 10,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: WEB_ATLAS.surfaceSubtle,
    borderWidth: 1,
    borderColor: WEB_ATLAS.hairline,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { color: WEB_ATLAS.inkSecondary, fontSize: 12, fontWeight: '600' },
  packMetaText: { color: WEB_ATLAS.inkMuted, fontSize: 12, fontWeight: '600' },
  heroH1: {
    color: WEB_ATLAS.inkPrimary,
    fontSize: 38,
    lineHeight: 42,
    fontWeight: '700',
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontEditorial } }),
  },
  heroH1Compact: { fontSize: 28, lineHeight: 32 },
  heroSub: {
    color: WEB_ATLAS.inkSecondary,
    fontSize: 14.5,
    lineHeight: 21,
    maxWidth: 520,
  },
  heroActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  heroActionsStack: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  btnBrass: {
    minHeight: 44,
    paddingHorizontal: 22,
    borderRadius: 12,
    backgroundColor: WEB_ATLAS.brass,
    borderWidth: 1,
    borderColor: WEB_ATLAS.brassBright,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  btnBrassText: {
    color: '#0b1220',
    fontSize: 14,
    fontWeight: '700',
  },
  btnGhost: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: WEB_ATLAS.surfaceSubtle,
    borderWidth: 1,
    borderColor: WEB_ATLAS.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  btnGhostText: {
    color: WEB_ATLAS.inkPrimary,
    fontSize: 13.5,
    fontWeight: '600',
  },
  joinRow: {
    flex: 1,
    minWidth: 210,
    flexDirection: 'row',
    gap: 8,
  },
  joinInput: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(6, 12, 24, 0.72)',
    borderWidth: 1,
    borderColor: WEB_ATLAS.hairline,
    color: WEB_ATLAS.inkPrimary,
    fontSize: 14,
    fontWeight: '600',
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontMono } }),
  },
  tablesBlock: {
    marginTop: 4,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: WEB_ATLAS.hairline,
    gap: 10,
  },
  sectionH3: {
    color: WEB_ATLAS.brassBright,
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 1.5,
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontDisplay } }),
  },
  emptyTables: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: WEB_ATLAS.brassBorder,
    backgroundColor: WEB_ATLAS.surfaceSubtle,
    gap: 3,
  },
  emptyTablesTitle: { color: WEB_ATLAS.inkPrimary, fontSize: 13, fontWeight: '700' },
  emptyTablesSub: { color: WEB_ATLAS.inkSecondary, fontSize: 12 },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: WEB_ATLAS.surfaceSubtle,
    borderWidth: 1,
    borderColor: WEB_ATLAS.hairline,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  tableRowLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#48c278' },
  tableTitle: { color: WEB_ATLAS.inkPrimary, fontSize: 13.5, fontWeight: '700' },
  tableCode: { color: WEB_ATLAS.goldInk },
  tableSub: { color: WEB_ATLAS.inkSecondary, fontSize: 12 },
  tableBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: 'rgba(6, 12, 24, 0.72)',
    borderWidth: 1,
    borderColor: WEB_ATLAS.hairline,
  },
  tableBadgeText: { color: WEB_ATLAS.inkPrimary, fontSize: 11.5, fontWeight: '700' },

  rivalsCol: {
    flex: 0.95,
    gap: 12,
    justifyContent: 'space-between',
  },
  rivalsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  linkBrass: { color: WEB_ATLAS.goldInk, fontSize: 13, fontWeight: '600' },
  rivalsPair: {
    flex: 1,
    flexDirection: 'row',
    gap: 12,
  },
  rivalsPairStack: { flexDirection: 'column' },
  rivalCard: {
    flex: 1,
    borderRadius: 18,
    padding: 18,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.2,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  rivalValor: {
    backgroundColor: 'rgba(13, 33, 30, 0.86)',
    borderColor: 'rgba(72, 194, 120, 0.36)',
  },
  rivalLoki: {
    backgroundColor: 'rgba(34, 14, 22, 0.88)',
    borderColor: 'rgba(232, 92, 77, 0.38)',
  },
  portraitRingValor: {
    width: 90,
    height: 90,
    borderRadius: 45,
    padding: 3,
    borderWidth: 2,
    borderColor: WEB_ATLAS.emeraldBorder,
    overflow: 'hidden',
  },
  portraitRingLoki: {
    width: 90,
    height: 90,
    borderRadius: 45,
    padding: 3,
    borderWidth: 2,
    borderColor: WEB_ATLAS.crimsonBorder,
    overflow: 'hidden',
  },
  portraitImg: { width: '100%', height: '100%', borderRadius: 45 },
  rivalName: {
    color: WEB_ATLAS.inkPrimary,
    fontSize: 22,
    fontWeight: '700',
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontEditorial } }),
  },
  rivalCopy: {
    color: WEB_ATLAS.inkSecondary,
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
  },
  rivalCtaValor: {
    marginTop: 'auto',
    width: '100%',
    minHeight: 36,
    borderRadius: 10,
    backgroundColor: WEB_ATLAS.emeraldBg,
    borderWidth: 1,
    borderColor: WEB_ATLAS.emeraldBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rivalCtaLoki: {
    marginTop: 'auto',
    width: '100%',
    minHeight: 36,
    borderRadius: 10,
    backgroundColor: WEB_ATLAS.crimsonBg,
    borderWidth: 1,
    borderColor: WEB_ATLAS.crimsonBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rivalCtaText: { color: WEB_ATLAS.inkPrimary, fontSize: 13, fontWeight: '700' },

  utilityRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  utilBtn: {
    flexGrow: 1,
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 11,
    backgroundColor: WEB_ATLAS.surfaceFolio,
    borderWidth: 1,
    borderColor: WEB_ATLAS.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  utilBtnText: { color: WEB_ATLAS.inkSecondary, fontSize: 12.5, fontWeight: '600' },

  dailySpotlight: {
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    borderColor: WEB_ATLAS.brassBorder,
  },
  dailySpotlightStack: { flexDirection: 'column', alignItems: 'stretch' },
  dailyTitle: {
    color: WEB_ATLAS.inkPrimary,
    fontSize: 24,
    fontWeight: '700',
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontEditorial } }),
  },
  dailySub: { color: WEB_ATLAS.inkSecondary, fontSize: 13.5 },
  dailyActions: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },

  atlasBox: { padding: 20, gap: 14 },
  atlasHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },
  atlasSub: { color: WEB_ATLAS.inkSecondary, fontSize: 13, marginTop: 2 },
  atlasChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  atlasChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: WEB_ATLAS.surfaceSubtle,
    borderWidth: 1,
    borderColor: WEB_ATLAS.hairline,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  atlasChipText: { color: WEB_ATLAS.inkPrimary, fontSize: 12.5, fontWeight: '600' },

  // 1-PAGE HOST CIRCLE MODAL
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(4, 8, 18, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    ...Platform.select({ web: { backdropFilter: 'blur(6px)' } as object }),
  },
  hostSheet: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '92%',
    borderRadius: 20,
    backgroundColor: WEB_ATLAS.surfaceSolid,
    borderWidth: 1.5,
    borderColor: WEB_ATLAS.brass,
    padding: 22,
    gap: 16,
    shadowColor: '#000',
    shadowOpacity: 0.6,
    shadowRadius: 32,
    shadowOffset: { width: 0, height: 18 },
  },
  hostHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  hostTitle: {
    color: WEB_ATLAS.inkPrimary,
    fontSize: 28,
    fontWeight: '700',
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontEditorial } }),
  },
  hostSub: { color: WEB_ATLAS.inkSecondary, fontSize: 13, marginTop: 2 },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: WEB_ATLAS.hairline,
    backgroundColor: WEB_ATLAS.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  catLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  fieldLabel: {
    color: WEB_ATLAS.brassBright,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  presetRow: { flexDirection: 'row', gap: 6 },
  miniPreset: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: WEB_ATLAS.surfaceSubtle,
    borderWidth: 1,
    borderColor: WEB_ATLAS.brassBorder,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  miniPresetText: { color: WEB_ATLAS.goldInk, fontSize: 11.5, fontWeight: '700' },
  segRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  segOpt: {
    minHeight: 34,
    paddingHorizontal: 11,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: WEB_ATLAS.hairline,
    backgroundColor: WEB_ATLAS.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  segOptActive: {
    borderColor: WEB_ATLAS.brassBright,
    backgroundColor: WEB_ATLAS.goldBg,
  },
  segOptText: { color: WEB_ATLAS.inkSecondary, fontSize: 12.5, fontWeight: '600' },
  segOptTextActive: { color: WEB_ATLAS.goldInk, fontWeight: '700' },
  optionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  optCol: { gap: 7, minWidth: 140 },
  sharePreviewBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: 'rgba(6, 12, 24, 0.72)',
    borderWidth: 1,
    borderColor: WEB_ATLAS.hairline,
  },
  sharePreviewLabel: { color: WEB_ATLAS.inkMuted, fontSize: 11, fontWeight: '600' },
  sharePreviewUrl: {
    color: WEB_ATLAS.goldInk,
    fontSize: 13,
    fontWeight: '700',
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontMono } }),
  },
  hostCtaFull: { width: '100%' },
});
