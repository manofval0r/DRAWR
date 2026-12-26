import type { StorageLike } from './profile';

export type TypingAssistMode = 'rescue_only' | 'casual_hints';

export type BgmTrackId = 'study_desk' | 'chalkboard_groove' | 'clock_sprint';

export const DEFAULT_SAYONARA_MESSAGE = 'Sayonara, deskmates!';

export interface AppSettings {
  hapticsEnabled: boolean;
  soundEnabled: boolean;
  serverHost: string;
  typingAssist: TypingAssistMode;
  defaultSystemKeyboard: boolean;
  customSayonaraMessage: string;
  bgmEnabled: boolean;
  bgmTrack: BgmTrackId;
  reduceMotion: boolean;
}

const VALID_BGM_TRACKS: readonly BgmTrackId[] = [
  'study_desk',
  'chalkboard_groove',
  'clock_sprint',
];

function sanitizeBgmTrack(value: unknown): BgmTrackId {
  if (typeof value === 'string' && VALID_BGM_TRACKS.includes(value as BgmTrackId)) {
    return value as BgmTrackId;
  }
  return 'study_desk';
}

function sanitizeSayonaraMessage(value: unknown): string {
  if (typeof value !== 'string') return DEFAULT_SAYONARA_MESSAGE;
  const trimmed = value.trim().slice(0, 80);
  return trimmed.length > 0 ? trimmed : DEFAULT_SAYONARA_MESSAGE;
}

export const SETTINGS_STORAGE_KEY = 'deepcut.settings.v1';

const PRIVATE_IP_RE = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.)/i;

export const PRODUCTION_EDGE_HOST = 'deepcut-server.drawr-edge.workers.dev';
export const PRODUCTION_WEB_ORIGIN = 'https://waywarrd.pages.dev';

/**
 * Auto-detects the live LAN multiplayer server host from Expo Go's active
 * Metro bundler hostUri (e.g. "192.168.1.176:8081" -> "192.168.1.176:8787").
 * On standalone Preview/Production builds without a local Metro hostUri,
 * automatically targets the live Cloudflare Edge Worker.
 */
export function detectLiveLanServerHost(): string {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-constants') as {
      default?: {
        expoConfig?: { hostUri?: string };
        manifest2?: { extra?: { expoClient?: { hostUri?: string } } };
      };
    };
    const hostUri =
      mod?.default?.expoConfig?.hostUri ||
      mod?.default?.manifest2?.extra?.expoClient?.hostUri;
    if (typeof hostUri === 'string' && hostUri.length > 0) {
      const hostname = hostUri.split(':')[0]?.trim();
      if (hostname && !hostname.includes('exp.direct')) {
        return `${hostname}:8787`;
      }
    }
  } catch {
    // Non-RN test environment
  }
  return process.env.EXPO_PUBLIC_SERVER_HOST || PRODUCTION_EDGE_HOST;
}

export const DEFAULT_SETTINGS: AppSettings = {
  hapticsEnabled: true,
  soundEnabled: true,
  serverHost: detectLiveLanServerHost(),
  typingAssist: 'rescue_only',
  defaultSystemKeyboard: false,
  customSayonaraMessage: DEFAULT_SAYONARA_MESSAGE,
  bgmEnabled: true,
  bgmTrack: 'study_desk',
  reduceMotion: false,
};

export async function loadSettings(storage: StorageLike): Promise<AppSettings> {
  const liveDefault = detectLiveLanServerHost();
  try {
    const raw = await storage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      let host = parsed.serverHost?.trim() || liveDefault;
      if (PRIVATE_IP_RE.test(host) && !PRIVATE_IP_RE.test(liveDefault)) {
        // Standalone build (no local Metro hostUri): clear stale dev LAN IP so app never boots offline
        host = PRODUCTION_EDGE_HOST;
      } else if (PRIVATE_IP_RE.test(host) && PRIVATE_IP_RE.test(liveDefault) && host !== liveDefault) {
        host = liveDefault;
      }
      if (
        typeof window !== 'undefined' &&
        window.location?.protocol === 'https:' &&
        PRIVATE_IP_RE.test(host)
      ) {
        host = PRODUCTION_EDGE_HOST;
      }
      return {
        hapticsEnabled: parsed.hapticsEnabled ?? DEFAULT_SETTINGS.hapticsEnabled,
        soundEnabled: parsed.soundEnabled ?? DEFAULT_SETTINGS.soundEnabled,
        serverHost: host,
        typingAssist:
          parsed.typingAssist === 'casual_hints' ? 'casual_hints' : 'rescue_only',
        defaultSystemKeyboard: Boolean(parsed.defaultSystemKeyboard),
        customSayonaraMessage: sanitizeSayonaraMessage(parsed.customSayonaraMessage),
        bgmEnabled: parsed.bgmEnabled ?? DEFAULT_SETTINGS.bgmEnabled,
        bgmTrack: sanitizeBgmTrack(parsed.bgmTrack),
        reduceMotion: Boolean(parsed.reduceMotion),
      };
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_SETTINGS, serverHost: liveDefault };
}

export async function saveSettings(
  storage: StorageLike,
  next: Partial<AppSettings>,
): Promise<AppSettings> {
  // Always merge with existing persisted settings so partial updates never reset other preferences
  const existing = await loadSettings(storage);
  const merged = { ...existing, ...next };
  const safe: AppSettings = {
    hapticsEnabled: Boolean(merged.hapticsEnabled),
    soundEnabled: Boolean(merged.soundEnabled),
    serverHost: merged.serverHost?.trim() || existing.serverHost || detectLiveLanServerHost(),
    typingAssist: merged.typingAssist === 'casual_hints' ? 'casual_hints' : 'rescue_only',
    defaultSystemKeyboard: Boolean(merged.defaultSystemKeyboard),
    customSayonaraMessage: sanitizeSayonaraMessage(merged.customSayonaraMessage),
    bgmEnabled: Boolean(merged.bgmEnabled),
    bgmTrack: sanitizeBgmTrack(merged.bgmTrack),
    reduceMotion: Boolean(merged.reduceMotion),
  };
  await storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(safe));
  return safe;
}
