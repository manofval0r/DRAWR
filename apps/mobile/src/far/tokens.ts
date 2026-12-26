import type { CategoryId, RarityTier } from '@deepcut/shared';

/** Far Field tokens. See artifacts/design/design-system.md. Screens take values from here only. */
export const C = {
  ink: '#1B1730', inkSoft: '#4A4660', paper: '#FFFFFF', key: '#ECEFF6',
  sky: '#A5DAF7', skySpent: '#7FC1EC', sun: '#FFD43A', sunSpent: '#FF8163',
  say: '#FFE3DB', hotDock: '#FFD0C4', alarm: '#C8321A', leaf: '#2FA866', out: '#D5DAE6',
} as const;

export const PLAYER_COLORS = ['#FFFFFF', '#FF8163', '#7BE0B0', '#5B8CFF', '#FF8FD0', '#C9A6FF', '#FFB13A', '#4FD1D9', '#FFDDB5', '#C48F6A'];
export const F = { body: 'Instrument500', bold: 'Instrument700', wide: 'Anybody130', reg: 'Anybody100', slim: 'Anybody75', thin: 'Anybody55' } as const;
export type Font = (typeof F)[keyof typeof F];

export const TIERS: Record<RarityTier, { i: number; label: string; pts: number; fill: string }> = {
  common: { i: 0, label: 'Common', pts: 1, fill: '#FFFFFF' },
  clever: { i: 1, label: 'Clever', pts: 3, fill: '#7BE0B0' },
  obscure: { i: 2, label: 'Obscure', pts: 8, fill: '#5B8CFF' },
  phantom: { i: 3, label: 'Phantom', pts: 16, fill: '#FF8FD0' },
  drawn_once: { i: 4, label: 'Drawn Once', pts: 30, fill: '#FFD43A' },
};
export const TIER_ORDER = Object.keys(TIERS) as RarityTier[];

export const CAT_LABEL: Record<CategoryId, string> = {
  countries: 'Countries', sports: 'Sports', movies: 'Movies', famous_people: 'Famous people', music: 'Music', superheroes: 'Heroes', korea: 'Korea',
  nigeria: 'Nigeria', animals: 'Animals', random: 'Random', computer_hardware: 'Hardware', computer_software: 'Software', history: 'History', english: 'English',
};
export const CAT_ORDER = Object.keys(CAT_LABEL) as CategoryId[];
/** Each topic owns a colour; ink reads on all of them. */
export const CAT_COLOR: Record<CategoryId, string> = {
  countries: '#7FC1EC', sports: '#FF9A5C', movies: '#FF8163', famous_people: '#FFD43A', music: '#C9A6FF', superheroes: '#FF8FD0', korea: '#F7A8B8',
  nigeria: '#5FD08F', animals: '#B5DE6B', random: '#FFFFFF', computer_hardware: '#9DB9FF', computer_software: '#4FD1D9', history: '#E0B68A', english: '#F3E08C',
};
