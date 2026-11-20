import type { StorageLike } from './profile';

export interface AppSettings {
  hapticsEnabled: boolean;
  soundEnabled: boolean;
  serverHost: string;
}

export const SETTINGS_STORAGE_KEY = 'drawr.settings.v1';

export const DEFAULT_SETTINGS: AppSettings = {
  hapticsEnabled: true,
  soundEnabled: true,
  serverHost: process.env.EXPO_PUBLIC_SERVER_HOST || '172.20.10.13:8787',
};

export async function loadSettings(storage: StorageLike): Promise<AppSettings> {
  try {
    const raw = await storage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      return {
        hapticsEnabled: parsed.hapticsEnabled ?? DEFAULT_SETTINGS.hapticsEnabled,
        soundEnabled: parsed.soundEnabled ?? DEFAULT_SETTINGS.soundEnabled,
        serverHost: parsed.serverHost?.trim() || DEFAULT_SETTINGS.serverHost,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_SETTINGS };
}

export async function saveSettings(
  storage: StorageLike,
  next: AppSettings,
): Promise<AppSettings> {
  const safe: AppSettings = {
    hapticsEnabled: Boolean(next.hapticsEnabled),
    soundEnabled: Boolean(next.soundEnabled),
    serverHost: next.serverHost.trim() || DEFAULT_SETTINGS.serverHost,
  };
  await storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(safe));
  return safe;
}
