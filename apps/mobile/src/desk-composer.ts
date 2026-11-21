import type { CategoryId } from '@deepcut/shared';
import { CATEGORY_META } from './theme';

export const TOTAL_CATEGORY_COUNT = 14;

export type BaseDeskArtKey =
  | 'countries'
  | 'korea'
  | 'movies'
  | 'sports'
  | 'music'
  | 'famous_people'
  | 'superheroes'
  | 'grand';

export const DESK_ART_MAP: Record<CategoryId | 'grand', { artKey: BaseDeskArtKey; tint?: string }> = {
  countries: { artKey: 'countries' },
  korea: { artKey: 'korea' },
  movies: { artKey: 'movies' },
  sports: { artKey: 'sports' },
  music: { artKey: 'music' },
  famous_people: { artKey: 'famous_people' },
  superheroes: { artKey: 'superheroes' },
  nigeria: { artKey: 'countries', tint: 'rgba(18, 122, 67, 0.16)' },
  animals: { artKey: 'countries', tint: 'rgba(75, 123, 47, 0.16)' },
  history: { artKey: 'famous_people', tint: 'rgba(140, 90, 43, 0.14)' },
  computer_hardware: { artKey: 'superheroes', tint: 'rgba(22, 46, 74, 0.24)' },
  computer_software: { artKey: 'movies', tint: 'rgba(18, 56, 66, 0.24)' },
  english: { artKey: 'korea', tint: 'rgba(142, 59, 82, 0.12)' },
  random: { artKey: 'grand' },
  grand: { artKey: 'grand' },
};

export const DESK_TITLES: Record<CategoryId | 'grand', string> = {
  countries: "Cartographer's Atlas Desk",
  korea: "Hanok Scholar's Desk",
  movies: "Director's Screening Desk",
  sports: "Coach's Playbook Desk",
  music: 'Vinyl Studio Desk',
  famous_people: "Curator's Study Desk",
  superheroes: 'Comic Drafting Desk',
  nigeria: 'Heritage & Atlas Desk',
  animals: "Naturalist's Field Desk",
  random: 'Grand Wildcard Desk',
  computer_hardware: 'Silicon Workbench Desk',
  computer_software: 'Studio Blueprint Desk',
  history: "Archivist's Chronicle Desk",
  english: "Lexicon Scholar's Desk",
  grand: 'Grand Playing Desk',
};

export type DeskCompositionMode =
  | 'single'
  | 'split_pair'
  | 'trio_collage'
  | 'quad_collage'
  | 'grand_fallback';

export interface DeskComposition {
  mode: DeskCompositionMode;
  title: string;
  subtitle: string;
  /** Ordered category desks to display in the layout slots (0 for grand_fallback, 1 for single, 2 for split, 3 for trio, 4 for quad) */
  slots: CategoryId[];
  /** Remaining selected categories beyond the 4 quadrant corners (when 5 or 6 are chosen) */
  overflowCategories: CategoryId[];
  activeCategory: CategoryId;
  totalSelected: number;
}

/**
 * Resolves which custom HD desk layout to compose based on the chosen categories:
 * - 1 category: pure single high-definition category desk
 * - 2 categories (e.g. Korea + Countries): 50/50 split blend showing both HD desks
 * - 3 categories: 3-way collage (active category top half + 2 partner bottom corners)
 * - 4 to 6 categories: 4-corner mosaic collage prioritizing the active category
 * - All 7 categories: falls back cleanly to the upgraded Grand Playing Desk
 */
export function resolveDeskComposition(
  categories: CategoryId[],
  activeCategory: CategoryId,
): DeskComposition {
  const unique: CategoryId[] = [];
  for (const c of categories) {
    if (!unique.includes(c)) unique.push(c);
  }
  if (unique.length === 0) {
    unique.push(activeCategory);
  }

  const effectiveActive = unique.includes(activeCategory) ? activeCategory : unique[0]!;

  if (unique.length >= TOTAL_CATEGORY_COUNT) {
    return {
      mode: 'grand_fallback',
      title: DESK_TITLES.grand,
      subtitle: `All ${TOTAL_CATEGORY_COUNT} Categories`,
      slots: [],
      overflowCategories: [],
      activeCategory: effectiveActive,
      totalSelected: unique.length,
    };
  }

  if (unique.length === 1) {
    const only = unique[0]!;
    return {
      mode: 'single',
      title: DESK_TITLES[only],
      subtitle: CATEGORY_META[only].label,
      slots: [only],
      overflowCategories: [],
      activeCategory: only,
      totalSelected: 1,
    };
  }

  if (unique.length === 2) {
    const [first, second] = unique as [CategoryId, CategoryId];
    return {
      mode: 'split_pair',
      title: `${CATEGORY_META[first].label} × ${CATEGORY_META[second].label} Desk`,
      subtitle: 'Dual Desk Blend',
      slots: [first, second],
      overflowCategories: [],
      activeCategory: effectiveActive,
      totalSelected: 2,
    };
  }

  // Place activeCategory first so it always commands the spotlight slot
  const ordered = [effectiveActive, ...unique.filter((c) => c !== effectiveActive)];

  if (unique.length === 3) {
    return {
      mode: 'trio_collage',
      title: '3-Desk Collage',
      subtitle: `Spotlight · ${CATEGORY_META[effectiveActive].label}`,
      slots: ordered.slice(0, 3),
      overflowCategories: [],
      activeCategory: effectiveActive,
      totalSelected: 3,
    };
  }

  return {
    mode: 'quad_collage',
    title: `${unique.length}-Desk Collage`,
    subtitle: `Spotlight · ${CATEGORY_META[effectiveActive].label}`,
    slots: ordered.slice(0, 4),
    overflowCategories: ordered.slice(4),
    activeCategory: effectiveActive,
    totalSelected: unique.length,
  };
}
