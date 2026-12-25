import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import {
  DEFAULT_STARTING_VP,
  EMPTY_DAILY_STREAK,
  getEffectiveDailyStreak,
  getOlaRank,
  type BotPersonaId,
  type CategoryId,
  type CircleSummary,
  type DailyStreakState,
  type TurnMode,
} from '@deepcut/shared';
import { hapticImpact, hapticSelect, setHapticsEnabled } from '../src/haptics';
import {
  DEFAULT_LOCKER,
  loadLockerSelection,
  type LockerSelection,
} from '../src/locker';
import {
  loadGuestProfile,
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
  DEFAULT_SETTINGS,
  detectLiveLanServerHost,
  PRODUCTION_EDGE_HOST,
  loadSettings,
  saveSettings,
  type AppSettings,
} from '../src/settings';
import {
  INITIAL_OTA_STATE,
  getOtaMetadata,
  type OtaUpdateState,
  applyDownloadedUpdate,
  checkAndFetchOtaUpdate,
} from '../src/ota-updates';
import {
  playSound,
  setBgmEnabled,
  setBgmTrack,
  setSoundEnabled,
  startBgm,
  stopBgm,
} from '../src/sound';
import { useWebInstall } from '../src/useWebInstall';
import { HomeView } from '../src/far/HomeView';
import { SettingsSheet } from '../src/far/SettingsSheet';
import { buildWebUrl, shareOrCopyText } from '../src/web-share';


const CORE_MIX_CATEGORIES: CategoryId[] = [
  'countries',
  'korea',
  'movies',
  'nigeria',
  'animals',
  'sports',
];



const HOST_COACH_KEY = 'deepcut.has_hosted_circle.v1';

export default function HomeDeskScreen() {
  const router = useRouter();
  useWindowDimensions();
  useWebInstall();

  const [profile, setProfile] = useState<GuestProfile | null>(null);
  const [, setNameInput] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [publicCircles, setPublicCircles] = useState<CircleSummary[]>([]);

  const [activeDrawer, setActiveDrawer] = useState<
    'none' | 'create' | 'spar' | 'rules' | 'ranks' | 'settings' | 'menu' | 'tables'
  >('none');
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [, setLocker] = useState<LockerSelection>(DEFAULT_LOCKER);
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
  const [] = useState(false);
  const [, setHasHostedCircle] = useState(true);
  const [serverStatus, setServerStatus] = useState<'checking' | 'live' | 'offline'>('checking');
  const [serverHostLabel, setServerHostLabel] = useState('');

  // Create Circle configuration
  const [circleTitle] = useState('After Class Table');
  const [selectedCats, setSelectedCats] = useState<CategoryId[]>(['countries', 'korea', 'movies']);
  const [mode, setMode] = useState<TurnMode>('sequence');
  const [maxPlayers, setMaxPlayers] = useState(6);
  const [isPublic, setIsPublic] = useState(true);

  // Practice Spar Desk configuration
  const [] = useState<BotPersonaId>('valor');
  const [] = useState<TurnMode>('sequence');
  const [] = useState<CategoryId[]>(CORE_MIX_CATEGORIES);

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
  const webEffectiveStreak = getEffectiveDailyStreak(
    dailyStreak,
    new Date().toISOString().slice(0, 10),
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

  return (
    <>
        <HomeView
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
        {activeDrawer === 'settings' ? (
          <SettingsSheet
            settings={settings}
            onChange={(patch) => void updateSettings(patch)}
            onClose={() => setActiveDrawer('none')}
            ota={otaState}
            onCheckOta={() => void handleCheckOtaUpdates()}
            server={serverStatus}
            serverLabel={serverHostLabel}
            servers={[['Wayward cloud', PRODUCTION_EDGE_HOST], ['This network', detectLiveLanServerHost()]]}
            onServer={(serverHost) => { void updateSettings({ serverHost }); void probeServer(serverHost); }}
          />
        ) : null}
    </>
  );
}
