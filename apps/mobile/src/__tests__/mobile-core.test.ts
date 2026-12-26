import { describe, expect, it } from 'vitest';
import {
  PROFILE_STORAGE_KEY,
  createDefaultProfile,
  loadGuestProfile,
  sanitizeUsername,
  saveGuestProfile,
  subscribeGuestProfileSync,
  type GuestProfile,
  type StorageLike,
} from '../profile';
import {
  checkServerHealth,
  getServerBaseUrls,
  getServerWsCandidates,
  parseCircleDeepLink,
  roomCodeFromScan,
  sanitizeRoomCode,
} from '../server-client';
import { computeCrewPositions, rotateSeatsForViewer } from '../crew-layout';
import {
  DEFAULT_SAYONARA_MESSAGE,
  PRODUCTION_EDGE_HOST,
  SETTINGS_STORAGE_KEY,
  loadSettings,
  saveSettings,
} from '../settings';
import { loadDrawnOnceLedger, recordDrawnOnceDiscovery } from '../ledger';
import { loadProgressStats, recordProgressEvent } from '../progress-store';
import {
  DEFAULT_LOCKER,
  DESK_WOOD_THEMES,
  loadLockerSelection,
  resolveActiveDeskTheme,
  saveLockerSelection,
} from '../locker';
import { resolveDeskComposition } from '../desk-composer';
import {
  customPackToQuestion,
  decodeCustomPackCode,
  encodeCustomPackCode,
  parseAnswerList,
  validateCustomPackInput,
} from '../custom-packs';
import {
  applyDownloadedUpdate,
  checkAndFetchOtaUpdate,
  type OtaUpdateState,
} from '../ota-updates';
import { encodeQrMatrix } from '../qr-matrix';
import { computeClockIntensityProfile } from '@deepcut/shared';
import { loadMatchHistory, recordMatchHistory, summarizeMatchHistory } from '../match-history';
import {
  getBgmTrack,
  installWebAudioUnlock,
  isBgmEnabled,
  isBgmPlaying,
  isSoundEnabled,
  playSound,
  setBgmEnabled,
  setBgmTrack,
  setSoundEnabled,
  startBgm,
  stopBgm,
} from '../sound';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    async getItem(k) {
      return map.get(k) ?? null;
    },
    async setItem(k, v) {
      map.set(k, v);
    },
  };
}

describe('Mobile guest profile & deep-link helpers', () => {
  it('sanitizes usernames and persists guest profiles locally with 900 Ola floor', async () => {
    const storage = createMemoryStorage();
    expect(sanitizeUsername('  Tomi!!@#  ')).toBe('Tomi');
    expect(sanitizeUsername('   ')).toBe('DeskPlayer');

    const initial = await loadGuestProfile(storage);
    expect(initial.ola).toBe(1200);

    const saved = await saveGuestProfile(storage, {
      ...initial,
      username: 'Aisha_7',
      mascot: 'kiwi',
      ola: 750, // below floor -> clamped to 900
    });
    expect(saved.ola).toBe(900);

    const reloaded = await loadGuestProfile(storage);
    expect(reloaded.username).toBe('Aisha_7');
    expect(reloaded.mascot).toBe('kiwi');
    expect(reloaded.ola).toBe(900);
  });

  it('syncs guest profile updates across browser tabs via window storage events', () => {
    const originalWindow = globalThis.window;
    const listeners = new Map<string, Set<(e: StorageEvent) => void>>();
    const received: GuestProfile[] = [];

    (globalThis as unknown as { window: unknown }).window = {
      addEventListener(type: string, fn: (e: StorageEvent) => void) {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type)!.add(fn);
      },
      removeEventListener(type: string, fn: (e: StorageEvent) => void) {
        listeners.get(type)?.delete(fn);
      },
    };

    const emitStorage = (key: string | null, newValue: string | null) => {
      for (const fn of listeners.get('storage') ?? []) {
        fn({ key, newValue } as StorageEvent);
      }
    };

    try {
      const unsubscribe = subscribeGuestProfileSync((profile) => {
        received.push(profile);
      });
      expect(listeners.get('storage')?.size).toBe(1);

      // Unrelated key, null value, and invalid JSON are safely ignored
      emitStorage('other.key', JSON.stringify({ playerId: 'x', username: 'X', mascot: 'owl', ola: 1300 }));
      emitStorage(PROFILE_STORAGE_KEY, null);
      emitStorage(PROFILE_STORAGE_KEY, '{not-json');
      expect(received).toHaveLength(0);

      // Valid update is sanitized and forwarded
      emitStorage(
        PROFILE_STORAGE_KEY,
        JSON.stringify({
          playerId: 'guest_sync_1',
          username: '  Hana!!  ',
          mascot: 'kiwi',
          ola: 1425,
        }),
      );
      expect(received).toEqual([
        {
          playerId: 'guest_sync_1',
          username: 'Hana',
          mascot: 'kiwi',
          ola: 1425,
        },
      ]);

      // Unsubscribe removes the listener cleanly
      unsubscribe();
      expect(listeners.get('storage')?.size).toBe(0);
      emitStorage(
        PROFILE_STORAGE_KEY,
        JSON.stringify({
          playerId: 'guest_sync_2',
          username: 'AfterUnsub',
          mascot: 'plane',
          ola: 1500,
        }),
      );
      expect(received).toHaveLength(1);
    } finally {
      (globalThis as unknown as { window: unknown }).window = originalWindow;
    }
  });

  it('parses deep links and sanitizes room codes', () => {
    expect(parseCircleDeepLink('deepcut://c/k7m2')).toBe('K7M2');
    expect(parseCircleDeepLink('https://deepcut.app/c/C4R9?invite=1')).toBe('C4R9');
    expect(parseCircleDeepLink('https://deepcut.app/home')).toBeNull();
    expect(sanitizeRoomCode(' k7-m2 ')).toBe('K7M2');
  });

  it('resolves local, 172.16-31 hotspot, and production server HTTP and WebSocket URLs', () => {
    expect(getServerBaseUrls('192.168.1.176:8787')).toEqual({
      host: '192.168.1.176:8787',
      http: 'http://192.168.1.176:8787',
      ws: 'ws://192.168.1.176:8787',
    });
    expect(getServerBaseUrls('172.20.10.13:8787')).toEqual({
      host: '172.20.10.13:8787',
      http: 'http://172.20.10.13:8787',
      ws: 'ws://172.20.10.13:8787',
    });
    expect(getServerBaseUrls('deepcut-api.workers.dev')).toEqual({
      host: 'deepcut-api.workers.dev',
      http: 'https://deepcut-api.workers.dev',
      ws: 'wss://deepcut-api.workers.dev',
    });
  });

  it('creates deterministic default profile structure', () => {
    const p = createDefaultProfile(1000);
    expect(p.playerId).toContain('guest_');
    expect(p.ola).toBe(1200);
  });

  it('rotates viewer seat to bottom-middle (180 deg) in both portrait and landscape and fans opponents across upper arc', () => {
    const seats = [
      { playerId: 'p1', name: 'A' },
      { playerId: 'p2', name: 'B' },
      { playerId: 'p3', name: 'C' },
      { playerId: 'p4', name: 'D' },
    ];
    const rotated = rotateSeatsForViewer(seats, 'p3');
    expect(rotated.map((s) => s.playerId)).toEqual(['p3', 'p4', 'p1', 'p2']);
    expect(rotateSeatsForViewer(seats, 'unknown').map((s) => s.playerId)).toEqual(['p1', 'p2', 'p3', 'p4']);

    for (const [w, h] of [
      [360, 420],
      [820, 260],
    ] as const) {
      for (const count of [2, 3, 4, 6, 8, 10]) {
        const pts = computeCrewPositions(count, w, h);
        expect(pts).toHaveLength(count);
        // Seat 0 (the viewer) is ALWAYS at bottom middle (6 o'clock = 180 deg)
        expect(pts[0]!.pointerAngleDeg).toBeCloseTo(180, 1);
        expect(pts[0]!.x).toBeCloseTo(w / 2, 1);
        expect(pts[0]!.y).toBeGreaterThan(h / 2);

        for (const pt of pts) {
          expect(pt.x).toBeGreaterThanOrEqual(40);
          expect(pt.x).toBeLessThanOrEqual(w - 40);
          expect(pt.y).toBeGreaterThanOrEqual(24);
          expect(pt.y).toBeLessThanOrEqual(h - 24);
          expect(pt.pointerAngleDeg).toBeGreaterThanOrEqual(0);
          expect(pt.pointerAngleDeg).toBeLessThan(360);
        }

        // Two-player sits straight across like Solo (12 o'clock = 0 deg)
        if (count === 2) {
          expect(pts[1]!.pointerAngleDeg).toBeCloseTo(0, 1);
        }
      }
    }
  });

  it('persists app settings and deduplicates Drawn Once ledger discoveries', async () => {
    const storage = createMemoryStorage();
    const s1 = await loadSettings(storage);
    expect(s1.hapticsEnabled).toBe(true);
    expect(s1.typingAssist).toBe('rescue_only');

    await saveSettings(storage, {
      hapticsEnabled: false,
      soundEnabled: true,
      serverHost: 'deepcut.workers.dev',
      typingAssist: 'casual_hints',
      defaultSystemKeyboard: true,
    });
    const s2 = await loadSettings(storage);
    expect(s2.hapticsEnabled).toBe(false);
    expect(s2.serverHost).toBe('deepcut.workers.dev');
    expect(s2.typingAssist).toBe('casual_hints');
    expect(s2.defaultSystemKeyboard).toBe(true);

    await recordDrawnOnceDiscovery(storage, {
      word: 'Andorra',
      category: 'countries',
      promptText: 'Countries ending with A',
      discoveredBy: 'Tomi',
    });
    await recordDrawnOnceDiscovery(storage, {
      word: 'andorra',
      category: 'countries',
      promptText: 'Countries ending with A',
      discoveredBy: 'Tomi',
    });
    const ledger = await loadDrawnOnceLedger(storage);
    expect(ledger).toHaveLength(1);
    expect(ledger[0]?.word).toBe('Andorra');

    const p1 = await recordProgressEvent(storage, {
      categoryPlayed: 'korea',
      obscureOrRarer: 1,
      soloWaveCleared: 2,
    });
    expect(p1.categoriesPlayed).toContain('korea');
    expect(p1.soloWavesCleared).toBe(2);
    const reloadedStats = await loadProgressStats(storage);
    expect(reloadedStats.obscureOrRarerCount).toBe(1);
  });

  it('toggles synthesized sound engine safely without throwing in headless environments', () => {
    setSoundEnabled(false);
    expect(isSoundEnabled()).toBe(false);
    expect(() => playSound('key')).not.toThrow();

    setSoundEnabled(true);
    expect(isSoundEnabled()).toBe(true);
    expect(() => playSound('rareStamp')).not.toThrow();
    expect(() => playSound('bell')).not.toThrow();
  });

  it('installs Web Audio unlock listeners idempotently and cleans up after resuming', async () => {
    const originalWindow = globalThis.window;
    const listeners = new Map<string, Set<EventListener>>();
    let resumed = 0;

    class MockAudioContext {
      state: AudioContextState = 'suspended';
      resume = async () => {
        resumed += 1;
        this.state = 'running';
      };
    }

    (globalThis as unknown as { window: unknown }).window = {
      AudioContext: MockAudioContext,
      addEventListener(type: string, fn: EventListener) {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type)!.add(fn);
      },
      removeEventListener(type: string, fn: EventListener) {
        listeners.get(type)?.delete(fn);
      },
    };

    try {
      installWebAudioUnlock();
      installWebAudioUnlock(); // idempotent second call must not duplicate listeners

      expect(listeners.get('pointerdown')?.size).toBe(1);
      expect(listeners.get('keydown')?.size).toBe(1);
      expect(listeners.get('touchstart')?.size).toBe(1);

      const handler = [...listeners.get('pointerdown')!][0]!;
      handler(new Event('pointerdown'));
      await Promise.resolve();

      expect(resumed).toBeGreaterThanOrEqual(1);
      expect(listeners.get('pointerdown')?.size).toBe(0);
      expect(listeners.get('keydown')?.size).toBe(0);
      expect(listeners.get('touchstart')?.size).toBe(0);
    } finally {
      (globalThis as unknown as { window: unknown }).window = originalWindow;
    }
  });

  it('persists Desk Locker theme choices and gates unlocks by Ola and progress stats', async () => {
    const storage = createMemoryStorage();
    const initial = await loadLockerSelection(storage);
    expect(initial).toEqual(DEFAULT_LOCKER);

    const hanok = DESK_WOOD_THEMES.find((w) => w.id === 'hanok_cedar')!;
    expect(
      hanok.checkUnlocked(1000, {
        soloWavesCleared: 0,
        bossWavesCleared: 0,
        drawnOnceCount: 0,
        obscureOrRarerCount: 0,
        fourLeafBlooms: 0,
        categoriesPlayed: ['countries'],
      }),
    ).toBe(false);
    expect(
      hanok.checkUnlocked(1000, {
        soloWavesCleared: 0,
        bossWavesCleared: 0,
        drawnOnceCount: 0,
        obscureOrRarerCount: 0,
        fourLeafBlooms: 0,
        categoriesPlayed: ['korea'],
      }),
    ).toBe(true);

    await saveLockerSelection(storage, {
      woodId: 'hanok_cedar',
      clockId: 'seoul_celadon',
      inkId: 'royal_cobalt',
    });
    const reloaded = await loadLockerSelection(storage);
    const resolved = resolveActiveDeskTheme(reloaded);
    expect(resolved.wood.name).toBe('Hanok Cedar');
    expect(resolved.clock.name).toBe('Seoul Celadon');
    expect(resolved.ink.name).toBe('Royal Cobalt');
  });

  it('resolves single, split pair, 3-6 collage, and all-7 Grand Playing Desk compositions', () => {
    const single = resolveDeskComposition(['korea'], 'korea');
    expect(single.mode).toBe('single');
    expect(single.title).toContain('Hanok');
    expect(single.slots).toEqual(['korea']);

    const pair = resolveDeskComposition(['korea', 'countries'], 'countries');
    expect(pair.mode).toBe('split_pair');
    expect(pair.title).toBe('Korea × Countries Desk');
    expect(pair.slots).toEqual(['korea', 'countries']);

    const trio = resolveDeskComposition(['korea', 'countries', 'movies'], 'movies');
    expect(trio.mode).toBe('trio_collage');
    expect(trio.slots[0]).toBe('movies');
    expect(trio.slots).toHaveLength(3);

    const five = resolveDeskComposition(
      ['korea', 'countries', 'movies', 'sports', 'music'],
      'sports',
    );
    expect(five.mode).toBe('quad_collage');
    expect(five.title).toBe('5-Desk Collage');
    expect(five.slots[0]).toBe('sports');
    expect(five.slots).toHaveLength(4);
    expect(five.overflowCategories).toHaveLength(1);

    const allFourteen = resolveDeskComposition(
      [
        'countries',
        'korea',
        'movies',
        'sports',
        'music',
        'famous_people',
        'superheroes',
        'nigeria',
        'animals',
        'random',
        'computer_hardware',
        'computer_software',
        'history',
        'english',
      ],
      'korea',
    );
    expect(allFourteen.mode).toBe('grand_fallback');
    expect(allFourteen.title).toBe('Grand Playing Desk');
    expect(allFourteen.slots).toEqual([]);
  });

  it('tracks OTA update check, download progress, and restart cleanly', async () => {
    const events: OtaUpdateState[] = [];
    let reloaded = false;
    const mockAdapter = {
      isEnabled: true,
      channel: 'preview',
      runtimeVersion: '0.1.0',
      checkForUpdateAsync: async () => ({ isAvailable: true }),
      fetchUpdateAsync: async () => ({ isNew: true }),
      reloadAsync: async () => {
        reloaded = true;
      },
    };

    const result = await checkAndFetchOtaUpdate((s) => events.push(s), mockAdapter);
    expect(result.status).toBe('ready');
    expect(result.progress).toBe(1);
    expect(events.some((e) => e.status === 'checking')).toBe(true);
    expect(events.some((e) => e.status === 'downloading')).toBe(true);

    const applied = await applyDownloadedUpdate(mockAdapter);
    expect(applied).toBe(true);
    expect(reloaded).toBe(true);

    const devRes = await checkAndFetchOtaUpdate(() => {}, null);
    expect(devRes.status).toBe('unavailable');
    expect(devRes.progress).toBe(1);
  });

  it('encodes a valid 29x29 Version 3-L QR matrix with finder patterns for Circle invite URLs', () => {
    const matrix = encodeQrMatrix('https://deepcut.app/c/K7M2');
    expect(matrix).toHaveLength(29);
    expect(matrix[0]).toHaveLength(29);
    // Top-left finder pattern corner & center
    expect(matrix[0]?.[0]).toBe(true);
    expect(matrix[3]?.[3]).toBe(true);
    expect(matrix[1]?.[1]).toBe(false);
  });

  it('persists Match History and summarizes Student Dossier stats accurately', async () => {
    const storage = createMemoryStorage();
    await recordMatchHistory(storage, {
      mode: 'circle',
      categories: ['korea', 'countries'],
      points: 44,
      olaDelta: 22,
      outcome: 'double_crown',
      topWord: 'Andorra',
    });
    await recordMatchHistory(storage, {
      mode: 'solo_endless',
      categories: ['korea'],
      points: 68,
      olaDelta: 12,
      outcome: 'completed',
    });

    const hist = await loadMatchHistory(storage);
    expect(hist).toHaveLength(2);
    const summary = summarizeMatchHistory(hist);
    expect(summary.totalMatches).toBe(2);
    expect(summary.doubleCrowns).toBe(1);
    expect(summary.winRatePct).toBe(50);
    expect(summary.bestScore).toBe(68);
    expect(summary.favoriteCategory).toBe('korea');
  });

  it('parses, validates, and converts custom prompt packs into playable CuratedQuestions', () => {
    const parsed = parseAnswerList('Jollof Rice, Suya\nEgusi, suya, Akara, Moi Moi');
    expect(parsed).toEqual(['Jollof Rice', 'Suya', 'Egusi', 'Akara', 'Moi Moi']);
    expect(validateCustomPackInput('A', 'Prompt?', parsed)).toContain('title');
    expect(validateCustomPackInput('West African Food', 'Name a dish', parsed.slice(0, 3))).toContain('at least 5');
    expect(validateCustomPackInput('West African Food', 'Name a classic dish', parsed)).toBeNull();

    const q = customPackToQuestion({
      id: 'test1',
      title: 'West African Food',
      prompt: 'Name a classic dish',
      answers: parsed,
      category: 'countries',
      createdAt: '2026-11-21T00:00:00Z',
    });
    expect(q.poolSize).toBe('tight');
    expect(q.answers).toHaveLength(5);
    expect(q.answers[0]?.baseRarityScore).toBe(0.25);
    expect(q.answers[4]?.baseRarityScore).toBe(0.85);
  });

  it('loads safe defaults for legacy settings JSON and persists Sayonara & BGM preferences', async () => {
    const storage = createMemoryStorage();
    // Simulate older stored JSON missing customSayonaraMessage, bgmEnabled, bgmTrack
    await storage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({
        hapticsEnabled: true,
        soundEnabled: true,
        serverHost: 'deepcut.workers.dev',
        typingAssist: 'rescue_only',
        defaultSystemKeyboard: false,
      }),
    );

    const legacyLoaded = await loadSettings(storage);
    expect(legacyLoaded.customSayonaraMessage).toBe(DEFAULT_SAYONARA_MESSAGE);
    expect(legacyLoaded.bgmEnabled).toBe(true);
    expect(legacyLoaded.bgmTrack).toBe('study_desk');

    await saveSettings(storage, {
      ...legacyLoaded,
      customSayonaraMessage: 'Catch you at the next bell!',
      bgmEnabled: false,
      bgmTrack: 'clock_sprint',
    });

    const updated = await loadSettings(storage);
    expect(updated.customSayonaraMessage).toBe('Catch you at the next bell!');
    expect(updated.bgmEnabled).toBe(false);
    expect(updated.bgmTrack).toBe('clock_sprint');

    // Blank Sayonara message & unknown track fall back safely
    await saveSettings(storage, {
      ...updated,
      customSayonaraMessage: '   ',
      bgmTrack: 'invalid_track' as never,
    });
    const sanitized = await loadSettings(storage);
    expect(sanitized.customSayonaraMessage).toBe(DEFAULT_SAYONARA_MESSAGE);
    expect(sanitized.bgmTrack).toBe('study_desk');
  });

  it('controls procedural BGM ambient loop state safely without throwing', () => {
    setSoundEnabled(true);
    setBgmEnabled(true);
    expect(isBgmEnabled()).toBe(true);

    setBgmTrack('chalkboard_groove');
    expect(getBgmTrack()).toBe('chalkboard_groove');

    expect(() => startBgm()).not.toThrow();
    expect(isBgmPlaying()).toBe(true);

    setBgmTrack('clock_sprint');
    expect(getBgmTrack()).toBe('clock_sprint');
    expect(isBgmPlaying()).toBe(true);

    setBgmEnabled(false);
    expect(isBgmEnabled()).toBe(false);
    expect(isBgmPlaying()).toBe(false);

    // Starting while disabled stays stopped
    startBgm('study_desk');
    expect(getBgmTrack()).toBe('study_desk');
    expect(isBgmPlaying()).toBe(false);

    stopBgm();
    expect(isBgmPlaying()).toBe(false);
  });

  it('encodes and decodes shareable DCK1 custom prompt deck codes safely', () => {
    const code = encodeCustomPackCode({
      title: 'Lagos Street Eats',
      prompt: 'Name a classic Nigerian street snack',
      category: 'nigeria',
      answers: ['Suya', 'Akara', 'Puff Puff', 'Boli', 'Kilishi'],
    });
    expect(code.startsWith('DCK1:')).toBe(true);

    // Extracts cleanly even when pasted inside a full share message
    const decoded = decodeCustomPackCode(`Check out my deck!\n${code}\nPlay now!`);
    expect(decoded).not.toBeNull();
    expect(decoded?.title).toBe('Lagos Street Eats');
    expect(decoded?.category).toBe('nigeria');
    expect(decoded?.answers).toHaveLength(5);

    // Rejects malformed or incomplete codes
    expect(decodeCustomPackCode('NOT_A_CODE')).toBeNull();
    expect(decodeCustomPackCode('DCK1:!!!invalid!!!')).toBeNull();
  });

  it('merges partial saveSettings updates without resetting other saved preferences', async () => {
    const storage = createMemoryStorage();
    await saveSettings(storage, {
      hapticsEnabled: false,
      defaultSystemKeyboard: true,
      customSayonaraMessage: 'Catch you on the next bell!',
      bgmTrack: 'clock_sprint',
    });

    // Partial update to only soundEnabled must keep all prior preferences intact
    const updated = await saveSettings(storage, { soundEnabled: false });
    expect(updated.soundEnabled).toBe(false);
    expect(updated.hapticsEnabled).toBe(false);
    expect(updated.defaultSystemKeyboard).toBe(true);
    expect(updated.customSayonaraMessage).toBe('Catch you on the next bell!');
    expect(updated.bgmTrack).toBe('clock_sprint');
  });

  it('escalates clock intensity cleanly across steady -> rising -> adrenaline -> grace phases', () => {
    const idle = computeClockIntensityProfile({
      active: false,
      remainingMs: 15_000,
      totalTurnMs: 20_000,
      graceRemainingMs: 2_000,
    });
    expect(idle.level).toBe('idle');
    expect(idle.tickIntervalMs).toBe(0);

    const steady = computeClockIntensityProfile({
      active: true,
      remainingMs: 16_000,
      totalTurnMs: 20_000,
      graceRemainingMs: 2_000,
    });
    expect(steady.level).toBe('steady');
    expect(steady.tickIntervalMs).toBe(1000);
    expect(steady.heartbeatActive).toBe(false);

    const rising = computeClockIntensityProfile({
      active: true,
      remainingMs: 9_000,
      totalTurnMs: 20_000,
      graceRemainingMs: 2_000,
    });
    expect(rising.level).toBe('rising');
    expect(rising.tickIntervalMs).toBe(650);
    expect(rising.heartbeatActive).toBe(true);
    expect(rising.vignetteMaxOpacity).toBeGreaterThan(0);

    const adrenaline = computeClockIntensityProfile({
      active: true,
      remainingMs: 4_000,
      totalTurnMs: 20_000,
      graceRemainingMs: 2_000,
    });
    expect(adrenaline.level).toBe('adrenaline');
    expect(adrenaline.tickIntervalMs).toBe(360);
    expect(adrenaline.heartbeatActive).toBe(true);
    expect(adrenaline.vignetteMaxOpacity).toBeGreaterThan(rising.vignetteMaxOpacity);

    const grace = computeClockIntensityProfile({
      active: true,
      remainingMs: 0,
      totalTurnMs: 20_000,
      graceRemainingMs: 1_500,
    });
    expect(grace.level).toBe('grace');
    expect(grace.tickIntervalMs).toBe(250);
    expect(grace.vignetteMaxOpacity).toBeGreaterThan(adrenaline.vignetteMaxOpacity);
  });

  it('auto-clears stale private LAN serverHost on standalone builds without Metro', async () => {
    const storage = createMemoryStorage();
    await storage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ serverHost: '192.168.1.176:8787', soundEnabled: true }),
    );
    const loaded = await loadSettings(storage);
    expect(loaded.serverHost).toBe(PRODUCTION_EDGE_HOST);
  });

  it('retries cold-start timeouts and falls back to Edge Cloud when LAN host fails', async () => {
    const origFetch = globalThis.fetch;
    const calls: string[] = [];
    try {
      // Scenario 1: Primary Edge host fails once (cold-start network blip), succeeds on automatic retry
      let count = 0;
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        calls.push(String(input));
        count += 1;
        if (count === 1) throw new Error('Network request failed');
        return new Response(JSON.stringify({ ok: true, runtime: 'cloudflare-workers' }), {
          status: 200,
        });
      }) as typeof fetch;

      const recovered = await checkServerHealth(PRODUCTION_EDGE_HOST, {
        timeoutMs: 200,
        retries: 1,
        retryBaseDelayMs: 5,
      });
      expect(recovered.ok).toBe(true);
      expect(recovered.host).toBe(PRODUCTION_EDGE_HOST);
      expect(calls).toHaveLength(2);

      // Scenario 2: Dead LAN host exhausts retries and transparently falls back to Edge Cloud
      calls.length = 0;
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url = String(input);
        calls.push(url);
        if (url.includes('192.168.1.50')) {
          throw new Error('AbortError');
        }
        return new Response(JSON.stringify({ ok: true, runtime: 'cloudflare-workers' }), {
          status: 200,
        });
      }) as typeof fetch;

      const fallback = await checkServerHealth('192.168.1.50:8787', {
        timeoutMs: 200,
        retries: 1,
        retryBaseDelayMs: 5,
      });
      expect(fallback.ok).toBe(true);
      expect(fallback.host).toBe(PRODUCTION_EDGE_HOST);
      expect(getServerWsCandidates('192.168.1.50:8787')).toEqual([
        'ws://192.168.1.50:8787',
        `wss://${PRODUCTION_EDGE_HOST}`,
      ]);
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});

describe('scanned QR codes', () => {
  it('accepts our links and bare codes, and nothing else', () => {
    for (const ok of ['https://waywarrd.pages.dev/c/N8KH', 'https://waywarrd.pages.dev/c/n8kh/?x=1', 'deepcut://c/N8KH', 'n8kh ']) expect(roomCodeFromScan(ok), ok).toBe('N8KH');
    for (const bad of ['https://evil.example/c/N8KH', 'https://waywarrd.pages.dev.evil.example/c/N8KH', 'https://waywarrd.pages.dev@evil.example/c/N8KH', 'http://waywarrd.pages.dev/c/N8KH', 'https://waywarrd.pages.dev/solo', 'WIFI:S:home;;', 'https://waywarrd.pages.dev/c/TOOLONGCODE', '']) expect(roomCodeFromScan(bad), bad).toBeNull();
  });
});
