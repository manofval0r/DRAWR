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
  DEFAULT_STARTING_VP,
  getOlaRank,
  getOlaRankProgress,
  VP_RANKS,
  type BotPersonaId,
  type CategoryId,
  type CircleSummary,
  type TurnMode,
} from '@deepcut/shared';
import { HowToPlayDrawer } from '../src/components/HowToPlayDrawer';
import {
  LokiTrappedCardArt,
  ValorChillCardArt,
  VinylRecordGlyph,
} from '../src/components/BotRivalArt';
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
  MusicNoteIcon,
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
  DEFAULT_SAYONARA_MESSAGE,
  DEFAULT_SETTINGS,
  detectLiveLanServerHost,
  loadSettings,
  saveSettings,
  type AppSettings,
  type BgmTrackId,
} from '../src/settings';
import {
  INITIAL_OTA_STATE,
  applyDownloadedUpdate,
  checkAndFetchOtaUpdate,
  getOtaMetadata,
  type OtaUpdateState,
} from '../src/ota-updates';
import {
  playSound,
  setBgmEnabled,
  setBgmTrack,
  setSoundEnabled,
  startBgm,
  stopBgm,
} from '../src/sound';
import { CATEGORY_META, COLORS } from '../src/theme';

const ALL_CATEGORIES = Object.keys(CATEGORY_META) as CategoryId[];
const CORE_MIX_CATEGORIES: CategoryId[] = [
  'countries',
  'korea',
  'movies',
  'nigeria',
  'animals',
  'sports',
];

const BGM_TRACK_OPTIONS: ReadonlyArray<{
  id: BgmTrackId;
  title: string;
  theme: string;
  meta: string;
}> = [
  {
    id: 'study_desk',
    title: 'Study And Relax',
    theme: 'Cozy Study Desk',
    meta: '72 BPM · Lo-Fi Jazz',
  },
  {
    id: 'chalkboard_groove',
    title: 'Music to Delight',
    theme: 'Chalkboard Groove',
    meta: '104 BPM · Woodblock',
  },
  {
    id: 'clock_sprint',
    title: 'Chase Pulse',
    theme: 'Brass Clock Sprint',
    meta: '135 BPM · Loki Sprint',
  },
];

const HeroBrassClock = React.memo(function HeroBrassClock({
  onPress,
}: {
  onPress: () => void;
}) {
  const [clockTickDeg, setClockTickDeg] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setClockTickDeg((d) => (d + 6) % 360), 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.heroClockWrap, pressed && styles.pressed]}
    >
      <Svg width={92} height={92} viewBox="0 0 92 92">
        <Circle cx={46} cy={46} r={41} fill="#f8f1e2" stroke={COLORS.brass} strokeWidth={5} />
        <Circle
          cx={46}
          cy={46}
          r={34}
          fill="none"
          stroke="rgba(34,48,62,0.16)"
          strokeWidth={1.5}
          strokeDasharray="3 3"
        />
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
  );
});

export default function HomeDeskScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;

  const [profile, setProfile] = useState<GuestProfile | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [publicCircles, setPublicCircles] = useState<CircleSummary[]>([]);

  const [activeDrawer, setActiveDrawer] = useState<
    'none' | 'create' | 'spar' | 'rules' | 'ranks' | 'settings'
  >('none');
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
  const [creatingCircle, setCreatingCircle] = useState(false);
  const [serverStatus, setServerStatus] = useState<'checking' | 'live' | 'offline'>('checking');
  const [serverHostLabel, setServerHostLabel] = useState('');

  // Create Circle configuration
  const [circleTitle, setCircleTitle] = useState('After Class Table');
  const [selectedCats, setSelectedCats] = useState<CategoryId[]>(['countries', 'korea', 'movies']);
  const [mode, setMode] = useState<TurnMode>('sequence');
  const [maxPlayers, setMaxPlayers] = useState(6);
  const [isPublic, setIsPublic] = useState(true);

  // Practice Spar Desk configuration
  const [sparBot, setSparBot] = useState<BotPersonaId>('valor');
  const [sparMode, setSparMode] = useState<TurnMode>('sequence');
  const [sparCats, setSparCats] = useState<CategoryId[]>(CORE_MIX_CATEGORIES);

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
      settingsRef.current = s;
      setSettings(s);
      setHapticsEnabled(s.hapticsEnabled);
      setSoundEnabled(s.soundEnabled);
      setBgmEnabled(s.bgmEnabled);
      setBgmTrack(s.bgmTrack);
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

  const toggleSparCategory = (cat: CategoryId) => {
    hapticSelect();
    setSparCats((prev) =>
      prev.includes(cat)
        ? prev.length > 1
          ? prev.filter((c) => c !== cat)
          : prev
        : [...prev, cat],
    );
  };

  const handleStartSparring = () => {
    hapticImpact(Haptics.ImpactFeedbackStyle.Medium);
    setActiveDrawer('none');
    router.push({
      pathname: '/circle/[code]',
      params: {
        code: 'DESK',
        practice: '1',
        bot: sparBot,
        mode: sparMode,
        cats: sparCats.join(','),
      },
    });
  };

  const settingsRef = React.useRef<AppSettings>(DEFAULT_SETTINGS);

  const updateSettings = async (patch: Partial<AppSettings>) => {
    const merged: AppSettings = {
      ...settingsRef.current,
      ...patch,
      // Auto-enable sound if user explicitly enables BGM or picks a BGM track
      ...(patch.bgmEnabled === true || patch.bgmTrack !== undefined
        ? { soundEnabled: true }
        : null),
    };
    settingsRef.current = merged;
    setSettings(merged);
    const saved = await saveSettings(AsyncStorage, merged);
    settingsRef.current = saved;
    setSettings(saved);
    setHapticsEnabled(saved.hapticsEnabled);
    setSoundEnabled(saved.soundEnabled);
    setBgmEnabled(saved.bgmEnabled);
    setBgmTrack(saved.bgmTrack);
    if (patch.soundEnabled === true) {
      playSound('accept');
    }
    if (patch.bgmEnabled === false || patch.soundEnabled === false) {
      stopBgm();
    } else if (
      (patch.bgmEnabled === true || patch.bgmTrack !== undefined) &&
      saved.bgmEnabled &&
      saved.soundEnabled
    ) {
      startBgm(saved.bgmTrack);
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

  const myVp = profile?.ola ?? DEFAULT_STARTING_VP;
  const myRank = getOlaRank(myVp);
  const myOlaProg = getOlaRankProgress(myVp);
  const activeDeskTheme = resolveActiveDeskTheme(locker);

  const createDrawerNode = (
    <View style={styles.drawerBody}>
      <View style={styles.sheetHeader}>
        <Text style={styles.sheetTitle}>Set Up Your Desk</Text>
        <Pressable
          hitSlop={6}
          onPress={() => !creatingCircle && setActiveDrawer('none')}
          style={({ pressed }) => [pressed && styles.pressed]}
        >
          <Text style={styles.sheetClose}>Close</Text>
        </Pressable>
      </View>

      <View style={{ gap: 10 }}>
        <TextInput
          value={circleTitle}
          onChangeText={setCircleTitle}
          style={styles.sheetInput}
          placeholder="Table name"
          placeholderTextColor={COLORS.inkSoft}
        />

        <View style={styles.catGridHeader}>
          <Text style={styles.settingsSectionLabel}>
            CATEGORIES ({selectedCats.length}/{ALL_CATEGORIES.length})
          </Text>
          <View style={styles.presetRow}>
            <Pressable
              hitSlop={6}
              onPress={() => {
                hapticSelect();
                setSelectedCats(ALL_CATEGORIES);
              }}
              style={({ pressed }) => [styles.presetPill, pressed && styles.pressed]}
            >
              <Text style={styles.presetPillText}>All {ALL_CATEGORIES.length}</Text>
            </Pressable>
            <Pressable
              hitSlop={6}
              onPress={() => {
                hapticSelect();
                setSelectedCats(CORE_MIX_CATEGORIES);
              }}
              style={({ pressed }) => [styles.presetPill, pressed && styles.pressed]}
            >
              <Text style={styles.presetPillText}>Core Mix</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.catGrid}>
          {ALL_CATEGORIES.map((cat) => {
            const active = selectedCats.includes(cat);
            return (
              <Pressable
                key={cat}
                hitSlop={4}
                onPress={() => toggleCategory(cat)}
                style={({ pressed }) => [
                  styles.catPill,
                  { backgroundColor: active ? CATEGORY_META[cat].tint : '#efe7d8' },
                  active && styles.catPillActive,
                  pressed && styles.pressed,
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
            style={({ pressed }) => [styles.toggleChip, pressed && styles.pressed]}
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
            style={({ pressed }) => [styles.toggleChip, pressed && styles.pressed]}
          >
            <Text style={styles.toggleChipText}>Max {maxPlayers}</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              hapticSelect();
              setIsPublic((p) => !p);
            }}
            style={({ pressed }) => [styles.toggleChip, pressed && styles.pressed]}
          >
            <Text style={styles.toggleChipText}>{isPublic ? 'Public' : 'Private'}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );

  const createDrawerFooter = (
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
  );

  const sparDrawerNode = (
    <View style={styles.drawerBody}>
      <View style={styles.sheetHeader}>
        <View>
          <Text style={styles.sheetTitle}>Practice Desk Setup</Text>
          <Text style={styles.settingsSub}>Choose your rival, turn order, and boards</Text>
        </View>
        <Pressable
          hitSlop={6}
          onPress={() => setActiveDrawer('none')}
          style={({ pressed }) => [pressed && styles.pressed]}
        >
          <Text style={styles.sheetClose}>Close</Text>
        </Pressable>
      </View>

      <View style={{ gap: 10 }}>
        {/* Opponent Selection */}
        <Text style={styles.settingsSectionLabel}>OPPONENT</Text>
        <View style={styles.botCardRow}>
          <Pressable
            onPress={() => {
              hapticSelect();
              setSparBot('valor');
            }}
            style={({ pressed }) => [
              styles.botCard,
              styles.botCardValor,
              sparBot === 'valor' && styles.botCardValorOn,
              pressed && styles.pressed,
            ]}
          >
            <ValorChillCardArt active={sparBot === 'valor'} />
            <Text style={styles.botCardTitleValor}>Valor</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              hapticSelect();
              setSparBot('loki');
            }}
            style={({ pressed }) => [
              styles.botCard,
              styles.botCardLoki,
              sparBot === 'loki' && styles.botCardLokiOn,
              pressed && styles.pressed,
            ]}
          >
            <LokiTrappedCardArt active={sparBot === 'loki'} />
            <Text style={styles.botCardTitleLoki}>Loki</Text>
          </Pressable>
        </View>

        {/* Turn Order */}
        <Text style={styles.settingsSectionLabel}>TURN ORDER</Text>
        <View style={styles.togglesRow}>
          <Pressable
            onPress={() => {
              hapticSelect();
              setSparMode('sequence');
            }}
            style={({ pressed }) => [
              styles.toggleChip,
              sparMode === 'sequence' && styles.toggleChipActive,
              pressed && styles.pressed,
            ]}
          >
            <Text
              style={[
                styles.toggleChipText,
                sparMode === 'sequence' && styles.toggleChipTextActive,
              ]}
            >
              Sequence
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              hapticSelect();
              setSparMode('random');
            }}
            style={({ pressed }) => [
              styles.toggleChip,
              sparMode === 'random' && styles.toggleChipActive,
              pressed && styles.pressed,
            ]}
          >
            <Text
              style={[
                styles.toggleChipText,
                sparMode === 'random' && styles.toggleChipTextActive,
              ]}
            >
              Random
            </Text>
          </Pressable>
        </View>

        {/* Categories */}
        <View style={styles.catGridHeader}>
          <Text style={styles.settingsSectionLabel}>
            CATEGORIES ({sparCats.length}/{ALL_CATEGORIES.length})
          </Text>
          <View style={styles.presetRow}>
            <Pressable
              hitSlop={6}
              onPress={() => {
                hapticSelect();
                setSparCats(ALL_CATEGORIES);
              }}
              style={({ pressed }) => [styles.presetPill, pressed && styles.pressed]}
            >
              <Text style={styles.presetPillText}>All {ALL_CATEGORIES.length}</Text>
            </Pressable>
            <Pressable
              hitSlop={6}
              onPress={() => {
                hapticSelect();
                setSparCats(CORE_MIX_CATEGORIES);
              }}
              style={({ pressed }) => [styles.presetPill, pressed && styles.pressed]}
            >
              <Text style={styles.presetPillText}>Core Mix</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.catGrid}>
          {ALL_CATEGORIES.map((cat) => {
            const active = sparCats.includes(cat);
            return (
              <Pressable
                key={cat}
                hitSlop={4}
                onPress={() => toggleSparCategory(cat)}
                style={({ pressed }) => [
                  styles.catPill,
                  { backgroundColor: active ? CATEGORY_META[cat].tint : '#efe7d8' },
                  active && styles.catPillActive,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.catPillText}>{CATEGORY_META[cat].label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );

  const sparDrawerFooter = (
    <Pressable
      onPress={handleStartSparring}
      style={({ pressed }) => [
        styles.sheetLaunchBtn,
        sparBot === 'loki' && { backgroundColor: COLORS.chalkBg },
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.sheetLaunchText, sparBot === 'loki' && { color: '#f5d87a' }]}>
        Start Sparring · {sparBot === 'loki' ? 'vs Loki' : 'vs Valor'}
      </Text>
      <ForwardArrowIcon size={17} color={sparBot === 'loki' ? '#f5d87a' : '#fffdf7'} />
    </Pressable>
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
            <Text style={styles.settingsSub}>Controls, audio, Sayonara, server & OTA</Text>
          </View>
          <Pressable
            hitSlop={6}
            onPress={() => {
              void updateSettings({
                customSayonaraMessage: settings.customSayonaraMessage,
                serverHost: settings.serverHost,
              });
              setActiveDrawer('none');
            }}
            style={({ pressed }) => [pressed && styles.pressed]}
          >
            <Text style={styles.sheetClose}>Done</Text>
          </Pressable>
        </View>

        <View style={{ gap: 10, paddingBottom: 8 }}>
          {/* Section 1: Play & Controls (2x2 Tactile Toggle Cards) */}
          <Text style={styles.settingsSectionLabel}>PLAY & CONTROLS</Text>
          <View style={styles.settingsGrid}>
            <Pressable
              onPress={() => {
                hapticSelect();
                void updateSettings({ hapticsEnabled: !settings.hapticsEnabled });
              }}
              style={({ pressed }) => [
                styles.settingCard,
                settings.hapticsEnabled && styles.settingCardOn,
                pressed && styles.pressed,
              ]}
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
              style={({ pressed }) => [
                styles.settingCard,
                settings.soundEnabled && styles.settingCardOn,
                pressed && styles.pressed,
              ]}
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
              style={({ pressed }) => [
                styles.settingCard,
                settings.defaultSystemKeyboard && styles.settingCardOn,
                pressed && styles.pressed,
              ]}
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
              style={({ pressed }) => [
                styles.settingCard,
                settings.typingAssist === 'casual_hints' && styles.settingCardOn,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.settingCardLabel}>Typing Assist</Text>
              <Text style={styles.settingCardVal}>
                {settings.typingAssist === 'rescue_only' ? 'Rescue Only' : 'Casual Hints'}
              </Text>
            </Pressable>
          </View>

          {/* Section 2: Desk Audio & Background Music */}
          <View style={styles.serverRow}>
            <Text style={styles.settingsSectionLabel}>DESK AUDIO & BACKGROUND MUSIC</Text>
            <Pressable
              hitSlop={6}
              onPress={() => {
                hapticSelect();
                void updateSettings({ bgmEnabled: !settings.bgmEnabled });
              }}
              style={({ pressed }) => [
                styles.bgmTogglePill,
                settings.bgmEnabled && styles.bgmTogglePillOn,
                pressed && styles.pressed,
              ]}
            >
              <MusicNoteIcon
                size={12}
                color={settings.bgmEnabled ? COLORS.cloverDeep : COLORS.inkSoft}
              />
              <Text
                style={[
                  styles.bgmToggleText,
                  settings.bgmEnabled && styles.bgmToggleTextOn,
                ]}
              >
                BGM {settings.bgmEnabled ? 'On' : 'Off'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.bgmDeck}>
            <View style={styles.vinylStage}>
              <VinylRecordGlyph
                size={52}
                playing={settings.bgmEnabled && settings.soundEnabled}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.vinylTitle}>Desk Turntable</Text>
                <Text style={styles.vinylSub}>
                  {settings.bgmEnabled && settings.soundEnabled
                    ? `Spinning · ${
                        BGM_TRACK_OPTIONS.find((t) => t.id === settings.bgmTrack)?.title ??
                        'Ambient Loop'
                      }`
                    : 'Paused · Tap any record below to spin'}
                </Text>
              </View>
            </View>
            {BGM_TRACK_OPTIONS.map((track) => {
              const active = settings.bgmTrack === track.id;
              return (
                <Pressable
                  key={track.id}
                  onPress={() => {
                    hapticSelect();
                    void updateSettings({ bgmTrack: track.id, bgmEnabled: true });
                  }}
                  style={({ pressed }) => [
                    styles.bgmRow,
                    active && styles.bgmRowActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.bgmTitle, active && styles.bgmTitleActive]}>
                      {track.title}
                    </Text>
                    <Text style={styles.bgmMeta}>
                      {track.theme} · {track.meta}
                    </Text>
                  </View>
                  <View style={[styles.bgmBadge, active && styles.bgmBadgeActive]}>
                    <Text style={[styles.bgmBadgeText, active && styles.bgmBadgeTextActive]}>
                      {active ? 'ACTIVE' : 'SELECT'}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
            <Text style={styles.bgmCredit}>
              Music by Kevin MacLeod (incompetech.com) · CC BY 4.0
            </Text>
          </View>

          {/* Section 3: Custom Sayonara Message */}
          <Text style={styles.settingsSectionLabel}>CUSTOM SAYONARA MESSAGE</Text>
          <Text style={styles.sayonaraHint}>
            Shown when bowing out gracefully on your final clover leaf.
          </Text>
          <TextInput
            value={settings.customSayonaraMessage}
            onChangeText={(t) =>
              setSettings((prev) => ({ ...prev, customSayonaraMessage: t }))
            }
            onBlur={() =>
              void updateSettings({
                customSayonaraMessage: settings.customSayonaraMessage,
              })
            }
            onSubmitEditing={() =>
              void updateSettings({
                customSayonaraMessage: settings.customSayonaraMessage,
              })
            }
            style={styles.sheetInput}
            placeholder={DEFAULT_SAYONARA_MESSAGE}
            placeholderTextColor={COLORS.inkSoft}
            maxLength={80}
          />

          {/* Section 4: Appearance & Guide */}
          <Text style={styles.settingsSectionLabel}>DESK & GUIDE</Text>
          <View style={styles.togglesRow}>
            <Pressable
              onPress={() => {
                hapticSelect();
                setActiveDrawer('none');
                router.push('/locker' as Href);
              }}
              style={({ pressed }) => [styles.toggleChip, pressed && styles.pressed]}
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
              style={({ pressed }) => [styles.toggleChip, pressed && styles.pressed]}
            >
              <Text style={styles.toggleChipText}>Dossier</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                hapticSelect();
                setActiveDrawer('rules');
              }}
              style={({ pressed }) => [styles.toggleChip, pressed && styles.pressed]}
            >
              <Text style={styles.toggleChipText}>Rules</Text>
            </Pressable>
          </View>

          {/* Section 5: Multiplayer Server */}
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
              hitSlop={6}
              onPress={() => {
                hapticSelect();
                void updateSettings({ serverHost: detectLiveLanServerHost() });
              }}
              style={({ pressed }) => [styles.presetPill, pressed && styles.pressed]}
            >
              <Text style={styles.presetPillText}>Auto LAN</Text>
            </Pressable>
            <Pressable
              hitSlop={6}
              onPress={() => {
                hapticSelect();
                void updateSettings({ serverHost: 'deepcut-server.drawr-edge.workers.dev' });
              }}
              style={({ pressed }) => [styles.presetPill, pressed && styles.pressed]}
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

          {/* Section 6: Over-The-Air (OTA) Updates with Dynamic Progress Bar */}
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
      </View>
    ) : (
      <View style={styles.drawerBody}>
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>Valoran Points Evolution</Text>
          <Pressable
            hitSlop={6}
            onPress={() => {
              void updateSettings({
                customSayonaraMessage: settings.customSayonaraMessage,
                serverHost: settings.serverHost,
              });
              setActiveDrawer('none');
            }}
            style={({ pressed }) => [pressed && styles.pressed]}
          >
            <Text style={styles.sheetClose}>Done</Text>
          </Pressable>
        </View>
        <Text style={styles.rankSub}>
          Floor 900 VP · Start at 1200 VP · Your glyphic character evolves as your VP climbs.
        </Text>
        <View style={styles.rankGrid}>
          {VP_RANKS.map((r) => (
            <View
              key={r.id}
              style={[styles.rankTile, myRank.id === r.id && styles.rankTileActive]}
            >
              <RankGlyph ola={r.minVp} size={36} />
              <Text style={styles.rankName}>{r.label}</Text>
              <Text style={styles.rankMin}>{r.minVp}+ VP</Text>
            </View>
          ))}
        </View>
      </View>
    );

  return (
    <PushBottomDrawer
      open={activeDrawer === 'create' || activeDrawer === 'spar' || activeDrawer === 'rules'}
      onClose={() => !creatingCircle && setActiveDrawer('none')}
      drawerHeight={
        activeDrawer === 'rules'
          ? 320
          : activeDrawer === 'spar'
            ? Math.min(540, Math.round(height * 0.72))
            : Math.min(480, Math.round(height * 0.66))
      }
      drawerContent={
        activeDrawer === 'rules' ? (
          <HowToPlayDrawer onClose={() => setActiveDrawer('none')} />
        ) : activeDrawer === 'spar' ? (
          sparDrawerNode
        ) : (
          createDrawerNode
        )
      }
      drawerFooter={
        activeDrawer === 'spar'
          ? sparDrawerFooter
          : activeDrawer === 'create'
            ? createDrawerFooter
            : undefined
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
                hitSlop={6}
                onPress={() => {
                  hapticSelect();
                  setActiveDrawer('ranks');
                }}
                style={({ pressed }) => [styles.glyphTap, pressed && styles.pressed]}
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
                    {profile.ola} VP · {myRank.label}
                  </Text>
                  <Text style={styles.olaMore}>
                    {myOlaProg.nextRank ? `${myOlaProg.pointsToNext} VP to ${myOlaProg.nextRank.label}` : 'Max Rank'}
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
                  hitSlop={6}
                  accessibilityLabel="How Deepcut Works"
                  onPress={() => {
                    hapticSelect();
                    setActiveDrawer('rules');
                  }}
                  style={({ pressed }) => [styles.settingsChip, pressed && styles.pressed]}
                >
                  <Text style={styles.rulesGlyph}>?</Text>
                </Pressable>
                <Pressable
                  hitSlop={6}
                  accessibilityLabel="Desk Settings"
                  onPress={() => {
                    hapticSelect();
                    setActiveDrawer('settings');
                  }}
                  style={({ pressed }) => [styles.settingsChip, pressed && styles.pressed]}
                >
                  <GearIcon size={18} color={COLORS.ink} />
                </Pressable>
              </View>
            </View>
          )}

          {/* Hero Tabletop Emblem: Isolated Live Brass Clock + Bold Deepcut Wordmark */}
          <View style={styles.heroCenter}>
            <HeroBrassClock
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setActiveDrawer('create');
              }}
            />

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

          {/* 2x2 Tabletop Desk Grid: Unified boardPaper cards with crisp left accent stripes */}
          <View style={styles.deskTileGrid}>
            <Pressable
              onPress={() => router.push('/solo')}
              style={({ pressed }) => [
                styles.deskTile,
                { borderLeftColor: COLORS.clover },
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.deskTileHead}>
                <ClockSmallIcon size={17} color={COLORS.cloverDeep} />
                <Text style={styles.deskTileTitle}>After Hours</Text>
              </View>
              <Text style={styles.deskTileSub}>Solo waves · Valor Desk</Text>
            </Pressable>

            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/categories',
                  params: { target: 'circle', cats: selectedCats.join(',') },
                })
              }
              style={({ pressed }) => [
                styles.deskTile,
                { borderLeftColor: '#9e2a3b' },
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.deskTileHead}>
                <GridCardsIcon size={17} color="#9e2a3b" />
                <Text style={styles.deskTileTitle}>Categories</Text>
              </View>
              <Text style={styles.deskTileSub}>{ALL_CATEGORIES.length} boards · 7 new</Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/progress')}
              style={({ pressed }) => [
                styles.deskTile,
                { borderLeftColor: COLORS.brassDark },
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.deskTileHead}>
                <TrophyIcon size={17} color={COLORS.brassDark} />
                <Text style={styles.deskTileTitle}>Progress</Text>
              </View>
              <Text style={styles.deskTileSub}>VP track · 6 milestones</Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/ledger')}
              style={({ pressed }) => [
                styles.deskTile,
                { borderLeftColor: COLORS.rarity.drawn_once },
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.deskTileHead}>
                <BookIcon size={17} color={COLORS.rarity.drawn_once} />
                <Text style={styles.deskTileTitle}>The Ledger</Text>
              </View>
              <Text style={styles.deskTileSub}>Drawn Once firsts</Text>
            </Pressable>
          </View>

          <Pressable
            onPress={() => {
              hapticImpact(Haptics.ImpactFeedbackStyle.Light);
              setActiveDrawer('spar');
            }}
            style={({ pressed }) => [styles.sandboxLink, pressed && styles.pressed]}
          >
            <Text style={styles.sandboxText}>Open Practice Desk · Spar with Valor or Loki</Text>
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
                    ? 'Check Desk Settings or spar with Valor or Loki while offline.'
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
                      {
                        transform: [
                          { rotate: idx % 2 === 0 ? '-0.8deg' : '0.8deg' },
                          { scale: pressed ? 0.97 : 1 },
                        ],
                      },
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
    borderLeftWidth: 4.5,
    borderColor: COLORS.ink,
    borderRadius: 15,
    padding: 11,
    gap: 3,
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
  catGridHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  botCardRow: {
    flexDirection: 'row',
    gap: 8,
  },
  botCard: {
    flex: 1,
    height: 92,
    borderWidth: 2,
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 11,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  botCardValor: {
    borderColor: 'rgba(45, 93, 68, 0.28)',
    backgroundColor: '#fcf6e4',
  },
  botCardValorOn: {
    borderColor: '#2d5d44',
  },
  botCardLoki: {
    borderColor: 'rgba(34, 197, 94, 0.42)',
    backgroundColor: '#050b08',
  },
  botCardLokiOn: {
    borderColor: '#4ade80',
  },
  botCardTitleValor: {
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: -0.3,
    color: '#1b3a29',
  },
  botCardTitleLoki: {
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: -0.3,
    color: '#ecfdf5',
    textShadowColor: 'rgba(0, 0, 0, 0.85)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  vinylStage: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#181410',
    borderRadius: 14,
    padding: 11,
    borderWidth: 1,
    borderColor: 'rgba(201, 154, 59, 0.36)',
    marginBottom: 4,
  },
  vinylTitle: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#f8f2e4',
  },
  vinylSub: {
    fontSize: 11,
    fontWeight: '600',
    color: '#cbbba3',
    marginTop: 2,
  },
  toggleChipActive: {
    backgroundColor: COLORS.chalkBg,
    borderColor: COLORS.brass,
  },
  toggleChipTextActive: {
    color: '#f5d87a',
  },
  bgmTogglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#efe2c8',
    borderWidth: 1.5,
    borderColor: '#c9b799',
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  bgmTogglePillOn: {
    backgroundColor: '#e6f5eb',
    borderColor: COLORS.clover,
  },
  bgmToggleText: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.inkSoft,
  },
  bgmToggleTextOn: {
    color: COLORS.cloverDeep,
  },
  bgmDeck: {
    backgroundColor: COLORS.chalkBg,
    borderWidth: 2,
    borderColor: COLORS.ink,
    borderRadius: 14,
    padding: 8,
    gap: 6,
  },
  bgmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.boardPaper,
    borderWidth: 1.5,
    borderLeftWidth: 3.5,
    borderColor: '#c9b799',
    borderLeftColor: '#c9b799',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  bgmRowActive: {
    backgroundColor: '#f8f1df',
    borderColor: COLORS.brass,
    borderLeftColor: COLORS.brass,
  },
  bgmTitle: {
    fontSize: 12.5,
    fontWeight: '900',
    color: COLORS.ink,
  },
  bgmTitleActive: {
    color: '#23170d',
  },
  bgmMeta: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.inkSoft,
  },
  bgmBadge: {
    backgroundColor: '#efe3ce',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  bgmBadgeActive: {
    backgroundColor: COLORS.chalkBg,
  },
  bgmBadgeText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: COLORS.inkSoft,
    letterSpacing: 0.4,
  },
  bgmBadgeTextActive: {
    color: '#f5d87a',
  },
  bgmCredit: {
    fontSize: 9.5,
    fontWeight: '600',
    color: COLORS.chalkDim,
    textAlign: 'center',
    paddingTop: 2,
  },
  sayonaraHint: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.inkSoft,
    marginTop: -6,
  },
  pressed: {
    transform: [{ scale: 0.97 }],
  },
});
