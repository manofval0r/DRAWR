import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  Image,
  Platform,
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
  ALL_QUESTION_PACKS,
  DEFAULT_STARTING_VP,
  EMPTY_DAILY_STREAK,
  getEffectiveDailyStreak,
  getOlaRank,
  getOlaRankProgress,
  VP_RANKS,
  type BotPersonaId,
  type CategoryId,
  type CircleSummary,
  type DailyStreakState,
  type TurnMode,
} from '@deepcut/shared';
import { HowToPlayDrawer } from '../src/components/HowToPlayDrawer';
import {
  BotDossierCard,
  VinylRecordGlyph,
} from '../src/components/BotRivalArt';
import { LivingClover } from '../src/components/LivingClover';
import { PushBottomDrawer } from '../src/components/PushBottomDrawer';
import { PushTopDrawer } from '../src/components/PushTopDrawer';
import { RankGlyph } from '../src/components/RankGlyphAvatar';
import { VpElevationArt } from '../src/components/VpElevationArt';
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
import { loadDailyStreak } from '../src/progress-store';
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
import { useWebInstall } from '../src/useWebInstall';
import { WebHomeLobby } from '../src/components/WebHomeLobby';
import { buildWebUrl, shareOrCopyText } from '../src/web-share';

const isWebHovered = (state: { pressed: boolean; hovered?: boolean }) =>
  Platform.OS === 'web' && Boolean(state.hovered);

const ALL_CATEGORIES = Object.keys(CATEGORY_META) as CategoryId[];
const HOME_SCHOLAR_DESK_BG = require('../assets/desks/home_scholar_desk.jpg');
const FAN_DESK_ART = [
  require('../assets/desks/countries.jpg'),
  require('../assets/desks/korea.jpg'),
  require('../assets/desks/movies.jpg'),
  require('../assets/desks/music.jpg'),
] as const;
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

const PARTY_MIX_CATEGORIES: CategoryId[] = [
  'movies',
  'music',
  'famous_people',
  'sports',
  'animals',
  'random',
];
const WORLD_TECH_CATEGORIES: CategoryId[] = [
  'countries',
  'history',
  'computer_hardware',
  'computer_software',
  'english',
];
const HOST_COACH_KEY = 'deepcut.has_hosted_circle.v1';

export default function HomeDeskScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const { canInstall, installing, promptInstall } = useWebInstall();

  const [profile, setProfile] = useState<GuestProfile | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [publicCircles, setPublicCircles] = useState<CircleSummary[]>([]);

  const [activeDrawer, setActiveDrawer] = useState<
    'none' | 'create' | 'spar' | 'rules' | 'ranks' | 'settings' | 'menu' | 'tables'
  >('none');
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [locker, setLocker] = useState<LockerSelection>(DEFAULT_LOCKER);
  const [dailyStreak, setDailyStreak] = useState<DailyStreakState>(EMPTY_DAILY_STREAK);
  const [otaState, setOtaState] = useState<OtaUpdateState>(() => {
    const meta = getOtaMetadata();
    return {
      ...INITIAL_OTA_STATE,
      channel: meta.channel,
      runtimeVersion: meta.runtimeVersion,
    };
  });
  const [creatingCircle, setCreatingCircle] = useState(false);
  const [showAllCreateBoards, setShowAllCreateBoards] = useState(false);
  const [hasHostedCircle, setHasHostedCircle] = useState(true);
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

  const probeInFlightRef = useRef(false);
  const serverStatusRef = useRef<'checking' | 'live' | 'offline'>('checking');
  serverStatusRef.current = serverStatus;

  const probeServer = useCallback(
    async (hostOverride?: string, opts?: { silent?: boolean }) => {
      if (probeInFlightRef.current) return;
      probeInFlightRef.current = true;
      // Never flicker back to "checking" when doing background focus/wake/heal checks while already live
      if (!opts?.silent && serverStatusRef.current !== 'live') {
        setServerStatus('checking');
      }
      try {
        const health = await checkServerHealth(hostOverride);
        setServerHostLabel(health.host);
        if (health.ok) {
          setServerStatus('live');
          const list = await fetchPublicCircles(health.host).catch(() => null);
          if (list !== null) setPublicCircles(list);
        } else if (serverStatusRef.current !== 'live' || !opts?.silent) {
          setServerStatus('offline');
          if (!opts?.silent) setPublicCircles([]);
        }
      } finally {
        probeInFlightRef.current = false;
      }
    },
    [],
  );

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
    void loadDailyStreak(AsyncStorage).then(setDailyStreak);
    if (Platform.OS !== 'web') {
      void AsyncStorage.getItem('deepcut.onboarding_seen.v1').then((seen) => {
        if (!seen) {
          void AsyncStorage.setItem('deepcut.onboarding_seen.v1', '1');
          setTimeout(() => setActiveDrawer('rules'), 1900);
        }
      });
    }
    void AsyncStorage.getItem(HOST_COACH_KEY).then((hosted) => {
      setHasHostedCircle(Boolean(hosted));
    });
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveDrawer((cur) => (cur !== 'none' ? 'none' : cur));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void probeServer(settingsRef.current.serverHost, { silent: true });
      }
    });
    const onOnline = () => {
      void probeServer(settingsRef.current.serverHost, { silent: true });
    };
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('online', onOnline);
    }
    return () => {
      sub.remove();
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.removeEventListener('online', onOnline);
      }
    };
  }, [probeServer]);

  // Automatic silent self-heal loop whenever serverStatus lands in 'offline' so user NEVER has to tap Retry
  useEffect(() => {
    if (serverStatus !== 'offline') return;
    let cancelled = false;
    let step = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const delays = [3500, 7000, 14000, 25000];

    const scheduleHeal = () => {
      if (cancelled) return;
      const delay = delays[Math.min(step, delays.length - 1)]!;
      step += 1;
      timer = setTimeout(async () => {
        if (cancelled) return;
        await probeServer(settingsRef.current.serverHost, { silent: true });
        if (!cancelled && serverStatusRef.current === 'offline') {
          scheduleHeal();
        }
      }, delay);
    };
    scheduleHeal();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [serverStatus, probeServer]);

  useFocusEffect(
    useCallback(() => {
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
        void probeServer(s.serverHost, { silent: true });
      });
      void loadLockerSelection(AsyncStorage).then(setLocker);
    void loadDailyStreak(AsyncStorage).then(setDailyStreak);
    }, [probeServer]),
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
    setHasHostedCircle(true);
    void AsyncStorage.setItem(HOST_COACH_KEY, '1');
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
      if (Platform.OS === 'web') {
        const inviteUrl = buildWebUrl(`/c/${created.code}`);
        void shareOrCopyText({
          title: `Join Wayward Circle #${created.code}`,
          text: `Join my Wayward Circle #${created.code}`,
          url: inviteUrl,
        });
      }
      setActiveDrawer('none');
      router.push({
        pathname: '/circle/[code]',
        params: {
          code: created.code,
          mode,
          cats: selectedCats.join(','),
          title: circleTitle.trim() || 'After Class Table',
          created: '1',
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
  const webEffectiveStreak = getEffectiveDailyStreak(
    dailyStreak,
    new Date().toISOString().slice(0, 10),
  );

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
          disableFullscreenUI
          placeholderTextColor={COLORS.inkSoft}
        />

        <View style={styles.catGridHeader}>
          <Text style={styles.settingsSectionLabel}>
            CATEGORIES ({selectedCats.length}/{ALL_CATEGORIES.length})
          </Text>
          <View style={styles.presetRowWrap}>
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
            <Pressable
              hitSlop={6}
              onPress={() => {
                hapticSelect();
                setSelectedCats(PARTY_MIX_CATEGORIES);
              }}
              style={({ pressed }) => [styles.presetPill, pressed && styles.pressed]}
            >
              <Text style={styles.presetPillText}>Party Mix</Text>
            </Pressable>
            <Pressable
              hitSlop={6}
              onPress={() => {
                hapticSelect();
                setSelectedCats(WORLD_TECH_CATEGORIES);
              }}
              style={({ pressed }) => [styles.presetPill, pressed && styles.pressed]}
            >
              <Text style={styles.presetPillText}>World &amp; Tech</Text>
            </Pressable>
          </View>
        </View>

        <Pressable
          hitSlop={6}
          onPress={() => {
            hapticSelect();
            setShowAllCreateBoards((v) => !v);
          }}
          style={({ pressed }) => [styles.customizeBoardsBtn, pressed && styles.pressed]}
        >
          <Text style={styles.customizeBoardsText}>
            {showAllCreateBoards
              ? `Hide individual boards (${selectedCats.length}/${ALL_CATEGORIES.length})`
              : `Customize individual boards (${selectedCats.length}/${ALL_CATEGORIES.length})`}
          </Text>
        </Pressable>

        {showAllCreateBoards && (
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
        )}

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

        {/* Live Table Pass Preview */}
        <View style={styles.tablePassCard}>
          <View style={styles.tablePassTop}>
            <Text style={styles.tablePassBadge}>#CODE ON OPEN</Text>
            <Text style={styles.tablePassTitle} numberOfLines={1}>
              {circleTitle.trim() || 'Classroom Table'}
            </Text>
          </View>
          <Text style={styles.tablePassMeta} numberOfLines={2}>
            {selectedCats.length} {selectedCats.length === 1 ? 'board' : 'boards'} · Max {maxPlayers} seats ·{' '}
            {isPublic ? 'Public + Link & QR' : 'Private Link & QR'} · Host starts clock
          </Text>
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
            <BotDossierCard bot="valor" active={sparBot === 'valor'} />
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
            <BotDossierCard bot="loki" active={sparBot === 'loki'} />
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

  const menuDrawerNode = (
    <View style={styles.drawerPad}>
      <View style={styles.sheetHeader}>
        <Text style={styles.sheetTitle}>Desk Directory</Text>
        <Pressable
          hitSlop={8}
          onPress={() => setActiveDrawer('none')}
          style={({ pressed }) => [styles.settingsDonePill, pressed && styles.pressed]}
        >
          <Text style={styles.settingsDoneText}>Done</Text>
        </Pressable>
      </View>

      {profile && (
        <Pressable
          onPress={() => {
            hapticSelect();
            setActiveDrawer('none');
            router.push('/profile' as Href);
          }}
          style={({ pressed }) => [styles.directoryProfileCard, pressed && styles.pressed]}
        >
          <RankGlyph ola={profile.ola} size={42} isActive />
          <View style={{ flex: 1 }}>
            <Text style={styles.directoryProfileName} numberOfLines={1}>
              {profile.username}
            </Text>
            <Text style={styles.directoryProfileMeta}>
              {profile.ola} VP · {myRank.label}
            </Text>
          </View>
          <View style={styles.directoryEditPill}>
            <Text style={styles.directoryEditText}>Edit</Text>
          </View>
        </Pressable>
      )}

      <View style={{ gap: 8 }}>
        {[
          {
            title: 'Daily Chalkboard Leaderboard',
            sub: "Today's global class standings & VP board",
            route: '/daily-leaderboard' as Href,
            icon: <TrophyIcon size={17} color={COLORS.brassDark} />,
          },
          {
            title: 'The Ledger',
            sub: 'Every ultra-rare Drawn Once first you discovered',
            route: '/ledger' as Href,
            icon: <BookIcon size={17} color={COLORS.rarity.drawn_once} />,
          },
          {
            title: 'Progress & Milestones',
            sub: 'Valoran Points ascent & 6 table milestones',
            route: '/progress' as Href,
            icon: <ClockSmallIcon size={17} color={COLORS.cloverDeep} />,
          },
          {
            title: 'Student Dossier',
            sub: 'Edit name, crown rate & recent match history',
            route: '/profile' as Href,
            icon: <GridCardsIcon size={17} color="#3d7ea6" />,
          },
          {
            title: 'Desk Locker',
            sub: `Equipped: ${activeDeskTheme.wood.name} · ${activeDeskTheme.clock.name}`,
            route: '/locker' as Href,
            icon: <GearIcon size={17} color={COLORS.inkSoft} />,
          },
        ].map((item) => (
          <Pressable
            key={item.title}
            onPress={() => {
              hapticSelect();
              setActiveDrawer('none');
              router.push(item.route);
            }}
            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
          >
            <View style={styles.menuIconBox}>{item.icon}</View>
            <View style={{ flex: 1 }}>
              <Text style={styles.menuRowTitle}>{item.title}</Text>
              <Text style={styles.menuRowSub} numberOfLines={1}>
                {item.sub}
              </Text>
            </View>
            <ForwardArrowIcon size={16} color={COLORS.cloverDeep} />
          </Pressable>
        ))}
      </View>
    </View>
  );

  const tablesDrawerNode = (
    <View style={styles.drawerPad}>
      <View style={styles.sheetHeader}>
        <Text style={styles.sheetTitle}>All Open Tables ({publicCircles.length})</Text>
        <Pressable
          hitSlop={8}
          onPress={() => {
            hapticSelect();
            void probeServer(settings.serverHost);
          }}
        >
          <Text style={styles.sheetClose}>
            {serverStatus === 'checking' ? 'Checking...' : 'Refresh'}
          </Text>
        </Pressable>
      </View>
      <View style={{ gap: 9 }}>
        {publicCircles.length === 0 ? (
          <View style={styles.emptyTablesCard}>
            <Text style={styles.emptyTablesTitle}>
              {serverStatus === 'offline'
                ? 'Multiplayer server unreachable'
                : 'No public Circles open yet'}
            </Text>
            <Text style={styles.emptyTablesSub}>
              Host a Circle to open the first live classroom table.
            </Text>
          </View>
        ) : (
          publicCircles.map((c) => {
            const inPlay = c.status === 'playing';
            return (
              <Pressable
                key={c.code}
                onPress={() => {
                  setActiveDrawer('none');
                  router.push({
                    pathname: '/circle/[code]',
                    params: { code: c.code, spectate: inPlay ? '1' : '0' },
                  });
                }}
                style={({ pressed }) => [styles.tableCardClean, pressed && styles.pressed]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.tableCardName} numberOfLines={1}>
                    {c.title}
                  </Text>
                  <Text style={styles.tableCardMeta} numberOfLines={1}>
                    {c.categories.map((cat) => CATEGORY_META[cat]?.label ?? cat).join(' · ')} ·{' '}
                    {c.playerCount}/{c.maxPlayers} {inPlay ? 'playing' : 'seated'}
                  </Text>
                </View>
                <View style={[styles.tableActionBtn, inPlay && styles.tableActionBtnWatch]}>
                  <Text style={styles.tableActionText}>{inPlay ? 'Watch' : 'Sit Down'}</Text>
                </View>
              </Pressable>
            );
          })
        )}
      </View>
    </View>
  );

  const topDrawerNode =
    activeDrawer === 'menu'
      ? menuDrawerNode
      : activeDrawer === 'settings'
        ? (
      <View style={styles.drawerBody}>
        <View style={styles.sheetHeader}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.sheetTitle} maxFontSizeMultiplier={1.1} numberOfLines={1} adjustsFontSizeToFit>
              Desk Settings
            </Text>
            <Text style={styles.settingsSub} maxFontSizeMultiplier={1.1} numberOfLines={2}>
              Turntable, controls, Sayonara &amp; live server
            </Text>
          </View>
          <Pressable
            hitSlop={8}
            onPress={() => {
              void updateSettings({
                customSayonaraMessage: settings.customSayonaraMessage,
                serverHost: settings.serverHost,
              });
              setActiveDrawer('none');
            }}
            style={({ pressed }) => [styles.settingsDonePill, pressed && styles.pressed]}
          >
            <Text style={styles.settingsDoneText}>Done</Text>
          </Pressable>
        </View>

        <View style={{ gap: 12, paddingBottom: 8 }}>
          {/* Hero 1: Hi-Fi Desk Turntable & Background Music */}
          <View style={styles.turntableHero}>
            <View style={styles.turntableTopRow}>
              <VinylRecordGlyph
                size={58}
                playing={settings.bgmEnabled && settings.soundEnabled}
                track={settings.bgmTrack}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.vinylTitle}>Desk Turntable</Text>
                <Text style={styles.vinylSub} numberOfLines={1}>
                  {settings.bgmEnabled && settings.soundEnabled
                    ? `Spinning · ${
                        BGM_TRACK_OPTIONS.find((t) => t.id === settings.bgmTrack)?.title ??
                        'Ambient Loop'
                      }`
                    : 'Paused · Tap a record or switch on'}
                </Text>
              </View>
              <Pressable
                hitSlop={6}
                accessibilityRole="switch"
                accessibilityState={{ checked: settings.bgmEnabled }}
                onPress={() => {
                  hapticSelect();
                  void updateSettings({ bgmEnabled: !settings.bgmEnabled });
                }}
                style={({ pressed }) => [
                  styles.pillSwitch,
                  settings.bgmEnabled && styles.pillSwitchOnGold,
                  pressed && styles.pressed,
                ]}
              >
                <View
                  style={[
                    styles.pillThumb,
                    settings.bgmEnabled && styles.pillThumbOn,
                  ]}
                />
              </Pressable>
            </View>

            <View style={styles.recordSleeveRow}>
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
                      styles.recordSleevePill,
                      active && styles.recordSleevePillActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.recordSleeveTitle,
                        active && styles.recordSleeveTitleActive,
                      ]}
                      numberOfLines={1}
                    >
                      {track.title}
                    </Text>
                    <Text
                      style={[
                        styles.recordSleeveSub,
                        active && styles.recordSleeveSubActive,
                      ]}
                      numberOfLines={1}
                    >
                      {track.theme}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Group 2: Tactile Controls Card */}
          <View style={styles.settingsGroupCard}>
            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchRowTitle}>Desk Sound Effects</Text>
                <Text style={styles.switchRowSub}>Clock ticks, clovers &amp; rare stamps</Text>
              </View>
              <Pressable
                hitSlop={6}
                accessibilityRole="switch"
                accessibilityState={{ checked: settings.soundEnabled }}
                onPress={() => {
                  hapticSelect();
                  void updateSettings({ soundEnabled: !settings.soundEnabled });
                }}
                style={({ pressed }) => [
                  styles.pillSwitch,
                  settings.soundEnabled && styles.pillSwitchOn,
                  pressed && styles.pressed,
                ]}
              >
                <View
                  style={[
                    styles.pillThumb,
                    settings.soundEnabled && styles.pillThumbOn,
                  ]}
                />
              </Pressable>
            </View>

            <View style={styles.switchDivider} />

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchRowTitle}>Haptic Feedback</Text>
                <Text style={styles.switchRowSub}>Tactile key taps &amp; leaf alerts</Text>
              </View>
              <Pressable
                hitSlop={6}
                accessibilityRole="switch"
                accessibilityState={{ checked: settings.hapticsEnabled }}
                onPress={() => {
                  hapticSelect();
                  void updateSettings({ hapticsEnabled: !settings.hapticsEnabled });
                }}
                style={({ pressed }) => [
                  styles.pillSwitch,
                  settings.hapticsEnabled && styles.pillSwitchOn,
                  pressed && styles.pressed,
                ]}
              >
                <View
                  style={[
                    styles.pillThumb,
                    settings.hapticsEnabled && styles.pillThumbOn,
                  ]}
                />
              </Pressable>
            </View>

            <View style={styles.switchDivider} />

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchRowTitle}>Keyboard</Text>
                <Text style={styles.switchRowSub}>Custom Desk Tray or native OS</Text>
              </View>
              <View style={styles.segmentWrap}>
                <Pressable
                  onPress={() => {
                    hapticSelect();
                    void updateSettings({ defaultSystemKeyboard: false });
                  }}
                  style={[
                    styles.segmentBtn,
                    !settings.defaultSystemKeyboard && styles.segmentBtnOn,
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      !settings.defaultSystemKeyboard && styles.segmentTextOn,
                    ]}
                  >
                    Desk
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    hapticSelect();
                    void updateSettings({ defaultSystemKeyboard: true });
                  }}
                  style={[
                    styles.segmentBtn,
                    settings.defaultSystemKeyboard && styles.segmentBtnOn,
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      settings.defaultSystemKeyboard && styles.segmentTextOn,
                    ]}
                  >
                    OS
                  </Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.switchDivider} />

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchRowTitle}>Typing Assist</Text>
                <Text style={styles.switchRowSub}>Rescue typos or show casual hints</Text>
              </View>
              <View style={styles.segmentWrap}>
                <Pressable
                  onPress={() => {
                    hapticSelect();
                    void updateSettings({ typingAssist: 'rescue_only' });
                  }}
                  style={[
                    styles.segmentBtn,
                    settings.typingAssist === 'rescue_only' && styles.segmentBtnOn,
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      settings.typingAssist === 'rescue_only' && styles.segmentTextOn,
                    ]}
                  >
                    Rescue
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    hapticSelect();
                    void updateSettings({ typingAssist: 'casual_hints' });
                  }}
                  style={[
                    styles.segmentBtn,
                    settings.typingAssist === 'casual_hints' && styles.segmentBtnOn,
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      settings.typingAssist === 'casual_hints' && styles.segmentTextOn,
                    ]}
                  >
                    Hints
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>

          {/* Group 3: Chalkboard Sayonara Card */}
          <View style={styles.settingsGroupCard}>
            <View style={styles.sayonaraPreview}>
              <Text style={styles.sayonaraPreviewTag}>FINAL LEAF BOW-OUT</Text>
              <Text style={styles.sayonaraPreviewQuote} numberOfLines={1}>
                &ldquo;{settings.customSayonaraMessage.trim() || DEFAULT_SAYONARA_MESSAGE}&rdquo;
              </Text>
            </View>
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
              disableFullscreenUI
              placeholderTextColor={COLORS.inkSoft}
              maxLength={80}
            />
          </View>

          {/* Group 4: Live Multiplayer Server */}
          <View style={styles.settingsGroupCard}>
            <View style={styles.serverRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                <View
                  style={[
                    styles.statusPulseDot,
                    {
                      backgroundColor:
                        serverStatus === 'live'
                          ? '#2ea85a'
                          : serverStatus === 'offline'
                            ? '#c74234'
                            : '#d99a26',
                    },
                  ]}
                />
                <Text style={styles.switchRowTitle}>Multiplayer Server</Text>
              </View>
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
                    ? 'Online · Ping'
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
                  void updateSettings({ serverHost: 'deepcut-server.drawr-edge.workers.dev' });
                }}
                style={({ pressed }) => [styles.presetPill, pressed && styles.pressed]}
              >
                <Text style={styles.presetPillText}>Edge Cloud</Text>
              </Pressable>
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
            </View>

            <TextInput
              value={settings.serverHost}
              onChangeText={(t) => setSettings((prev) => ({ ...prev, serverHost: t }))}
              onBlur={() => void updateSettings({ serverHost: settings.serverHost })}
              onSubmitEditing={() => void updateSettings({ serverHost: settings.serverHost })}
              style={styles.sheetInput}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="deepcut-server.drawr-edge.workers.dev"
              disableFullscreenUI
              placeholderTextColor={COLORS.inkSoft}
            />
          </View>

          {/* Group 5: Over-The-Air (OTA) Updates */}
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
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.sheetTitle} maxFontSizeMultiplier={1.1} numberOfLines={1} adjustsFontSizeToFit>
              Valoran Points Elevation
            </Text>
            <Text style={styles.settingsSub} maxFontSizeMultiplier={1.1} numberOfLines={2}>
              Ascend from Freshman (900) to Deskmaster (2400)
            </Text>
          </View>
          <Pressable
            hitSlop={6}
            onPress={() => setActiveDrawer('none')}
            style={({ pressed }) => [styles.settingsDonePill, pressed && styles.pressed]}
          >
            <Text style={styles.settingsDoneText} maxFontSizeMultiplier={1.08}>Done</Text>
          </Pressable>
        </View>
        <VpElevationArt currentVp={myVp} />
      </View>
    );

  return (
    <PushBottomDrawer
      open={
        activeDrawer === 'create' ||
        activeDrawer === 'spar' ||
        activeDrawer === 'rules' ||
        activeDrawer === 'tables'
      }
      onClose={() => !creatingCircle && setActiveDrawer('none')}
      drawerHeight={
        activeDrawer === 'rules'
          ? 320
          : activeDrawer === 'tables'
            ? Math.min(500, Math.round(height * 0.68))
            : activeDrawer === 'spar'
              ? Math.min(540, Math.round(height * 0.72))
              : Math.min(620, Math.round(height * 0.80))
      }
      drawerContent={
        activeDrawer === 'rules' ? (
          <HowToPlayDrawer onClose={() => setActiveDrawer('none')} />
        ) : activeDrawer === 'tables' ? (
          tablesDrawerNode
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
        open={activeDrawer === 'ranks' || activeDrawer === 'settings' || activeDrawer === 'menu'}
        onClose={() => setActiveDrawer('none')}
        drawerHeight={
          activeDrawer === 'settings'
            ? Math.min(560, Math.round(height * 0.74))
            : activeDrawer === 'menu'
              ? Math.min(500, Math.round(height * 0.68))
              : Math.min(540, Math.round(height * 0.72))
        }
        drawerContent={topDrawerNode}
      >
      {Platform.OS === 'web' ? (
        <WebHomeLobby
          username={profile?.username ?? 'Guest'}
          vp={myVp}
          rankLabel={myRank.label}
          streakDays={webEffectiveStreak.activeStreak}
          freezeCount={dailyStreak.freezesAvailable}
          serverStatus={serverStatus}
          publicCircles={publicCircles}
          joinCode={joinCode}
          onChangeJoinCode={setJoinCode}
          onJoinCode={handleJoinCode}
          selectedCats={selectedCats}
          onToggleCategory={toggleCategory}
          onSetSelectedCats={setSelectedCats}
          mode={mode}
          onSetMode={setMode}
          maxPlayers={maxPlayers}
          onSetMaxPlayers={setMaxPlayers}
          isPublic={isPublic}
          onSetIsPublic={setIsPublic}
          creatingCircle={creatingCircle}
          onHostCircle={() => void handleHostCircle()}
          onOpenRules={() => setActiveDrawer('rules')}
          onOpenSettings={() => setActiveDrawer('settings')}
          onStartSoloBot={(bot, playType = 'duel') => {
            if (playType === 'duel') {
              router.push({
                pathname: '/circle/[code]',
                params: {
                  code: 'DESK',
                  practice: '1',
                  bot,
                  mode: 'sequence',
                  cats: selectedCats.join(','),
                },
              } as Href);
              return;
            }
            router.push({
              pathname: '/solo',
              params: { bot, cats: selectedCats.join(',') },
            } as Href);
          }}
        />
      ) : (
      <SafeAreaView
        edges={['top', 'left', 'right']}
        style={[styles.deskSurface, { backgroundColor: activeDeskTheme.wood.deskBg }]}
      >
      {/* Full-bleed illustrated scholar desk background */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Image
          source={HOME_SCHOLAR_DESK_BG}
          resizeMode="cover"
          style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
        />
        <View style={styles.homeBgScrim} />
      </View>

      {/* PINNED TOP NAVIGATION BAR — keeps scrolled cards strictly below the status bar */}
      <View style={[styles.pinnedHeaderWrap, isLandscape && styles.pinnedHeaderLandscape]}>
        <View style={styles.topBar}>
          <View style={styles.topBarLeft}>
            <Pressable
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Desk Directory Menu"
              onPress={() => {
                hapticSelect();
                setActiveDrawer('menu');
              }}
              style={(state) => [
                styles.circleNavBtn,
                isWebHovered(state) && styles.webHovered,
                state.pressed && styles.pressed,
              ]}
            >
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M4 7h16M4 12h16M4 17h16"
                  stroke={COLORS.ink}
                  strokeWidth={2.3}
                  strokeLinecap="round"
                />
              </Svg>
            </Pressable>

            {profile && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open Valoran Points ranks"
                onPress={() => {
                  hapticSelect();
                  setActiveDrawer('ranks');
                }}
                style={(state) => [
                  styles.playerPill,
                  isWebHovered(state) && styles.webHovered,
                  state.pressed && styles.pressed,
                ]}
              >
                <RankGlyph ola={profile.ola} size={30} />
                <View style={styles.playerPillTextWrap}>
                  <Text style={styles.playerPillName} numberOfLines={1}>
                    {profile.username}
                  </Text>
                  <Text style={styles.playerPillMeta} numberOfLines={1}>
                    {profile.ola} VP · {myRank.label}
                  </Text>
                </View>
              </Pressable>
            )}
          </View>

          <View style={styles.topBarRight}>
            {canInstall && (
              <Pressable
                hitSlop={6}
                disabled={installing}
                accessibilityRole="button"
                accessibilityLabel="Install Wayward App"
                onPress={() => {
                  hapticSelect();
                  void promptInstall();
                }}
                style={(state) => [
                  styles.installPillBtn,
                  installing && styles.installPillBtnBusy,
                  isWebHovered(state) && styles.installPillBtnHover,
                  state.pressed && styles.pressed,
                ]}
              >
                <Text style={styles.installPillText} numberOfLines={1}>
                  {installing ? 'Installing...' : 'Install App'}
                </Text>
              </Pressable>
            )}
            <Pressable
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="How Wayward Works"
              onPress={() => {
                hapticSelect();
                setActiveDrawer('rules');
              }}
              style={(state) => [
                styles.circleNavBtn,
                isWebHovered(state) && styles.webHovered,
                state.pressed && styles.pressed,
              ]}
            >
              <Text style={styles.rulesGlyph}>?</Text>
            </Pressable>
            <Pressable
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Desk Settings"
              onPress={() => {
                hapticSelect();
                setActiveDrawer('settings');
              }}
              style={(state) => [
                styles.circleNavBtn,
                isWebHovered(state) && styles.webHovered,
                state.pressed && styles.pressed,
              ]}
            >
              <GearIcon size={18} color={COLORS.ink} />
            </Pressable>
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: 6 },
          isLandscape && styles.contentLandscapeWrap,
        ]}
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
      >

        {/* RESPONSIVE HOME GRID: 2 columns in landscape, clean stack in portrait */}
        <View style={isLandscape ? styles.homeGridLandscape : styles.homeGridPortrait}>
          {/* COLUMN 1: HERO + SOLO & SPAR */}
          <View style={[styles.colStack, isLandscape && styles.colStackLeft]}>
            <View style={styles.heroParchmentCard}>
              <View style={styles.heroCardHead}>
                <View style={styles.heroBrandRow}>
                  <HeroBrassClock
                    onPress={() => {
                      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setActiveDrawer('create');
                    }}
                  />
                  <Text
                    style={[
                      styles.heroWordmarkClean,
                      width < 430 && styles.heroWordmarkCompact,
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.72}
                    maxFontSizeMultiplier={1.08}
                  >
                    Wayward
                  </Text>
                </View>
                <Pressable
                  onPress={() => router.push('/daily-leaderboard' as Href)}
                  style={({ pressed }) => [styles.dailyStampBadge, pressed && styles.pressed]}
                >
                  <Text style={styles.dailyStampText} maxFontSizeMultiplier={1.05} numberOfLines={1}>
                    {(() => {
                      const today = new Date().toISOString().slice(0, 10);
                      const eff = getEffectiveDailyStreak(dailyStreak, today);
                      if (eff.activeStreak > 0) {
                        const shield =
                          dailyStreak.freezesAvailable > 0
                            ? ` · ${dailyStreak.freezesAvailable}F`
                            : '';
                        return `${eff.activeStreak}D STREAK${shield}`;
                      }
                      return 'DAILY OPEN';
                    })()}
                  </Text>
                </Pressable>
              </View>

              <Text style={styles.heroCopyClean}>
                Draw rarer answers before the brass hand stops. Hold your clovers and climb Valoran Points.
              </Text>

              {!hasHostedCircle && (
                <View style={styles.hostCoachBadge}>
                  <View style={styles.hostCoachDot} />
                  <Text style={styles.hostCoachText} maxFontSizeMultiplier={1.05} numberOfLines={1}>
                    LIVE TABLE · 2-10 FRIENDS · TAP TO OPEN
                  </Text>
                </View>
              )}

              <View style={styles.heroActionRow}>
                <Pressable
                  onPress={() => {
                    hapticImpact(Haptics.ImpactFeedbackStyle.Medium);
                    setActiveDrawer('create');
                  }}
                  style={(state) => [
                    styles.hostBtnClean,
                    isWebHovered(state) && styles.webHovered,
                    state.pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.hostBtnText}>Host a Circle</Text>
                  <ForwardArrowIcon size={16} color="#fff9f0" />
                </Pressable>

                <View style={styles.joinInlineBox}>
                  <TextInput
                    value={joinCode}
                    onChangeText={(t) => setJoinCode(sanitizeRoomCode(t))}
                    placeholder="Code"
                    placeholderTextColor="#7a6852"
                    autoCapitalize="characters"
                    maxLength={6}
                    disableFullscreenUI
                    returnKeyType="go"
                    onSubmitEditing={handleJoinCode}
                    accessibilityLabel="Enter room code"
                    style={styles.joinInlineInput}
                  />
                  <Pressable
                    hitSlop={4}
                    accessibilityRole="button"
                    accessibilityLabel="Join Circle by code"
                    onPress={handleJoinCode}
                    style={(state) => [
                      styles.sitBtnClean,
                      isWebHovered(state) && styles.webHovered,
                      state.pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.sitBtnText}>Sit</Text>
                  </Pressable>
                </View>
              </View>

              {/* Tappable 3-Step Tabletop Pass: makes hosting self-evident right on the desk */}
              <Pressable
                onPress={() => {
                  hapticSelect();
                  setActiveDrawer('create');
                }}
                accessibilityLabel="How to host a Circle: Pick Boards, Share Code, Beat the Clock"
                style={({ pressed }) => [styles.hostPassStrip, pressed && styles.hostPassStripPressed]}
              >
                <View style={styles.hostPassStep}>
                  <View style={styles.hostPassBadge}>
                    <Text style={styles.hostPassNum}>1</Text>
                  </View>
                  <Text style={styles.hostPassLabel} maxFontSizeMultiplier={1.08} numberOfLines={1}>
                    Pick Boards
                  </Text>
                </View>
                <View style={styles.hostPassLine} />
                <View style={styles.hostPassStep}>
                  <View style={styles.hostPassBadge}>
                    <Text style={styles.hostPassNum}>2</Text>
                  </View>
                  <Text style={styles.hostPassLabel} maxFontSizeMultiplier={1.08} numberOfLines={1}>
                    Share #CODE
                  </Text>
                </View>
                <View style={styles.hostPassLine} />
                <View style={styles.hostPassStep}>
                  <View style={styles.hostPassBadge}>
                    <Text style={styles.hostPassNum}>3</Text>
                  </View>
                  <Text style={styles.hostPassLabel} maxFontSizeMultiplier={1.08} numberOfLines={1}>
                    Beat Clock
                  </Text>
                </View>
                <ForwardArrowIcon size={12} color="#7d532d" />
              </Pressable>
            </View>

            {/* SOLO & SPAR */}
            <View style={{ gap: 8 }}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.whiteSectionHeading}>Solo &amp; Spar</Text>
                <Pressable
                  onPress={() => {
                    hapticSelect();
                    setActiveDrawer('spar');
                  }}
                  style={({ pressed }) => [styles.sectionPillBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.sectionPillText}>Setup Desk</Text>
                </Pressable>
              </View>

              <View style={styles.soloParchmentCard}>
                <View style={styles.botCardRow}>
                  <Pressable
                    onPress={() => {
                      hapticSelect();
                      setSparBot('valor');
                      setActiveDrawer('spar');
                    }}
                    style={({ pressed }) => [
                      styles.botCard,
                      styles.botCardValor,
                      sparBot === 'valor' && styles.botCardValorOn,
                      pressed && styles.pressed,
                    ]}
                  >
                    <BotDossierCard bot="valor" active={sparBot === 'valor'} />
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      hapticSelect();
                      setSparBot('loki');
                      setActiveDrawer('spar');
                    }}
                    style={({ pressed }) => [
                      styles.botCard,
                      styles.botCardLoki,
                      sparBot === 'loki' && styles.botCardLokiOn,
                      pressed && styles.pressed,
                    ]}
                  >
                    <BotDossierCard bot="loki" active={sparBot === 'loki'} />
                  </Pressable>
                </View>

                <View style={styles.soloFooterStrip}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.soloFooterTitle}>After Hours · Solo Run</Text>
                    <Text style={styles.soloFooterSub}>
                      Beat the Bell waves &amp; Daily Chalkboard
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => {
                      hapticImpact(Haptics.ImpactFeedbackStyle.Light);
                      router.push('/solo');
                    }}
                    style={(state) => [
                      styles.playSoloBtn,
                      isWebHovered(state) && styles.webHovered,
                      state.pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.playSoloBtnText}>Play Solo</Text>
                    <ForwardArrowIcon size={14} color="#f8f4ea" />
                  </Pressable>
                </View>
              </View>
            </View>
          </View>

          {/* COLUMN 2: OPEN TABLES (MAX 2 + DRAWER) + CURATED CATEGORY DESKS */}
          <View style={[styles.colStack, isLandscape && styles.colStackRight]}>
            {/* OPEN TABLES */}
            <View style={{ gap: 8 }}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.whiteSectionHeading}>Open Tables</Text>
                <Pressable
                  onPress={() => {
                    hapticSelect();
                    if (publicCircles.length > 0) {
                      setActiveDrawer('tables');
                    } else {
                      void probeServer(settings.serverHost);
                    }
                  }}
                  style={({ pressed }) => [styles.sectionPillBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.sectionPillText}>
                    {serverStatus === 'checking'
                      ? 'Checking...'
                      : publicCircles.length > 0
                        ? `All ${publicCircles.length} Tables →`
                        : 'Refresh'}
                  </Text>
                </Pressable>
              </View>

              <View style={{ gap: 9 }}>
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
                        if (serverStatus === 'offline') {
                          void probeServer(settings.serverHost);
                        } else {
                          setActiveDrawer('create');
                        }
                      }}
                      style={({ pressed }) => [styles.emptyTablesBtnSecondary, pressed && styles.pressed]}
                    >
                      <Text style={styles.emptyTablesBtnSecondaryText}>
                        {serverStatus === 'offline' ? 'Retry Connection' : 'Open First Table'}
                      </Text>
                    </Pressable>
                  </View>
                ) : (
                  publicCircles.slice(0, 2).map((c) => {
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
                        style={({ pressed }) => [styles.tableCardClean, pressed && styles.pressed]}
                      >
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={styles.tableCardName} numberOfLines={1}>
                            {c.title}
                          </Text>
                          <Text style={styles.tableCardMeta} numberOfLines={1}>
                            {c.categories
                              .slice(0, 3)
                              .map((cat) => CATEGORY_META[cat]?.label ?? cat)
                              .join(' · ')}{' '}
                            · {c.playerCount}/{c.maxPlayers} {inPlay ? 'playing' : 'seated'}
                          </Text>
                        </View>
                        <View style={[styles.tableActionBtn, inPlay && styles.tableActionBtnWatch]}>
                          <Text style={styles.tableActionText}>
                            {inPlay ? 'Watch' : 'Sit Down'}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })
                )}
              </View>
            </View>

            {/* CURATED CATEGORY DESKS (with real desk illustrations!) */}
            <View style={{ gap: 8 }}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.whiteSectionHeading}>Category Desks</Text>
                <Text style={styles.whiteSectionMeta}>
                  {ALL_CATEGORIES.length} boards · {ALL_QUESTION_PACKS.length} packs
                </Text>
              </View>

              <Pressable
                onPress={() => {
                  hapticSelect();
                  router.push({
                    pathname: '/categories',
                    params: { target: 'circle', cats: selectedCats.join(',') },
                  });
                }}
                style={({ pressed }) => [styles.curatedBoardsCard, pressed && styles.pressed]}
              >
                <View style={styles.fanStage}>
                  {FAN_DESK_ART.map((imgSrc, idx) => (
                    <Image
                      key={idx}
                      source={imgSrc}
                      resizeMode="cover"
                      style={[
                        styles.fanBoardImg,
                        idx === 0 && styles.fanBoard0,
                        idx === 1 && styles.fanBoard1,
                        idx === 2 && styles.fanBoard2,
                        idx === 3 && styles.fanBoard3,
                      ]}
                    />
                  ))}
                </View>

                <View style={styles.curatedBoardsFoot}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.curatedBoardsTitle}>Browse &amp; Build Decks</Text>
                    <Text style={styles.curatedBoardsSub}>
                      Nigeria, Animals, Hardware, Software, History, English + Custom
                    </Text>
                  </View>
                  <View style={styles.all14Pill}>
                    <Text style={styles.all14Text}>All {ALL_CATEGORIES.length} →</Text>
                  </View>
                </View>
              </Pressable>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
      )}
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
    width: '100%',
    maxWidth: 1060,
    alignSelf: 'center',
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
    gap: 10,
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
  presetRowWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 6,
    flex: 1,
  },
  tablePassCard: {
    backgroundColor: '#f6edd9',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#b79c6d',
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 8,
    gap: 3,
  },
  tablePassTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  tablePassBadge: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.6,
    color: '#fffdf7',
    backgroundColor: '#8f221b',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    overflow: 'hidden',
  },
  tablePassTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '900',
    color: COLORS.ink,
  },
  tablePassMeta: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.inkSoft,
    lineHeight: 15,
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
    minWidth: 0,
    minHeight: 102,
    borderWidth: 2,
    borderRadius: 16,
    paddingHorizontal: 11,
    paddingVertical: 10,
    overflow: 'hidden',
  },
  botCardValor: {
    borderColor: 'rgba(181, 138, 60, 0.55)',
    backgroundColor: '#faf4e6',
  },
  botCardValorOn: {
    borderColor: '#2d5d44',
    backgroundColor: '#f7f0dd',
  },
  botCardLoki: {
    borderColor: 'rgba(184, 50, 36, 0.55)',
    backgroundColor: '#191d22',
  },
  botCardLokiOn: {
    borderColor: '#d5a342',
    backgroundColor: '#20242b',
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
  contentLandscapeWrap: {
    paddingHorizontal: 22,
    paddingVertical: 14,
    maxWidth: 1060,
    width: '100%',
    alignSelf: 'center',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  topBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  topBarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  installPillBtn: {
    height: 38,
    paddingHorizontal: 11,
    borderRadius: 99,
    backgroundColor: 'rgba(28, 39, 34, 0.92)',
    borderWidth: 1.5,
    borderColor: COLORS.brass,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  installPillBtnHover: {
    backgroundColor: 'rgba(37, 54, 46, 0.96)',
    borderColor: '#f5d87a',
  },
  installPillBtnBusy: {
    opacity: 0.72,
  },
  installPillText: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#f5d87a',
    letterSpacing: 0.2,
  },
  circleNavBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(248, 243, 232, 0.95)',
    borderWidth: 1.5,
    borderColor: 'rgba(58, 40, 25, 0.24)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  playerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexShrink: 1,
    minWidth: 0,
    backgroundColor: 'rgba(248, 243, 232, 0.95)',
    borderWidth: 1.5,
    borderColor: 'rgba(58, 40, 25, 0.22)',
    borderRadius: 99,
    paddingVertical: 4,
    paddingLeft: 5,
    paddingRight: 11,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  playerPillTextWrap: {
    flexShrink: 1,
    minWidth: 0,
    maxWidth: 165,
  },
  playerPillName: {
    fontSize: 13,
    fontWeight: '900',
    color: COLORS.ink,
    lineHeight: 15,
  },
  playerPillMeta: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.cloverDeep,
    fontVariant: ['tabular-nums'],
  },
  homeGridPortrait: {
    gap: 16,
  },
  homeGridLandscape: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 18,
  },
  colStack: {
    gap: 16,
  },
  colStackLeft: {
    flex: 1.05,
  },
  colStackRight: {
    flex: 0.95,
  },
  heroParchmentCard: {
    backgroundColor: 'rgba(247, 241, 227, 0.97)',
    borderWidth: 2,
    borderColor: 'rgba(58, 40, 25, 0.24)',
    borderRadius: 22,
    padding: 16,
    gap: 12,
    shadowColor: '#000',
    shadowOpacity: 0.24,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  heroCardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  heroWordmarkClean: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.7,
    color: '#1f140d',
    flexShrink: 1,
  },
  heroWordmarkCompact: {
    fontSize: 22.5,
    letterSpacing: -0.5,
  },
  dailyStampBadge: {
    borderWidth: 1.6,
    borderColor: '#a63429',
    backgroundColor: 'rgba(166, 52, 41, 0.06)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    flexShrink: 0,
    transform: [{ rotate: '3deg' }],
  },
  dailyStampText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.6,
    color: '#a63429',
  },
  heroCopyClean: {
    fontSize: 13.5,
    fontWeight: '600',
    lineHeight: 19,
    color: COLORS.inkSoft,
  },
  heroActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  hostBtnClean: {
    flex: 1.15,
    minWidth: 0,
    minHeight: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#8f221b',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    shadowColor: '#5c120d',
    shadowOpacity: 0.34,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  hostBtnText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#fff9f0',
  },
  joinInlineBox: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderBottomWidth: 1.6,
    borderBottomColor: 'rgba(58, 40, 25, 0.36)',
    paddingBottom: 4,
  },
  joinInlineInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.ink,
    paddingVertical: 4,
  },
  sitBtnClean: {
    height: 36,
    minWidth: 44,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: COLORS.cloverDeep,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  pinnedHeaderWrap: {
    width: '100%',
    maxWidth: 1060,
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 6,
    zIndex: 15,
  },
  pinnedHeaderLandscape: {
    paddingHorizontal: 22,
  },
  customizeBoardsBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#efe7d8',
    borderWidth: 1.2,
    borderColor: '#cbb99b',
  },
  customizeBoardsText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.ink,
  },
  emptyTablesBtnSecondary: {
    marginTop: 4,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#f3ebda',
    borderWidth: 1.5,
    borderColor: '#b9a37d',
  },
  emptyTablesBtnSecondaryText: {
    fontSize: 13,
    fontWeight: '900',
    color: COLORS.ink,
  },
  sitBtnText: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#f8f4ea',
  },
  hostCoachBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: '#f3e5c3',
    borderWidth: 1.2,
    borderColor: COLORS.brass,
    borderRadius: 99,
    paddingHorizontal: 9,
    paddingVertical: 3,
    marginBottom: -2,
  },
  hostCoachDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#8f221b',
  },
  hostCoachText: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.6,
    color: '#5a3a18',
  },
  hostPassStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(232, 219, 193, 0.56)',
    borderWidth: 1.2,
    borderStyle: 'dashed',
    borderColor: '#bfa57a',
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 7,
  },
  hostPassStripPressed: {
    transform: [{ scale: 0.98 }],
    backgroundColor: 'rgba(232, 219, 193, 0.85)',
  },
  hostPassStep: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
    minWidth: 0,
  },
  hostPassBadge: {
    width: 17,
    height: 17,
    borderRadius: 8.5,
    backgroundColor: COLORS.ink,
    borderWidth: 1,
    borderColor: COLORS.brass,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  hostPassNum: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#f8e6b8',
  },
  hostPassLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#3a2410',
    flexShrink: 1,
  },
  hostPassLine: {
    flex: 1,
    minWidth: 6,
    height: 0,
    borderTopWidth: 1.2,
    borderStyle: 'dashed',
    borderColor: '#b5996b',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  whiteSectionHeading: {
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: -0.3,
    color: '#fffaf0',
    textShadowColor: 'rgba(10, 6, 3, 0.88)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  whiteSectionMeta: {
    fontSize: 12,
    fontWeight: '800',
    color: '#f7eedc',
    fontVariant: ['tabular-nums'],
    textShadowColor: 'rgba(10, 6, 3, 0.85)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  sectionPillBtn: {
    backgroundColor: 'rgba(34, 24, 16, 0.68)',
    borderWidth: 1,
    borderColor: 'rgba(255, 250, 240, 0.28)',
    borderRadius: 99,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  sectionPillText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#f7eedc',
  },
  soloParchmentCard: {
    backgroundColor: 'rgba(247, 241, 227, 0.97)',
    borderWidth: 2,
    borderColor: 'rgba(58, 40, 25, 0.22)',
    borderRadius: 22,
    padding: 13,
    gap: 11,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  soloFooterStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(58, 40, 25, 0.12)',
  },
  soloFooterTitle: {
    fontSize: 14.5,
    fontWeight: '900',
    color: COLORS.ink,
  },
  soloFooterSub: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.inkSoft,
    marginTop: 1,
  },
  playSoloBtn: {
    minHeight: 40,
    paddingHorizontal: 13,
    borderRadius: 11,
    backgroundColor: COLORS.cloverDeep,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
    ...Platform.select({ web: { cursor: 'pointer' } }),
  },
  playSoloBtnText: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#f8f4ea',
  },
  tableCardClean: {
    backgroundColor: 'rgba(247, 241, 227, 0.97)',
    borderWidth: 1.8,
    borderColor: 'rgba(58, 40, 25, 0.2)',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  tableCardName: {
    fontSize: 15,
    fontWeight: '900',
    color: COLORS.ink,
  },
  tableCardMeta: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.inkSoft,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  tableActionBtn: {
    height: 34,
    paddingHorizontal: 13,
    borderRadius: 10,
    backgroundColor: COLORS.cloverDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tableActionBtnWatch: {
    backgroundColor: '#614228',
  },
  tableActionText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#f8f4ea',
  },
  curatedBoardsCard: {
    backgroundColor: 'rgba(247, 241, 227, 0.97)',
    borderWidth: 2,
    borderColor: 'rgba(58, 40, 25, 0.22)',
    borderRadius: 22,
    padding: 15,
    gap: 12,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  fanStage: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 92,
  },
  fanBoardImg: {
    width: 82,
    height: 70,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#fffdf7',
    marginLeft: -16,
    shadowColor: '#000',
    shadowOpacity: 0.24,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  fanBoard0: {
    marginLeft: 0,
    transform: [{ rotate: '-7deg' }, { translateY: 4 }],
  },
  fanBoard1: {
    transform: [{ rotate: '-2deg' }, { translateY: -2 }],
  },
  fanBoard2: {
    transform: [{ rotate: '3deg' }, { translateY: -3 }],
  },
  fanBoard3: {
    transform: [{ rotate: '8deg' }, { translateY: 3 }],
  },
  curatedBoardsFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  curatedBoardsTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.ink,
  },
  curatedBoardsSub: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.inkSoft,
    marginTop: 2,
  },
  all14Pill: {
    backgroundColor: 'rgba(58, 40, 25, 0.1)',
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  all14Text: {
    fontSize: 12,
    fontWeight: '900',
    color: COLORS.ink,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#fffdf8',
    borderWidth: 1.5,
    borderColor: '#d4c5aa',
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  menuRowTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.ink,
  },
  menuRowSub: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.inkSoft,
    marginTop: 1,
  },
  drawerPad: {
    gap: 10,
  },
  homeBgScrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(24, 15, 9, 0.24)',
  },
  settingsDonePill: {
    backgroundColor: COLORS.cloverDeep,
    borderRadius: 99,
    paddingHorizontal: 14,
    paddingVertical: 6,
    flexShrink: 0,
  },
  settingsDoneText: {
    color: '#fffdf7',
    fontSize: 12.5,
    fontWeight: '900',
  },
  turntableHero: {
    backgroundColor: '#17120e',
    borderRadius: 18,
    padding: 13,
    gap: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(201, 154, 59, 0.42)',
    shadowColor: '#000',
    shadowOpacity: 0.24,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  turntableTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  recordSleeveRow: {
    flexDirection: 'row',
    gap: 7,
  },
  recordSleevePill: {
    flex: 1,
    backgroundColor: 'rgba(255, 248, 232, 0.07)',
    borderWidth: 1.2,
    borderColor: 'rgba(255, 245, 224, 0.16)',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 7,
    gap: 1,
  },
  recordSleevePillActive: {
    backgroundColor: COLORS.brass,
    borderColor: '#f5d87a',
  },
  recordSleeveTitle: {
    fontSize: 11,
    fontWeight: '900',
    color: '#f3ead8',
  },
  recordSleeveTitleActive: {
    color: '#1c130b',
  },
  recordSleeveSub: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#b7a68d',
  },
  recordSleeveSubActive: {
    color: '#3f2c14',
  },
  settingsGroupCard: {
    backgroundColor: '#fffdf8',
    borderWidth: 1.5,
    borderColor: '#d9cbb3',
    borderRadius: 16,
    padding: 12,
    gap: 9,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  switchRowTitle: {
    fontSize: 13.5,
    fontWeight: '900',
    color: COLORS.ink,
  },
  switchRowSub: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.inkSoft,
    marginTop: 1,
  },
  switchDivider: {
    height: 1,
    backgroundColor: '#ebe0cc',
  },
  pillSwitch: {
    width: 44,
    height: 25,
    borderRadius: 99,
    backgroundColor: '#c9bda7',
    padding: 3,
    justifyContent: 'center',
  },
  pillSwitchOn: {
    backgroundColor: COLORS.cloverDeep,
  },
  pillSwitchOnGold: {
    backgroundColor: COLORS.brass,
  },
  pillThumb: {
    width: 19,
    height: 19,
    borderRadius: 9.5,
    backgroundColor: '#fffdf7',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  pillThumbOn: {
    transform: [{ translateX: 19 }],
  },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: '#efe6d5',
    borderRadius: 10,
    padding: 2.5,
    gap: 2,
  },
  segmentBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  segmentBtnOn: {
    backgroundColor: COLORS.chalkBg,
  },
  segmentText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.inkSoft,
  },
  segmentTextOn: {
    color: '#f5d87a',
  },
  sayonaraPreview: {
    backgroundColor: COLORS.chalkBg,
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 8,
    gap: 2,
    borderWidth: 1,
    borderColor: COLORS.brass,
  },
  sayonaraPreviewTag: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.9,
    color: '#f5d87a',
  },
  sayonaraPreviewQuote: {
    fontSize: 13,
    fontWeight: '800',
    fontStyle: 'italic',
    color: COLORS.chalkText,
  },
  statusPulseDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  directoryProfileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: COLORS.chalkBg,
    borderWidth: 1.8,
    borderColor: COLORS.brass,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  directoryProfileName: {
    fontSize: 15.5,
    fontWeight: '900',
    color: COLORS.chalkText,
  },
  directoryProfileMeta: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#f5d87a',
    marginTop: 1,
    fontVariant: ['tabular-nums'],
  },
  directoryEditPill: {
    backgroundColor: 'rgba(245, 216, 122, 0.16)',
    borderWidth: 1,
    borderColor: COLORS.brass,
    borderRadius: 99,
    paddingHorizontal: 11,
    paddingVertical: 4,
  },
  directoryEditText: {
    color: '#f5d87a',
    fontSize: 11.5,
    fontWeight: '900',
  },
  menuIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#f3ead5',
    borderWidth: 1,
    borderColor: '#d9cbb3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  webHovered: {
    opacity: 0.92,
  },
  pressed: {
    transform: [{ scale: 0.97 }],
  },
});
