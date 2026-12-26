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
  loadSettings,
  type AppSettings,
} from '../src/settings';
import {
  setBgmEnabled,
  setBgmTrack,
  setSoundEnabled,
} from '../src/sound';
import { HomeView } from '../src/far/HomeView';
import { birdOf } from '../src/far/art';
import { SettingsDrawer } from '../src/far/SettingsPanel';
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

  const [profile, setProfile] = useState<GuestProfile | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [publicCircles, setPublicCircles] = useState<CircleSummary[]>([]);

  const [activeDrawer, setActiveDrawer] = useState<
    'none' | 'create' | 'spar' | 'rules' | 'ranks' | 'settings' | 'menu' | 'tables'
  >('none');
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [dailyStreak, setDailyStreak] = useState<DailyStreakState>(EMPTY_DAILY_STREAK);
  const [creatingCircle, setCreatingCircle] = useState(false);
  const [] = useState(false);
  const [, setHasHostedCircle] = useState(true);
  const [serverStatus, setServerStatus] = useState<'checking' | 'live' | 'offline'>('checking');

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

  const reload = useCallback(() => {
      void loadGuestProfile(AsyncStorage).then((p) => {
        setProfile(p);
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
    void loadDailyStreak(AsyncStorage).then(setDailyStreak);
  }, [probeServer]);
  useFocusEffect(reload);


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
          title: `Join Waywarrd Circle #${created.code}`,
          text: `Join my Waywarrd Circle #${created.code}`,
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
          onOpenSettings={() => (Platform.OS === 'web' ? router.push('/settings') : setActiveDrawer('settings'))}
          avatar={birdOf(profile?.mascot)}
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
        {activeDrawer === 'settings' ? <SettingsDrawer onClose={() => { setActiveDrawer('none'); reload(); }} /> : null}
    </>
  );
}
