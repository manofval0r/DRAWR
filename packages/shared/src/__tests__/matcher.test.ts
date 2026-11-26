import { describe, expect, it } from 'vitest';
import {
  ALL_QUESTION_PACKS,
  damerauLevenshtein,
  extractInstallmentNumbers,
  findCuratedMatch,
  getAutocompleteSuggestions,
  hasConflictingInstallmentNumber,
  normalizeGuess,
  shuffleQuestions,
  type CuratedQuestion,
} from '../packs';

describe('docs/research Post-Submit Rescue, Damerau-Levenshtein, Phonetic & Shorthand Engine', () => {
  const africaQ = ALL_QUESTION_PACKS.find((q) => q.id === 'countries-in-africa')!;
  const asiaQ = ALL_QUESTION_PACKS.find((q) => q.id === 'countries-in-asia')!;
  const moviesQ = ALL_QUESTION_PACKS.find((q) => q.id === 'movies-one-word-pre-2000')!;
  const europeQ = ALL_QUESTION_PACKS.find((q) => q.id === 'countries-in-europe')!;
  const countriesA = ALL_QUESTION_PACKS.find((q) => q.id === 'countries-ending-a')!;
  const koreaDramas = ALL_QUESTION_PACKS.find((q) => q.id === 'korea-kdramas')!;
  const koreaLandmarks = ALL_QUESTION_PACKS.find((q) => q.id === 'korea-landmarks-palaces')!;

  it('treats adjacent thumb-swaps as distance 1 via Damerau-Levenshtein', () => {
    expect(damerauLevenshtein('iwzard', 'wizard')).toBe(1);
    expect(damerauLevenshtein('koera', 'korea')).toBe(1);

    expect(findCuratedMatch(asiaQ, 'koera')?.answer.canonical).toBe('South Korea');
    expect(findCuratedMatch(moviesQ, 'alien')?.answer.canonical).toBe('Alien');
    expect(findCuratedMatch(moviesQ, 'alieb')?.answer.canonical).toBe('Alien');
  });

  it('rescues phonetic & prefix inputs ("kong" -> Congo, "kore" -> South Korea, "phrans" -> France, "gyongbokgung")', () => {
    const kong = findCuratedMatch(africaQ, 'kong');
    expect(kong?.answer.canonical).toBe('Congo');
    expect(kong?.rescued).toBe(true);

    const kore = findCuratedMatch(asiaQ, 'kore');
    expect(kore?.answer.canonical).toBe('South Korea');

    // When South Korea is already drawn, "kore" resolves cleanly to unused North Korea
    const nextKore = findCuratedMatch(asiaQ, 'kore', new Set(['south korea']));
    expect(nextKore?.answer.canonical).toBe('North Korea');

    expect(findCuratedMatch(europeQ, 'phrans')?.answer.canonical).toBe('France');
    expect(findCuratedMatch(koreaLandmarks, 'gyongbokgung')?.answer.canonical).toBe('Gyeongbokgung');
  });

  it('handles shorthand partial answers ("wizard"/"wisard" -> The Wizard of Oz, acronyms, multi-token subsets) while guarding generic words', () => {
    const fantasyQ: CuratedQuestion = {
      id: 'test-fantasy',
      category: 'movies',
      text: 'Classic fantasy films',
      poolSize: 'medium',
      estimatedAnswerCount: 15,
      answers: [
        { canonical: 'The Wizard of Oz', baseRarityScore: 0.2 },
        { canonical: 'The Lord of the Rings', baseRarityScore: 0.15 },
        { canonical: 'The Lion King', baseRarityScore: 0.12 },
        { canonical: 'King Arthur', baseRarityScore: 0.45 },
        { canonical: 'King Kong', baseRarityScore: 0.3 },
        { canonical: 'The Return of the King', baseRarityScore: 0.35 },
        { canonical: 'Pan\'s Labyrinth', baseRarityScore: 0.6 },
        { canonical: 'The NeverEnding Story', baseRarityScore: 0.5 },
        { canonical: 'Stardust', baseRarityScore: 0.65 },
        { canonical: 'Willow', baseRarityScore: 0.7 },
      ],
    };

    expect(findCuratedMatch(fantasyQ, 'wizard')?.answer.canonical).toBe('The Wizard of Oz');
    expect(findCuratedMatch(fantasyQ, 'wisard')?.answer.canonical).toBe('The Wizard of Oz');
    expect(findCuratedMatch(fantasyQ, 'lotr')?.answer.canonical).toBe('The Lord of the Rings');

    // Generic token "king" appears in 40% of answers -> blocked from ambiguous 1-word shorthand!
    expect(findCuratedMatch(fantasyQ, 'king')).toBeNull();

    // Multi-token subset rescue on real K-Drama pack
    expect(findCuratedMatch(koreaDramas, 'scarlet ryeo')?.answer.canonical).toBe(
      'Moon Lovers: Scarlet Heart Ryeo',
    );
  });

  it('matches Badlands, Airport, Alien, Gladiator, Memento, and Snatch in one-word movies', () => {
    for (const title of ['badlands', 'airport', 'alien', 'gladiator', 'memento', 'snatch']) {
      expect(findCuratedMatch(moviesQ, title), `Expected ${title} to match`).not.toBeNull();
    }
  });

  it('never spoils Obscure/Phantom/Drawn Once answers in casual autocomplete hints', () => {
    // "Andorra" has baseRarityScore 0.95 (Drawn Once) -> must NOT leak when typing "and"!
    const andSug = getAutocompleteSuggestions(countriesA, 'and');
    expect(andSug.some((s) => s.canonical === 'Andorra')).toBe(false);

    // Common/Clever answers still appear when hints are enabled
    const kongSug = getAutocompleteSuggestions(africaQ, 'kong');
    expect(kongSug.some((s) => s.canonical === 'Congo')).toBe(true);

    const koreSug = getAutocompleteSuggestions(asiaQ, 'kore');
    expect(koreSug.some((s) => s.canonical === 'South Korea')).toBe(true);
  });

  it('shuffles questions into non-repeating sequences and avoids back-to-back repeats', () => {
    expect(ALL_QUESTION_PACKS.length).toBeGreaterThanOrEqual(42);
    const first = ALL_QUESTION_PACKS[0]!;
    const shuffled = shuffleQuestions(ALL_QUESTION_PACKS, first.id);
    expect(shuffled.length).toBe(ALL_QUESTION_PACKS.length);
    expect(shuffled[0]?.id).not.toBe(first.id);
    expect(new Set(shuffled.map((q) => q.id)).size).toBe(ALL_QUESTION_PACKS.length);
  });

  it('keeps franchise installments and numbered sequels independent', () => {
    const franchiseQ: CuratedQuestion = {
      id: 'test-franchise-sequels',
      category: 'movies',
      text: 'Name an animated or heist franchise film',
      poolSize: 'open',
      estimatedAnswerCount: 250,
      answers: [
        { canonical: 'Shrek', baseRarityScore: 0.15 },
        { canonical: "Ocean's 8", baseRarityScore: 0.35 },
        { canonical: "Ocean's Eleven", baseRarityScore: 0.25 },
        { canonical: "Ocean's Twelve", baseRarityScore: 0.45 },
        { canonical: 'Toy Story', baseRarityScore: 0.12 },
        { canonical: 'Toy Story 2', baseRarityScore: 0.25 },
        { canonical: 'Rocky', baseRarityScore: 0.18 },
        { canonical: 'Rocky II', baseRarityScore: 0.45 },
        { canonical: 'Spider-Man', baseRarityScore: 0.15 },
      ],
    };

    // "Shrek 1" is allowed to match unnumbered "Shrek", whereas "Shrek 2" MUST NOT collide!
    expect(findCuratedMatch(franchiseQ, 'Shrek 1')?.answer.canonical).toBe('Shrek');
    expect(findCuratedMatch(franchiseQ, 'Shrek 2', new Set(['shrek']))).toBeNull();
    expect(findCuratedMatch(franchiseQ, 'Shrek 2')).toBeNull();

    // "Ocean's 12" matches "Ocean's Twelve" and NEVER collides with "Ocean's 8" or "Ocean's Eleven"
    const oceansOnly8: CuratedQuestion = {
      ...franchiseQ,
      id: 'test-oceans-8-only',
      answers: [{ canonical: "Ocean's 8", baseRarityScore: 0.35 }],
    };
    const ocean8Key = normalizeGuess("Ocean's 8");
    const ocean11Key = normalizeGuess("Ocean's Eleven");
    expect(findCuratedMatch(oceansOnly8, "Ocean's 12", new Set([ocean8Key]))).toBeNull();
    expect(findCuratedMatch(oceansOnly8, "Ocean's 12")).toBeNull();

    const oceansTwelveHit = findCuratedMatch(franchiseQ, "Ocean's 12", new Set([ocean8Key, ocean11Key]));
    expect(oceansTwelveHit?.answer.canonical).toBe("Ocean's Twelve");

    // "Toy Story 3" and "Rocky IV" must remain independent so Tier 2.5 can verify them
    expect(findCuratedMatch(franchiseQ, 'Toy Story 3', new Set(['toy story', 'toy story 2']))).toBeNull();
    expect(findCuratedMatch(franchiseQ, 'Rocky IV', new Set(['rocky', 'rocky ii']))).toBeNull();

    // "Spider-Man: Homecoming" on open pool must NOT collapse into used "Spider-Man"
    expect(findCuratedMatch(franchiseQ, 'Spider-Man: Homecoming', new Set([normalizeGuess('Spider-Man')]))).toBeNull();
  });

  it('guards multi-word typo rescue and single-word prefix rescue from cross-species false positives', () => {
    const animalsQ: CuratedQuestion = {
      id: 'test-animal-guards',
      category: 'animals',
      text: 'Animals fuzzy guard test',
      poolSize: 'open',
      estimatedAnswerCount: 200,
      answers: [
        { canonical: 'Coral Snake', baseRarityScore: 0.25 },
        { canonical: 'Flounder', aliases: ['Peacock Flounder'], baseRarityScore: 0.35 },
        { canonical: 'Banded Sea Krait', baseRarityScore: 0.85 },
      ],
    };

    // "Corn snake" (dist 2 vs "coral", both 4 letters) must NOT fuzzy-match "Coral Snake"
    expect(findCuratedMatch(animalsQ, 'Corn snake')).toBeNull();
    // Genuine single-char typo still rescues cleanly
    expect(findCuratedMatch(animalsQ, 'Corl snake')?.answer.canonical).toBe('Coral Snake');
    expect(findCuratedMatch(animalsQ, 'Banded seacrait')?.answer.canonical).toBe('Banded Sea Krait');

    // Single-word "Peacock" must NOT prefix-match multi-word alias "Peacock Flounder"
    expect(findCuratedMatch(animalsQ, 'Peacock')).toBeNull();
  });

  it('blocks prompt-echo single words ("Power" -> "Power Supply Unit") and multi-word prefix accessories ("Nintendo Switch" -> Pro Controller)', () => {
    const psuQ: CuratedQuestion = {
      id: 'test-psu-prompt-echo',
      category: 'computer_hardware',
      text: 'PC power supply (PSU) & electrical hardware terms',
      poolSize: 'medium',
      estimatedAnswerCount: 40,
      answers: [
        { canonical: 'Power Supply Unit', aliases: ['PSU'], baseRarityScore: 0.11 },
        { canonical: 'Voltage Regulator', baseRarityScore: 0.35 },
      ],
    };
    expect(findCuratedMatch(psuQ, 'Power')).toBeNull();
    expect(findCuratedMatch(psuQ, 'Power Supply Unit')?.answer.canonical).toBe('Power Supply Unit');
    expect(findCuratedMatch(psuQ, 'PSU')?.answer.canonical).toBe('Power Supply Unit');

    const ctrlQ: CuratedQuestion = {
      id: 'test-controller-prefix',
      category: 'computer_hardware',
      text: 'Gaming mouse, controller & esports peripheral brands',
      poolSize: 'open',
      estimatedAnswerCount: 55,
      answers: [
        {
          canonical: 'Switch Pro Controller',
          aliases: ['Pro Controller', 'Nintendo Switch Pro Controller'],
          baseRarityScore: 0.38,
        },
        { canonical: 'DualSense', baseRarityScore: 0.25 },
      ],
    };
    expect(findCuratedMatch(ctrlQ, 'Nintendo Switch')).toBeNull();
    expect(findCuratedMatch(ctrlQ, 'Nintendo Switch Pro Controller')?.answer.canonical).toBe(
      'Switch Pro Controller',
    );
    expect(findCuratedMatch(ctrlQ, 'Pro Controller')?.answer.canonical).toBe('Switch Pro Controller');

    // Incomplete multi-word prefix still rescues ("south kor" -> "South Korea")
    expect(findCuratedMatch(asiaQ, 'south kor')?.answer.canonical).toBe('South Korea');
  });

  it('distinguishes C / C++ / C# / F# / A* operators and blocks CamelCase prefix false positives', () => {
    expect(normalizeGuess('C++')).toBe('c plus plus');
    expect(normalizeGuess('C#')).toBe('c sharp');
    expect(normalizeGuess('F#')).toBe('f sharp');
    expect(normalizeGuess('Notepad++')).toBe('notepad plus plus');
    expect(normalizeGuess('A*')).toBe('astar');
    expect(normalizeGuess('A* Search')).toBe('astar search');
    expect(normalizeGuess('A-Star')).toBe('astar');

    // Non-regression for leading hashtags/asterisks and titles
    expect(normalizeGuess('#Alive')).toBe('alive');
    expect(normalizeGuess('*NSYNC')).toBe('nsync');
    expect(normalizeGuess('Thunderbolts*')).toBe('thunderbolts');
    expect(normalizeGuess('Disney+')).toBe('disney');
    expect(normalizeGuess('A Star Is Born')).toBe('star is born');
    expect(normalizeGuess('Song #1')).toBe('song 1');

    const langQ: CuratedQuestion = {
      id: 'test-lang-ops',
      category: 'computer_software',
      text: 'Programming languages',
      poolSize: 'open',
      estimatedAnswerCount: 100,
      answers: [
        { canonical: 'C', baseRarityScore: 0.14 },
        { canonical: 'C++', aliases: ['CPP', 'C Plus Plus'], baseRarityScore: 0.15 },
        { canonical: 'C#', aliases: ['CSharp', 'C Sharp'], baseRarityScore: 0.19 },
        { canonical: 'F#', aliases: ['FSharp', 'F Sharp'], baseRarityScore: 0.66 },
        { canonical: 'JavaScript', aliases: ['JS'], baseRarityScore: 0.11 },
      ],
    };

    const used = new Set([normalizeGuess('C')]);
    expect(findCuratedMatch(langQ, 'C++', used)?.answer.canonical).toBe('C++');
    expect(findCuratedMatch(langQ, 'CPP', used)?.answer.canonical).toBe('C++');
    expect(findCuratedMatch(langQ, 'C#', used)?.answer.canonical).toBe('C#');
    expect(findCuratedMatch(langQ, 'C Sharp', used)?.answer.canonical).toBe('C#');
    expect(findCuratedMatch(langQ, 'F#')?.answer.canonical).toBe('F#');
    // CamelCase word boundary in "JavaScript" must block bare "Java"
    expect(findCuratedMatch(langQ, 'Java')).toBeNull();

    const osQ: CuratedQuestion = {
      id: 'test-os-camelcase',
      category: 'computer_software',
      text: 'Operating systems & Linux distros',
      poolSize: 'open',
      estimatedAnswerCount: 100,
      answers: [{ canonical: 'ChromeOS', aliases: ['Chrome OS'], baseRarityScore: 0.24 }],
    };
    expect(findCuratedMatch(osQ, 'Chrome')).toBeNull();
    expect(findCuratedMatch(osQ, 'ChromeOS')?.answer.canonical).toBe('ChromeOS');
    expect(findCuratedMatch(osQ, 'Chrome OS')?.answer.canonical).toBe('ChromeOS');

    const algoQ: CuratedQuestion = {
      id: 'test-astar-guard',
      category: 'computer_software',
      text: 'Data structures & algorithms',
      poolSize: 'open',
      estimatedAnswerCount: 100,
      answers: [
        { canonical: 'A* Search', aliases: ['A*', 'A-Star', 'A Star Search'], baseRarityScore: 0.55 },
        { canonical: 'Binary Search', baseRarityScore: 0.2 },
      ],
    };
    expect(findCuratedMatch(algoQ, 'A* Search')?.answer.canonical).toBe('A* Search');
    expect(findCuratedMatch(algoQ, 'A*')?.answer.canonical).toBe('A* Search');
    expect(findCuratedMatch(algoQ, 'A-Star')?.answer.canonical).toBe('A* Search');
    expect(findCuratedMatch(algoQ, 'Search')).toBeNull();
    expect(findCuratedMatch(algoQ, 'Star')).toBeNull();

    // Real packs: middle hyphenated "-First" must NOT disqualify Breadth-First Search / Depth-First Search
    const realAlgos = ALL_QUESTION_PACKS.find((q) => q.id === 'sw-algorithms-data-structures')!;
    const realSort = ALL_QUESTION_PACKS.find((q) => q.id === 'sw-v2-sorting-graph-algorithms')!;
    expect(findCuratedMatch(realAlgos, 'Search')).toBeNull();
    expect(findCuratedMatch(realSort, 'Search')).toBeNull();
    expect(findCuratedMatch(realSort, 'Search', new Set(['breadth first search', 'depth first search']))).toBeNull();
    expect(findCuratedMatch(realSort, 'BFS')?.answer.canonical).toBe('Breadth-First Search');

    // Trailing English "first" without a part/chapter prefix must NOT trigger sequel-1 conflicts
    expect(extractInstallmentNumbers('open shortest path first')).toEqual([]);
    expect(extractInstallmentNumbers('part first')).toEqual(['1']);
    expect(extractInstallmentNumbers('part second')).toEqual(['2']);
  });

  it('disables fuzzy/prefix/typo rescue on lexical englishMode prompts while preserving exact matches', () => {
    const idiomsQ = ALL_QUESTION_PACKS.find((q) => q.id === 'english-idioms-expressions')!;
    const portmanteauQ = ALL_QUESTION_PACKS.find((q) => q.id === 'english-v2-portmanteaus')!;
    const phobiasQ = ALL_QUESTION_PACKS.find((q) => q.id === 'english-v2-phobias')!;
    const ologiesQ = ALL_QUESTION_PACKS.find((q) => q.id === 'english-v2-ologies')!;
    const contractionsQ = ALL_QUESTION_PACKS.find((q) => q.id === 'english-v2-contractions')!;
    const frenchQ = ALL_QUESTION_PACKS.find((q) => q.id === 'english-v2-french-loanwords')!;

    expect(findCuratedMatch(idiomsQ, 'Break a leg')?.answer.canonical).toBe('Break a leg');
    expect(findCuratedMatch(portmanteauQ, 'Liger')?.answer.canonical).toBe('Liger');
    expect(findCuratedMatch(phobiasQ, 'Claustrophobia')?.answer.canonical).toBe('Claustrophobia');
    expect(findCuratedMatch(ologiesQ, 'Mythology')?.answer.canonical).toBe('Mythology');
    expect(findCuratedMatch(contractionsQ, "Can't")?.answer.canonical).toBe("Can't");
    expect(findCuratedMatch(frenchQ, 'Tableau')?.answer.canonical).toBe('Tableau');

    // Distinct non-matching English words must fall through to Tier 2.5 rather than fuzzy-matching curated entries
    expect(findCuratedMatch(idiomsQ, 'Break')).toBeNull();
    expect(findCuratedMatch(portmanteauQ, 'Tiger')).toBeNull();
    expect(findCuratedMatch(phobiasQ, 'Claustro')).toBeNull();
    expect(findCuratedMatch(ologiesQ, 'Anthology')).toBeNull();
    expect(findCuratedMatch(contractionsQ, 'cannot')).toBeNull();
    expect(findCuratedMatch(frenchQ, 'Table')).toBeNull();

    // Non-englishMode English prompts keep typo/prefix rescue
    const authorsQ = ALL_QUESTION_PACKS.find((q) => q.id === 'english-v2-british-authors')!;
    expect(findCuratedMatch(authorsQ, 'Shakespear')?.answer.canonical).toBe('William Shakespeare');
  });

  it('allows a single 4-digit year within a Wikipedia year span without relaxing sequel guards', () => {
    expect(normalizeGuess('1770–1772 Russian plague')).toBe('1770 1772 russian plague');
    expect(normalizeGuess('Diffie—Hellman')).toBe('diffie hellman');
    expect(
      hasConflictingInstallmentNumber(
        normalizeGuess('Russian plague of 1770'),
        normalizeGuess('1770–1772 Russian plague'),
      ),
    ).toBe(false);
    expect(hasConflictingInstallmentNumber('1771 russian plague', '1770 1772 russian plague')).toBe(false);

    // Out-of-range years, incompatible sequel numbers, and non-year spans MUST still conflict
    expect(hasConflictingInstallmentNumber('1918 flu', '1957 flu')).toBe(true);
    expect(hasConflictingInstallmentNumber('shrek 2', 'shrek 3')).toBe(true);
    expect(hasConflictingInstallmentNumber('oceans 8', 'oceans 12')).toBe(true);
    expect(hasConflictingInstallmentNumber('shrek 2', 'shrek 1 3')).toBe(true);
  });

  it('prevents 8-char single-word fuzzy and colon-subtitle cross-word false positives ("Parasite", "Survivor")', () => {
    const ostsQ = ALL_QUESTION_PACKS.find((q) => q.id === 'korea-v2-kdrama-osts')!;
    const netflixQ = ALL_QUESTION_PACKS.find((q) => q.id === 'korea-v2-netflix-korean-series')!;
    const varietyQ = ALL_QUESTION_PACKS.find((q) => q.id === 'korea-variety-reality')!;

    expect(findCuratedMatch(ostsQ, 'Parasite')).toBeNull();
    expect(findCuratedMatch(netflixQ, 'Parasite')).toBeNull();
    expect(findCuratedMatch(netflixQ, 'Parasyte')?.answer.canonical).toBe('Parasyte: The Grey');
    expect(findCuratedMatch(netflixQ, 'Parasite the Grey')?.answer.canonical).toBe('Parasyte: The Grey');
    expect(findCuratedMatch(varietyQ, 'Survivor')).toBeNull();
  });

  it('prevents distinct countries, continents, and rivers from shorthand/fuzzy collisions on geography prompts', () => {
    const euQ = ALL_QUESTION_PACKS.find((q) => q.id === 'countries-v2-european-union')!;
    const landlockedAfricaQ = ALL_QUESTION_PACKS.find((q) => q.id === 'countries-landlocked-africa')!;
    const oceansQ = ALL_QUESTION_PACKS.find((q) => q.id === 'countries-v2-oceans-seas')!;
    const riversQ = ALL_QUESTION_PACKS.find((q) => q.id === 'countries-major-rivers')!;

    expect(findCuratedMatch(countriesA, 'Africa')).toBeNull();
    expect(findCuratedMatch(countriesA, 'Andora')?.answer.canonical).toBe('Andorra');
    expect(findCuratedMatch(oceansQ, 'Japan')).toBeNull();
    expect(findCuratedMatch(euQ, 'Iceland')).toBeNull();
    expect(findCuratedMatch(euQ, 'Irelnd')?.answer.canonical).toBe('Ireland');
    expect(findCuratedMatch(landlockedAfricaQ, 'Gambia')).toBeNull();
    expect(findCuratedMatch(riversQ, 'Rhone')).toBeNull();

    // Non-regression for typo/phonetic/prefix/shorthand rescues
    expect(findCuratedMatch(asiaQ, 'koera')?.answer.canonical).toBe('South Korea');
    expect(findCuratedMatch(asiaQ, 'kore')?.answer.canonical).toBe('South Korea');
    expect(findCuratedMatch(asiaQ, 'kore', new Set(['south korea']))?.answer.canonical).toBe('North Korea');
    expect(findCuratedMatch(africaQ, 'kong')?.answer.canonical).toBe('Congo');
    expect(findCuratedMatch(europeQ, 'phrans')?.answer.canonical).toBe('France');
  });

  it('prevents distant single-word phonetic crosses with mismatched initials ("Basketball" != "Racquetball") while keeping legitimate phonetic spellings', () => {
    const racketQ = ALL_QUESTION_PACKS.find((q) => q.id === 'sports-v2-racket-paddle-sports')!;
    const palaceQ = ALL_QUESTION_PACKS.find((q) => q.id === 'korea-landmarks-palaces')!;
    const europeQ2 = ALL_QUESTION_PACKS.find((q) => q.id === 'countries-in-europe')!;

    expect(findCuratedMatch(racketQ, 'Basketball')).toBeNull();
    expect(findCuratedMatch(racketQ, 'Racquetball')?.answer.canonical).toBe('Racquetball');
    expect(findCuratedMatch(europeQ2, 'phrans')?.answer.canonical).toBe('France');
    expect(findCuratedMatch(palaceQ, 'gyongbokgung')?.answer.canonical).toBe('Gyeongbokgung');
    expect(findCuratedMatch(racketQ, 'raketball')?.answer.canonical).toBe('Racquetball');
  });

  it('blocks leading-article single-token shorthand mismatches ("The Office" != "Office Space", "The Batman" != "Batman Begins")', () => {
    const comedyQ = ALL_QUESTION_PACKS.find((q) => q.id === 'movies-comedy-classics')!;
    expect(findCuratedMatch(comedyQ, 'The Office')).toBeNull();
    expect(findCuratedMatch(comedyQ, 'Office Space')?.answer.canonical).toBe('Office Space');

    const movieQ: CuratedQuestion = {
      id: 'test-article-shorthand-guard',
      category: 'movies',
      text: 'Movies article guard test',
      poolSize: 'open',
      estimatedAnswerCount: 100,
      answers: [
        { canonical: 'The Wizard of Oz', baseRarityScore: 0.2 },
        { canonical: 'Batman Begins', baseRarityScore: 0.25 },
        { canonical: 'Green Room', baseRarityScore: 0.65 },
      ],
    };

    expect(findCuratedMatch(movieQ, 'The Batman')).toBeNull();
    expect(findCuratedMatch(movieQ, 'The Room')).toBeNull();
    expect(findCuratedMatch(movieQ, 'The Wizard')?.answer.canonical).toBe('The Wizard of Oz');
    expect(findCuratedMatch(movieQ, 'wizard')?.answer.canonical).toBe('The Wizard of Oz');
  });

  it('blocks non-person media parentheticals ("Oppenheimer (film)") on famous_people prompts while allowing person forms', () => {
    const physQ = ALL_QUESTION_PACKS.find((q) => q.id === 'people-v2-physicists')!;
    expect(findCuratedMatch(physQ, 'Oppenheimer (film)')).toBeNull();
    expect(findCuratedMatch(physQ, 'Oppenheimer')?.answer.canonical).toBe('J. Robert Oppenheimer');
    expect(findCuratedMatch(physQ, 'J. Robert Oppenheimer')?.answer.canonical).toBe(
      'J. Robert Oppenheimer',
    );
  });

  it('blocks conjunction token-swaps ("Drum and Bass" != "Bass Drum") and non-music parentheticals on music prompts', () => {
    const percQ = ALL_QUESTION_PACKS.find((q) => q.id === 'music-v2-percussion-instruments')!;
    const ostQ = ALL_QUESTION_PACKS.find((q) => q.id === 'music-v2-movie-soundtrack-songs')!;
    const countryQ = ALL_QUESTION_PACKS.find((q) => q.id === 'music-country-folk-stars')!;

    expect(findCuratedMatch(percQ, 'Drum and Bass')).toBeNull();
    expect(findCuratedMatch(percQ, 'Bass Drum')?.answer.canonical).toBe('Bass Drum');
    expect(findCuratedMatch(ostQ, 'Ghostbusters (film)')).toBeNull();
    expect(findCuratedMatch(ostQ, 'Ghostbusters')?.answer.canonical).toBe('Ghostbusters');
    expect(findCuratedMatch(countryQ, 'Simon and Garfunkel')?.answer.canonical).toBe(
      'Simon and Garfunkel',
    );
  });

  it('blocks entity-vs-object omitted head-noun shorthands ("Iron Man" != "Iron Man Armor") and planet-vs-species prefixes ("Krypton" != "Kryptonians") on superheroes', () => {
    const weaponsQ = ALL_QUESTION_PACKS.find((q) => q.id === 'heroes-iconic-weapons-artifacts')!;
    const alienQ = ALL_QUESTION_PACKS.find((q) => q.id === 'heroes-v2-symbiotes-alien-races')!;

    expect(findCuratedMatch(weaponsQ, 'Iron Man')).toBeNull();
    expect(findCuratedMatch(weaponsQ, 'Captain America')).toBeNull();
    expect(findCuratedMatch(weaponsQ, 'Iron Man Armor')?.answer.canonical).toBe('Iron Man Armor');
    expect(findCuratedMatch(weaponsQ, 'Iron Man Suit')?.answer.canonical).toBe('Iron Man Armor');

    expect(findCuratedMatch(alienQ, 'Krypton')).toBeNull();
    expect(findCuratedMatch(alienQ, 'Asgard')).toBeNull();
    expect(findCuratedMatch(alienQ, 'Kryptonian')?.answer.canonical).toBe('Kryptonians');
    expect(findCuratedMatch(alienQ, 'Kryptonians')?.answer.canonical).toBe('Kryptonians');
  });

  it('blocks false prefix and single-word shorthand leaks on random while keeping long single-word prefixes and aliases', () => {
    const fruitsQ = ALL_QUESTION_PACKS.find((q) => q.id === 'random-fruits-botanical')!;
    const treesQ = ALL_QUESTION_PACKS.find((q) => q.id === 'random-v2-trees')!;
    const currenciesQ = ALL_QUESTION_PACKS.find((q) => q.id === 'random-world-currencies')!;
    const landmarksQ = ALL_QUESTION_PACKS.find((q) => q.id === 'random-world-landmarks')!;
    const spaceQ = ALL_QUESTION_PACKS.find((q) => q.id === 'random-v2-spacecraft-rockets')!;
    const gamesQ = ALL_QUESTION_PACKS.find((q) => q.id === 'random-board-card-games')!;
    const coffeeQ = ALL_QUESTION_PACKS.find((q) => q.id === 'random-v2-coffee-tea-drinks')!;
    const deitiesQ = ALL_QUESTION_PACKS.find((q) => q.id === 'random-mythology-deities')!;
    const flowersQ = ALL_QUESTION_PACKS.find((q) => q.id === 'random-v2-flowers')!;

    expect(findCuratedMatch(fruitsQ, 'Water')).toBeNull();
    expect(findCuratedMatch(fruitsQ, 'Dragon')).toBeNull();
    expect(findCuratedMatch(treesQ, 'Dragon')).toBeNull();

    expect(findCuratedMatch(currenciesQ, 'Nigeria')).toBeNull();
    expect(findCuratedMatch(currenciesQ, 'Japan')).toBeNull();
    expect(findCuratedMatch(currenciesQ, 'Brazil')).toBeNull();
    expect(findCuratedMatch(currenciesQ, 'Naira')?.answer.canonical).toBe('Nigerian Naira');
    expect(findCuratedMatch(currenciesQ, 'Yen')?.answer.canonical).toBe('Japanese Yen');

    expect(findCuratedMatch(landmarksQ, 'China')).toBeNull();
    expect(findCuratedMatch(landmarksQ, 'Sydney')).toBeNull();
    expect(findCuratedMatch(landmarksQ, 'Pisa')).toBeNull();

    expect(findCuratedMatch(spaceQ, 'Saturn')).toBeNull();
    expect(findCuratedMatch(spaceQ, 'Mars')).toBeNull();
    expect(findCuratedMatch(gamesQ, 'Mars')).toBeNull();

    expect(findCuratedMatch(coffeeQ, 'Green')).toBeNull();
    expect(findCuratedMatch(coffeeQ, 'Irish')).toBeNull();

    expect(findCuratedMatch(deitiesQ, 'Susanoo')?.answer.canonical).toBe('Susanoo');
    expect(findCuratedMatch(deitiesQ, 'Yemaya')?.answer.canonical).toBe('Yemoja');

    expect(findCuratedMatch(flowersQ, 'Chrysanth')?.answer.canonical).toBe('Chrysanthemum');
  });
});
