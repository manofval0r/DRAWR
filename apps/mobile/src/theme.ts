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
