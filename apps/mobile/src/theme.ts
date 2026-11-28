export const COLORS = {
  woodLight: '#d7ab76',
  woodMid: '#c39059',
  woodDark: '#946235',
  woodEdge: '#6f4623',

  boardPaper: '#f6efe1',
  boardWarm: '#efe3ce',
  boardEdge: '#c2b093',

  ink: '#22303e',
  inkSoft: '#5c6a78',

  chalkBg: '#20362a',
  chalkFrame: '#8a5b32',
  chalkText: '#f5f2e8',
  chalkDim: '#b4c7ba',

  brass: '#d5a342',
  brassDark: '#8e6419',

  clover: '#358a4a',
  cloverDeep: '#20592f',
  cloverGold: '#dfab2d',

  rarity: {
    common: '#68645a',
    clever: '#2768ad',
    obscure: '#793ea2',
    phantom: '#b97510',
    drawn_once: '#c53a27',
  },
} as const;

/**
 * Nocturnal Celestial Star-Atlas & Illuminated Observatory palette for Wayward Web.
 * Pairs midnight-indigo outer chrome with illuminated painted Category School Desks.
 */
export const WEB_ATLAS = {
  bgDeep: '#070d1a',
  bgMid: '#0e192f',
  bgHorizon: '#162644',
  surfaceFolio: 'rgba(13, 23, 44, 0.90)',
  surfaceSolid: '#0d172c',
  surfaceSubtle: 'rgba(22, 37, 68, 0.72)',
  surfaceHover: 'rgba(30, 48, 84, 0.90)',
  surfaceNav: 'rgba(8, 15, 30, 0.94)',
  inkPrimary: '#f5f0e4',
  inkSecondary: '#b8c5dc',
  inkMuted: '#889ab8',
  brass: '#e2b44f',
  brassBright: '#f4d37e',
  brassDeep: '#a6761c',
  brassBorder: 'rgba(226, 180, 79, 0.34)',
  hairline: 'rgba(184, 197, 220, 0.16)',
  emeraldBg: 'rgba(30, 128, 72, 0.24)',
  emeraldBorder: 'rgba(72, 194, 120, 0.48)',
  emeraldInk: '#8ef0b2',
  crimsonBg: 'rgba(176, 40, 29, 0.28)',
  crimsonBorder: 'rgba(232, 92, 77, 0.56)',
  crimsonInk: '#ffc2ba',
  goldBg: 'rgba(226, 180, 79, 0.16)',
  goldBorder: 'rgba(226, 180, 79, 0.48)',
  goldInk: '#f6db8d',
  fontDisplay: "'Cinzel', Georgia, serif",
  fontEditorial: "'Cormorant Garamond', Georgia, serif",
  fontUi: "'Jost', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  fontMono: "'JetBrains Mono', ui-monospace, monospace",
} as const;

export const CATEGORY_META = {
  countries: { label: 'Countries', tint: '#e6f2fb', accent: '#3d7ea6' },
  sports: { label: 'Sports', tint: '#fdeee0', accent: '#c96f2d' },
  movies: { label: 'Movies', tint: '#f3e9fa', accent: '#793ea2' },
  famous_people: { label: 'Famous People', tint: '#f9f0de', accent: '#9e7226' },
  music: { label: 'Music', tint: '#ebf7ee', accent: '#2f7a44' },
  superheroes: { label: 'Heroes', tint: '#fef4d8', accent: '#c53a27' },
  korea: { label: 'Korea', tint: '#faeef0', accent: '#b83244' },
  nigeria: { label: 'Nigeria', tint: '#e5f5ec', accent: '#127a43' },
  animals: { label: 'Animals', tint: '#eef6e6', accent: '#4b7b2f' },
  random: { label: 'Random', tint: '#f4eefc', accent: '#6b4ba3' },
  computer_hardware: { label: 'Hardware', tint: '#e7f0f7', accent: '#2c5c84' },
  computer_software: { label: 'Software', tint: '#e8f4f5', accent: '#1d6f7a' },
  history: { label: 'History', tint: '#f7efe1', accent: '#8c5a2b' },
  english: { label: 'English', tint: '#f8edf0', accent: '#8e3b52' },
} as const;
