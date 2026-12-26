/**
 * Over-The-Air (OTA) Update controller for Waywarrd via `expo-updates`.
 * Safely handles standalone EAS Preview/Production builds as well as
 * Expo Go, local dev, and Web (where `Updates.isEnabled` is false).
 */
export type OtaUpdateStatus =
  | 'idle'
  | 'checking'
  | 'downloading'
  | 'ready'
  | 'up_to_date'
  | 'unavailable'
  | 'error';

export interface OtaUpdateState {
  status: OtaUpdateStatus;
  /** 0..1 progress value driving the dynamic Settings progress bar */
  progress: number;
  message: string;
  channel: string;
  runtimeVersion: string;
}

export interface OtaUpdatesAdapter {
  isEnabled: boolean;
  channel?: string | null;
  runtimeVersion?: string | null;
  checkForUpdateAsync: () => Promise<{ isAvailable: boolean }>;
  fetchUpdateAsync: () => Promise<{ isNew: boolean }>;
  reloadAsync: () => Promise<void>;
}

export const INITIAL_OTA_STATE: OtaUpdateState = {
  status: 'idle',
  progress: 0,
  message: 'Pull the latest Waywarrd bundle over the air.',
  channel: 'preview',
  runtimeVersion: '0.1.0',
};

function getDefaultAdapter(): OtaUpdatesAdapter | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-updates') as Partial<OtaUpdatesAdapter>;
    if (typeof mod?.checkForUpdateAsync === 'function') {
      return {
        isEnabled: Boolean(mod.isEnabled),
        channel: mod.channel ?? null,
        runtimeVersion: mod.runtimeVersion ?? null,
        checkForUpdateAsync: mod.checkForUpdateAsync,
        fetchUpdateAsync: mod.fetchUpdateAsync ?? (async () => ({ isNew: false })),
        reloadAsync: mod.reloadAsync ?? (async () => {}),
      };
    }
  } catch {
    // Non-RN / test environment
  }
  return null;
}

export function getOtaMetadata(adapter?: OtaUpdatesAdapter | null): {
  enabled: boolean;
  channel: string;
  runtimeVersion: string;
} {
  const mod = adapter === undefined ? getDefaultAdapter() : adapter;
  return {
    enabled: Boolean(mod?.isEnabled),
    channel: mod?.channel || 'preview',
    runtimeVersion: mod?.runtimeVersion || '0.1.0',
  };
}

/**
 * Checks for an EAS OTA update and downloads it if available, emitting
 * smooth dynamic progress updates (0 -> 1) throughout the check & fetch phases.
 */
export async function checkAndFetchOtaUpdate(
  onUpdate: (state: OtaUpdateState) => void,
  adapter?: OtaUpdatesAdapter | null,
): Promise<OtaUpdateState> {
  const mod = adapter === undefined ? getDefaultAdapter() : adapter;
  const channel = mod?.channel || 'preview';
  const runtimeVersion = mod?.runtimeVersion || '0.1.0';

  const emit = (status: OtaUpdateStatus, progress: number, message: string): OtaUpdateState => {
    const next: OtaUpdateState = {
      status,
      progress: Math.max(0, Math.min(1, progress)),
      message,
      channel,
      runtimeVersion,
    };
    onUpdate(next);
    return next;
  };

  if (!mod || !mod.isEnabled) {
    emit('checking', 0.35, 'Checking runtime channel...');
    await new Promise((r) => setTimeout(r, 180));
    return emit(
      'unavailable',
      1,
      `Up to date on v${runtimeVersion} (OTA pulls run on installed Preview / Production builds).`,
    );
  }

  let currentProgress = 0.12;
  emit('checking', currentProgress, `Checking ${channel} channel for updates...`);

  const checkTicker = setInterval(() => {
    currentProgress = Math.min(0.38, currentProgress + 0.06);
    emit('checking', currentProgress, `Checking ${channel} channel for updates...`);
  }, 160);

  try {
    const check = await mod.checkForUpdateAsync();
    clearInterval(checkTicker);

    if (!check.isAvailable) {
      return emit('up_to_date', 1, `Waywarrd v${runtimeVersion} (${channel}) is up to date.`);
    }

    currentProgress = 0.45;
    emit('downloading', currentProgress, 'Downloading over-the-air update...');

    const dlTicker = setInterval(() => {
      currentProgress = Math.min(0.92, currentProgress + 0.08);
      emit('downloading', currentProgress, 'Downloading over-the-air update...');
    }, 180);

    try {
      const fetched = await mod.fetchUpdateAsync();
      clearInterval(dlTicker);
      if (fetched.isNew) {
        return emit('ready', 1, 'Update downloaded! Tap Restart & Apply to launch.');
      }
      return emit('up_to_date', 1, `Waywarrd v${runtimeVersion} (${channel}) is up to date.`);
    } catch (err) {
      clearInterval(dlTicker);
      return emit(
        'error',
        0,
        err instanceof Error ? `Download failed: ${err.message}` : 'Could not download update.',
      );
    }
  } catch (err) {
    clearInterval(checkTicker);
    return emit(
      'error',
      0,
      err instanceof Error ? `Check failed: ${err.message}` : 'Could not reach update server.',
    );
  }
}

export async function applyDownloadedUpdate(
  adapter?: OtaUpdatesAdapter | null,
): Promise<boolean> {
  const mod = adapter === undefined ? getDefaultAdapter() : adapter;
  if (!mod || !mod.isEnabled) return false;
  await mod.reloadAsync();
  return true;
}
