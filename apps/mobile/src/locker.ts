import type { PlayerProgressStats } from '@deepcut/shared';
import type { StorageLike } from './profile';

export type DeskWoodId = 'oak' | 'pine' | 'hanok_cedar' | 'midnight_walnut';
export type ClockFaceId = 'vintage_cream' | 'chalk_slate' | 'seoul_celadon' | 'midnight_gold';
export type StampInkId = 'wax_crimson' | 'royal_cobalt' | 'emerald_clover' | 'imperial_plum';

export interface LockerSelection {
  woodId: DeskWoodId;
  clockId: ClockFaceId;
  inkId: StampInkId;
}

export interface DeskWoodTheme {
  id: DeskWoodId;
  name: string;
  deskBg: string;
  deskActiveBg: string;
  grainColor: string;
  unlockHint: string;
  checkUnlocked: (ola: number, stats: PlayerProgressStats) => boolean;
}

export interface ClockFaceTheme {
  id: ClockFaceId;
  name: string;
  dialBg: string;
  rimColor: string;
  tickColor: string;
  unlockHint: string;
  checkUnlocked: (ola: number, stats: PlayerProgressStats) => boolean;
}

export interface StampInkTheme {
  id: StampInkId;
  name: string;
  color: string;
  unlockHint: string;
  checkUnlocked: (ola: number, stats: PlayerProgressStats) => boolean;
}

export const DESK_WOOD_THEMES: DeskWoodTheme[] = [
  {
    id: 'oak',
    name: 'Classroom Oak',
    deskBg: '#b87b44',
    deskActiveBg: '#a66232',
    grainColor: '#6f4623',
    unlockHint: 'Default',
    checkUnlocked: () => true,
  },
  {
    id: 'pine',
    name: 'Sunlit Pine',
    deskBg: '#c99b5e',
    deskActiveBg: '#b38142',
    grainColor: '#7a5426',
    unlockHint: '1050 Ola or 1 Solo Wave',
    checkUnlocked: (ola, stats) => ola >= 1050 || stats.soloWavesCleared >= 1,
  },
  {
    id: 'hanok_cedar',
    name: 'Hanok Cedar',
    deskBg: '#8c4b35',
    deskActiveBg: '#783c28',
    grainColor: '#4e2416',
    unlockHint: 'Play Korea or 1250 Ola',
    checkUnlocked: (ola, stats) => ola >= 1250 || stats.categoriesPlayed.includes('korea'),
  },
  {
    id: 'midnight_walnut',
    name: 'Midnight Walnut',
    deskBg: '#4c382c',
    deskActiveBg: '#3c2a20',
    grainColor: '#261a13',
    unlockHint: '1500 Ola or 5 Obscure+',
    checkUnlocked: (ola, stats) => ola >= 1500 || stats.obscureOrRarerCount >= 5,
  },
];

export const CLOCK_FACE_THEMES: ClockFaceTheme[] = [
  {
    id: 'vintage_cream',
    name: 'Enamel Cream',
    dialBg: '#f8f1e2',
    rimColor: '#c99738',
    tickColor: '#22303e',
    unlockHint: 'Default',
    checkUnlocked: () => true,
  },
  {
    id: 'chalk_slate',
    name: 'Chalk Slate',
    dialBg: '#27443a',
    rimColor: '#d9ae52',
    tickColor: '#f4f1e6',
    unlockHint: '1100 Ola or 2 Solo Waves',
    checkUnlocked: (ola, stats) => ola >= 1100 || stats.soloWavesCleared >= 2,
  },
  {
    id: 'seoul_celadon',
    name: 'Seoul Celadon',
    dialBg: '#e1efe7',
    rimColor: '#9e2a3b',
    tickColor: '#223b32',
    unlockHint: 'Play Korea or 1300 Ola',
    checkUnlocked: (ola, stats) => ola >= 1300 || stats.categoriesPlayed.includes('korea'),
  },
  {
    id: 'midnight_gold',
    name: 'Royal Brass',
    dialBg: '#1e2736',
    rimColor: '#f0c65d',
    tickColor: '#f4e6b4',
    unlockHint: '1650 Ola or 1 Drawn Once',
    checkUnlocked: (ola, stats) => ola >= 1650 || stats.drawnOnceCount >= 1,
  },
];

export const STAMP_INK_THEMES: StampInkTheme[] = [
  {
    id: 'wax_crimson',
    name: 'Wax Crimson',
    color: '#c53a27',
    unlockHint: 'Default',
    checkUnlocked: () => true,
  },
  {
    id: 'royal_cobalt',
    name: 'Royal Cobalt',
    color: '#2e64b8',
    unlockHint: '1050 Ola or 3 Obscure+',
    checkUnlocked: (ola, stats) => ola >= 1050 || stats.obscureOrRarerCount >= 3,
  },
  {
    id: 'emerald_clover',
    name: 'Clover Ink',
    color: '#2d7a47',
    unlockHint: '4-Leaf Bloom or 1200 Ola',
    checkUnlocked: (ola, stats) => ola >= 1200 || stats.fourLeafBlooms >= 1,
  },
  {
    id: 'imperial_plum',
    name: 'Imperial Plum',
    color: '#7a3fa6',
    unlockHint: '1500 Ola or 1 Drawn Once',
    checkUnlocked: (ola, stats) => ola >= 1500 || stats.drawnOnceCount >= 1,
  },
];

export const DEFAULT_LOCKER: LockerSelection = {
  woodId: 'oak',
  clockId: 'vintage_cream',
  inkId: 'wax_crimson',
};

const LOCKER_STORAGE_KEY = 'deepcut.desk_locker.v1';

export async function loadLockerSelection(storage: StorageLike): Promise<LockerSelection> {
  const raw = await storage.getItem(LOCKER_STORAGE_KEY);
  if (!raw) return DEFAULT_LOCKER;
  try {
    const parsed = JSON.parse(raw) as Partial<LockerSelection>;
    return {
      woodId: DESK_WOOD_THEMES.some((w) => w.id === parsed.woodId)
        ? parsed.woodId!
        : DEFAULT_LOCKER.woodId,
      clockId: CLOCK_FACE_THEMES.some((c) => c.id === parsed.clockId)
        ? parsed.clockId!
        : DEFAULT_LOCKER.clockId,
      inkId: STAMP_INK_THEMES.some((i) => i.id === parsed.inkId)
        ? parsed.inkId!
        : DEFAULT_LOCKER.inkId,
    };
  } catch {
    return DEFAULT_LOCKER;
  }
}

export async function saveLockerSelection(
  storage: StorageLike,
  selection: LockerSelection,
): Promise<LockerSelection> {
  await storage.setItem(LOCKER_STORAGE_KEY, JSON.stringify(selection));
  return selection;
}

export interface ActiveDeskTheme {
  wood: DeskWoodTheme;
  clock: ClockFaceTheme;
  ink: StampInkTheme;
}

export function resolveActiveDeskTheme(selection: LockerSelection): ActiveDeskTheme {
  return {
    wood: DESK_WOOD_THEMES.find((w) => w.id === selection.woodId) ?? DESK_WOOD_THEMES[0]!,
    clock: CLOCK_FACE_THEMES.find((c) => c.id === selection.clockId) ?? CLOCK_FACE_THEMES[0]!,
    ink: STAMP_INK_THEMES.find((i) => i.id === selection.inkId) ?? STAMP_INK_THEMES[0]!,
  };
}
