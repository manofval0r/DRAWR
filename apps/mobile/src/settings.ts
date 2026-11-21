import type { StorageLike } from './profile';

export type TypingAssistMode = 'rescue_only' | 'casual_hints';

export interface AppSettings {
  hapticsEnabled: boolean;
  soundEnabled: boolean;
  serverHost: string;
  typingAssist: TypingAssistMode;
  defaultSystemKeyboard: boolean;
}

export const SETTINGS_STORAGE_KEY = 'deepcut.settings.v1';

const PRIVATE_IP_RE = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.)/i;

export const PRODUCTION_EDGE_HOST = 'deepcut-server.drawr-edge.workers.dev';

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
};

export async function loadSettings(storage: StorageLike): Promise<AppSettings> {
  const liveDefault = detectLiveLanServerHost();
  try {
    const raw = await storage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      let host = parsed.serverHost?.trim() || liveDefault;
      if (PRIVATE_IP_RE.test(host) && PRIVATE_IP_RE.test(liveDefault) && host !== liveDefault) {
        host = liveDefault;
      }
      return {
        hapticsEnabled: parsed.hapticsEnabled ?? DEFAULT_SETTINGS.hapticsEnabled,
        soundEnabled: parsed.soundEnabled ?? DEFAULT_SETTINGS.soundEnabled,
        serverHost: host,
        typingAssist:
          parsed.typingAssist === 'casual_hints' ? 'casual_hints' : 'rescue_only',
        defaultSystemKeyboard: Boolean(parsed.defaultSystemKeyboard),
      };
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_SETTINGS, serverHost: liveDefault };
}

export async function saveSettings(
  storage: StorageLike,
  next: AppSettings,
): Promise<AppSettings> {
  const safe: AppSettings = {
    hapticsEnabled: Boolean(next.hapticsEnabled),
    soundEnabled: Boolean(next.soundEnabled),
    serverHost: next.serverHost.trim() || detectLiveLanServerHost(),
    typingAssist: next.typingAssist === 'casual_hints' ? 'casual_hints' : 'rescue_only',
    defaultSystemKeyboard: Boolean(next.defaultSystemKeyboard),
  };
  await storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(safe));
  return safe;
}
