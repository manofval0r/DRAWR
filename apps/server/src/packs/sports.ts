import type { CuratedQuestion } from './types';

export const SPORTS_PACK: CuratedQuestion[] = [
  {
    id: 'sports-fifa-winners',
    category: 'sports',
    text: 'Nations that have won the men\'s FIFA World Cup',
    poolSize: 'tight',
    estimatedAnswerCount: 8,
    answers: [
      { canonical: 'Brazil', baseRarityScore: 0.1 },
      { canonical: 'Argentina', baseRarityScore: 0.14 },
      { canonical: 'France', baseRarityScore: 0.18 },
      { canonical: 'Germany', aliases: ['West Germany'], baseRarityScore: 0.2 },
      { canonical: 'Italy', baseRarityScore: 0.3 },
      { canonical: 'Spain', baseRarityScore: 0.36 },
      { canonical: 'England', baseRarityScore: 0.45 },
      { canonical: 'Uruguay', baseRarityScore: 0.78 },
    ],
  },
  {
    id: 'sports-two-sport-olympians',
    category: 'sports',
    text: 'Athletes who won Olympic medals in two different sports',
    poolSize: 'medium',
    estimatedAnswerCount: 20,
    answers: [
      { canonical: 'Eddie Eagan', baseRarityScore: 0.72 },
      { canonical: 'Clara Hughes', baseRarityScore: 0.76 },
      { canonical: 'Lauryn Williams', baseRarityScore: 0.78 },
      { canonical: 'Ester Ledecka', aliases: ['Ester Ledecká'], baseRarityScore: 0.8 },
      { canonical: 'Johnny Weissmuller', baseRarityScore: 0.65 },
      { canonical: 'Jim Thorpe', baseRarityScore: 0.48 },
      { canonical: 'Gillis Grafstrom', baseRarityScore: 0.94 },
      { canonical: 'Jacob Tullin Thams', baseRarityScore: 0.96 },
      { canonical: 'Christa Luding-Rothenburger', baseRarityScore: 0.95 },
      { canonical: 'Eddy Alvarez', baseRarityScore: 0.88 },
    ],
  },
  {
    id: 'sports-nba-quadruple-double',
    category: 'sports',
    text: 'NBA players who recorded an official quadruple-double',
    poolSize: 'tight',
    estimatedAnswerCount: 4,
    answers: [
      { canonical: 'Hakeem Olajuwon', aliases: ['Olajuwon'], baseRarityScore: 0.36 },
      { canonical: 'David Robinson', aliases: ['Robinson'], baseRarityScore: 0.5 },
      { canonical: 'Alvin Robertson', aliases: ['Robertson'], baseRarityScore: 0.86 },
      { canonical: 'Nate Thurmond', aliases: ['Thurmond'], baseRarityScore: 0.93 },
    ],
  },
];
