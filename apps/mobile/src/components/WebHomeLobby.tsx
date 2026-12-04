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
import { CATEGORY_META, COLORS, WEB_ATLAS } from '../theme';
import { ObservatoryShell, WaywardBrandGlyph } from './ObservatoryShell';
import { CategoryDeskCarousel } from './web-bits/CategoryDeskCarousel';
import { PixelCard } from './web-bits/PixelCard';
import { StarBorderButton } from './web-bits/TactileControls';

const VALOR_CUTOUT = require('../../assets/bots/valor_cutout.png');
const LOKI_CUTOUT = require('../../assets/bots/loki_cutout.png');
const ALL_CATEGORIES = Object.keys(CATEGORY_META) as CategoryId[];
const CORE_MIX: CategoryId[] = ['countries', 'korea', 'movies', 'nigeria', 'animals', 'sports'];

export type SoloPlayType = 'duel' | 'sprint';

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
  onStartSoloBot: (bot: BotPersonaId, playType?: SoloPlayType) => void;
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
  const [soloModalBot, setSoloModalBot] = useState<BotPersonaId | null>(null);

  useEffect(() => {
    if ((!hostModalOpen && !soloModalBot) || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (soloModalBot) setSoloModalBot(null);
        else if (!creatingCircle) setHostModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hostModalOpen, soloModalBot, creatingCircle]);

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
          {/* Left Hero Deck (Clean Architectural Folio — No Pixel Noise) */}
          <View style={[styles.folioPanel, styles.heroDeck]}>
            <View style={styles.heroTopRow}>
              <View style={styles.statusPill}>
                <View style={[styles.statusDot, { backgroundColor: statusDotColor }]} />
                <Text style={styles.statusText}>{statusText}</Text>
              </View>
              <Text style={styles.packMetaText}>
                {ALL_QUESTION_PACKS.length} curated packs · 14 desks
              </Text>
            </View>

            <Text
              accessibilityRole="header"
              style={[styles.heroH1, isCompact && styles.heroH1Compact]}
            >
              Beat the clock with answers nobody else thinks of.
            </Text>
            <Text style={styles.heroSub}>
              Pick one painted category desk or mix several together. Guard your living clover before the brass hand stops.
            </Text>

            <View style={[styles.heroActions, isCompact && styles.heroActionsStack]}>
              <StarBorderButton
                label="Host a Circle"
                tone="obsidian"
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
                  placeholderTextColor={COLORS.inkSoft}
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

          {/* Right Solo Rivals Panel */}
          <View style={styles.rivalsCol}>
            <View style={styles.rivalsHeader}>
              <Text style={styles.sectionH3}>SOLO DUEL — CHOOSE YOUR RIVAL</Text>
              <Pressable onPress={() => router.push('/solo' as Href)}>
                <Text style={styles.linkBrass}>Open Solo →</Text>
              </Pressable>
            </View>

            <View style={[styles.rivalsPair, isCompact && styles.rivalsPairStack]}>
              {/* Valor Card: Isolated 3D Floating Owl Mascot + Emerald Pixel Shimmer + Tilt */}
              <PixelCard
                variant="emerald"
                tilt
                brackets
                className="ww-rival-card"
                style={{ flex: 1 }}
                onPress={() => setSoloModalBot('valor')}
                accessibilityLabel="Play Valor — Choose 1v1 Turn Duel or Solo Sprint"
              >
                <View style={styles.rivalCardInner}>
                  <View style={styles.mascotStage}>
                    {Platform.OS === 'web' ? (
                      <>
                        <div
                          aria-hidden="true"
                          className="ww-mascot-halo"
                          style={{
                            position: 'absolute',
                            width: 102,
                            height: 102,
                            borderRadius: '50%',
                            background: 'radial-gradient(circle, rgba(53,138,74,0.22) 0%, rgba(213,163,66,0.12) 55%, transparent 74%)',
                            border: '1px dashed rgba(32,89,47,0.28)',
                          }}
                        />
                        <div
                          className="ww-mascot-figure"
                          style={{ position: 'relative', zIndex: 2, width: 112, height: 112, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                        >
                          <Image source={VALOR_CUTOUT} style={styles.cutoutImg} resizeMode="contain" />
                        </div>
                      </>
                    ) : (
                      <Image source={VALOR_CUTOUT} style={styles.cutoutImg} resizeMode="contain" />
                    )}
                  </View>
                  <Text style={styles.rivalName}>Valor</Text>
                  <View style={styles.chipEmerald}>
                    <Text style={styles.chipEmeraldText}>Steady Clock · 1.0×</Text>
                  </View>
                  <Text style={styles.rivalCopy}>
                    Patient scholar rival. Play back-and-forth 1v1 or wave sprint.
                  </Text>
                  <View style={styles.rivalCtaValor}>
                    <Text style={styles.rivalCtaText}>Play Valor →</Text>
                  </View>
                </View>
              </PixelCard>

              {/* Loki Card: Isolated 3D Floating Trickster Mascot + Crimson Pixel Shimmer + Tilt */}
              <PixelCard
                variant="crimson"
                tilt
                brackets
                className="ww-rival-card"
                style={{ flex: 1 }}
                onPress={() => setSoloModalBot('loki')}
                accessibilityLabel="Play Loki — Choose 1v1 Turn Duel or Solo Sprint"
              >
                <View style={styles.rivalCardInner}>
                  <View style={styles.mascotStage}>
                    {Platform.OS === 'web' ? (
                      <>
                        <div
                          aria-hidden="true"
                          className="ww-mascot-halo"
                          style={{
                            position: 'absolute',
                            width: 102,
                            height: 102,
                            borderRadius: '50%',
                            background: 'radial-gradient(circle, rgba(197,58,39,0.20) 0%, rgba(213,163,66,0.12) 55%, transparent 74%)',
                            border: '1px dashed rgba(140,30,26,0.30)',
                          }}
                        />
                        <div
                          className="ww-mascot-figure"
                          style={{ position: 'relative', zIndex: 2, width: 112, height: 112, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                        >
                          <Image source={LOKI_CUTOUT} style={styles.cutoutImg} resizeMode="contain" />
                        </div>
                      </>
                    ) : (
                      <Image source={LOKI_CUTOUT} style={styles.cutoutImg} resizeMode="contain" />
                    )}
                  </View>
                  <Text style={styles.rivalName}>Loki</Text>
                  <View style={styles.chipCrimson}>
                    <Text style={styles.chipCrimsonText}>Siphon -1.5s · 1.25×</Text>
                  </View>
                  <Text style={styles.rivalCopy}>
                    Clockwork trickster who steals 1.5s off your dial on hot streaks.
                  </Text>
                  <View style={styles.rivalCtaLoki}>
                    <Text style={styles.rivalCtaText}>Play Loki →</Text>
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

        {/* DAILY CHALKBOARD SPOTLIGHT — MIDNIGHT NAVY & BURNISHED GOLD BRIDGE */}
        <View style={[styles.dailyNavyPanel, styles.dailySpotlight, isCompact && styles.dailySpotlightStack]}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.dailyKicker}>DAILY CHALKBOARD · 5 SHARED PROMPTS</Text>
            <Text style={styles.dailyTitle}>
              Today&apos;s Global Chalkboard
              {streakDays > 0 ? ` · ${streakDays}-Day Streak` : ''}
            </Text>
            <Text style={styles.dailySub}>
              Everyone gets the same 5 prompts. Hold a 4-leaf clover to earn streak freeze shields ({freezeCount} stored).
            </Text>
          </View>
          <View style={styles.dailyActions}>
            <Pressable
              onPress={() =>
                router.push({ pathname: '/solo', params: { mode: 'daily' } } as Href)
              }
              style={({ pressed }) => [styles.btnBrass, pressed && styles.pressed]}
            >
              <Text style={styles.btnBrassText}>Play Today&apos;s 5</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/daily-leaderboard' as Href)}
              style={({ pressed }) => [styles.btnNavyGhost, pressed && styles.pressed]}
            >
              <Text style={styles.btnNavyGhostText}>Standings</Text>
            </Pressable>
          </View>
        </View>

        {/* INTERACTIVE 14-DESK PAINTED CATEGORY CAROUSEL */}
        <View style={[styles.folioPanel, styles.atlasBox]}>
          <CategoryDeskCarousel
            onSelectCategory={(cat) =>
              router.push({ pathname: '/categories', params: { cats: cat } } as Href)
            }
            onExploreAll={() => router.push('/categories' as Href)}
          />
        </View>
      </ScrollView>

      {/* SOLO PLAY TYPE PICKER MODAL — CHOOSE 1v1 BACK-AND-FORTH DUEL OR WAVE SPRINT */}
      <Modal
        visible={soloModalBot !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSoloModalBot(null)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setSoloModalBot(null)} />
          {soloModalBot && (
            <View style={styles.hostSheet}>
              <View style={styles.hostHead}>
                <View style={styles.soloModalHeaderLeft}>
                  <Image
                    source={soloModalBot === 'loki' ? LOKI_CUTOUT : VALOR_CUTOUT}
                    style={styles.soloModalThumb}
                    resizeMode="contain"
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.hostTitle}>
                      Play vs {soloModalBot === 'loki' ? 'Loki' : 'Valor'}
                    </Text>
                    <Text style={styles.hostSub}>
                      Choose how you want to face {soloModalBot === 'loki' ? 'the Clockwork Trickster' : 'the Wise Scholar'}.
                    </Text>
                  </View>
                </View>
                <Pressable
                  onPress={() => setSoloModalBot(null)}
                  style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Close Solo Mode picker"
                >
                  <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
                    <Path
                      d="M18 6L6 18M6 6l12 12"
                      stroke={COLORS.ink}
                      strokeWidth={2.2}
                      strokeLinecap="round"
                    />
                  </Svg>
                </Pressable>
              </View>

              <View style={styles.soloModesGrid}>
                <Pressable
                  onPress={() => {
                    const bot = soloModalBot;
                    setSoloModalBot(null);
                    onStartSoloBot(bot, 'duel');
                  }}
                  style={({ pressed }) => [styles.soloModeCardPrimary, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel="1v1 Turn Duel Back and Forth"
                >
                  <Text style={styles.soloModeKickerGold}>RECOMMENDED · LIKE THE APP</Text>
                  <Text style={styles.soloModeTitleLight}>1v1 Turn Duel (Back &amp; Forth)</Text>
                  <Text style={styles.soloModeDescLight}>
                    Trade turns live around the desk. {soloModalBot === 'loki' ? 'Loki' : 'Valor'} answers on their turn, reacts to your deep cuts, and pushes you to the last clover.
                  </Text>
                  <Text style={styles.soloModeCtaGold}>Start Back-and-Forth Duel →</Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    const bot = soloModalBot;
                    setSoloModalBot(null);
                    onStartSoloBot(bot, 'sprint');
                  }}
                  style={({ pressed }) => [styles.soloModeCardSecondary, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Solo Wave Sprint"
                >
                  <Text style={styles.soloModeKickerBrass}>ENDLESS QUOTA MODE</Text>
                  <Text style={styles.soloModeTitleDark}>Solo Wave Sprint</Text>
                  <Text style={styles.soloModeDescDark}>
                    Rapid-fire solo waves. Hit each wave&apos;s rarity point quota before the hand sweeps zero to climb streaks.
                  </Text>
                  <Text style={styles.soloModeCtaNavy}>Start Wave Sprint →</Text>
                </Pressable>
              </View>

              <Text style={styles.soloCatNote}>
                Active desks ({selectedCats.length}): {selectedCats.slice(0, 4).map((c) => CATEGORY_META[c].label).join(' · ')}
                {selectedCats.length > 4 ? ` +${selectedCats.length - 4}` : ''} — change anytime inside the desk picker.
              </Text>
            </View>
          )}
        </View>
      </Modal>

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
                    stroke={COLORS.ink}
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
              tone="obsidian"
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
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(194, 176, 147, 0.7)',
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandWord: {
    color: '#0e192f',
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 2.8,
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontDisplay } }),
  },
  profilePill: {
    paddingHorizontal: 2,
    paddingVertical: 4,
    borderBottomWidth: 1.5,
    borderBottomColor: '#0e192f',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  profilePillText: { color: '#0e192f', fontSize: 12.5, fontWeight: '700' },
  topChipsRow: { flexDirection: 'row', alignItems: 'center', gap: 18, flexWrap: 'wrap' },
  chipGold: {
    paddingHorizontal: 2,
    paddingVertical: 4,
    borderBottomWidth: 1.5,
    borderBottomColor: COLORS.brassDark,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  chipGoldText: { color: COLORS.brassDark, fontSize: 12.5, fontWeight: '700' },
  chipEmerald: {
    paddingHorizontal: 2,
    paddingVertical: 3,
    borderBottomWidth: 1.5,
    borderBottomColor: COLORS.clover,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  chipEmeraldText: { color: COLORS.cloverDeep, fontSize: 12, fontWeight: '700', letterSpacing: 0.3 },
  chipCrimson: {
    paddingHorizontal: 2,
    paddingVertical: 3,
    borderBottomWidth: 1.5,
    borderBottomColor: COLORS.rarity.drawn_once,
  },
  chipCrimsonText: { color: '#8c1e1a', fontSize: 12, fontWeight: '700', letterSpacing: 0.3 },

  contentWrap: {
    width: '100%',
    maxWidth: 1240,
    alignSelf: 'center',
    paddingHorizontal: 26,
    paddingVertical: 20,
    gap: 18,
  },
  contentWrapCompact: {
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 14,
  },
  folioPanel: {
    borderRadius: 16,
    backgroundColor: '#faf5ea',
    borderWidth: 1,
    borderColor: COLORS.boardEdge,
    shadowColor: '#22303e',
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
  },
  dailyNavyPanel: {
    borderRadius: 16,
    backgroundColor: '#0e192f',
    borderWidth: 1.5,
    borderColor: WEB_ATLAS.brass,
    shadowColor: '#070d1a',
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  heroGrid: {
    flexDirection: 'row',
    gap: 18,
    alignItems: 'stretch',
  },
  heroGridStack: {
    flexDirection: 'column',
  },
  heroDeck: {
    flex: 1.15,
    padding: 24,
    gap: 16,
    borderColor: COLORS.boardEdge,
  },
  rivalCardInner: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  mascotStage: {
    width: 116,
    height: 112,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  cutoutImg: {
    width: 110,
    height: 110,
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
    paddingBottom: 3,
    borderBottomWidth: 1.5,
    borderBottomColor: COLORS.boardEdge,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { color: COLORS.ink, fontSize: 12, fontWeight: '600' },
  packMetaText: { color: COLORS.inkSoft, fontSize: 12, fontWeight: '600' },
  heroH1: {
    color: '#0e192f',
    fontSize: 38,
    lineHeight: 42,
    fontWeight: '700',
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontEditorial } }),
  },
  heroH1Compact: { fontSize: 28, lineHeight: 32 },
  heroSub: {
    color: COLORS.inkSoft,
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
    borderRadius: 11,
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
    borderRadius: 11,
    backgroundColor: '#f3ebda',
    borderWidth: 1,
    borderColor: COLORS.boardEdge,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  btnGhostText: {
    color: '#0e192f',
    fontSize: 13.5,
    fontWeight: '700',
  },
  btnNavyGhost: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 11,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: WEB_ATLAS.brassBorder,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  btnNavyGhostText: {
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
    borderRadius: 11,
    backgroundColor: '#fffdf8',
    borderWidth: 1,
    borderColor: COLORS.boardEdge,
    color: '#0e192f',
    fontSize: 14,
    fontWeight: '600',
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontMono } }),
  },
  tablesBlock: {
    marginTop: 4,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(194, 176, 147, 0.7)',
    gap: 10,
  },
  sectionH3: {
    color: COLORS.brassDark,
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 1.5,
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontDisplay } }),
  },
  dailyKicker: {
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
    borderColor: COLORS.boardEdge,
    backgroundColor: '#f3ebda',
    gap: 3,
  },
  emptyTablesTitle: { color: '#0e192f', fontSize: 13, fontWeight: '700' },
  emptyTablesSub: { color: COLORS.inkSoft, fontSize: 12 },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 11,
    backgroundColor: '#f3ebda',
    borderWidth: 1,
    borderColor: COLORS.boardEdge,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  tableRowLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.clover },
  tableTitle: { color: '#0e192f', fontSize: 13.5, fontWeight: '700' },
  tableCode: { color: COLORS.brassDark },
  tableSub: { color: COLORS.inkSoft, fontSize: 12 },
  tableBadge: {
    paddingHorizontal: 2,
    paddingVertical: 2,
    borderBottomWidth: 1.5,
    borderBottomColor: COLORS.brassDark,
  },
  tableBadgeText: { color: '#0e192f', fontSize: 11.5, fontWeight: '700' },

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
  linkBrass: { color: '#0e192f', fontSize: 13, fontWeight: '700' },
  rivalsPair: {
    flex: 1,
    flexDirection: 'row',
    gap: 12,
  },
  rivalsPairStack: { flexDirection: 'column' },
  portraitRingValor: {
    width: 90,
    height: 90,
    borderRadius: 45,
    padding: 3,
    borderWidth: 2,
    borderColor: COLORS.clover,
    overflow: 'hidden',
  },
  portraitRingLoki: {
    width: 90,
    height: 90,
    borderRadius: 45,
    padding: 3,
    borderWidth: 2,
    borderColor: COLORS.rarity.drawn_once,
    overflow: 'hidden',
  },
  portraitImg: { width: '100%', height: '100%', borderRadius: 45 },
  rivalName: {
    color: '#0e192f',
    fontSize: 22,
    fontWeight: '700',
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontEditorial } }),
  },
  rivalCopy: {
    color: COLORS.inkSoft,
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
  },
  rivalCtaValor: {
    marginTop: 'auto',
    width: '100%',
    minHeight: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(32, 89, 47, 0.10)',
    borderWidth: 1,
    borderColor: COLORS.clover,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rivalCtaLoki: {
    marginTop: 'auto',
    width: '100%',
    minHeight: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(140, 30, 26, 0.09)',
    borderWidth: 1,
    borderColor: COLORS.rarity.drawn_once,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rivalCtaText: { color: '#0e192f', fontSize: 13, fontWeight: '700' },

  utilityRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  utilBtn: {
    flexGrow: 1,
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#faf5ea',
    borderWidth: 1,
    borderColor: COLORS.boardEdge,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  utilBtnText: { color: COLORS.ink, fontSize: 12.5, fontWeight: '600' },

  dailySpotlight: {
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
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

  // 1-PAGE HOST CIRCLE MODAL (WARM PARCHMENT + NAVY/GOLD ACTIVE STATE)
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(14, 25, 47, 0.56)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    ...Platform.select({ web: { backdropFilter: 'blur(6px)' } as object }),
  },
  hostSheet: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '92%',
    borderRadius: 18,
    backgroundColor: COLORS.boardPaper,
    borderWidth: 1.5,
    borderColor: COLORS.brassDark,
    padding: 22,
    gap: 16,
    shadowColor: '#0e192f',
    shadowOpacity: 0.28,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 14 },
  },
  hostHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  hostTitle: {
    color: '#0e192f',
    fontSize: 28,
    fontWeight: '700',
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontEditorial } }),
  },
  hostSub: { color: COLORS.inkSoft, fontSize: 13, marginTop: 2 },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: COLORS.boardEdge,
    backgroundColor: '#faf5ea',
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
    color: COLORS.brassDark,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  presetRow: { flexDirection: 'row', gap: 6 },
  miniPreset: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#faf5ea',
    borderWidth: 1,
    borderColor: COLORS.brassDark,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  miniPresetText: { color: '#0e192f', fontSize: 11.5, fontWeight: '700' },
  segRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  segOpt: {
    minHeight: 34,
    paddingHorizontal: 11,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: COLORS.boardEdge,
    backgroundColor: '#faf5ea',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  segOptActive: {
    borderColor: '#0e192f',
    backgroundColor: '#0e192f',
  },
  segOptText: { color: COLORS.ink, fontSize: 12.5, fontWeight: '600' },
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
    backgroundColor: '#efe3ce',
    borderWidth: 1,
    borderColor: COLORS.boardEdge,
  },
  sharePreviewLabel: { color: COLORS.inkSoft, fontSize: 11, fontWeight: '600' },
  sharePreviewUrl: {
    color: '#0e192f',
    fontSize: 13,
    fontWeight: '700',
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontMono } }),
  },
  hostCtaFull: { width: '100%' },
  soloModalHeaderLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  soloModalThumb: {
    width: 58,
    height: 58,
  },
  soloModesGrid: {
    gap: 10,
  },
  soloModeCardPrimary: {
    borderRadius: 14,
    padding: 16,
    backgroundColor: '#0e192f',
    borderWidth: 1.5,
    borderColor: WEB_ATLAS.brass,
    gap: 6,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  soloModeCardSecondary: {
    borderRadius: 14,
    padding: 16,
    backgroundColor: '#faf5ea',
    borderWidth: 1.2,
    borderColor: COLORS.boardEdge,
    gap: 6,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  soloModeKickerGold: {
    color: WEB_ATLAS.brassBright,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.3,
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontDisplay } }),
  },
  soloModeKickerBrass: {
    color: COLORS.brassDark,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.3,
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontDisplay } }),
  },
  soloModeTitleLight: {
    color: WEB_ATLAS.inkPrimary,
    fontSize: 20,
    fontWeight: '700',
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontEditorial } }),
  },
  soloModeTitleDark: {
    color: '#0e192f',
    fontSize: 20,
    fontWeight: '700',
    ...Platform.select({ web: { fontFamily: WEB_ATLAS.fontEditorial } }),
  },
  soloModeDescLight: {
    color: WEB_ATLAS.inkSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  soloModeDescDark: {
    color: COLORS.inkSoft,
    fontSize: 13,
    lineHeight: 18,
  },
  soloModeCtaGold: {
    color: WEB_ATLAS.brassBright,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 4,
  },
  soloModeCtaNavy: {
    color: '#0e192f',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 4,
  },
  soloCatNote: {
    color: COLORS.inkSoft,
    fontSize: 12,
  },
});
