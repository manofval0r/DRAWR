import React, { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import Svg, { Circle, Line, Path, Polygon } from 'react-native-svg';
import {
  getOlaRank,
  getOlaRankProgress,
  OLA_RANKS,
  type CategoryId,
  type CircleSummary,
  type TurnMode,
} from '@deepcut/shared';
import { HowToPlayDrawer } from '../src/components/HowToPlayDrawer';
import { LivingClover } from '../src/components/LivingClover';
import { PushBottomDrawer } from '../src/components/PushBottomDrawer';
import { PushTopDrawer } from '../src/components/PushTopDrawer';
import { RankGlyph } from '../src/components/RankGlyphAvatar';
import {
  BookIcon,
  ClockSmallIcon,
  ForwardArrowIcon,
  GearIcon,
  GridCardsIcon,
  TrophyIcon,
} from '../src/components/UiIcons';
import { hapticImpact, hapticSelect, setHapticsEnabled } from '../src/haptics';
import {
  DEFAULT_LOCKER,
  loadLockerSelection,
  resolveActiveDeskTheme,
  type LockerSelection,
} from '../src/locker';
import {
  loadGuestProfile,
  saveGuestProfile,
  type GuestProfile,
} from '../src/profile';
import {
  checkServerHealth,
  createCircleOnServer,
  fetchPublicCircles,
  sanitizeRoomCode,
} from '../src/server-client';
import {
  DEFAULT_SETTINGS,
  detectLiveLanServerHost,
  loadSettings,
  saveSettings,
  type AppSettings,
} from '../src/settings';
import {
  INITIAL_OTA_STATE,
  applyDownloadedUpdate,
  checkAndFetchOtaUpdate,
  getOtaMetadata,
  type OtaUpdateState,
} from '../src/ota-updates';
import { playSound, setSoundEnabled } from '../src/sound';
import { CATEGORY_META, COLORS } from '../src/theme';

const ALL_CATEGORIES = Object.keys(CATEGORY_META) as CategoryId[];

export default function HomeDeskScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;

  const [profile, setProfile] = useState<GuestProfile | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [publicCircles, setPublicCircles] = useState<CircleSummary[]>([]);

  const [activeDrawer, setActiveDrawer] = useState<'none' | 'create' | 'rules' | 'ranks' | 'settings'>('none');
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [locker, setLocker] = useState<LockerSelection>(DEFAULT_LOCKER);
  const [otaState, setOtaState] = useState<OtaUpdateState>(() => {
    const meta = getOtaMetadata();
    return {
      ...INITIAL_OTA_STATE,
      channel: meta.channel,
      runtimeVersion: meta.runtimeVersion,
    };
  });
  const [clockTickDeg, setClockTickDeg] = useState(0);
  const [creatingCircle, setCreatingCircle] = useState(false);
  const [serverStatus, setServerStatus] = useState<'checking' | 'live' | 'offline'>('checking');
  const [serverHostLabel, setServerHostLabel] = useState('');

  // Create Circle configuration
  const [circleTitle, setCircleTitle] = useState('After Class Table');
  const [selectedCats, setSelectedCats] = useState<CategoryId[]>(['countries', 'korea', 'movies']);
  const [mode, setMode] = useState<TurnMode>('sequence');
  const [maxPlayers, setMaxPlayers] = useState(6);
  const [isPublic, setIsPublic] = useState(true);

  const probeServer = async (hostOverride?: string) => {
    setServerStatus('checking');
    const health = await checkServerHealth(hostOverride);
    setServerHostLabel(health.host);
    setServerStatus(health.ok ? 'live' : 'offline');
    if (health.ok) {
      const list = await fetchPublicCircles(hostOverride).catch(() => []);
      setPublicCircles(list);
    } else {
      setPublicCircles([]);
    }
  };

  useEffect(() => {
    void loadGuestProfile(AsyncStorage).then((p) => {
      setProfile(p);
      setNameInput(p.username);
    });
    void loadSettings(AsyncStorage).then((s) => {
      setSettings(s);
      setHapticsEnabled(s.hapticsEnabled);
      setSoundEnabled(s.soundEnabled);
      void probeServer(s.serverHost);
    });
    void loadLockerSelection(AsyncStorage).then(setLocker);
    void AsyncStorage.getItem('deepcut.onboarding_seen.v1').then((seen) => {
      if (!seen) {
        void AsyncStorage.setItem('deepcut.onboarding_seen.v1', '1');
        setTimeout(() => setActiveDrawer('rules'), 1900);
      }
    });
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadLockerSelection(AsyncStorage).then(setLocker);
    }, []),
  );

  // Gentle ticking desk clock emblem on the Home Desk
  useEffect(() => {
    const t = setInterval(() => setClockTickDeg((d) => (d + 6) % 360), 1000);
    return () => clearInterval(t);
  }, []);

  const commitUsername = async () => {
    if (!profile) return;
    const saved = await saveGuestProfile(AsyncStorage, {
      ...profile,
      username: nameInput,
    });
    setProfile(saved);
    setNameInput(saved.username);
  };

  const toggleCategory = (cat: CategoryId) => {
    hapticSelect();
    setSelectedCats((prev) =>
      prev.includes(cat)
        ? prev.length > 1
          ? prev.filter((c) => c !== cat)
          : prev
        : [...prev, cat],
    );
  };

  const updateSettings = async (patch: Partial<AppSettings>) => {
    const saved = await saveSettings(AsyncStorage, { ...settings, ...patch });
    setSettings(saved);
    setHapticsEnabled(saved.hapticsEnabled);
    setSoundEnabled(saved.soundEnabled);
    if (patch.soundEnabled === true) {
      playSound('accept');
    }
    if (patch.serverHost !== undefined) {
      void probeServer(saved.serverHost);
    }
  };

  const handleHostCircle = async () => {
    if (creatingCircle) return;
    hapticImpact(Haptics.ImpactFeedbackStyle.Medium);
    setCreatingCircle(true);
    try {
      const created = await createCircleOnServer(
        {
          title: circleTitle.trim() || 'After Class Table',
          categories: selectedCats,
          mode,
          maxPlayers,
          minPlayers: 2,
          isPublic,
        },
        settings.serverHost,
      );
      setActiveDrawer('none');
      router.push({
        pathname: '/circle/[code]',
        params: {
          code: created.code,
          mode,
          cats: selectedCats.join(','),
          title: circleTitle.trim() || 'After Class Table',
        },
      });
    } catch {
      setActiveDrawer('none');
      router.push({
        pathname: '/circle/[code]',
        params: {
          code: 'DESK',
          practice: '1',
          mode,
          cats: selectedCats.join(','),
          title: circleTitle.trim() || 'After Class Table',
        },
      });
    } finally {
      setCreatingCircle(false);
    }
  };

  const handleJoinCode = () => {
    const clean = sanitizeRoomCode(joinCode);
    if (clean.length < 4) return;
    hapticImpact(Haptics.ImpactFeedbackStyle.Light);
    router.push({ pathname: '/circle/[code]', params: { code: clean } });
  };

  const myRank = getOlaRank(profile?.ola ?? 1000);
  const myOlaProg = getOlaRankProgress(profile?.ola ?? 1000);
  const activeDeskTheme = resolveActiveDeskTheme(locker);

  const createDrawerNode = (
    <View style={styles.drawerBody}>
      <View style={styles.sheetHeader}>
        <Text style={styles.sheetTitle}>Set Up Your Desk</Text>
        <Pressable onPress={() => !creatingCircle && setActiveDrawer('none')}>
          <Text style={styles.sheetClose}>Close</Text>
        </Pressable>
      </View>

      <TextInput
        value={circleTitle}
        onChangeText={setCircleTitle}
        style={styles.sheetInput}
        placeholder="Table name"
        placeholderTextColor={COLORS.inkSoft}
      />

      <View style={styles.catGrid}>
        {ALL_CATEGORIES.map((cat) => {
          const active = selectedCats.includes(cat);
          return (
            <Pressable
              key={cat}
              onPress={() => toggleCategory(cat)}
              style={[
                styles.catPill,
                { backgroundColor: active ? CATEGORY_META[cat].tint : '#efe7d8' },
                active && styles.catPillActive,
              ]}
            >
              <Text style={styles.catPillText}>{CATEGORY_META[cat].label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.togglesRow}>
        <Pressable
          onPress={() => {
            hapticSelect();
            setMode(mode === 'sequence' ? 'random' : 'sequence');
          }}
          style={styles.toggleChip}
        >
          <Text style={styles.toggleChipText}>
            {mode === 'sequence' ? 'Sequence' : 'Random'}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => {
            hapticSelect();
            setMaxPlayers((m) => (m >= 10 ? 2 : m + 2));
          }}
          style={styles.toggleChip}
        >
          <Text style={styles.toggleChipText}>Max {maxPlayers}</Text>
        </Pressable>
        <Pressable
          onPress={() => {
            hapticSelect();
            setIsPublic((p) => !p);
          }}
          style={styles.toggleChip}
        >
          <Text style={styles.toggleChipText}>{isPublic ? 'Public' : 'Private'}</Text>
        </Pressable>
      </View>

      <Pressable
        onPress={handleHostCircle}
        disabled={creatingCircle}
        style={({ pressed }) => [
          styles.sheetLaunchBtn,
          creatingCircle && { opacity: 0.7 },
          pressed && styles.pressed,
        ]}
      >
        <Text style={styles.sheetLaunchText}>
          {creatingCircle ? 'Opening Table...' : 'Open Circle Lobby'}
        </Text>
        <ForwardArrowIcon size={17} color="#fffdf7" />
      </Pressable>
    </View>
  );

  const handleCheckOtaUpdates = async () => {
    if (otaState.status === 'checking' || otaState.status === 'downloading') return;
    hapticSelect();
    if (otaState.status === 'ready') {
      await applyDownloadedUpdate();
      return;
    }
    const finalState = await checkAndFetchOtaUpdate(setOtaState);
    if (finalState.status === 'ready' || finalState.status === 'up_to_date') {
      playSound('accept');
    }
  };

  const topDrawerNode =
    activeDrawer === 'settings' ? (
      <View style={styles.drawerBody}>
        <View style={styles.sheetHeader}>
          <View>
            <Text style={styles.sheetTitle}>Desk Settings</Text>
            <Text style={styles.settingsSub}>Controls, desk style, server, and OTA updates</Text>
          </View>
          <Pressable onPress={() => setActiveDrawer('none')}>
            <Text style={styles.sheetClose}>Done</Text>
          </Pressable>
        </View>

        {/* Section 1: Play & Controls (2x2 Tactile Toggle Cards) */}
        <Text style={styles.settingsSectionLabel}>PLAY & CONTROLS</Text>
        <View style={styles.settingsGrid}>
          <Pressable
            onPress={() => {
              hapticSelect();
              void updateSettings({ hapticsEnabled: !settings.hapticsEnabled });
            }}
            style={[styles.settingCard, settings.hapticsEnabled && styles.settingCardOn]}
          >
            <Text style={styles.settingCardLabel}>Haptics</Text>
            <Text style={[styles.settingCardVal, settings.hapticsEnabled && styles.settingCardValOn]}>
              {settings.hapticsEnabled ? 'On' : 'Off'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              hapticSelect();
              void updateSettings({ soundEnabled: !settings.soundEnabled });
            }}
            style={[styles.settingCard, settings.soundEnabled && styles.settingCardOn]}
          >
            <Text style={styles.settingCardLabel}>Tabletop Sound</Text>
            <Text style={[styles.settingCardVal, settings.soundEnabled && styles.settingCardValOn]}>
              {settings.soundEnabled ? 'On' : 'Off'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              hapticSelect();
              void updateSettings({ defaultSystemKeyboard: !settings.defaultSystemKeyboard });
            }}
            style={[styles.settingCard, settings.defaultSystemKeyboard && styles.settingCardOn]}
          >
            <Text style={styles.settingCardLabel}>Default Keyboard</Text>
            <Text style={styles.settingCardVal}>
              {settings.defaultSystemKeyboard ? 'Device OS' : 'Desk Tray'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              hapticSelect();
              void updateSettings({
                typingAssist:
                  settings.typingAssist === 'rescue_only' ? 'casual_hints' : 'rescue_only',
              });
            }}
            style={[
              styles.settingCard,
              settings.typingAssist === 'casual_hints' && styles.settingCardOn,
            ]}
          >
            <Text style={styles.settingCardLabel}>Typing Assist</Text>
            <Text style={styles.settingCardVal}>
              {settings.typingAssist === 'rescue_only' ? 'Rescue Only' : 'Casual Hints'}
            </Text>
          </Pressable>
        </View>

        {/* Section 2: Appearance & Guide */}
        <Text style={styles.settingsSectionLabel}>DESK & GUIDE</Text>
        <View style={styles.togglesRow}>
          <Pressable
            onPress={() => {
              hapticSelect();
              setActiveDrawer('none');
              router.push('/locker' as Href);
            }}
            style={styles.toggleChip}
          >
            <Text style={styles.toggleChipText} numberOfLines={1}>
              Locker · {activeDeskTheme.wood.name}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              hapticSelect();
              setActiveDrawer('none');
              router.push('/profile' as Href);
            }}
            style={styles.toggleChip}
          >
            <Text style={styles.toggleChipText}>Dossier</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              hapticSelect();
              setActiveDrawer('rules');
            }}
            style={styles.toggleChip}
          >
            <Text style={styles.toggleChipText}>Rules</Text>
          </Pressable>
        </View>

        {/* Section 3: Multiplayer Server */}
        <View style={styles.serverRow}>
          <Text style={styles.settingsSectionLabel}>MULTIPLAYER SERVER</Text>
          <Pressable onPress={() => void probeServer(settings.serverHost)}>
            <Text
              style={[
                styles.serverBadge,
                serverStatus === 'live'
                  ? styles.serverBadgeLive
                  : serverStatus === 'offline'
                    ? styles.serverBadgeOff
                    : null,
              ]}
            >
              {serverStatus === 'live'
                ? `Live · ${serverHostLabel}`
                : serverStatus === 'offline'
                  ? 'Offline · Retry'
                  : 'Checking...'}
            </Text>
          </Pressable>
        </View>
        <View style={styles.presetRow}>
          <Pressable
            onPress={() => {
              hapticSelect();
              void updateSettings({ serverHost: detectLiveLanServerHost() });
            }}
            style={styles.presetPill}
          >
            <Text style={styles.presetPillText}>Auto LAN</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              hapticSelect();
              void updateSettings({ serverHost: 'deepcut-server.drawr-edge.workers.dev' });
            }}
            style={styles.presetPill}
          >
            <Text style={styles.presetPillText}>Edge Cloud</Text>
          </Pressable>
        </View>
        <TextInput
          value={settings.serverHost}
          onChangeText={(t) => setSettings((prev) => ({ ...prev, serverHost: t }))}
          onBlur={() => void updateSettings({ serverHost: settings.serverHost })}
          onSubmitEditing={() => void updateSettings({ serverHost: settings.serverHost })}
          style={styles.sheetInput}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="192.168.1.176:8787"
          placeholderTextColor={COLORS.inkSoft}
        />

        {/* Section 4: Over-The-Air (OTA) Updates with Dynamic Progress Bar */}
        <View style={styles.otaCard}>
          <View style={styles.otaHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.otaTitle}>App Updates (OTA)</Text>
              <Text style={styles.otaMeta}>
                v{otaState.runtimeVersion} · {otaState.channel} channel
              </Text>
            </View>
            <Pressable
              onPress={() => void handleCheckOtaUpdates()}
              disabled={otaState.status === 'checking' || otaState.status === 'downloading'}
              style={({ pressed }) => [
                styles.otaBtn,
                otaState.status === 'ready' && styles.otaBtnReady,
                (otaState.status === 'checking' || otaState.status === 'downloading') && {
                  opacity: 0.7,
                },
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.otaBtnText}>
                {otaState.status === 'checking'
                  ? 'Checking...'
                  : otaState.status === 'downloading'
                    ? 'Pulling...'
                    : otaState.status === 'ready'
                      ? 'Restart & Apply'
                      : 'Check Updates'}
              </Text>
            </Pressable>
          </View>

          {/* Dynamic Progress Bar */}
          {otaState.status !== 'idle' && (
            <View style={styles.otaProgressWrap}>
              <View style={styles.otaTrack}>
                <View
                  style={[
                    styles.otaFill,
                    otaState.status === 'error' && styles.otaFillError,
                    otaState.status === 'ready' && styles.otaFillReady,
                    { width: `${Math.round(otaState.progress * 100)}%` },
                  ]}
                />
              </View>
              <Text style={styles.otaPct}>{Math.round(otaState.progress * 100)}%</Text>
            </View>
          )}
          <Text style={styles.otaStatusText}>{otaState.message}</Text>
        </View>
      </View>
    ) : (
      <View style={styles.drawerBody}>
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>Ola Rank Evolution</Text>
          <Pressable onPress={() => setActiveDrawer('none')}>
            <Text style={styles.sheetClose}>Done</Text>
          </Pressable>
        </View>
        <Text style={styles.rankSub}>
          Floor 900 Ola · Your glyphic character evolves as your rank climbs.
        </Text>
        <View style={styles.rankGrid}>
          {OLA_RANKS.map((r) => (
            <View
              key={r.id}
              style={[styles.rankTile, myRank.id === r.id && styles.rankTileActive]}
            >
              <RankGlyph ola={r.minOla} size={36} />
              <Text style={styles.rankName}>{r.label}</Text>
              <Text style={styles.rankMin}>{r.minOla}+</Text>
            </View>
          ))}
        </View>
      </View>
    );

  return (
    <PushBottomDrawer
      open={activeDrawer === 'create' || activeDrawer === 'rules'}
      onClose={() => !creatingCircle && setActiveDrawer('none')}
      drawerHeight={activeDrawer === 'rules' ? 320 : 415}
      drawerContent={
        activeDrawer === 'rules' ? (
          <HowToPlayDrawer onClose={() => setActiveDrawer('none')} />
        ) : (
          createDrawerNode
        )
      }
    >
      <PushTopDrawer
        open={activeDrawer === 'ranks' || activeDrawer === 'settings'}
        onClose={() => setActiveDrawer('none')}
        drawerHeight={activeDrawer === 'settings' ? Math.min(560, Math.round(height * 0.74)) : 340}
        drawerContent={topDrawerNode}
      >
      <SafeAreaView style={[styles.deskSurface, { backgroundColor: activeDeskTheme.wood.deskBg }]}>
      {/* Subtle classroom desk wood grain & pencil doodle background */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%" viewBox="0 0 420 840" preserveAspectRatio="none">
          <Line x1={0} y1={140} x2={420} y2={140} stroke={activeDeskTheme.wood.grainColor} strokeOpacity={0.12} strokeWidth={2} />
          <Line x1={0} y1={390} x2={420} y2={390} stroke={activeDeskTheme.wood.grainColor} strokeOpacity={0.12} strokeWidth={2} />
          <Line x1={0} y1={650} x2={420} y2={650} stroke={activeDeskTheme.wood.grainColor} strokeOpacity={0.12} strokeWidth={2} />
          <Path
            d="M350 70 L354 80 L365 81 L356 88 L359 98 L350 92 L341 98 L344 88 L335 81 L346 80 Z"
            stroke="#5a3619"
            strokeOpacity={0.18}
            strokeWidth={1.6}
            fill="none"
          />
        </Svg>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          isLandscape && styles.contentLandscape,
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* LEFT / PRIMARY DESK COLUMN */}
        <View style={[styles.heroCol, isLandscape && styles.heroColLandscape]}>
          {/* Floating Student Nametag Strip (direct on wood desk) */}
          {profile && (
            <View style={styles.nametagBar}>
              <Pressable
                onPress={() => {
                  hapticSelect();
                  setActiveDrawer('ranks');
                }}
                style={styles.glyphTap}
              >
                <RankGlyph ola={profile.ola} size={46} />
              </Pressable>

              <View style={{ flex: 1 }}>
                <TextInput
                  value={nameInput}
                  onChangeText={setNameInput}
                  onBlur={commitUsername}
                  onSubmitEditing={commitUsername}
                  style={styles.deskNameInput}
                  placeholder="Write your name"
                  placeholderTextColor="#5e3d21"
                />
                <Pressable
                  onPress={() => {
                    hapticSelect();
                    setActiveDrawer('ranks');
                  }}
                  style={styles.olaRow}
                >
                  <View style={[styles.olaDot, { backgroundColor: myRank.accent }]} />
                  <Text style={styles.olaText}>
                    {profile.ola} Ola · {myRank.label}
                  </Text>
                  <Text style={styles.olaMore}>
                    {myOlaProg.nextRank ? `${myOlaProg.pointsToNext} to ${myOlaProg.nextRank.label}` : 'Max Rank'}
                  </Text>
                </Pressable>
                <View style={styles.nametagBarTrack}>
                  <View
                    style={[
                      styles.nametagBarFill,
                      { width: `${Math.max(8, Math.round(myOlaProg.ratio * 100))}%` },
                    ]}
                  />
                </View>
              </View>

              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Pressable
                  accessibilityLabel="How Deepcut Works"
                  onPress={() => {
                    hapticSelect();
                    setActiveDrawer('rules');
                  }}
                  style={styles.settingsChip}
                >
                  <Text style={styles.rulesGlyph}>?</Text>
                </Pressable>
                <Pressable
                  accessibilityLabel="Desk Settings"
                  onPress={() => {
                    hapticSelect();
                    setActiveDrawer('settings');
                  }}
                  style={styles.settingsChip}
                >
                  <GearIcon size={18} color={COLORS.ink} />
                </Pressable>
              </View>
            </View>
          )}

          {/* Hero Tabletop Emblem: Live Brass Clock + Bold Deepcut Wordmark */}
          <View style={styles.heroCenter}>
            <Pressable
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setActiveDrawer('create');
              }}
              style={({ pressed }) => [styles.heroClockWrap, pressed && styles.pressed]}
            >
              <Svg width={92} height={92} viewBox="0 0 92 92">
                <Circle cx={46} cy={46} r={41} fill="#f8f1e2" stroke={COLORS.brass} strokeWidth={5} />
                <Circle cx={46} cy={46} r={34} fill="none" stroke="rgba(34,48,62,0.16)" strokeWidth={1.5} strokeDasharray="3 3" />
                <Line x1={46} y1={12} x2={46} y2={18} stroke={COLORS.rarity.drawn_once} strokeWidth={2.5} strokeLinecap="round" />
                <Line x1={80} y1={46} x2={74} y2={46} stroke={COLORS.ink} strokeWidth={2} strokeLinecap="round" />
                <Line x1={46} y1={80} x2={46} y2={74} stroke={COLORS.ink} strokeWidth={2} strokeLinecap="round" />
                <Line x1={12} y1={46} x2={18} y2={46} stroke={COLORS.ink} strokeWidth={2} strokeLinecap="round" />
                {/* Ticking short hand */}
                <Path
                  d="M46 46 L46 24"
                  stroke="#a67218"
                  strokeWidth={3.5}
                  strokeLinecap="round"
                  rotation={clockTickDeg}
                  origin="46, 46"
                />
                {/* Long crimson pointer */}
                <Polygon
                  points="46,11 41,24 51,24"
                  fill={COLORS.rarity.drawn_once}
                  rotation={-32}
                  origin="46, 46"
                />
                <Path
                  d="M46 52 L46 21"
                  stroke={COLORS.ink}
                  strokeWidth={3.2}
                  strokeLinecap="round"
                  rotation={-32}
                  origin="46, 46"
                />
                <Circle cx={46} cy={46} r={5} fill={COLORS.brass} stroke={COLORS.ink} strokeWidth={1.6} />
              </Svg>
              <View style={styles.heroClover}>
                <LivingClover leaves={4} size={34} />
              </View>
            </Pressable>

            <View style={{ flex: 1 }}>
              <Text style={styles.heroWordmark}>Deepcut</Text>
              <Text style={styles.heroTagline}>Rare words beat safe ones.</Text>
            </View>
          </View>

          {/* Primary Action: Host a Circle */}
          <Pressable
            onPress={() => {
              hapticImpact(Haptics.ImpactFeedbackStyle.Medium);
              setActiveDrawer('create');
            }}
            style={({ pressed }) => [styles.hostCta, pressed && styles.pressed]}
          >
            <View>
              <Text style={styles.hostCtaTitle}>Host a Circle</Text>
              <Text style={styles.hostCtaSub}>Pick categories, 2 to 10 seats, you control Start</Text>
            </View>
            <ForwardArrowIcon size={22} color="#f5d87a" />
          </Pressable>

          {/* Direct Chalk-Slate Room Code Bar */}
          <View style={styles.codeBar}>
            <TextInput
              value={joinCode}
              onChangeText={(t) => setJoinCode(sanitizeRoomCode(t))}
              placeholder="ENTER ROOM CODE (K7M2)"
              placeholderTextColor={COLORS.chalkDim}
              autoCapitalize="characters"
              style={styles.codeSlateInput}
            />
            <Pressable
              onPress={handleJoinCode}
              style={({ pressed }) => [styles.codeJoinBtn, pressed && styles.pressed]}
            >
              <Text style={styles.codeJoinText}>Sit Down</Text>
            </Pressable>
          </View>

          {/* 2x2 Tabletop Desk Grid: Solo, Category Showcase, Progress & Ola, The Ledger */}
          <View style={styles.deskTileGrid}>
            <Pressable
              onPress={() => router.push('/solo')}
              style={({ pressed }) => [styles.deskTile, pressed && styles.pressed]}
            >
              <View style={styles.deskTileHead}>
                <ClockSmallIcon size={17} color={COLORS.cloverDeep} />
                <Text style={styles.deskTileTitle}>After Hours</Text>
              </View>
              <Text style={styles.deskTileSub}>Solo waves · Ghost Seat</Text>
            </Pressable>

            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/categories',
                  params: { target: 'circle', cats: selectedCats.join(',') },
                })
              }
              style={({ pressed }) => [styles.deskTile, styles.deskTileKorea, pressed && styles.pressed]}
            >
              <View style={styles.deskTileHead}>
                <GridCardsIcon size={17} color="#9e2a3b" />
                <Text style={styles.deskTileTitle}>Categories</Text>
              </View>
              <Text style={styles.deskTileSub}>7 boards · Korea added</Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/progress')}
              style={({ pressed }) => [styles.deskTile, pressed && styles.pressed]}
            >
              <View style={styles.deskTileHead}>
                <TrophyIcon size={17} color={COLORS.brassDark} />
                <Text style={styles.deskTileTitle}>Progress</Text>
              </View>
              <Text style={styles.deskTileSub}>Ola track · 6 milestones</Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/ledger')}
              style={({ pressed }) => [styles.deskTile, styles.deskTileLedger, pressed && styles.pressed]}
            >
              <View style={styles.deskTileHead}>
                <BookIcon size={17} color={COLORS.rarity.drawn_once} />
                <Text style={[styles.deskTileTitle, { color: COLORS.rarity.drawn_once }]}>
                  The Ledger
                </Text>
              </View>
              <Text style={styles.deskTileSub}>Drawn Once firsts</Text>
            </Pressable>
          </View>

          <Pressable
            onPress={() =>
              router.push({
                pathname: '/circle/[code]',
                params: { code: 'DESK', practice: '1', mode, cats: selectedCats.join(',') },
              })
            }
            style={({ pressed }) => [styles.sandboxLink, pressed && styles.pressed]}
          >
            <Text style={styles.sandboxText}>Open Practice Desk · Spar with Amina</Text>
          </Pressable>
        </View>

        {/* RIGHT / LIVE OPEN TABLES BOARD (zero fake/static tables) */}
        <View style={styles.tablesCol}>
          <View style={styles.tablesHeader}>
            <Text style={styles.tablesHeading}>Live Open Tables</Text>
            <Pressable
              onPress={() => {
                hapticSelect();
                void probeServer(settings.serverHost);
              }}
              style={({ pressed }) => [styles.refreshPill, pressed && styles.pressed]}
            >
              <Text style={styles.refreshText}>
                {serverStatus === 'checking'
                  ? 'Checking...'
                  : `${publicCircles.length} live · Refresh`}
              </Text>
            </Pressable>
          </View>

          <View style={styles.slipsStack}>
            {publicCircles.length === 0 ? (
              <View style={styles.emptyTablesCard}>
                <Text style={styles.emptyTablesTitle}>
                  {serverStatus === 'offline'
                    ? 'Multiplayer server unreachable'
                    : 'No public Circles open yet'}
                </Text>
                <Text style={styles.emptyTablesSub}>
                  {serverStatus === 'offline'
                    ? 'Check Desk Settings or spar with Amina while offline.'
                    : 'Host a Circle to open the first live classroom table.'}
                </Text>
                <Pressable
                  onPress={() => {
                    hapticSelect();
                    setActiveDrawer('create');
                  }}
                  style={({ pressed }) => [styles.emptyTablesBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.emptyTablesBtnText}>Host a Circle</Text>
                </Pressable>
              </View>
            ) : (
              publicCircles.map((c, idx) => {
                const inPlay = c.status === 'playing';
                return (
                  <Pressable
                    key={c.code}
                    onPress={() =>
                      router.push({
                        pathname: '/circle/[code]',
                        params: { code: c.code, spectate: inPlay ? '1' : '0' },
                      })
                    }
                    style={({ pressed }) => [
                      styles.indexSlip,
                      { transform: [{ rotate: idx % 2 === 0 ? '-0.8deg' : '0.8deg' }] },
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={styles.slipTack} />
                    <View style={{ flex: 1 }}>
                      <View style={styles.slipTopRow}>
                        <Text style={styles.slipTitle}>{c.title}</Text>
                        <Text style={styles.slipMode}>
                          {c.mode === 'sequence' ? 'Sequence' : 'Random'}
                        </Text>
                      </View>
                      <View style={styles.stickerStrip}>
                        {c.categories.map((cat) => (
                          <View
                            key={cat}
                            style={[styles.miniSticker, { backgroundColor: CATEGORY_META[cat].tint }]}
                          >
                            <Text style={styles.miniStickerText}>{CATEGORY_META[cat].label}</Text>
                          </View>
                        ))}
                      </View>
                    </View>

                    <View style={[styles.slipAction, inPlay && styles.slipActionSpectate]}>
                      <Text style={styles.slipActionTop}>
                        {c.playerCount}/{c.maxPlayers}
                      </Text>
                      <Text style={styles.slipActionSub}>
                        {inPlay ? 'Spectate' : 'Join'}
                      </Text>
                    </View>
                  </Pressable>
                );
              })
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
    </PushTopDrawer>
    </PushBottomDrawer>
  );
}

const styles = StyleSheet.create({
  deskSurface: {
    flex: 1,
    backgroundColor: COLORS.woodMid,
  },
  content: {
    padding: 18,
    gap: 22,
  },
  contentLandscape: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  heroCol: {
    gap: 16,
  },
  heroColLandscape: {
    width: 390,
  },
  nametagBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(248, 241, 226, 0.92)',
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 18,
    padding: 10,
    shadowColor: '#3a220c',
    shadowOpacity: 0.22,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  glyphTap: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: '#efe2c8',
    borderWidth: 1.5,
    borderColor: '#c9b799',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deskNameInput: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.ink,
    paddingVertical: 1,
  },
  olaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  olaDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  olaText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.inkSoft,
  },
  olaMore: {
    fontSize: 11.5,
    fontWeight: '900',
    color: COLORS.cloverDeep,
    marginLeft: 'auto',
  },
  settingsChip: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#efe2c8',
    borderWidth: 1.5,
    borderColor: '#c9b799',
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsChipText: {
    fontSize: 16,
    color: COLORS.ink,
  },
  rulesGlyph: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.ink,
  },
  heroCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingVertical: 4,
  },
  heroClockWrap: {
    position: 'relative',
  },
  heroClover: {
    position: 'absolute',
    right: -6,
    bottom: -4,
  },
  heroWordmark: {
    fontSize: 44,
    fontWeight: '900',
    color: '#23170d',
    letterSpacing: -1.4,
    lineHeight: 46,
  },
  heroTagline: {
    fontSize: 15,
    fontWeight: '700',
    color: '#4e3118',
    marginTop: 2,
  },
  hostCta: {
    backgroundColor: COLORS.clover,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    borderRadius: 18,
    paddingVertical: 15,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#1f3d26',
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  hostCtaTitle: {
    color: '#fffdf7',
    fontSize: 19,
    fontWeight: '900',
  },
  hostCtaSub: {
    color: '#d9f2df',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  hostCtaArrow: {
    color: '#f5d87a',
    fontSize: 24,
    fontWeight: '900',
  },
  codeBar: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: COLORS.chalkBg,
    borderWidth: 3,
    borderColor: COLORS.chalkFrame,
    borderRadius: 16,
    padding: 6,
  },
  codeSlateInput: {
    flex: 1,
    color: COLORS.chalkText,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1.2,
    paddingHorizontal: 10,
  },
  codeJoinBtn: {
    backgroundColor: COLORS.brass,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    justifyContent: 'center',
  },
  codeJoinText: {
    color: COLORS.ink,
    fontSize: 13.5,
    fontWeight: '900',
  },
  quickModesRow: {
    flexDirection: 'row',
    gap: 10,
  },
  soloChip: {
    flex: 1.25,
    backgroundColor: COLORS.boardPaper,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 14,
    padding: 11,
  },
  soloChipTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.ink,
  },
  soloChipSub: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.inkSoft,
    marginTop: 2,
  },
  ledgerChip: {
    flex: 1,
    backgroundColor: '#fff5f2',
    borderWidth: 2,
    borderColor: COLORS.rarity.drawn_once,
    borderRadius: 14,
    padding: 11,
  },
  ledgerChipTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.rarity.drawn_once,
  },
  ledgerChipSub: {
    fontSize: 11,
    fontWeight: '700',
    color: '#8a3224',
    marginTop: 2,
  },
  sandboxLink: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(248, 241, 226, 0.78)',
    borderWidth: 1.5,
    borderColor: '#7d532d',
    borderRadius: 99,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  sandboxText: {
    color: '#3a220c',
    fontSize: 12.5,
    fontWeight: '800',
  },
  tablesCol: {
    flex: 1,
    gap: 12,
  },
  tablesHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  tablesHeading: {
    fontSize: 22,
    fontWeight: '900',
    color: '#23170d',
    letterSpacing: -0.4,
  },
  tablesCount: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#4e3118',
  },
  slipsStack: {
    gap: 12,
  },
  indexSlip: {
    position: 'relative',
    backgroundColor: COLORS.boardPaper,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: '#3a220c',
    shadowOpacity: 0.22,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  slipTack: {
    position: 'absolute',
    top: -5,
    left: 20,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.brass,
    borderWidth: 1.5,
    borderColor: COLORS.brassDark,
  },
  slipTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  slipTitle: {
    fontSize: 15.5,
    fontWeight: '900',
    color: COLORS.ink,
  },
  slipMode: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  stickerStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 7,
  },
  miniSticker: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbb99e',
  },
  miniStickerText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.ink,
  },
  slipAction: {
    backgroundColor: COLORS.ink,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
    minWidth: 68,
  },
  slipActionSpectate: {
    backgroundColor: '#793ea2',
  },
  slipActionTop: {
    color: '#fffdf7',
    fontSize: 13,
    fontWeight: '900',
  },
  slipActionSub: {
    color: '#f5d87a',
    fontSize: 10,
    fontWeight: '800',
  },
  drawerBody: {
    flex: 1,
    gap: 10,
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 14, 10, 0.58)',
    justifyContent: 'flex-end',
  },
  rankBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 14, 10, 0.58)',
    justifyContent: 'center',
    padding: 20,
  },
  sheetCard: {
    backgroundColor: COLORS.boardPaper,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderRadius: 24,
    borderWidth: 3,
    borderColor: COLORS.ink,
    padding: 18,
    gap: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.ink,
  },
  sheetClose: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.inkSoft,
  },
  sheetInput: {
    backgroundColor: '#fffdf8',
    borderWidth: 2,
    borderColor: '#cbb99e',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.ink,
  },
  sheetLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.inkSoft,
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  catPill: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  catPillActive: {
    borderColor: COLORS.ink,
  },
  catPillText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.ink,
  },
  togglesRow: {
    flexDirection: 'row',
    gap: 8,
  },
  toggleChip: {
    flex: 1,
    backgroundColor: '#efe3ce',
    borderWidth: 1.5,
    borderColor: '#cbb99e',
    borderRadius: 11,
    paddingVertical: 10,
    alignItems: 'center',
  },
  toggleChipText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.ink,
  },
  nametagBarTrack: {
    height: 5,
    borderRadius: 99,
    backgroundColor: '#e5d8c0',
    overflow: 'hidden',
    marginTop: 4,
  },
  nametagBarFill: {
    height: '100%',
    backgroundColor: COLORS.clover,
    borderRadius: 99,
  },
  deskTileGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
  },
  deskTile: {
    width: '48.4%',
    backgroundColor: COLORS.boardPaper,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 15,
    padding: 11,
    gap: 3,
  },
  deskTileKorea: {
    backgroundColor: '#fdf2f4',
    borderColor: '#9e2a3b',
  },
  deskTileLedger: {
    backgroundColor: '#fff5f2',
    borderColor: COLORS.rarity.drawn_once,
  },
  deskTileHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  deskTileTitle: {
    fontSize: 13.5,
    fontWeight: '900',
    color: COLORS.ink,
  },
  deskTileSub: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  sheetLaunchBtn: {
    backgroundColor: COLORS.clover,
    borderWidth: 2.5,
    borderColor: COLORS.ink,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetLaunchText: {
    color: '#fffdf7',
    fontSize: 16,
    fontWeight: '900',
  },
  rankSub: {
    fontSize: 12.5,
    color: COLORS.inkSoft,
    fontWeight: '600',
    lineHeight: 17,
  },
  rankGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  rankTile: {
    width: '31%',
    backgroundColor: '#fffdf8',
    borderWidth: 1.5,
    borderColor: '#d3c4ab',
    borderRadius: 14,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 2,
  },
  rankTileActive: {
    borderColor: COLORS.clover,
    borderWidth: 2.5,
    backgroundColor: '#eef8f0',
  },
  rankName: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.ink,
  },
  rankMin: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.inkSoft,
  },
  serverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  serverBadge: {
    fontSize: 10.5,
    fontWeight: '900',
    color: COLORS.inkSoft,
    backgroundColor: '#eee4d0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
  },
  serverBadgeLive: {
    color: '#1b6f45',
    backgroundColor: '#e2f5e9',
  },
  serverBadgeOff: {
    color: COLORS.rarity.drawn_once,
    backgroundColor: '#fcebe8',
  },
  refreshPill: {
    backgroundColor: 'rgba(255,253,247,0.22)',
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  refreshText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#fff9eb',
  },
  emptyTablesCard: {
    backgroundColor: COLORS.boardPaper,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    gap: 6,
  },
  emptyTablesTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: COLORS.ink,
    textAlign: 'center',
  },
  emptyTablesSub: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.inkSoft,
    textAlign: 'center',
  },
  emptyTablesBtn: {
    marginTop: 4,
    backgroundColor: COLORS.clover,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 11,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  emptyTablesBtnText: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#fffdf7',
  },
  settingsSub: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  settingsSectionLabel: {
    fontSize: 10.5,
    fontWeight: '900',
    color: COLORS.inkSoft,
    letterSpacing: 0.7,
    marginTop: 2,
  },
  settingsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  settingCard: {
    width: '48.5%',
    backgroundColor: '#fffdf8',
    borderWidth: 1.8,
    borderColor: '#d4c5aa',
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 2,
  },
  settingCardOn: {
    borderColor: COLORS.clover,
    backgroundColor: '#edf7f0',
  },
  settingCardLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  settingCardVal: {
    fontSize: 13.5,
    fontWeight: '900',
    color: COLORS.ink,
  },
  settingCardValOn: {
    color: COLORS.cloverDeep,
  },
  presetRow: {
    flexDirection: 'row',
    gap: 6,
  },
  presetPill: {
    backgroundColor: '#efe2c8',
    borderWidth: 1.5,
    borderColor: '#c9b799',
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  presetPillText: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.ink,
  },
  otaCard: {
    backgroundColor: COLORS.chalkBg,
    borderWidth: 2,
    borderColor: COLORS.brass,
    borderRadius: 14,
    padding: 12,
    gap: 8,
    marginTop: 2,
  },
  otaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  otaTitle: {
    color: COLORS.chalkText,
    fontSize: 14,
    fontWeight: '900',
  },
  otaMeta: {
    color: COLORS.chalkDim,
    fontSize: 11,
    fontWeight: '700',
  },
  otaBtn: {
    backgroundColor: COLORS.brass,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  otaBtnReady: {
    backgroundColor: COLORS.clover,
    borderWidth: 1.5,
    borderColor: '#f4e6b4',
  },
  otaBtnText: {
    color: COLORS.ink,
    fontSize: 12,
    fontWeight: '900',
  },
  otaProgressWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  otaTrack: {
    flex: 1,
    height: 7,
    borderRadius: 99,
    backgroundColor: 'rgba(244,241,230,0.2)',
    overflow: 'hidden',
  },
  otaFill: {
    height: '100%',
    backgroundColor: COLORS.brass,
    borderRadius: 99,
  },
  otaFillReady: {
    backgroundColor: '#48c774',
  },
  otaFillError: {
    backgroundColor: COLORS.rarity.drawn_once,
  },
  otaPct: {
    color: '#f4e6b4',
    fontSize: 11,
    fontWeight: '900',
    minWidth: 32,
    textAlign: 'right',
  },
  otaStatusText: {
    color: COLORS.chalkDim,
    fontSize: 11.5,
    fontWeight: '600',
    lineHeight: 16,
  },
  pressed: {
    transform: [{ scale: 0.97 }],
  },
});
