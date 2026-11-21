import { DEFAULT_STARTING_VP, VP_FLOOR, type MascotId } from '@deepcut/shared';

export { DEFAULT_STARTING_VP };

export interface GuestProfile {
  playerId: string;
  username: string;
  mascot: MascotId;
  /** Stored under `ola` key for storage compatibility; displayed as Valoran Points (VP) */
  ola: number;
}

export const PROFILE_STORAGE_KEY = 'deepcut.guest_profile.v1';

export const AVAILABLE_MASCOTS: readonly MascotId[] = [
  'plane',
  'owl',
  'eraser',
  'mug',
  'cassette',
  'mask',
] as const;

export function sanitizeUsername(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9 _-]/g, '').trim().slice(0, 16);
  return cleaned || 'DeskPlayer';
}

export function createDefaultProfile(seed = Date.now()): GuestProfile {
  const suffix = Math.abs(seed % 90) + 10;
  return {
    playerId: `guest_${seed.toString(36)}_${suffix}`,
    username: `Desk_${suffix}`,
    mascot: 'plane',
    ola: DEFAULT_STARTING_VP,
  };
}

export interface StorageLike {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export async function loadGuestProfile(storage: StorageLike): Promise<GuestProfile> {
  try {
    const raw = await storage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GuestProfile>;
      if (parsed.playerId && parsed.username && parsed.mascot) {
        return {
          playerId: parsed.playerId,
          username: sanitizeUsername(parsed.username),
          mascot: AVAILABLE_MASCOTS.includes(parsed.mascot) ? parsed.mascot : 'plane',
          ola:
            typeof parsed.ola === 'number' && parsed.ola >= VP_FLOOR
              ? parsed.ola
              : DEFAULT_STARTING_VP,
        };
      }
    }
  } catch {
    // Fall back to fresh guest profile
  }
  const fresh = createDefaultProfile();
  await storage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(fresh));
  return fresh;
}

export async function saveGuestProfile(
  storage: StorageLike,
  profile: GuestProfile,
): Promise<GuestProfile> {
  const safe: GuestProfile = {
    ...profile,
    username: sanitizeUsername(profile.username),
    ola: Math.max(VP_FLOOR, Math.round(profile.ola)),
  };
  await storage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(safe));
  return safe;
}
