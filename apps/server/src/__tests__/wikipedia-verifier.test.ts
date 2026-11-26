import { describe, expect, it, vi } from 'vitest';
import type { CuratedQuestion } from '../packs/types';
import { createTieredFallback } from '../llm-fallback';
import {
  computeWikipediaRarityScore,
  createWikipediaVerifier,
} from '../wikipedia-verifier';

const MARINE_QUESTION: CuratedQuestion = {
  id: 'animals-ocean-marine',
  category: 'animals',
  text: 'Name a creature that lives in the ocean or sea',
  poolSize: 'open',
  estimatedAnswerCount: 500,
  answers: [],
};

const CLOSED_QUESTION: CuratedQuestion = {
  id: 'nigeria-states',
  category: 'nigeria',
  text: 'Name a state in Nigeria',
  poolSize: 'tight',
  estimatedAnswerCount: 37,
  answers: [],
};

function makeMockFetch(hits: Array<{ title: string; snippet: string }>): typeof fetch {
  return (async () =>
    new Response(
      JSON.stringify({
        query: { search: hits },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )) as unknown as typeof fetch;
}

describe('createWikipediaVerifier (Tier 2.5 zero-key open knowledge)', () => {
  it('accepts typoed ultra-rare marine animal "banded seacrait" via Wikipedia search', async () => {
    const verifier = createWikipediaVerifier({
      fetchImpl: makeMockFetch([
        {
          title: 'Yellow-lipped sea krait',
          snippet:
            'Laticauda colubrina, commonly known as the <span class="searchmatch">banded sea krait</span>, is a species of venomous sea snake found in tropical Indo-Pacific ocean waters.',
        },
        {
          title: 'Banded sea krait',
          snippet:
            'The <span class="searchmatch">banded sea krait</span> is a venomous marine reptile species inhabiting coral reefs and coastal seas.',
        },
      ]),
    });

    const result = await verifier({
      question: MARINE_QUESTION,
      rawInput: 'banded seacrait',
    });

    expect(result.valid).toBe(true);
    expect(result.canonical).toBe('Banded sea krait');
    expect(result.baseRarityScore).toBeGreaterThanOrEqual(0.8);
  });

  it('rejects off-topic guesses like "banana" even when snippet has "species" and "season"', async () => {
    const verifier = createWikipediaVerifier({
      fetchImpl: makeMockFetch([
        {
          title: 'Banana',
          snippet:
            'A banana is an elongated, edible fruit produced by several species of large herbaceous flowering plants in Southeast Asia during the rainy season.',
        },
      ]),
    });

    const result = await verifier({
      question: MARINE_QUESTION,
      rawInput: 'banana',
    });

    expect(result.valid).toBe(false);
  });

  it('skips Wikipedia lookup on closed-pool questions', async () => {
    let called = false;
    const verifier = createWikipediaVerifier({
      fetchImpl: (async () => {
        called = true;
        return new Response('{}', { status: 200 });
      }) as unknown as typeof fetch,
    });

    const result = await verifier({
      question: CLOSED_QUESTION,
      rawInput: 'Atlantis',
    });

    expect(result.valid).toBe(false);
    expect(called).toBe(false);
  });

  it('chains seamlessly inside createTieredFallback even without LLM API keys', async () => {
    const fallback = createTieredFallback({
      fetchImpl: makeMockFetch([
        {
          title: 'Pelagic thresher',
          snippet:
            'The pelagic thresher is a species of thresher shark found in the tropical and subtropical ocean waters of the Indian and Pacific oceans.',
        },
      ]),
    });

    const result = await fallback({
      question: MARINE_QUESTION,
      rawInput: 'pelagic thresher',
    });

    expect(result.valid).toBe(true);
    expect(result.canonical).toBe('Pelagic thresher');
  });

  it('accepts "luna moth" on insects & arachnids and "borzoi" on dog breeds', async () => {
    const insectQ: CuratedQuestion = {
      id: 'animals-insects-arachnids',
      category: 'animals',
      text: 'Name an insect or arachnid',
      poolSize: 'open',
      estimatedAnswerCount: 500,
      answers: [],
    };
    const mothVerifier = createWikipediaVerifier({
      fetchImpl: makeMockFetch([
        {
          title: 'Luna moth',
          snippet:
            'Actias luna, the <span class="searchmatch">luna moth</span>, is a Nearctic moth in the family Saturniidae, subfamily Saturniinae, a group commonly known as giant silk moths.',
        },
      ]),
    });
    const mothRes = await mothVerifier({ question: insectQ, rawInput: 'luna moth' });
    expect(mothRes.valid).toBe(true);
    expect(mothRes.canonical).toBe('Luna moth');

    const dogQ: CuratedQuestion = {
      id: 'animals-dog-breeds',
      category: 'animals',
      text: 'Name a dog breed',
      poolSize: 'open',
      estimatedAnswerCount: 300,
      answers: [],
    };
    const dogVerifier = createWikipediaVerifier({
      fetchImpl: makeMockFetch([
        {
          title: 'Borzoi',
          snippet:
            'The <span class="searchmatch">Borzoi</span> is a Russian breed of hunting dog of sighthound type.',
        },
      ]),
    });
    const dogRes = await dogVerifier({ question: dogQ, rawInput: 'borzoi' });
    expect(dogRes.valid).toBe(true);
    expect(dogRes.canonical).toBe('Borzoi');
  });

  it('enforces structured Tier 2.5 verifyRule taxonomy (categories + Wikidata description)', async () => {
    const makeTaxonomyFetch = (
      pages: Array<{ index: number; title: string; description: string; categories: string[] }>,
    ) =>
      (async () =>
        new Response(
          JSON.stringify({
            query: {
              pages: pages.map((p) => ({
                index: p.index,
                title: p.title,
                description: p.description,
                categories: p.categories.map((c) => ({ title: `Category:${c}` })),
              })),
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )) as unknown as typeof fetch;

    const wildCatQ: CuratedQuestion = {
      id: 'animals-big-cats-felines',
      category: 'animals',
      text: 'Wild cat species of the world',
      poolSize: 'medium',
      estimatedAnswerCount: 34,
      verifyRule: {
        requireAny: ['felidae', 'wild cat', 'wild cats', 'feline'],
        excludeAny: ['cat breed', 'cat breeds', 'domestic cat'],
      },
      answers: [],
    };

    const wildCatOk = await createWikipediaVerifier({
      fetchImpl: makeTaxonomyFetch([
        {
          index: 1,
          title: 'Caracal',
          description: 'Medium-sized wild cat',
          categories: ['Caracal (genus)', 'Fauna of Africa'],
        },
      ]),
    })({ question: wildCatQ, rawInput: 'Caracal' });
    expect(wildCatOk.valid).toBe(true);
    expect(wildCatOk.canonical).toBe('Caracal');

    // Domestic cat breed MUST be rejected on Wild cat species
    const domesticCatRejected = await createWikipediaVerifier({
      fetchImpl: makeTaxonomyFetch([
        {
          index: 1,
          title: 'Persian cat',
          description: 'Long-haired breed of domestic cat',
          categories: ['Cat breeds', 'Cat breeds originating in Iran'],
        },
      ]),
    })({ question: wildCatQ, rawInput: 'Persian cat' });
    expect(domesticCatRejected.valid).toBe(false);

    // Superhero MUST be rejected on Insects & spiders
    const insectQ: CuratedQuestion = {
      id: 'animals-insects-arachnids',
      category: 'animals',
      text: 'Insects & spiders',
      poolSize: 'open',
      estimatedAnswerCount: 36,
      verifyRule: {
        requireAny: ['insect', 'spider', 'arachnid', 'moth'],
        excludeAny: ['superhero', 'comic', 'fictional'],
      },
      answers: [],
    };
    const spiderManRejected = await createWikipediaVerifier({
      fetchImpl: makeTaxonomyFetch([
        {
          index: 1,
          title: 'Spider-Man',
          description: 'Fictional superhero in Marvel Comics',
          categories: ['Marvel Comics superheroes', 'Fictional spider-themed characters'],
        },
      ]),
    })({ question: insectQ, rawInput: 'Spider-Man' });
    expect(spiderManRejected.valid).toBe(false);

    // Amphibian MUST be rejected on Reptiles of the world
    const reptileQ: CuratedQuestion = {
      id: 'animals-reptiles-amphibians',
      category: 'animals',
      text: 'Reptiles of the world',
      poolSize: 'open',
      estimatedAnswerCount: 36,
      verifyRule: {
        requireAny: ['reptile', 'snake', 'lizard', 'turtle', 'crocodile'],
        excludeAny: ['amphibian', 'amphibians', 'salamander', 'frog'],
      },
      answers: [],
    };
    const axolotlRejected = await createWikipediaVerifier({
      fetchImpl: makeTaxonomyFetch([
        {
          index: 1,
          title: 'Axolotl',
          description: 'Species of salamander',
          categories: ['Amphibians described in 1798'],
        },
      ]),
    })({ question: reptileQ, rawInput: 'Axolotl' });
    expect(axolotlRejected.valid).toBe(false);
  });

  it('scores Tier 2.5 rarity dynamically from Wikipedia pageviews & article length', () => {
    const makePv = (daily: number) =>
      Object.fromEntries(Array.from({ length: 14 }, (_, i) => [`2026-11-${String(i + 1).padStart(2, '0')}`, daily]));

    expect(computeWikipediaRarityScore(makePv(5000))).toBeLessThan(0.35); // Common
    const clever = computeWikipediaRarityScore(makePv(1390));
    expect(clever).toBeGreaterThanOrEqual(0.35);
    expect(clever).toBeLessThan(0.65); // Clever
    const obscure = computeWikipediaRarityScore(makePv(383));
    expect(obscure).toBeGreaterThanOrEqual(0.65);
    expect(obscure).toBeLessThan(0.85); // Obscure
    const phantom = computeWikipediaRarityScore(makePv(60));
    expect(phantom).toBeGreaterThanOrEqual(0.85);
    expect(phantom).toBeLessThan(0.9); // Phantom
    expect(computeWikipediaRarityScore(makePv(10))).toBeGreaterThanOrEqual(0.9); // Drawn Once

    // Length fallback and legacy undefined fallback
    expect(computeWikipediaRarityScore(undefined, 110_000)).toBeLessThan(0.35);
    expect(computeWikipediaRarityScore(undefined, 20_000)).toBeGreaterThanOrEqual(0.65);
    expect(computeWikipediaRarityScore(undefined, undefined)).toBe(0.86);
  });

  it('accepts official Wikipedia redirects and blocks sequel installment mismatches', async () => {
    const moviesQ: CuratedQuestion = {
      id: 'movies-action',
      category: 'movies',
      text: 'Name an action or heist movie',
      poolSize: 'open',
      estimatedAnswerCount: 400,
      verifyRule: {
        requireAny: ['film', 'films', 'movie'],
        excludeAny: ['video game', 'soundtrack'],
      },
      answers: [],
    };

    const makePv = (daily: number) => ({ '2026-11-10': daily, '2026-11-11': daily });

    // Official Wikipedia redirect: "Ocean's 12" -> "Ocean's Twelve"
    const oceansVerifier = createWikipediaVerifier({
      fetchImpl: (async () =>
        new Response(
          JSON.stringify({
            query: {
              redirects: [{ from: "Ocean's 12", to: "Ocean's Twelve" }],
              pages: [
                {
                  index: 1,
                  title: "Ocean's Twelve",
                  description: '2004 film by Steven Soderbergh',
                  categories: ['2004 films', 'Heist films'],
                  pageviews: makePv(1390),
                  length: 19799,
                },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )) as unknown as typeof fetch,
    });
    const oceansHit = await oceansVerifier({ question: moviesQ, rawInput: "Ocean's 12" });
    expect(oceansHit.valid).toBe(true);
    expect(oceansHit.canonical).toBe("Ocean's Twelve");
    expect(oceansHit.baseRarityScore).toBeLessThan(0.65);

    // Sequel guard: "Shrek 2" MUST NOT match "Shrek" or "Shrek the Third"
    const shrekVerifier = createWikipediaVerifier({
      fetchImpl: (async () =>
        new Response(
          JSON.stringify({
            query: {
              pages: [
                {
                  index: 1,
                  title: 'Shrek',
                  description: '2001 animated film',
                  categories: ['2001 films', 'Animated films'],
                  pageviews: makePv(4500),
                },
                {
                  index: 2,
                  title: 'Shrek 2',
                  description: '2004 DreamWorks Animation film',
                  categories: ['2004 films', 'Animated films'],
                  pageviews: makePv(1390),
                },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )) as unknown as typeof fetch,
    });
    const shrek2Hit = await shrekVerifier({ question: moviesQ, rawInput: 'Shrek 2' });
    expect(shrek2Hit.valid).toBe(true);
    expect(shrek2Hit.canonical).toBe('Shrek 2');
    expect(shrek2Hit.baseRarityScore).toBeLessThan(0.65);

    // If ONLY "Shrek" comes back when player typed "Shrek 2", reject rather than returning "Shrek"!
    const onlyShrek1 = createWikipediaVerifier({
      fetchImpl: (async () =>
        new Response(
          JSON.stringify({
            query: {
              pages: [
                {
                  index: 1,
                  title: 'Shrek',
                  description: '2001 animated film',
                  categories: ['2001 films'],
                  pageviews: makePv(4500),
                },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )) as unknown as typeof fetch,
    });
    const badMatch = await onlyShrek1({ question: moviesQ, rawInput: 'Shrek 2' });
    expect(badMatch.valid).toBe(false);
  });

  it('retries ambiguous single-word answers with a category disambiguation hint', async () => {
    const moviesQ: CuratedQuestion = {
      id: 'movies-indie',
      category: 'movies',
      text: 'Name any feature film',
      poolSize: 'open',
      estimatedAnswerCount: 500,
      verifyRule: {
        requireAny: ['film', 'films', 'movie'],
        excludeAny: ['video game', 'soundtrack'],
      },
      answers: [],
    };

    let callCount = 0;
    const disambigVerifier = createWikipediaVerifier({
      fetchImpl: (async (url: string | URL | Request) => {
        callCount += 1;
        const u = String(url);
        if (u.includes('gsrsearch=Rubber&')) {
          return new Response(
            JSON.stringify({
              query: {
                pages: [
                  {
                    index: 1,
                    title: 'Natural rubber',
                    description: 'Elastomer material from latex',
                    categories: ['Polymers', 'Elastomers'],
                    pageviews: { '2026-11-10': 1500 },
                  },
                ],
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response(
          JSON.stringify({
            query: {
              pages: [
                {
                  index: 1,
                  title: 'Rubber (2010 film)',
                  description: '2010 French-American comedy-horror film',
                  categories: ['2010 films', 'Independent films'],
                  pageviews: { '2026-11-10': 220 },
                },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }) as unknown as typeof fetch,
    });

    const hit = await disambigVerifier({ question: moviesQ, rawInput: 'Rubber' });
    expect(callCount).toBe(2);
    expect(hit.valid).toBe(true);
    expect(hit.canonical).toBe('Rubber');
    expect(hit.baseRarityScore).toBeGreaterThanOrEqual(0.65);
    expect(hit.baseRarityScore).toBeLessThan(0.85);
  });

  it('supports plural rule matching, parenthetical titles, scientific-title intro aliases, and structured-only excludes', async () => {
    const dinoQ: CuratedQuestion = {
      id: 'animals-v2-dinosaurs',
      category: 'animals',
      text: 'Dinosaur genera',
      poolSize: 'open',
      estimatedAnswerCount: 1000,
      verifyRule: {
        requireAny: ['dinosaur', 'dinosauria', 'theropod', 'sauropod'],
        excludeAny: ['mosasaurus', 'mosasaur', 'marine reptile', 'marine lizard', 'pterosaur', 'plesiosaur'],
      },
      answers: [],
    };
    const insectQ: CuratedQuestion = {
      id: 'animals-insects-arachnids',
      category: 'animals',
      text: 'Insects & spiders',
      poolSize: 'open',
      estimatedAnswerCount: 100000,
      verifyRule: {
        requireAny: ['insect', 'arachnid', 'arthropod', 'spider'],
        excludeAny: ['species of bird', 'species of fish', 'species of mammal', 'fictional'],
      },
      answers: [],
    };
    const flightlessQ: CuratedQuestion = {
      id: 'animals-v2-flightless-birds',
      category: 'animals',
      text: 'Flightless bird species',
      poolSize: 'medium',
      estimatedAnswerCount: 60,
      verifyRule: {
        requireAny: ['flightless bird', 'ratite', 'kiwi', 'ostrich'],
        excludeAny: ['species of mammal', 'species of insect', 'fictional'],
      },
      answers: [],
    };
    const eggQ: CuratedQuestion = {
      id: 'animals-v2-egg-laying-non-birds',
      category: 'animals',
      text: 'Egg-laying animals (excluding birds)',
      poolSize: 'open',
      estimatedAnswerCount: 10000,
      verifyRule: {
        requireAny: ['oviparous', 'egg-laying', 'lays eggs', 'monotreme'],
        excludeAny: ['bird', 'avian', 'poultry', 'fictional'],
      },
      answers: [],
    };

    const makeMock = (pages: Array<Record<string, unknown>>) =>
      (async () =>
        new Response(JSON.stringify({ query: { pages } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })) as unknown as typeof fetch;

    // 1. Mosasaurus rejected cleanly despite Cretaceous context
    const mosaRes = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Mosasaurus',
          description: 'Extinct genus of marine lizard from the Late Cretaceous',
          categories: ['Mosasaurs of Africa', 'Fossil taxa described in 1822'],
          extract: 'Mosasaurus is an extinct genus of large carnivorous aquatic lizards.',
        },
      ]),
    })({ question: dinoQ, rawInput: 'Mosasaurus' });
    expect(mosaRes.valid).toBe(false);

    // 2. Scientific title + space-collapsed common name in opening extract ("Whip spider" -> "whipspiders" on Amblypygi)
    const whipRes = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Amblypygi',
          description: 'Order of arachnids',
          categories: ['Amblypygi', 'Arachnid orders'],
          extract: 'Amblypygi is an ancient order of arachnids also known as whipspiders and tailless whipscorpions.',
        },
      ]),
    })({ question: insectQ, rawInput: 'Whip spider' });
    expect(whipRes.valid).toBe(true);
    expect(whipRes.canonical).toBe('Amblypygi');

    // 5. Rejects disambiguation pages, non-animal homonyms (Pelican Books / Giraffe radar), and 1-word-to-compound jumps (Kangaroo -> Kangaroo rat)
    const naQ: CuratedQuestion = {
      id: 'animals-v2-north-american-wildlife',
      category: 'animals',
      text: 'Wild animals native to North America',
      poolSize: 'open',
      estimatedAnswerCount: 1200,
      verifyRule: {
        requireAny: ['north america', 'united states', 'canada'],
        excludeAny: ['africa', 'australia', 'fictional'],
      },
      answers: [],
    };
    const kangRatBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Kangaroo rat',
          description: 'Genus of rodent',
          categories: ['Rodents of North America'],
          extract: 'Kangaroo rats are small rodents native to western North America.',
        },
      ]),
    })({ question: naQ, rawInput: 'Kangaroo' });
    expect(kangRatBlocked.valid).toBe(false);

    const radarBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Giraffe radar',
          description: 'Family of radar systems',
          categories: ['Naval radars of the United States'],
          extract: 'The Giraffe is a family of land and naval early warning radar systems.',
        },
      ]),
    })({ question: naQ, rawInput: 'Giraffe' });
    expect(radarBlocked.valid).toBe(false);

    const disambigBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Kiwi',
          description: 'Topics referred to by the same term',
          categories: ['Disambiguation pages'],
          extract: 'Kiwi most commonly refers to birds or fruit from New Zealand.',
        },
        {
          index: 2,
          title: 'Kiwi (nickname)',
          description: 'Demonym for New Zealanders',
          categories: ['Australian slang', 'Culture of New Zealand'],
          extract: 'Kiwi is a nickname derived from the flightless bird.',
        },
      ]),
    })({ question: flightlessQ, rawInput: 'Kiwi' });
    expect(disambigBlocked.valid).toBe(false);

    // 3. Parenthetical title match + plural category ("Kiwi bird" -> "Kiwi (bird)", "Flightless birds")
    const kiwiRes = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Kiwi (bird)',
          description: 'Order of birds',
          categories: ['Flightless birds', 'Ratites'],
          extract: 'Kiwi are flightless birds endemic to New Zealand.',
        },
      ]),
    })({ question: flightlessQ, rawInput: 'Kiwi bird' });
    expect(kiwiRes.valid).toBe(true);
    expect(kiwiRes.canonical).toBe('Kiwi');

    // 4. Intro extract matches requireAny ("egg-laying"), while prose mention of "bird" does NOT trigger excludeAny
    const platypusRes = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Platypus',
          description: 'Species of mammal',
          categories: ['Monotremes', 'Mammals of Australia'],
          extract: 'The platypus is a semiaquatic, egg-laying mammal endemic to eastern Australia with a duck-like bill reminiscent of a bird.',
        },
      ]),
    })({ question: eggQ, rawInput: 'Platypus' });
    expect(platypusRes.valid).toBe(true);
    expect(platypusRes.canonical).toBe('Platypus');
  });

  it('enforces two-axis requireAlsoAny so topic+origin both match and triggers disambiguated Nigeria retry', async () => {
    const songQ: CuratedQuestion = {
      id: 'nigeria-v2-afrobeats-hit-songs',
      category: 'nigeria',
      text: 'Name a hit Afrobeats song by a Nigerian artist',
      poolSize: 'open',
      estimatedAnswerCount: 300,
      verifyRule: {
        requireAny: ['song', 'single', 'afrobeats', 'track'],
        requireAlsoAny: ['nigeria', 'nigerian', 'afrobeats'],
        excludeAny: ['country', 'state', 'footballer', 'politician'],
      },
      answers: [],
    };
    const soupQ: CuratedQuestion = {
      id: 'nigeria-v2-soups-stews',
      category: 'nigeria',
      text: 'Name a traditional Nigerian soup or stew',
      poolSize: 'medium',
      estimatedAnswerCount: 60,
      verifyRule: {
        requireAny: ['soup', 'stew', 'cuisine', 'dish', 'sauce'],
        requireAlsoAny: ['nigeria', 'nigerian', 'yoruba', 'igbo', 'hausa', 'west african'],
        excludeAny: ['actor', 'footballer', 'politician', 'album', 'film'],
      },
      answers: [],
    };
    const newspaperQ: CuratedQuestion = {
      id: 'nigeria-v2-newspapers-media',
      category: 'nigeria',
      text: 'Name a Nigerian newspaper, TV station, or media house',
      poolSize: 'medium',
      estimatedAnswerCount: 70,
      verifyRule: {
        requireAny: ['newspaper', 'television', 'broadcasting', 'media', 'radio'],
        requireAlsoAny: ['nigeria', 'nigerian', 'lagos', 'abuja'],
        excludeAny: ['footballer', 'bank', 'soup'],
      },
      answers: [],
    };

    const makeMock = (pages: Array<Record<string, unknown>>) =>
      (async () =>
        new Response(JSON.stringify({ query: { pages } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })) as unknown as typeof fetch;

    // 1. Accepts Nigerian hit song matching both requireAny (song) + requireAlsoAny (Nigerian)
    const essenceRes = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Essence (Wizkid song)',
          description: '2020 single by Wizkid featuring Tems',
          categories: ['2020 singles', 'Wizkid songs', 'Nigerian Afrobeats songs'],
          extract: 'Essence is a song by Nigerian singer Wizkid featuring Tems.',
        },
      ]),
    })({ question: songQ, rawInput: 'Essence' });
    expect(essenceRes.valid).toBe(true);
    expect(essenceRes.canonical).toBe('Essence');

    // 2. Rejects foreign song ("Anti-Hero") even though it matches requireAny ("song")
    const foreignSongBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Anti-Hero (song)',
          description: '2022 single by Taylor Swift',
          categories: ['2022 singles', 'Taylor Swift songs', 'American synth-pop songs'],
          extract: 'Anti-Hero is a song by American singer-songwriter Taylor Swift.',
        },
      ]),
    })({ question: songQ, rawInput: 'Anti-Hero' });
    expect(foreignSongBlocked.valid).toBe(false);

    // 3. Rejects off-topic Nigerian figure ("Aliko Dangote") on soups even though he matches requireAlsoAny ("Nigerian")
    const offTopicNigerianBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Aliko Dangote',
          description: 'Nigerian businessman and industrialist',
          categories: ['Nigerian billionaires', 'People from Kano'],
          extract: 'Aliko Dangote is a Nigerian businessman and industrialist.',
        },
      ]),
    })({ question: soupQ, rawInput: 'Aliko Dangote' });
    expect(offTopicNigerianBlocked.valid).toBe(false);

    // 4. Triggers Pass 2 disambiguated retry ("<query> Nigeria") when Pass 1 only finds non-Nigerian homonym missing requireAlsoAny
    const twoPassFetch = (async (input: string | URL | Request) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('Nigeria')) {
        return new Response(
          JSON.stringify({
            query: {
              pages: [
                {
                  index: 1,
                  title: 'The Guardian (Nigeria)',
                  description: 'Independent daily newspaper in Lagos, Nigeria',
                  categories: ['Newspapers published in Nigeria', 'Mass media in Lagos'],
                  extract: 'The Guardian is an independent daily newspaper published in Lagos, Nigeria.',
                },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(
        JSON.stringify({
          query: {
            pages: [
              {
                index: 1,
                title: 'The Guardian',
                description: 'British daily newspaper',
                categories: ['Daily newspapers published in the United Kingdom'],
                extract: 'The Guardian is a British daily newspaper founded in 1821.',
              },
            ],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as unknown as typeof fetch;

    const guardianRes = await createWikipediaVerifier({
      fetchImpl: twoPassFetch,
    })({ question: newspaperQ, rawInput: 'The Guardian' });
    expect(guardianRes.valid).toBe(true);
    expect(guardianRes.canonical).toBe('The Guardian');

    // 5. Optional leading "The " allows "Punch" -> "The Punch" and sports suffix allows "Enyimba" -> "Enyimba F.C."
    const punchRes = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'The Punch',
          description: 'Nigerian daily newspaper',
          categories: ['Newspapers published in Nigeria'],
          extract: 'The Punch is a Nigerian daily newspaper.',
        },
      ]),
    })({ question: newspaperQ, rawInput: 'Punch' });
    expect(punchRes.valid).toBe(true);
    expect(punchRes.canonical).toBe('The Punch');

    const clubQ: CuratedQuestion = {
      id: 'nigeria-v2-npfl-clubs',
      category: 'nigeria',
      text: 'Name a Nigerian football club (NPFL or historic club)',
      poolSize: 'medium',
      estimatedAnswerCount: 60,
      verifyRule: {
        requireAny: ['football club', 'npfl', 'soccer', 'premier football league'],
        requireAlsoAny: ['nigeria', 'nigerian'],
        excludeAny: ['english', 'spanish', 'soup', 'bank'],
      },
      answers: [],
    };
    const enyimbaRes = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Enyimba F.C.',
          description: 'Association football club in Nigeria',
          categories: ['Nigeria Premier Football League clubs', 'Nigerian football clubs'],
          extract: 'Enyimba International F.C. is a Nigerian football club.',
        },
      ]),
    })({ question: clubQ, rawInput: 'Enyimba' });
    expect(enyimbaRes.valid).toBe(true);
    expect(enyimbaRes.canonical).toBe('Enyimba F.C.');

    // 6. Single-word introAliasHit guard blocks "Accra" matching "High Commission of Nigeria, Accra"
    const cityQ: CuratedQuestion = {
      id: 'nigeria-cities-towns-landmarks',
      category: 'nigeria',
      text: 'Nigerian cities & landmarks',
      poolSize: 'open',
      estimatedAnswerCount: 350,
      verifyRule: {
        requireAny: ['city', 'town', 'landmark', 'rock', 'waterfall', 'diplomatic mission'],
        requireAlsoAny: ['nigeria', 'nigerian'],
        excludeAny: ['actor', 'singer', 'footballer', 'film'],
      },
      answers: [],
    };
    const accraBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'High Commission of Nigeria, Accra',
          description: 'Diplomatic mission of Nigeria in Ghana',
          categories: ['Diplomatic missions of Nigeria'],
          extract: 'The High Commission of Nigeria in Accra is the diplomatic mission of Nigeria to Ghana.',
        },
      ]),
    })({ question: cityQ, rawInput: 'Accra' });
    expect(accraBlocked.valid).toBe(false);
  });

  it('blocks author/eponym attribution mentions and CamelCase compound splits while keeping genuine intro aliases', async () => {
    const makeMock = (pages: Array<Record<string, unknown>>) =>
      (async () =>
        new Response(JSON.stringify({ query: { pages } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })) as unknown as typeof fetch;

    const dpQ: CuratedQuestion = {
      id: 'sw-v2-design-patterns',
      category: 'computer_software',
      text: 'Software design patterns',
      poolSize: 'medium',
      estimatedAnswerCount: 35,
      verifyRule: {
        requireAny: ['design pattern', 'software design'],
        excludeAny: ['living people', 'births'],
      },
      answers: [],
    };
    const gammaBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Design Patterns',
          description: 'Software engineering book',
          categories: ['Software engineering books'],
          extract:
            'Design Patterns: Elements of Reusable Object-Oriented Software (1994) is a software engineering book describing software design patterns. The book was written by Erich Gamma, Richard Helm, Ralph Johnson, and John Vlissides.',
        },
      ]),
    })({ question: dpQ, rawInput: 'Erich Gamma' });
    expect(gammaBlocked.valid).toBe(false);

    const cryptoQ: CuratedQuestion = {
      id: 'sw-v2-cryptography-algorithms',
      category: 'computer_software',
      text: 'Cryptography algorithms & protocols',
      poolSize: 'medium',
      estimatedAnswerCount: 45,
      verifyRule: {
        requireAny: ['cryptography', 'cryptographic', 'key exchange'],
        excludeAny: ['living people', 'births'],
      },
      answers: [],
    };
    const diffieBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Diffie–Hellman key exchange',
          description: 'Cryptographic key-exchange method',
          categories: ['Key-agreement protocols'],
          extract:
            'Diffie–Hellman (DH) key exchange is a mathematical method of securely generating a symmetric cryptographic key over a public channel. It is named after Whitfield Diffie and Martin Hellman.',
        },
      ]),
    })({ question: cryptoQ, rawInput: 'Whitfield Diffie' });
    expect(diffieBlocked.valid).toBe(false);

    const osQ: CuratedQuestion = {
      id: 'sw-operating-systems-distros',
      category: 'computer_software',
      text: 'Operating systems & Linux distros',
      poolSize: 'open',
      estimatedAnswerCount: 160,
      verifyRule: {
        requireAny: ['operating system', 'operating system kernel'],
        excludeAny: ['living people', 'births'],
      },
      answers: [],
    };
    const chromeBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'ChromeOS',
          description: 'Operating system developed by Google',
          categories: ['ChromeOS', 'Linux-based operating systems'],
          extract:
            'ChromeOS (sometimes styled as chromeOS and formerly styled as Chrome OS) is a proprietary operating system designed and developed by Google.',
        },
      ]),
    })({ question: osQ, rawInput: 'Chrome' });
    expect(chromeBlocked.valid).toBe(false);

    const linusBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Linux kernel version history',
          description: 'History of Linux kernel releases',
          categories: ['Linux kernel'],
          extract:
            'The Linux kernel is an open-source Unix-like operating system kernel. It was created by Linus Torvalds in 1991.',
        },
      ]),
    })({ question: osQ, rawInput: 'Linus Torvalds' });
    expect(linusBlocked.valid).toBe(false);

    const searchQ: CuratedQuestion = {
      id: 'sw-v2-search-engines-indexing',
      category: 'computer_software',
      text: 'Search engines & full-text indexing software',
      poolSize: 'medium',
      estimatedAnswerCount: 40,
      verifyRule: {
        requireAny: ['search engine'],
        excludeAny: ['web browser'],
      },
      answers: [],
    };
    const bingAllowed = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Microsoft Bing',
          description: 'Web search engine developed by Microsoft',
          categories: ['Internet search engines'],
          extract:
            'Microsoft Bing (also known simply as Bing) is a search engine owned and operated by Microsoft.',
        },
      ]),
    })({ question: searchQ, rawInput: 'Bing' });
    expect(bingAllowed.valid).toBe(true);

    const netQ: CuratedQuestion = {
      id: 'sw-network-protocols',
      category: 'computer_software',
      text: 'Networking & internet protocols',
      poolSize: 'open',
      estimatedAnswerCount: 140,
      verifyRule: {
        requireAny: ['routing protocol', 'network protocol'],
        excludeAny: ['film', 'song'],
      },
      answers: [],
    };
    const ospfAllowed = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Open Shortest Path First',
          description: 'Routing protocol for IP networks',
          categories: ['Routing protocols'],
          extract:
            'Open Shortest Path First (OSPF) is a routing protocol for Internet Protocol (IP) networks.',
        },
      ]),
    })({ question: netQ, rawInput: 'OSPF' });
    expect(ospfAllowed.valid).toBe(true);
    expect(ospfAllowed.canonical).toBe('Open Shortest Path First');
  });

  it('guards nested lead-clause titles while supporting honorific titles, numeral-of-realm monarchs, epithet aliases, and disambigHint', async () => {
    const makeMock = (pages: Array<Record<string, unknown>>) =>
      (async () =>
        new Response(JSON.stringify({ query: { pages } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })) as unknown as typeof fetch;

    const empireQ: CuratedQuestion = {
      id: 'history-ancient-empires',
      category: 'history',
      text: 'Ancient & medieval empires',
      poolSize: 'open',
      estimatedAnswerCount: 120,
      verifyRule: {
        requireAny: ['empire', 'kingdom'],
        excludeAny: ['living people'],
      },
      answers: [],
    };
    const usBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'History of the United States',
          description: '',
          categories: ['History of the United States'],
          extract: 'The history of the United States spans colonization under the British Empire.',
        },
      ]),
    })({ question: empireQ, rawInput: 'United States' });
    expect(usBlocked.valid).toBe(false);

    const currencyQ: CuratedQuestion = {
      id: 'history-v2-historic-currencies',
      category: 'history',
      text: 'Historic currencies and obsolete coins',
      poolSize: 'medium',
      estimatedAnswerCount: 80,
      verifyRule: {
        requireAny: ['silver coin', 'former currency'],
        excludeAny: ['cryptocurrency'],
      },
      answers: [],
    };
    const usdCoinsBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Coins of the United States dollar',
          description: '',
          categories: ['Coins of the United States dollar'],
          extract: 'Coins of the United States dollar were minted in silver coin and gold denominations.',
        },
      ]),
    })({ question: currencyQ, rawInput: 'United States dollar' });
    expect(usdCoinsBlocked.valid).toBe(false);

    const monarchQ: CuratedQuestion = {
      id: 'history-v2-british-monarchs',
      category: 'history',
      text: 'English and British monarchs',
      poolSize: 'medium',
      estimatedAnswerCount: 62,
      verifyRule: {
        requireAny: ['king of england', 'queen of england', 'queens regnant', 'monarch of the united kingdom', 'monarchs of the united kingdom'],
        excludeAny: ['fictional'],
      },
      answers: [],
    };
    const henryOk = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Henry VIII',
          description: 'King of England from 1509 to 1547',
          categories: ['16th-century English monarchs'],
          extract: 'Henry VIII was King of England from 22 April 1509 until his death in 1547.',
        },
      ]),
    })({ question: monarchQ, rawInput: 'King Henry VIII' });
    expect(henryOk.valid).toBe(true);
    expect(henryOk.canonical).toBe('Henry VIII');

    const eliz1Ok = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Elizabeth I',
          description: 'Queen of England and Ireland from 1558 to 1603',
          categories: ['16th-century queens regnant'],
          extract: 'Elizabeth I was Queen of England and Ireland from 1558 until 1603.',
        },
      ]),
    })({ question: monarchQ, rawInput: 'Queen Elizabeth I' });
    expect(eliz1Ok.valid).toBe(true);
    expect(eliz1Ok.canonical).toBe('Elizabeth I');

    const eliz2Ok = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Elizabeth II',
          description: 'Queen of the United Kingdom from 1952 to 2022',
          categories: ['Monarchs of the United Kingdom'],
          extract: 'Elizabeth II was Queen of the United Kingdom and other Commonwealth realms.',
        },
      ]),
    })({ question: monarchQ, rawInput: 'Queen Elizabeth II' });
    expect(eliz2Ok.valid).toBe(true);
    expect(eliz2Ok.canonical).toBe('Elizabeth II');

    const henryWrongNumeral = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Henry VII',
          description: 'King of England from 1485 to 1509',
          categories: ['15th-century English monarchs'],
          extract: 'Henry VII was King of England.',
        },
      ]),
    })({ question: monarchQ, rawInput: 'King Henry VIII' });
    expect(henryWrongNumeral.valid).toBe(false);

    const jubileeMedalBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Queen Elizabeth II Golden Jubilee Medal',
          description: 'Award',
          categories: ['Civil awards', 'Monarchs of the United Kingdom'],
          extract: 'The Queen Elizabeth II Golden Jubilee Medal was a medal honoring the Queen of England.',
        },
      ]),
    })({ question: monarchQ, rawInput: 'Queen Elizabeth II' });
    expect(jubileeMedalBlocked.valid).toBe(false);

    const queensQ: CuratedQuestion = {
      id: 'history-v2-women-rulers-queens',
      category: 'history',
      text: 'Historic women rulers, queens, and empresses',
      poolSize: 'open',
      estimatedAnswerCount: 120,
      verifyRule: {
        requireAny: ['queen regnant', 'queens regnant', 'monarch of'],
        requireAlsoAny: ['queen', 'monarch'],
        excludeAny: ['fictional'],
      },
      answers: [],
    };
    const maryOk = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Mary II',
          description: 'Queen of England, Scotland, and Ireland from 1689 to 1694',
          categories: ['17th-century queens regnant'],
          extract: 'Mary II was Queen of England, Scotland, and Ireland with her husband.',
        },
      ]),
    })({ question: queensQ, rawInput: 'Mary II of England' });
    expect(maryOk.valid).toBe(true);
    expect(maryOk.canonical).toBe('Mary II');

    const maryFranceBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Mary II',
          description: 'Queen of England, Scotland, and Ireland from 1689 to 1694',
          categories: ['17th-century queens regnant'],
          extract: 'Mary II was Queen of England, Scotland, and Ireland with her husband.',
        },
      ]),
    })({ question: queensQ, rawInput: 'Mary II of France' });
    expect(maryFranceBlocked.valid).toBe(false);

    const ottomanQ: CuratedQuestion = {
      id: 'history-v2-ottoman-sultans-landmarks',
      category: 'history',
      text: 'Ottoman Empire sultans and landmarks',
      poolSize: 'medium',
      estimatedAnswerCount: 65,
      verifyRule: {
        requireAny: ['ottoman', 'ottoman empire'],
        excludeAny: ['fictional'],
      },
      answers: [],
    };
    const mehmedOk = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Mehmed II',
          description: 'Sultan of the Ottoman Empire (r. 1444–1446, 1451–1481)',
          categories: ['15th-century sultans of the Ottoman Empire'],
          extract: 'Mehmed II (30 March 1432 – 3 May 1481), commonly known as Mehmed the Conqueror, was the sultan of the Ottoman Empire.',
        },
      ]),
    })({ question: ottomanQ, rawInput: 'Mehmed the Conqueror' });
    expect(mehmedOk.valid).toBe(true);
    expect(mehmedOk.canonical).toBe('Mehmed II');

    const mehmedIIIBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Mehmed III',
          description: 'Sultan of the Ottoman Empire',
          categories: ['16th-century sultans of the Ottoman Empire'],
          extract: 'Mehmed III was Sultan of the Ottoman Empire from 1595 until his death.',
        },
      ]),
    })({ question: ottomanQ, rawInput: 'Mehmed the Conqueror' });
    expect(mehmedIIIBlocked.valid).toBe(false);

    const moviesNoEpithetQ: CuratedQuestion = {
      id: 'movies-action-2',
      category: 'movies',
      text: 'Animated films',
      poolSize: 'open',
      estimatedAnswerCount: 100,
      verifyRule: { requireAny: ['animated film'], excludeAny: ['video game'] },
      answers: [],
    };
    const shrek2Blocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Shrek 2',
          description: '2004 animated film',
          categories: ['2004 animated films'],
          extract: 'Shrek 2 is a 2004 American animated comedy film.',
        },
      ]),
    })({ question: moviesNoEpithetQ, rawInput: 'Shrek' });
    expect(shrek2Blocked.valid).toBe(false);

    const seenQueries: string[] = [];
    const speechQ: CuratedQuestion = {
      id: 'history-v2-famous-speeches',
      category: 'history',
      text: 'Famous speeches in world history',
      poolSize: 'open',
      estimatedAnswerCount: 90,
      verifyRule: {
        requireAny: ['public speech', 'famous speech', 'speeches by'],
        excludeAny: ['song', 'single'],
        disambigHint: 'speech',
      },
      answers: [],
    };
    const speechRetryVerifier = createWikipediaVerifier({
      fetchImpl: (async (url: string) => {
        const parsed = new URL(url);
        const q = parsed.searchParams.get('gsrsearch') ?? '';
        seenQueries.push(q);
        const pages = q.includes('speech')
          ? [
              {
                index: 1,
                title: 'I Have a Dream',
                description: '1963 speech by Martin Luther King Jr.',
                categories: ['1963 speeches', 'Speeches by Martin Luther King Jr.'],
                extract: '"I Have a Dream" is a public speech that was delivered by Martin Luther King Jr.',
              },
            ]
          : [
              {
                index: 1,
                title: 'I Have a Dream (disambiguation)',
                description: 'Topics referred to by the same term',
                categories: ['Disambiguation pages'],
                extract: '"I Have a Dream" may refer to:',
              },
            ];
        return new Response(JSON.stringify({ query: { pages } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }) as unknown as typeof fetch,
    });
    const speechHit = await speechRetryVerifier({ question: speechQ, rawInput: 'I Have a Dream' });
    expect(speechHit.valid).toBe(true);
    expect(speechHit.canonical).toBe('I Have a Dream');
    expect(seenQueries).toEqual(['I Have a Dream', 'I Have a Dream speech']);

    const africanQ: CuratedQuestion = {
      id: 'history-african-history',
      category: 'history',
      text: 'Historic African empires & kingdoms',
      poolSize: 'open',
      estimatedAnswerCount: 85,
      verifyRule: {
        requireAny: ['kingdom', 'empire', 'former monarchies'],
        requireAlsoAny: ['africa', 'nubia', 'nubian', 'sudan'],
        excludeAny: ['fictional'],
      },
      answers: [],
    };
    const makuriaOk = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Makuria',
          description: 'Medieval kingdom in Lower Nubia',
          categories: ['Countries in medieval Africa', 'Former monarchies of Africa'],
          extract: 'Makuria was a medieval Nubian kingdom in what is today northern Sudan and southern Egypt.',
        },
      ]),
    })({ question: africanQ, rawInput: 'Kingdom of Makuria' });
    expect(makuriaOk.valid).toBe(true);
    expect(makuriaOk.canonical).toBe('Makuria');

    const davidMakuriaBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'David of Makuria',
          description: 'Monarch of Makuria',
          categories: ['Monarchs of Makuria', 'Former monarchies of Africa'],
          extract: 'David of Makuria was a king of the Nubian kingdom of Makuria.',
        },
      ]),
    })({ question: africanQ, rawInput: 'Kingdom of Makuria' });
    expect(davidMakuriaBlocked.valid).toBe(false);
  });

  it('guards cross-word multi-word fuzzy matches, dropped personal surnames, and supports monument suffix equivalence', async () => {
    const makeMock = (pages: Array<Record<string, unknown>>) =>
      (async () =>
        new Response(JSON.stringify({ query: { pages } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })) as unknown as typeof fetch;

    const threeKingdomsQ: CuratedQuestion = {
      id: 'korea-v2-three-kingdoms',
      category: 'korea',
      text: 'Ancient Korean kingdoms, dynasties & states',
      poolSize: 'medium',
      estimatedAnswerCount: 30,
      verifyRule: {
        requireAny: ['kingdom', 'dynasty', 'empire', 'state', 'confederacy'],
        requireAlsoAny: ['korea', 'korean', 'manchuria', 'goguryeo', 'silla', 'baekje', 'joseon'],
        excludeAny: ['film', 'television series', 'video game', 'roman', 'british'],
      },
      answers: [],
    };
    const romanEmpireBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Korean Empire',
          description: 'Korean empire (1897–1910)',
          categories: ['Korean Empire', 'Former empires in Asia'],
          extract: 'The Korean Empire was a Korean imperial state proclaimed in 1897.',
        },
      ]),
    })({ question: threeKingdomsQ, rawInput: 'Roman Empire' });
    expect(romanEmpireBlocked.valid).toBe(false);

    const kpopQ: CuratedQuestion = {
      id: 'korea-kpop-groups-soloists',
      category: 'korea',
      text: 'K-Pop groups & soloists',
      poolSize: 'open',
      estimatedAnswerCount: 120,
      verifyRule: {
        requireAny: ['k-pop', 'boy band', 'girl group', 'musical group', 'vocal group', 'singer', 'rapper', 'singer-songwriter', 'musician'],
        requireAlsoAny: ['south korean', 'k-pop', 'korea'],
        excludeAny: ['film', 'city', 'food', 'palace', 'company', 'chaebol', 'akb48', 'british'],
        disambigHint: 'K-pop',
      },
      answers: [],
    };
    const leeByungHunBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Lee Byung-hun',
          description: 'South Korean actor (born 1970)',
          categories: ['South Korean male actors'],
          extract: 'Lee Byung-hun (born July 12, 1970) is a South Korean actor.',
        },
        {
          index: 3,
          title: 'Byung Hun (entertainer)',
          description: 'South Korean actor',
          categories: ['South Korean male singers', 'K-pop singers'],
          extract: 'Lee Byung-hun (born 1993), known mononymously as Byung Hun, is a South Korean actor and singer.',
        },
      ]),
    })({ question: kpopQ, rawInput: 'Lee Byung-hun' });
    expect(leeByungHunBlocked.valid).toBe(false);

    const unescoQ: CuratedQuestion = {
      id: 'korea-v2-unesco-sites',
      category: 'korea',
      text: 'UNESCO World Heritage sites in South Korea',
      poolSize: 'medium',
      estimatedAnswerCount: 30,
      verifyRule: {
        requireAny: ['unesco', 'world heritage'],
        requireAlsoAny: ['south korea', 'korea', 'joseon', 'baekje', 'silla', 'gyeongju'],
        excludeAny: ['film', 'song', 'television series', 'video game', 'japan', 'india', 'cambodia'],
        disambigHint: 'World Heritage South Korea',
      },
      answers: [],
    };
    const bulguksaOk = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Bulguksa',
          description: 'Buddhist temple in Gyeongju, South Korea',
          categories: ['Buddhist temples in South Korea', 'World Heritage Sites in South Korea'],
          extract: 'Bulguksa is a head temple of the Jogye Order of Korean Buddhism in Gyeongju.',
        },
      ]),
    })({ question: unescoQ, rawInput: 'Bulguksa Temple' });
    expect(bulguksaOk.valid).toBe(true);
    expect(bulguksaOk.canonical).toBe('Bulguksa');

    const seoulPalaceBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Seoul',
          description: 'Capital city of South Korea',
          categories: ['Capitals in Asia', 'World Heritage Sites in South Korea'],
          extract: 'Seoul is the capital city of South Korea.',
        },
      ]),
    })({ question: unescoQ, rawInput: 'Seoul Palace' });
    expect(seoulPalaceBlocked.valid).toBe(false);

    const marineQ: CuratedQuestion = {
      id: 'animals-marine',
      category: 'animals',
      text: 'Marine life & ocean creatures',
      poolSize: 'open',
      estimatedAnswerCount: 150,
      verifyRule: {
        requireAny: ['species', 'snake', 'marine'],
      },
      answers: [],
    };
    const seaKraitSpace = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Banded sea krait',
          description: 'Species of venomous sea snake',
          categories: ['Elapidae', 'Marine reptiles'],
          extract: 'Laticauda colubrina is a species of venomous sea snake.',
        },
      ]),
    })({ question: marineQ, rawInput: 'banded seacrait' });
    expect(seaKraitSpace.valid).toBe(true);

    const seaKraitPartial = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Banded sea krait',
          description: 'Species of venomous sea snake',
          categories: ['Elapidae', 'Marine reptiles'],
          extract: 'Laticauda colubrina is a species of venomous sea snake.',
        },
      ]),
    })({ question: marineQ, rawInput: 'sea krait' });
    expect(seaKraitPartial.valid).toBe(true);
  });

  it('enforces endsWithLetter before fetching Wikipedia and on candidate canonical titles', async () => {
    const endingAQ: CuratedQuestion = {
      id: 'countries-ending-a',
      category: 'countries',
      text: 'Countries ending with the letter A',
      poolSize: 'open',
      estimatedAnswerCount: 75,
      verifyRule: {
        requireAny: [
          'sovereign state',
          'country in',
          'partially recognised',
          'partially recognized',
          'unrecognized state',
          'de facto state',
          'island country',
          'landlocked country',
        ],
        excludeAny: [
          'u.s. state',
          'province',
          'city',
          'river',
          'mountain',
          'lake',
          'region',
          'fictional',
          'film',
          'song',
          'band',
          'genus',
          'species',
          'continent',
        ],
        endsWithLetter: 'a',
        disambigHint: 'country',
      },
      answers: [],
    };

    const abkhaziaFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          query: {
            pages: [
              {
                index: 1,
                title: 'Abkhazia',
                description: 'Partially recognised state in the South Caucasus',
                categories: ['Partially recognised states', 'States and territories established in 1992'],
                extract: 'Abkhazia is a disputed territory and partially recognised state on the eastern coast of the Black Sea.',
              },
            ],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const abkhaziaHit = await createWikipediaVerifier({
      fetchImpl: abkhaziaFetch as unknown as typeof fetch,
    })({ question: endingAQ, rawInput: 'Abkhazia' });
    expect(abkhaziaHit.valid).toBe(true);
    expect(abkhaziaHit.canonical).toBe('Abkhazia');

    const franceFetch = vi.fn(async () =>
      new Response(JSON.stringify({ query: { pages: [] } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    const franceRejected = await createWikipediaVerifier({
      fetchImpl: franceFetch as unknown as typeof fetch,
    })({ question: endingAQ, rawInput: 'France' });
    expect(franceRejected).toEqual({ valid: false });
    expect(franceFetch).not.toHaveBeenCalled();

    const californiaFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          query: {
            pages: [
              {
                index: 1,
                title: 'California',
                description: 'U.S. state',
                categories: ['U.S. states', 'States of the United States'],
                extract: 'California is a state in the Western United States.',
              },
            ],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const californiaRejected = await createWikipediaVerifier({
      fetchImpl: californiaFetch as unknown as typeof fetch,
    })({ question: endingAQ, rawInput: 'California' });
    expect(californiaRejected).toEqual({ valid: false });

    const czechiaFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          query: {
            redirects: [{ from: 'Czechia', to: 'Czech Republic' }],
            pages: [
              {
                index: 1,
                title: 'Czech Republic',
                description: 'Country in Central Europe',
                categories: ['Countries in Europe', 'Member states of the European Union'],
                extract: 'The Czech Republic, also known as Czechia, is a landlocked country in Central Europe.',
              },
            ],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const czechiaHit = await createWikipediaVerifier({
      fetchImpl: czechiaFetch as unknown as typeof fetch,
    })({ question: endingAQ, rawInput: 'Czechia' });
    expect(czechiaHit.valid).toBe(true);
    expect(czechiaHit.canonical).toBe('Czech Republic');
  });

  it('recognizes chess and martial arts sports domain keywords and blocks non-UFC/non-trophy hits', async () => {
    const makeMock = (pages: Array<Record<string, unknown>>) =>
      (async () =>
        new Response(JSON.stringify({ query: { pages } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })) as unknown as typeof fetch;

    const chessNoRuleQ: CuratedQuestion = {
      id: 'sports-open-fallback',
      category: 'sports',
      text: 'Notable strategic competitive disciplines',
      poolSize: 'open',
      estimatedAnswerCount: 150,
      answers: [],
    };
    const sicilianFallback = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Sicilian Defence',
          description: 'Chess opening',
          categories: ['16th century in chess', 'Chess openings'],
          extract: 'The Sicilian Defence is a chess opening that begins with the moves 1. e4 c5.',
        },
      ]),
    })({ question: chessNoRuleQ, rawInput: 'Sicilian Defence' });
    expect(sicilianFallback.valid).toBe(true);

    const chessQ: CuratedQuestion = {
      id: 'sports-v2-chess-openings-tactics',
      category: 'sports',
      text: 'Name a chess opening, defense, or tactic.',
      poolSize: 'open',
      estimatedAnswerCount: 150,
      verifyRule: {
        requireAny: ['chess openings', 'chess tactics', 'chess opening', 'chess tactic', 'chess strategy', 'chess terminology', 'checkmate', 'chess rules'],
        excludeAny: ['living people', 'births', 'chess players', 'checkers', 'poker', 'fictional'],
        disambigHint: 'chess',
      },
      answers: [],
    };
    const sicilianRes = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Sicilian Defence',
          description: 'Chess opening',
          categories: ['16th century in chess', 'Chess openings'],
          extract: 'The Sicilian Defence is a chess opening that begins with the moves 1. e4 c5.',
        },
      ]),
    })({ question: chessQ, rawInput: 'Sicilian Defence' });
    expect(sicilianRes.valid).toBe(true);
    expect(sicilianRes.canonical).toBe('Sicilian Defence');

    const martialQ: CuratedQuestion = {
      id: 'sports-martial-arts',
      category: 'sports',
      text: 'Martial arts & combat sports',
      poolSize: 'open',
      estimatedAnswerCount: 100,
      verifyRule: {
        requireAny: ['martial art', 'martial arts', 'combat sport', 'combat sports', 'mixed martial arts styles', 'grappling', 'self-defense'],
        excludeAny: ['living people', 'births', 'film', 'video game', 'album', 'band', 'fictional'],
        disambigHint: 'martial art',
      },
      answers: [],
    };
    const kravRes = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Krav Maga',
          description: 'Israeli self-defense system',
          categories: ['Hybrid martial arts', 'Israeli martial arts'],
          extract: 'Krav Maga is a self-defense system developed for the Israel Defense Forces.',
        },
      ]),
    })({ question: martialQ, rawInput: 'Krav Maga' });
    expect(kravRes.valid).toBe(true);
    expect(kravRes.canonical).toBe('Krav Maga');

    const ufcQ: CuratedQuestion = {
      id: 'sports-v2-ufc-champions',
      category: 'sports',
      text: 'Name a UFC champion (past or present).',
      poolSize: 'open',
      estimatedAnswerCount: 130,
      verifyRule: {
        requireAny: ['ultimate fighting championship champions', 'ufc champion'],
        excludeAny: ['fictional', 'video game', 'film'],
        disambigHint: 'UFC fighter',
      },
      answers: [],
    };
    const diazBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Nate Diaz',
          description: 'American mixed martial artist (born 1985)',
          categories: ['1985 births', 'Living people', 'American male mixed martial artists', 'The Ultimate Fighter winners'],
          extract: 'Nathan Donald Diaz is an American professional mixed martial artist who fought in the UFC.',
        },
      ]),
    })({ question: ufcQ, rawInput: 'Nate Diaz' });
    expect(diazBlocked.valid).toBe(false);

    const trophyQ: CuratedQuestion = {
      id: 'sports-v2-iconic-trophies',
      category: 'sports',
      text: 'Name an iconic sports trophy or cup.',
      poolSize: 'medium',
      estimatedAnswerCount: 100,
      verifyRule: {
        requireAny: ['trophies and awards', 'sports trophies', 'trophy', 'cup', 'shield', 'urn', 'bowl'],
        requireAlsoAny: ['sport', 'sports', 'football', 'soccer', 'basketball', 'baseball', 'hockey', 'rugby', 'cricket', 'golf', 'tennis', 'racing', 'nfl', 'nba', 'nhl', 'mlb', 'fifa', 'uefa', 'championship'],
        excludeAny: ['living people', 'births', 'film awards', 'music awards', 'television awards', 'academy awards', 'nobel', 'fictional', 'video game', 'film'],
        disambigHint: 'sports trophy',
      },
      answers: [],
    };
    const oscarBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Academy Awards',
          description: 'Annual awards for cinematic achievements',
          categories: ['Academy Awards', 'American film awards', 'Performing arts trophies'],
          extract: 'The Academy Awards, popularly known as the Oscars, are awards for artistic and technical merit in the film industry.',
        },
      ]),
    })({ question: trophyQ, rawInput: 'Academy Awards' });
    expect(oscarBlocked.valid).toBe(false);
  });

  it('blocks exact-title homonym fallthroughs, hyphenated weight classes, and career meta-articles while rescuing phonetic variants and maiden names', async () => {
    const makeMock = (pages: Array<Record<string, unknown>>) =>
      (async () =>
        new Response(JSON.stringify({ query: { pages } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })) as unknown as typeof fetch;

    const waterQ: CuratedQuestion = {
      id: 'sports-v2-water-sports',
      category: 'sports',
      text: 'Name a water sport.',
      poolSize: 'open',
      estimatedAnswerCount: 80,
      verifyRule: {
        requireAny: ['water sports', 'water sport', 'aquatic sport', 'underwater sports'],
        excludeAny: ['living people', 'births', 'winter sports', 'ice sports', 'snowboarding', 'fictional'],
        disambigHint: 'water sport',
      },
      answers: [],
    };
    const iceHockeyBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Ice hockey',
          description: 'Team sport played on ice',
          categories: ['Ice sports', 'Winter sports', 'Winter Olympic sports'],
          extract: 'Ice hockey is a team sport played on ice skates.',
        },
        {
          index: 2,
          title: 'Underwater ice hockey',
          description: 'Freediving variant of ice hockey played upside-down under the ice',
          categories: ['Underwater sports'],
          extract: 'Underwater ice hockey is a minor extreme sport played upside-down underneath frozen pools.',
        },
      ]),
    })({ question: waterQ, rawInput: 'Ice Hockey' });
    expect(iceHockeyBlocked.valid).toBe(false);

    const clubQ: CuratedQuestion = {
      id: 'sports-football-clubs',
      category: 'sports',
      text: 'Famous football (soccer) clubs worldwide',
      poolSize: 'open',
      estimatedAnswerCount: 300,
      verifyRule: {
        requireAny: ['association football clubs', 'football club', 'association football club', 'soccer club'],
        excludeAny: ['living people', 'births', 'sports venues', 'stadiums', 'film', 'song', 'video game', 'fictional'],
        disambigHint: 'football club',
      },
      answers: [],
    };
    const messiBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Lionel Messi',
          description: 'Argentine footballer (born 1987)',
          categories: ['1987 births', 'Living people', 'Argentine footballers'],
          extract: 'Lionel Messi is an Argentine professional footballer.',
        },
        {
          index: 2,
          title: 'Career of Lionel Messi',
          description: 'Argentine footballing career',
          categories: [],
          extract: 'Lionel Messi is an Argentine professional footballer who captains Major League Soccer club Inter Miami.',
        },
      ]),
    })({ question: clubQ, rawInput: 'Lionel Messi' });
    expect(messiBlocked.valid).toBe(false);

    const circuitQ: CuratedQuestion = {
      id: 'sports-v2-f1-circuits',
      category: 'sports',
      text: 'Name a Formula 1 racing circuit.',
      poolSize: 'medium',
      estimatedAnswerCount: 77,
      verifyRule: {
        requireAny: ['formula one circuits'],
        excludeAny: ['living people', 'births', 'formula one entrants', 'auto racing teams', 'fictional', 'video game'],
        disambigHint: 'Formula One circuit',
      },
      answers: [],
    };
    const ferrariBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Imola Circuit',
          description: 'Motorsport venue in Italy',
          categories: ['Formula One circuits', 'Motorsport venues in Italy'],
          extract:
            "The Imola Circuit, officially called Autodromo Internazionale Enzo e Dino Ferrari, is a 4.909 km motor racing circuit.",
        },
      ]),
    })({ question: circuitQ, rawInput: 'Ferrari' });
    expect(ferrariBlocked.valid).toBe(false);

    const hwQ: CuratedQuestion = {
      id: 'sports-v2-heavyweight-boxing-champs',
      category: 'sports',
      text: 'Name a world heavyweight boxing champion.',
      poolSize: 'medium',
      estimatedAnswerCount: 90,
      verifyRule: {
        requireAny: ['world heavyweight boxing champions', 'heavyweight boxing champion'],
        excludeAny: ['ufc', 'mixed martial artists', 'fictional', 'films'],
        disambigHint: 'heavyweight boxer',
      },
      answers: [],
    };
    const caneloBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Canelo Álvarez',
          description: 'Mexican boxer (born 1990)',
          categories: ['Mexican male boxers', 'World light-heavyweight boxing champions'],
          extract: 'Canelo Álvarez is a Mexican professional boxer.',
        },
      ]),
    })({ question: hwQ, rawInput: 'Canelo Alvarez' });
    expect(caneloBlocked.valid).toBe(false);

    const combatQ: CuratedQuestion = {
      id: 'sports-boxing-mma-legends',
      category: 'sports',
      text: 'Boxing champions & UFC / MMA legends',
      poolSize: 'open',
      estimatedAnswerCount: 250,
      verifyRule: {
        requireAny: ['boxers', 'male boxers', 'mixed martial artists'],
        excludeAny: ['professional wrestlers', 'fictional', 'films'],
        disambigHint: 'boxer MMA fighter',
      },
      answers: [],
    };
    const lomaRes = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Vasiliy Lomachenko',
          description: 'Ukrainian boxer (born 1988)',
          categories: ['Ukrainian male boxers', 'World lightweight boxing champions'],
          extract: 'Vasiliy Anatolyevich Lomachenko (also spelled Vasyl) is a Ukrainian professional boxer.',
        },
      ]),
    })({ question: combatQ, rawInput: 'Vasyl Lomachenko' });
    expect(lomaRes.valid).toBe(true);
    expect(lomaRes.canonical).toBe('Vasiliy Lomachenko');

    const womenQ: CuratedQuestion = {
      id: 'sports-v2-womens-football-icons',
      category: 'sports',
      text: "Name a famous women's football (soccer) player.",
      poolSize: 'open',
      estimatedAnswerCount: 250,
      verifyRule: {
        requireAny: ["women's international footballers", "women's international soccer", "women's association football", "women's soccer"],
        excludeAny: ["men's international footballers", 'basketball', 'fictional'],
        disambigHint: "women's footballer",
      },
      answers: [],
    };
    const sophiaRes = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Sophia Wilson',
          description: 'American soccer player (born 2000)',
          categories: ["United States women's international soccer players"],
          extract: 'Sophia Olivia Wilson (née Smith; born August 10, 2000) is an American professional soccer player.',
        },
      ]),
    })({ question: womenQ, rawInput: 'Sophia Smith' });
    expect(sophiaRes.valid).toBe(true);
    expect(sophiaRes.canonical).toBe('Sophia Wilson');
  });

  it('enforces maxWords, minYear, and maxYear structural rules for movies without leaking cross-decade titles or bios', async () => {
    const makeMock = (pages: Array<Record<string, unknown>>) =>
      (async () =>
        new Response(JSON.stringify({ query: { pages } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })) as unknown as typeof fetch;

    const oneWordPre2000Q: CuratedQuestion = {
      id: 'movies-one-word-pre-2000',
      category: 'movies',
      text: 'Movies with a one-word title (2000 or earlier)',
      poolSize: 'open',
      estimatedAnswerCount: 240,
      verifyRule: {
        requireAny: ['films', 'film'],
        excludeAny: ['living people', 'births', 'television series', 'video game', 'albums', 'album', 'band', 'novels', 'novel', 'songs', 'song'],
        maxWords: 1,
        maxYear: 2000,
        disambigHint: 'film',
      },
      answers: [],
    };

    const platoonRes = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Platoon (film)',
          description: '1986 war film by Oliver Stone',
          categories: ['1986 films', '1986 war drama films', 'American films'],
          extract: 'Platoon is a 1986 American war film written and directed by Oliver Stone.',
        },
      ]),
    })({ question: oneWordPre2000Q, rawInput: 'Platoon' });
    expect(platoonRes.valid).toBe(true);
    expect(platoonRes.canonical).toBe('Platoon');

    const inceptionBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Inception',
          description: '2010 film by Christopher Nolan',
          categories: ['2010 films', '2010 American films'],
          extract: 'Inception is a 2010 science fiction action film written and directed by Christopher Nolan.',
        },
      ]),
    })({ question: oneWordPre2000Q, rawInput: 'Inception' });
    expect(inceptionBlocked.valid).toBe(false);

    const godfatherFetch = vi.fn(makeMock([]));
    const godfatherBlocked = await createWikipediaVerifier({
      fetchImpl: godfatherFetch as unknown as typeof fetch,
    })({ question: oneWordPre2000Q, rawInput: 'The Godfather' });
    expect(godfatherBlocked).toEqual({ valid: false });
    expect(godfatherFetch).not.toHaveBeenCalled();

    const eightiesQ: CuratedQuestion = {
      id: 'movies-v2-1980s-classics',
      category: 'movies',
      text: '1980s movies (1980-1989)',
      poolSize: 'open',
      estimatedAnswerCount: 180,
      verifyRule: {
        requireAny: ['films', 'film'],
        excludeAny: ['living people', 'births', 'television series', 'video game', 'albums', 'novels'],
        minYear: 1980,
        maxYear: 1989,
        disambigHint: '1980s film',
      },
      answers: [],
    };
    const ww1984Blocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Wonder Woman 1984',
          description: '2020 superhero film by Patty Jenkins',
          categories: ['2020 films', '2020 superhero films'],
          extract: 'Wonder Woman 1984 is a 2020 American superhero film set in 1984.',
        },
      ]),
    })({ question: eightiesQ, rawInput: 'Wonder Woman 1984' });
    expect(ww1984Blocked.valid).toBe(false);

    const amadeusRes = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Amadeus (film)',
          description: '1984 American biographical drama film directed by Miloš Forman',
          categories: ['1984 films', '1984 drama films'],
          extract: 'Amadeus is a 1984 American period biographical drama film.',
        },
      ]),
    })({ question: eightiesQ, rawInput: 'Amadeus' });
    expect(amadeusRes.valid).toBe(true);
    expect(amadeusRes.canonical).toBe('Amadeus');

    const twoThousandsQ: CuratedQuestion = {
      id: 'movies-2000s-hits',
      category: 'movies',
      text: '2000s movies (2000–2009)',
      poolSize: 'open',
      estimatedAnswerCount: 250,
      verifyRule: {
        requireAny: ['films', 'film'],
        excludeAny: ['living people', 'births', 'television series', 'video game', 'albums', 'band'],
        minYear: 2000,
        maxYear: 2009,
        disambigHint: '2000s film',
      },
      answers: [],
    };
    const space2001Blocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: '2001: A Space Odyssey',
          description: '1968 epic science fiction film directed by Stanley Kubrick',
          categories: ['1968 films', '1960s science fiction films'],
          extract: '2001: A Space Odyssey is a 1968 epic science fiction film.',
        },
      ]),
    })({ question: twoThousandsQ, rawInput: '2001: A Space Odyssey' });
    expect(space2001Blocked.valid).toBe(false);

    const goldenAgeQ: CuratedQuestion = {
      id: 'movies-v2-golden-age-hollywood',
      category: 'movies',
      text: 'Silent film and Golden Age Hollywood classics (pre-1960)',
      poolSize: 'open',
      estimatedAnswerCount: 160,
      verifyRule: {
        requireAny: ['films', 'film', 'silent films', 'silent film'],
        excludeAny: ['living people', 'births', 'television series', 'video game', 'albums', 'novels'],
        maxYear: 1959,
        disambigHint: 'film',
      },
      answers: [],
    };
    const oppenheimerBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Oppenheimer (film)',
          description: '2023 film by Christopher Nolan',
          categories: ['2023 films', '2023 biographical drama films'],
          extract: 'Oppenheimer is a 2023 epic biographical thriller film set around 1945.',
        },
      ]),
    })({ question: goldenAgeQ, rawInput: 'Oppenheimer' });
    expect(oppenheimerBlocked.valid).toBe(false);

    const citizenKaneRes = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Citizen Kane',
          description: '1941 drama film by Orson Welles',
          categories: ['1941 films', '1941 drama films'],
          extract: 'Citizen Kane is a 1941 American drama film directed by Orson Welles.',
        },
      ]),
    })({ question: goldenAgeQ, rawInput: 'Citizen Kane' });
    expect(citizenKaneRes.valid).toBe(true);
    expect(citizenKaneRes.canonical).toBe('Citizen Kane');
  });

  it('blocks eclipsed Pass 2 homonym/TV-special films while preserving classic remakes (Titanic, The Godfather, Scarface 1932, Dune 1984)', async () => {
    const makeSequentialMock = (
      pass1Pages: Array<Record<string, unknown>>,
      pass2Pages: Array<Record<string, unknown>>,
    ) => {
      let callCount = 0;
      return (async () => {
        callCount += 1;
        const pages = (callCount === 1 ? pass1Pages : pass2Pages).map((p) => ({
          ...p,
          categories: Array.isArray(p.categories)
            ? (p.categories as Array<string | { title: string }>).map((c) =>
                typeof c === 'string' ? { title: `Category:${c}` } : c,
              )
            : [],
        }));
        return new Response(JSON.stringify({ query: { pages } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }) as unknown as typeof fetch;
    };

    const bollywoodQ: CuratedQuestion = {
      id: 'movies-v2-bollywood-indian',
      category: 'movies',
      text: 'Bollywood and Indian cinema classics',
      poolSize: 'open',
      estimatedAnswerCount: 160,
      verifyRule: {
        requireAny: ['indian films', 'hindi-language films', 'tamil-language films', 'bollywood'],
        requireAlsoAny: ['films', 'film'],
        excludeAny: ['living people', 'births', 'television series', 'video game', 'albums'],
        disambigHint: 'Indian film',
      },
      answers: [],
    };

    const titanicBlocked = await createWikipediaVerifier({
      fetchImpl: makeSequentialMock(
        [
          {
            index: 1,
            title: 'Titanic',
            description: 'British passenger liner that sank in 1912',
            categories: ['1911 ships', 'RMS Titanic'],
            extract: 'RMS Titanic was a British ocean liner that sank in 1912.',
            pageviews: { '2026-11-20': 90000 },
            length: 250000,
          },
          {
            index: 2,
            title: 'Titanic (1997 film)',
            description: '1997 film by James Cameron',
            categories: ['1997 American films', '1997 romantic drama films'],
            extract: 'Titanic is a 1997 American historical romance film directed by James Cameron.',
            pageviews: { '2026-11-20': 55971 },
            length: 236170,
          },
        ],
        [
          {
            index: 1,
            title: 'Titanic (2026 film)',
            description: '2026 Indian Tamil-language film',
            categories: ['2026 Indian films', '2026 Tamil-language films'],
            extract: 'Titanic is a 2026 Indian Tamil-language romantic comedy film.',
            pageviews: { '2026-11-20': 4627 },
            length: 25275,
          },
        ],
      ),
    })({ question: bollywoodQ, rawInput: 'Titanic' });
    expect(titanicBlocked.valid).toBe(false);

    const godfatherBlocked = await createWikipediaVerifier({
      fetchImpl: makeSequentialMock(
        [
          {
            index: 1,
            title: 'The Godfather',
            description: '1972 film by Francis Ford Coppola',
            categories: ['1972 American films', 'American gangster films'],
            extract: 'The Godfather is a 1972 American epic gangster film directed by Francis Ford Coppola.',
            pageviews: { '2026-11-20': 71033 },
            length: 173656,
          },
        ],
        [
          {
            index: 1,
            title: 'Godfather (2022 film)',
            description: '2022 Indian film by Mohan Raja',
            categories: ['2022 Indian films', '2022 Telugu-language films'],
            extract: 'GodFather is a 2022 Indian Telugu-language political action thriller film.',
            pageviews: { '2026-11-20': 5277 },
            length: 44610,
          },
        ],
      ),
    })({ question: bollywoodQ, rawInput: 'The Godfather' });
    expect(godfatherBlocked.valid).toBe(false);

    const goldenAgeQ: CuratedQuestion = {
      id: 'movies-v2-golden-age-hollywood',
      category: 'movies',
      text: 'Silent film and Golden Age Hollywood classics (pre-1960)',
      poolSize: 'open',
      estimatedAnswerCount: 160,
      verifyRule: {
        requireAny: ['films', 'film', 'silent films', 'silent film'],
        excludeAny: ['living people', 'births', 'television series', 'video game', 'albums', 'novels'],
        maxYear: 1959,
        disambigHint: 'film',
      },
      answers: [],
    };
    const scarfaceAllowed = await createWikipediaVerifier({
      fetchImpl: makeSequentialMock(
        [
          {
            index: 1,
            title: 'Scarface (1983 film)',
            description: '1983 American crime drama film',
            categories: ['1983 films', '1983 American films'],
            extract: 'Scarface is a 1983 American crime drama film directed by Brian De Palma.',
            pageviews: { '2026-11-20': 42378 },
            length: 104373,
          },
        ],
        [
          {
            index: 1,
            title: 'Scarface (1932 film)',
            description: '1932 American pre-Code gangster film',
            categories: ['1932 films', 'American gangster films'],
            extract: 'Scarface is a 1932 American pre-Code gangster film directed by Howard Hawks.',
            pageviews: { '2026-11-20': 10308 },
            length: 90705,
          },
        ],
      ),
    })({ question: goldenAgeQ, rawInput: 'Scarface' });
    expect(scarfaceAllowed.valid).toBe(true);
    expect(scarfaceAllowed.canonical).toBe('Scarface');

    const eightiesQ: CuratedQuestion = {
      id: 'movies-v2-1980s-classics',
      category: 'movies',
      text: '1980s movie classics',
      poolSize: 'open',
      estimatedAnswerCount: 180,
      verifyRule: {
        requireAny: ['films', 'film'],
        excludeAny: ['living people', 'births', 'television series', 'video game', 'albums', 'novels'],
        minYear: 1980,
        maxYear: 1989,
        disambigHint: '1980s film',
      },
      answers: [],
    };
    const duneAllowed = await createWikipediaVerifier({
      fetchImpl: makeSequentialMock(
        [
          {
            index: 1,
            title: 'Dune (2021 film)',
            description: '2021 science fiction film by Denis Villeneuve',
            categories: ['2021 films', '2021 science fiction films'],
            extract: 'Dune is a 2021 American epic science fiction film directed by Denis Villeneuve.',
            pageviews: { '2026-11-20': 145117 },
            length: 209798,
          },
        ],
        [
          {
            index: 1,
            title: 'Dune (1984 film)',
            description: '1984 science fiction film by David Lynch',
            categories: ['1984 films', '1984 science fiction films'],
            extract: 'Dune is a 1984 American space opera film written and directed by David Lynch.',
            pageviews: { '2026-11-20': 33502 },
            length: 70531,
          },
        ],
      ),
    })({ question: eightiesQ, rawInput: 'Dune' });
    expect(duneAllowed.valid).toBe(true);
    expect(duneAllowed.canonical).toBe('Dune');

    const twentyTensQ: CuratedQuestion = {
      id: 'movies-2010s-hits',
      category: 'movies',
      text: '2010s movies (2010–2019)',
      poolSize: 'open',
      estimatedAnswerCount: 250,
      verifyRule: {
        requireAny: ['films', 'film'],
        excludeAny: ['living people', 'births', 'television series', 'video game', 'albums', 'band'],
        minYear: 2010,
        maxYear: 2019,
        disambigHint: '2010s film',
      },
      answers: [],
    };
    const darkKnightPages = [
      {
        index: 1,
        title: 'The Dark Knight',
        description: '2008 film by Christopher Nolan',
        categories: ['2008 films', '2008 superhero films'],
        extract: 'The Dark Knight is a 2008 superhero film directed by Christopher Nolan.',
        pageviews: { '2026-11-20': 53905 },
        length: 283590,
      },
      {
        index: 2,
        title: 'The Dark Knight Rises',
        description: '2012 film by Christopher Nolan',
        categories: ['2012 films', '2012 superhero films'],
        extract: 'The Dark Knight Rises is a 2012 superhero film directed by Christopher Nolan.',
        pageviews: { '2026-11-20': 44961 },
        length: 213911,
      },
    ];
    const darkKnightBlocked = await createWikipediaVerifier({
      fetchImpl: makeSequentialMock(darkKnightPages, darkKnightPages),
    })({ question: twentyTensQ, rawInput: 'The Dark Knight' });
    expect(darkKnightBlocked.valid).toBe(false);
  });

  it('enforces famous_people biographical baseline across eras while blocking films, companies, concepts, and Pass 1 non-person poisoning', async () => {
    const makeMock = (pages: Array<Record<string, unknown>>) =>
      (async () =>
        new Response(
          JSON.stringify({
            query: {
              pages: pages.map((p) => ({
                ...p,
                categories: Array.isArray(p.categories)
                  ? (p.categories as Array<string | { title: string }>).map((c) =>
                      typeof c === 'string' ? { title: `Category:${c}` } : c,
                    )
                  : [],
              })),
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )) as unknown as typeof fetch;

    const physQ: CuratedQuestion = {
      id: 'people-v2-physicists',
      category: 'famous_people',
      text: 'Famous physicists',
      poolSize: 'open',
      estimatedAnswerCount: 250,
      verifyRule: {
        requireAny: ['physicist', 'physicists', 'astrophysicist', 'cosmologist'],
        excludeAny: ['film', 'fictional'],
        disambigHint: 'physicist',
      },
      answers: [],
    };
    const mathQ: CuratedQuestion = {
      id: 'people-v2-mathematicians',
      category: 'famous_people',
      text: 'Famous mathematicians',
      poolSize: 'open',
      estimatedAnswerCount: 250,
      verifyRule: {
        requireAny: ['mathematician', 'mathematicians', 'mathematics'],
        excludeAny: ['fictional'],
        disambigHint: 'mathematician',
      },
      answers: [],
    };
    const sculptorQ: CuratedQuestion = {
      id: 'people-v2-sculptors',
      category: 'famous_people',
      text: 'Famous sculptors',
      poolSize: 'open',
      estimatedAnswerCount: 150,
      verifyRule: {
        requireAny: ['sculptor', 'sculptors', 'sculpture', 'statue'],
        excludeAny: ['fictional'],
        disambigHint: 'sculptor',
      },
      answers: [],
    };
    const gameQ: CuratedQuestion = {
      id: 'people-v2-game-designers',
      category: 'famous_people',
      text: 'Famous video game designers and creators',
      poolSize: 'medium',
      estimatedAnswerCount: 120,
      verifyRule: {
        requireAny: ['video game', 'game designer', 'game developer'],
        excludeAny: ['fictional'],
        disambigHint: 'game designer',
      },
      answers: [],
    };
    const invQ: CuratedQuestion = {
      id: 'people-inventors-pioneers',
      category: 'famous_people',
      text: 'Famous inventors and tech pioneers',
      poolSize: 'open',
      estimatedAnswerCount: 250,
      verifyRule: {
        requireAny: ['inventor', 'inventors', 'pioneer', 'aviation pioneers'],
        excludeAny: ['fictional'],
        disambigHint: 'inventor',
      },
      answers: [],
    };
    const medQ: CuratedQuestion = {
      id: 'people-v2-doctors',
      category: 'famous_people',
      text: 'Famous doctors and medical pioneers',
      poolSize: 'open',
      estimatedAnswerCount: 200,
      verifyRule: {
        requireAny: ['physician', 'physicians', 'doctor', 'surgeon'],
        excludeAny: ['fictional'],
        disambigHint: 'physician',
      },
      answers: [],
    };
    const philQ: CuratedQuestion = {
      id: 'people-philosophers-thinkers',
      category: 'famous_people',
      text: 'Famous philosophers & economists',
      poolSize: 'open',
      estimatedAnswerCount: 250,
      verifyRule: {
        requireAny: ['philosopher', 'philosophers', 'economist'],
        excludeAny: ['fictional'],
        disambigHint: 'philosopher',
      },
      answers: [],
    };

    // 1. Non-person subjects MUST be blocked even when keywords match
    const oppFilmBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Oppenheimer (film)',
          description: '2023 film by Christopher Nolan',
          categories: ['2023 films', 'American biographical drama films'],
          extract: 'Oppenheimer is a 2023 film about theoretical physicist J. Robert Oppenheimer.',
        },
      ]),
    })({ question: physQ, rawInput: 'Oppenheimer' });
    expect(oppFilmBlocked.valid).toBe(false);

    const teslaCorpBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Tesla, Inc.',
          description: 'American electric vehicle and clean energy company',
          categories: ['Electric vehicle manufacturers'],
          extract: 'Tesla, Inc. is named after inventor Nikola Tesla and pioneer Elon Musk.',
        },
      ]),
    })({ question: invQ, rawInput: 'Tesla' });
    expect(teslaCorpBlocked.valid).toBe(false);

    const statueBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Statue of Liberty',
          description: 'Colossal sculpture in New York Harbor',
          categories: ['Colossal statues', 'Copper statues'],
          extract: 'The Statue of Liberty is a colossal neoclassical sculpture.',
        },
      ]),
    })({ question: sculptorQ, rawInput: 'Statue of Liberty' });
    expect(statueBlocked.valid).toBe(false);

    const spideyBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Spider-Man',
          description: 'Marvel Comics superhero',
          categories: ['Marvel Comics superheroes', 'Fictional physicists', 'Fictional scientists'],
          extract: 'Spider-Man is a comic book physicist and photographer.',
        },
      ]),
    })({ question: physQ, rawInput: 'Spider-Man' });
    expect(spideyBlocked.valid).toBe(false);

    const minecraftBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Minecraft',
          description: '2011 sandbox video game',
          categories: ['2011 video games', 'Sandbox games'],
          extract: 'Minecraft is a video game created by Markus Persson.',
        },
      ]),
    })({ question: gameQ, rawInput: 'Minecraft' });
    expect(minecraftBlocked.valid).toBe(false);

    const algebraBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Algebra',
          description: 'Area of mathematics',
          categories: ['Mathematics', 'Algebra'],
          extract: 'Algebra is one of the broad areas of mathematics.',
        },
      ]),
    })({ question: mathQ, rawInput: 'Algebra' });
    expect(algebraBlocked.valid).toBe(false);

    // 2. Real human biographies across all eras + sibling duos MUST pass
    const altmanOk = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Sam Altman',
          description: 'American entrepreneur (born 1985)',
          categories: ['1985 births', 'Living people', 'American computer pioneers', 'Technology chief executives'],
          extract: 'Samuel Harris Altman is an American entrepreneur and investor.',
        },
      ]),
    })({
      question: {
        ...invQ,
        verifyRule: {
          requireAny: ['computer pioneers', 'technology chief executives'],
          excludeAny: ['fictional'],
        },
      },
      rawInput: 'Sam Altman',
    });
    expect(altmanOk.valid).toBe(true);

    const einsteinOk = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Albert Einstein',
          description: 'German-born theoretical physicist (1879–1955)',
          categories: ['1879 births', '1955 deaths', 'German physicists'],
          extract: 'Albert Einstein was a German-born theoretical physicist.',
        },
      ]),
    })({ question: physQ, rawInput: 'Albert Einstein' });
    expect(einsteinOk.valid).toBe(true);

    const hippocratesOk = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Hippocrates',
          description: 'Ancient Greek physician (c. 460 – c. 370 BCE)',
          categories: ['460s BC births', '370s BC deaths', 'Ancient Greek physicians'],
          extract: 'Hippocrates of Kos was a Greek physician of the classical period.',
        },
      ]),
    })({ question: medQ, rawInput: 'Hippocrates' });
    expect(hippocratesOk.valid).toBe(true);

    const buddhaOk = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'The Buddha',
          description: 'Founder of Buddhism',
          categories: ['5th-century BC Indian people', '5th-century BC Indian philosophers', 'Ancient Indian philosophers'],
          extract: 'Siddhartha Gautama, most commonly referred to as the Buddha, was a philosopher.',
        },
      ]),
    })({ question: philQ, rawInput: 'Buddha' });
    expect(buddhaOk.valid).toBe(true);

    const unknownBirthOk = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Diogenes',
          description: 'Greek philosopher',
          categories: ['Year of birth unknown', 'Ancient Greek philosophers'],
          extract: 'Diogenes of Sinope was an ancient Greek philosopher.',
        },
      ]),
    })({ question: philQ, rawInput: 'Diogenes' });
    expect(unknownBirthOk.valid).toBe(true);

    const montgolfierOk = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Montgolfier brothers',
          description: '18th-century French inventors',
          categories: ['French aviation pioneers', 'Montgolfier brothers'],
          extract: 'The Montgolfier brothers were French inventors of the hot-air balloon.',
        },
      ]),
    })({ question: invQ, rawInput: 'Montgolfier brothers' });
    expect(montgolfierOk.valid).toBe(true);

    // 3. Pass 1 non-person exact-title poisoning must NOT block J. Robert Oppenheimer
    const oppenheimerUnpoisoned = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Oppenheimer (film)',
          description: '2023 film by Christopher Nolan',
          categories: ['2023 films', 'American biographical drama films'],
          extract: 'Oppenheimer is a 2023 film about J. Robert Oppenheimer.',
        },
        {
          index: 2,
          title: 'J. Robert Oppenheimer',
          description: 'American theoretical physicist (1904–1967)',
          categories: ['1904 births', '1967 deaths', 'American physicists', 'Theoretical physicists'],
          extract: 'J. Robert Oppenheimer was an American theoretical physicist.',
        },
      ]),
    })({ question: physQ, rawInput: 'Oppenheimer' });
    expect(oppenheimerUnpoisoned.valid).toBe(true);
    expect(oppenheimerUnpoisoned.canonical).toBe('J. Robert Oppenheimer');

    // 4. Pass 2 disambiguated retries must NEVER activate single-word surname matching ("London" != Joan London, "Smith" != Patricia Smith)
    const makeSequential = (
      pass1Pages: Array<Record<string, unknown>>,
      pass2Pages: Array<Record<string, unknown>>,
    ) => {
      let callCount = 0;
      return (async (_input: RequestInfo | URL, _init?: RequestInit) => {
        callCount += 1;
        return makeMock(callCount === 1 ? pass1Pages : pass2Pages)(_input, _init);
      }) as unknown as typeof fetch;
    };

    const writersQ: CuratedQuestion = {
      id: 'people-authors-playwrights',
      category: 'famous_people',
      text: 'Famous authors, poets, and playwrights',
      poolSize: 'open',
      estimatedAnswerCount: 300,
      verifyRule: {
        requireAny: ['writers', 'writer', 'novelists', 'poets', 'playwrights'],
        excludeAny: ['fictional'],
        disambigHint: 'writer',
      },
      answers: [],
    };
    const londonBlocked = await createWikipediaVerifier({
      fetchImpl: makeSequential(
        [
          {
            index: 1,
            title: 'London',
            description: 'Capital of England and the United Kingdom',
            categories: ['Capitals in Europe', 'Cities in England'],
            extract: 'London is the capital and largest city of England and the United Kingdom.',
          },
        ],
        [
          {
            index: 1,
            title: 'Joan London (American writer)',
            description: 'American writer (1901–1971)',
            categories: ['1901 births', '1971 deaths', 'American writers'],
            extract: 'Joan London was an American writer.',
          },
        ],
      ),
    })({ question: writersQ, rawInput: 'London' });
    expect(londonBlocked.valid).toBe(false);

    const poetsQ: CuratedQuestion = {
      id: 'people-v2-poets',
      category: 'famous_people',
      text: 'Famous poets',
      poolSize: 'open',
      estimatedAnswerCount: 300,
      verifyRule: {
        requireAny: ['poet', 'poets', 'poet laureate'],
        excludeAny: ['fictional'],
        disambigHint: 'poet',
      },
      answers: [],
    };
    const smithBlocked = await createWikipediaVerifier({
      fetchImpl: makeSequential(
        [
          {
            index: 1,
            title: 'Smith',
            description: 'Topics referred to by the same term',
            categories: ['Disambiguation pages'],
            extract: 'Smith may refer to various people.',
          },
        ],
        [
          {
            index: 1,
            title: 'Patricia Smith (poet)',
            description: 'American poet (born 1955)',
            categories: ['1955 births', 'Living people', 'American poets'],
            extract: 'Patricia Smith is an American poet.',
          },
        ],
      ),
    })({ question: poetsQ, rawInput: 'Smith' });
    expect(smithBlocked.valid).toBe(false);
  });

  it('blocks media parentheticals and eclipsed Pass 2 homonym biographies on famous_people', async () => {
    const makeMock = (pages: Array<Record<string, unknown>>) =>
      (async () =>
        new Response(
          JSON.stringify({
            query: {
              pages: pages.map((p) => ({
                ...p,
                categories: Array.isArray(p.categories)
                  ? (p.categories as Array<string | { title: string }>).map((c) =>
                      typeof c === 'string' ? { title: `Category:${c}` } : c,
                    )
                  : [],
              })),
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )) as unknown as typeof fetch;

    const makeSequential = (
      pass1Pages: Array<Record<string, unknown>>,
      pass2Pages: Array<Record<string, unknown>>,
    ) => {
      let callCount = 0;
      return (async (_input: RequestInfo | URL, _init?: RequestInit) => {
        callCount += 1;
        return makeMock(callCount === 1 ? pass1Pages : pass2Pages)(_input, _init);
      }) as unknown as typeof fetch;
    };

    const dirQ: CuratedQuestion = {
      id: 'people-film-directors',
      category: 'famous_people',
      text: 'Acclaimed film directors',
      poolSize: 'open',
      estimatedAnswerCount: 250,
      verifyRule: {
        requireAny: ['film director', 'film directors', 'filmmaker', 'filmmakers'],
        excludeAny: ['fictional'],
        disambigHint: 'film director',
      },
      answers: [],
    };
    const oppFetch = vi.fn(makeMock([]));
    const oppMediaBlocked = await createWikipediaVerifier({
      fetchImpl: oppFetch as unknown as typeof fetch,
    })({ question: dirQ, rawInput: 'Oppenheimer (film)' });
    expect(oppMediaBlocked.valid).toBe(false);
    expect(oppFetch).not.toHaveBeenCalled();

    const invQ: CuratedQuestion = {
      id: 'people-inventors-pioneers',
      category: 'famous_people',
      text: 'Famous inventors and tech pioneers',
      poolSize: 'open',
      estimatedAnswerCount: 250,
      verifyRule: {
        requireAny: ['inventors', 'inventor', 'computer scientists'],
        excludeAny: ['fictional'],
        disambigHint: 'inventor',
      },
      answers: [],
    };
    const shakespeareBlocked = await createWikipediaVerifier({
      fetchImpl: makeSequential(
        [
          {
            index: 1,
            title: 'William Shakespeare',
            description: 'English playwright and poet (1564–1616)',
            categories: ['1564 births', '1616 deaths', 'English dramatists and playwrights'],
            extract: 'William Shakespeare was an English playwright and poet.',
            pageviews: { '2026-11-20': 120000 },
            length: 210000,
          },
        ],
        [
          {
            index: 1,
            title: 'William Shakespeare (inventor)',
            description: 'American inventor',
            categories: ['1869 births', '1950 deaths', 'American inventors'],
            extract: 'William Shakespeare Jr. was an American inventor.',
            pageviews: { '2026-11-20': 450 },
            length: 3500,
          },
        ],
      ),
    })({ question: invQ, rawInput: 'William Shakespeare' });
    expect(shakespeareBlocked.valid).toBe(false);

    const entQ: CuratedQuestion = {
      id: 'people-v2-entrepreneurs',
      category: 'famous_people',
      text: 'Famous entrepreneurs and business magnates',
      poolSize: 'open',
      estimatedAnswerCount: 300,
      verifyRule: {
        requireAny: ['entrepreneur', 'entrepreneurs', 'billionaires', 'businessman'],
        excludeAny: ['fictional'],
        disambigHint: 'entrepreneur',
      },
      answers: [],
    };
    const newtonBlocked = await createWikipediaVerifier({
      fetchImpl: makeSequential(
        [
          {
            index: 1,
            title: 'Isaac Newton',
            description: 'English polymath (1642–1727)',
            categories: ['1643 births', '1727 deaths', 'English physicists'],
            extract: 'Sir Isaac Newton was an English polymath.',
            pageviews: { '2026-11-20': 110000 },
            length: 190000,
          },
        ],
        [
          {
            index: 1,
            title: 'Newton Isaac',
            description: 'Entrepreneur',
            categories: ['Living people', 'Entrepreneurs'],
            extract: 'Newton Isaac is an entrepreneur.',
            pageviews: { '2026-11-20': 200 },
            length: 2500,
          },
        ],
      ),
    })({ question: entQ, rawInput: 'Isaac Newton' });
    expect(newtonBlocked.valid).toBe(false);
  });

  it('enforces music minYear/maxYear taxonomy and year-eclipsed dominant guard', async () => {
    const makeMock = (pages: Array<Record<string, unknown>>) =>
      (async () =>
        new Response(
          JSON.stringify({
            query: {
              pages: pages.map((p) => ({
                ...p,
                categories: Array.isArray(p.categories)
                  ? (p.categories as Array<string | { title: string }>).map((c) =>
                      typeof c === 'string' ? { title: `Category:${c}` } : c,
                    )
                  : [],
              })),
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )) as unknown as typeof fetch;

    const makeSequential = (
      pass1Pages: Array<Record<string, unknown>>,
      pass2Pages: Array<Record<string, unknown>>,
    ) => {
      let callCount = 0;
      return (async (_input: RequestInfo | URL, _init?: RequestInit) => {
        callCount += 1;
        return makeMock(callCount === 1 ? pass1Pages : pass2Pages)(_input, _init);
      }) as unknown as typeof fetch;
    };

    const hits70sQ: CuratedQuestion = {
      id: 'music-v2-1970s-hits',
      category: 'music',
      text: 'Iconic hit songs from the 1970s',
      poolSize: 'open',
      estimatedAnswerCount: 150,
      verifyRule: {
        requireAny: ['songs', 'singles', 'song by', 'single by', 'ballad'],
        excludeAny: ['studio albums', 'fictional'],
        minYear: 1970,
        maxYear: 1979,
        disambigHint: 'song',
      },
      answers: [],
    };

    const queen70s = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Bohemian Rhapsody',
          description: '1975 song by Queen',
          categories: ['1975 singles', '1975 songs', 'Queen (band) songs'],
          extract: 'Bohemian Rhapsody is a song by the British rock band Queen.',
          pageviews: { '2026-11-20': 40000 },
          length: 95000,
        },
      ]),
    })({ question: hits70sQ, rawInput: 'Bohemian Rhapsody' });
    expect(queen70s.valid).toBe(true);

    const starWarsMovieBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Star Wars (film)',
          description: '1977 American epic space opera film',
          categories: ['1977 films', 'English-language films'],
          extract: 'Star Wars is a 1977 American epic space opera film.',
        },
      ]),
    })({ question: hits70sQ, rawInput: 'Star Wars' });
    expect(starWarsMovieBlocked.valid).toBe(false);

    const blindingLightsBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Blinding Lights',
          description: '2019 single by the Weeknd',
          categories: ['2019 singles', '2020 songs', 'The Weeknd songs'],
          extract: 'Blinding Lights is a song by the Canadian singer the Weeknd.',
        },
      ]),
    })({ question: hits70sQ, rawInput: 'Blinding Lights' });
    expect(blindingLightsBlocked.valid).toBe(false);

    const hits20sQ: CuratedQuestion = {
      id: 'music-v2-2020s-hits',
      category: 'music',
      text: 'Iconic hit songs from the 2020s',
      poolSize: 'open',
      estimatedAnswerCount: 120,
      verifyRule: {
        requireAny: ['songs', 'singles', 'song by', 'single by'],
        excludeAny: ['studio albums', 'fictional'],
        minYear: 2020,
        maxYear: 2029,
        disambigHint: 'song',
      },
      answers: [],
    };
    const billieJeanBlocked = await createWikipediaVerifier({
      fetchImpl: makeSequential(
        [
          {
            index: 1,
            title: 'Billie Jean',
            description: '1983 single by Michael Jackson',
            categories: ['1983 singles', '1983 songs', 'Michael Jackson songs'],
            extract: 'Billie Jean is a song by American singer Michael Jackson.',
            pageviews: { '2026-11-20': 90000 },
            length: 120000,
          },
        ],
        [
          {
            index: 1,
            title: 'Billie Jean (indie track)',
            description: '2021 single by Unknown Artist',
            categories: ['2021 singles', '2021 songs'],
            extract: 'Billie Jean is a 2021 song.',
            pageviews: { '2026-11-20': 120 },
            length: 1800,
          },
        ],
      ),
    })({ question: hits20sQ, rawInput: 'Billie Jean' });
    expect(billieJeanBlocked.valid).toBe(false);
  });

  it('runs music Pass 2 cross-entity disambiguation while preserving priorExactExcluded on non-exact titles', async () => {
    const makeSequential = (
      pass1Pages: Array<Record<string, unknown>>,
      pass2Pages: Array<Record<string, unknown>>,
    ) => {
      let callCount = 0;
      return (async (_input: RequestInfo | URL, _init?: RequestInit) => {
        callCount += 1;
        const pages = callCount === 1 ? pass1Pages : pass2Pages;
        return new Response(
          JSON.stringify({
            query: {
              pages: pages.map((p) => ({
                ...p,
                categories: Array.isArray(p.categories)
                  ? (p.categories as Array<string | { title: string }>).map((c) =>
                      typeof c === 'string' ? { title: `Category:${c}` } : c,
                    )
                  : [],
              })),
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }) as unknown as typeof fetch;
    };

    const hits80sQ: CuratedQuestion = {
      id: 'music-v2-1980s-hits',
      category: 'music',
      text: 'Iconic hit songs from the 1980s',
      poolSize: 'open',
      estimatedAnswerCount: 150,
      verifyRule: {
        requireAny: ['songs', 'singles', 'song by', 'single by'],
        excludeAny: ['studio albums'],
        minYear: 1980,
        maxYear: 1989,
        disambigHint: 'song',
      },
      answers: [],
    };
    const thrillerSong = await createWikipediaVerifier({
      fetchImpl: makeSequential(
        [
          {
            index: 1,
            title: 'Thriller (album)',
            description: '1982 studio album by Michael Jackson',
            categories: ['1982 albums', 'Michael Jackson studio albums'],
            extract: 'Thriller is the sixth studio album by Michael Jackson.',
          },
        ],
        [
          {
            index: 1,
            title: 'Thriller (song)',
            description: '1983 song by Michael Jackson',
            categories: ['1983 singles', '1983 songs', 'Michael Jackson songs'],
            extract: 'Thriller is a song recorded by Michael Jackson.',
            pageviews: { '2026-11-20': 15000 },
          },
        ],
      ),
    })({ question: hits80sQ, rawInput: 'Thriller' });
    expect(thrillerSong.valid).toBe(true);
    if (thrillerSong.valid) {
      expect(thrillerSong.canonical).toBe('Thriller');
    }

    const windQ: CuratedQuestion = {
      id: 'music-v2-wind-instruments',
      category: 'music',
      text: 'Brass & woodwind instruments',
      poolSize: 'medium',
      estimatedAnswerCount: 65,
      verifyRule: {
        requireAny: ['woodwind instruments', 'brass instruments', 'wind instruments'],
        excludeAny: ['string instruments'],
        disambigHint: 'instrument',
      },
      answers: [],
    };
    const guitarWindBlocked = await createWikipediaVerifier({
      fetchImpl: makeSequential(
        [
          {
            index: 1,
            title: 'Guitar',
            description: 'Stringed musical instrument',
            categories: ['String instruments', 'Plucked string instruments'],
            extract: 'The guitar is a fretted musical instrument that typically has six strings.',
          },
        ],
        [
          {
            index: 1,
            title: 'Guitar flute',
            description: 'Woodwind instrument',
            categories: ['Woodwind instruments'],
            extract: 'Guitar flute is an instrument.',
          },
        ],
      ),
    })({ question: windQ, rawInput: 'Guitar' });
    expect(guitarWindBlocked.valid).toBe(false);
  });

  it('prevents cross-category keyword bridging, locks music year to original release, blocks non-music parentheticals, and matches ampersand-and titles', async () => {
    const makeMock = (pages: Array<Record<string, unknown>>) =>
      (async () =>
        new Response(
          JSON.stringify({
            query: {
              pages: pages.map((p) => ({
                ...p,
                categories: Array.isArray(p.categories)
                  ? (p.categories as Array<string | { title: string }>).map((c) =>
                      typeof c === 'string' ? { title: `Category:${c}` } : c,
                    )
                  : [],
              })),
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )) as unknown as typeof fetch;

    const rockQ: CuratedQuestion = {
      id: 'music-v2-rock-albums',
      category: 'music',
      text: 'Iconic rock albums',
      poolSize: 'open',
      estimatedAnswerCount: 120,
      verifyRule: {
        requireAny: ['rock album'],
        excludeAny: ['hip hop album', 'rapper', 'living people'],
        disambigHint: 'album',
      },
      answers: [],
    };
    const illmaticBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Illmatic',
          description: '1994 studio album by Nas',
          categories: [
            '1994 debut albums',
            'Albums produced by Pete Rock',
            'Albums produced by Q-Tip (musician)',
          ],
          extract: 'Illmatic is the debut studio album by Nas.',
        },
      ]),
    })({ question: rockQ, rawInput: 'Illmatic' });
    expect(illmaticBlocked.valid).toBe(false);

    const hits90sQ: CuratedQuestion = {
      id: 'music-90s-2000s-anthems',
      category: 'music',
      text: 'Iconic hit songs from the 1990s & 2000s',
      poolSize: 'open',
      estimatedAnswerCount: 200,
      verifyRule: {
        requireAny: ['song', 'single', 'ballad'],
        excludeAny: ['album', 'feature film', 'living people'],
        minYear: 1990,
        maxYear: 2009,
        disambigHint: 'song',
      },
      answers: [],
    };
    const hits70sQ: CuratedQuestion = {
      id: 'music-v2-1970s-hits',
      category: 'music',
      text: 'Iconic hit songs from the 1970s',
      poolSize: 'open',
      estimatedAnswerCount: 150,
      verifyRule: {
        requireAny: ['song', 'single', 'ballad'],
        excludeAny: ['album', 'feature film', 'living people'],
        minYear: 1970,
        maxYear: 1979,
        disambigHint: 'song',
      },
      answers: [],
    };
    const queenPages = [
      {
        index: 1,
        title: 'Bohemian Rhapsody',
        description: '1975 single by Queen',
        categories: ['1975 singles', '1975 songs', '1991 singles'],
        extract: 'Bohemian Rhapsody is a song by Queen.',
        pageviews: { '2026-11-20': 16000 },
      },
    ];
    const queenReissueBlocked = await createWikipediaVerifier({
      fetchImpl: makeMock(queenPages),
    })({ question: hits90sQ, rawInput: 'Bohemian Rhapsody' });
    expect(queenReissueBlocked.valid).toBe(false);
    const queen70sAccepted = await createWikipediaVerifier({
      fetchImpl: makeMock(queenPages),
    })({ question: hits70sQ, rawInput: 'Bohemian Rhapsody' });
    expect(queen70sAccepted.valid).toBe(true);

    const ostQ: CuratedQuestion = {
      id: 'music-v2-movie-soundtrack-songs',
      category: 'music',
      text: 'Iconic movie soundtrack songs',
      poolSize: 'open',
      estimatedAnswerCount: 120,
      verifyRule: {
        requireAny: ['soundtrack', 'film'],
        requireAlsoAny: ['song', 'single'],
        excludeAny: ['album', 'feature film'],
        disambigHint: 'song',
      },
      answers: [],
    };
    const ostFetch = vi.fn(makeMock([]));
    const ghostbustersBlocked = await createWikipediaVerifier({
      fetchImpl: ostFetch as unknown as typeof fetch,
    })({ question: ostQ, rawInput: 'Ghostbusters (film)' });
    expect(ghostbustersBlocked.valid).toBe(false);
    expect(ostFetch).not.toHaveBeenCalled();

    const countryQ: CuratedQuestion = {
      id: 'music-country-folk-stars',
      category: 'music',
      text: 'Country, Folk & Americana music icons',
      poolSize: 'open',
      estimatedAnswerCount: 180,
      verifyRule: {
        requireAny: ['folk rock', 'folk music', 'country music'],
        requireAlsoAny: ['musical duo', 'singer', 'musician'],
        excludeAny: ['album', 'song'],
        disambigHint: 'country singer',
      },
      answers: [],
    };
    const simonAccepted = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Simon & Garfunkel',
          description: 'American musical duo',
          categories: ['Folk rock duos', 'Folk rock groups from New York (state)'],
          extract: 'Simon & Garfunkel were an American musical duo.',
          pageviews: { '2026-11-20': 9000 },
        },
      ]),
    })({ question: countryQ, rawInput: 'Simon and Garfunkel' });
    expect(simonAccepted.valid).toBe(true);

    const discographyQ: CuratedQuestion = {
      id: 'music-v2-hiphop-albums',
      category: 'music',
      text: 'Iconic hip-hop albums',
      poolSize: 'open',
      estimatedAnswerCount: 120,
      answers: [],
      verifyRule: {
        requireAll: ['album'],
        requireAny: ['hip hop', 'rap'],
        excludeAny: ['rock band'],
        disambigHint: 'album',
      },
    };
    const discographyRejected = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Kendrick Lamar discography',
          description: 'Discography of American rapper Kendrick Lamar',
          categories: ['Hip hop discographies', 'Studio albums'],
          extract: 'The discography of hip hop artist Kendrick Lamar includes studio album releases.',
          pageviews: { '2026-11-20': 12000 },
        },
      ]),
    })({ question: discographyQ, rawInput: 'Kendrick Lamar' });
    expect(discographyRejected.valid).toBe(false);

    const rockAlbumQ: CuratedQuestion = {
      id: 'music-v2-rock-albums',
      category: 'music',
      text: 'Iconic rock albums',
      poolSize: 'open',
      estimatedAnswerCount: 120,
      answers: [],
      verifyRule: {
        requireAll: ['album'],
        requireAny: ['rock album'],
        excludeAny: ['rock band'],
        disambigHint: 'album',
      },
    };
    let beatlesCalls = 0;
    const beatlesRejected = await createWikipediaVerifier({
      fetchImpl: (input, init) => {
        beatlesCalls += 1;
        return makeMock(
          beatlesCalls === 1
            ? [
                {
                  index: 1,
                  title: 'The Beatles',
                  description: 'English rock band',
                  categories: ['English rock bands'],
                  extract: 'The Beatles were an English rock band formed in Liverpool in 1960.',
                  pageviews: { '2026-11-20': 50000 },
                },
              ]
            : [
                {
                  index: 1,
                  title: 'The Beatles (album)',
                  description: '1968 studio album by the Beatles',
                  categories: ['1968 albums', 'The Beatles albums', 'Rock albums by English artists'],
                  extract:
                    'The Beatles, also known colloquially as the White Album, is a rock album by the English rock band the Beatles.',
                  pageviews: { '2026-11-20': 20000 },
                },
              ],
        )(input, init);
      },
    })({ question: rockAlbumQ, rawInput: 'The Beatles' });
    expect(beatlesRejected.valid).toBe(false);
    expect(beatlesCalls).toBe(1);

    const genreQ: CuratedQuestion = {
      id: 'music-genres-subgenres',
      category: 'music',
      text: 'Music genres & subgenres',
      poolSize: 'open',
      estimatedAnswerCount: 200,
      answers: [],
      verifyRule: {
        requireAny: ['music genre'],
        excludeAny: ['living people'],
        disambigHint: 'music genre',
      },
    };
    const bluegrassAccepted = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Bluegrass music',
          description: 'Genre of American roots music and sub-genre of country music',
          categories: ['American folk music', 'Bluegrass music'],
          extract: 'Bluegrass music is a music genre of American roots music.',
          pageviews: { '2026-11-20': 10000 },
        },
      ]),
    })({ question: genreQ, rawInput: 'Bluegrass' });
    expect(bluegrassAccepted.valid).toBe(true);

    const festivalQ: CuratedQuestion = {
      id: 'music-v2-festivals',
      category: 'music',
      text: 'Iconic music festivals worldwide',
      poolSize: 'open',
      estimatedAnswerCount: 100,
      answers: [],
      verifyRule: {
        requireAny: ['music festival'],
        excludeAny: ['film festival'],
        disambigHint: 'music festival',
      },
    };
    const glastoAccepted = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 2,
          title: 'Glastonbury Festival',
          description: 'Performing arts festival in England',
          categories: ['Music festivals in England'],
          extract: 'Glastonbury Festival is a major music festival held in Somerset, England.',
          pageviews: { '2026-11-20': 15000 },
        },
      ]),
    })({ question: festivalQ, rawInput: 'Glastonbury' });
    expect(glastoAccepted.valid).toBe(true);

    const gearQ: CuratedQuestion = {
      id: 'music-v2-audio-gear-brands',
      category: 'music',
      text: 'Musical instrument, audio gear & streaming brands',
      poolSize: 'open',
      estimatedAnswerCount: 100,
      answers: [],
      verifyRule: {
        requireAny: ['musical instrument', 'synthesizer'],
        excludeAny: ['singer', 'births', 'deaths'],
        disambigHint: 'audio company',
      },
    };
    let rolandCalls = 0;
    const rolandAccepted = await createWikipediaVerifier({
      fetchImpl: (input, init) => {
        rolandCalls += 1;
        return makeMock(
          rolandCalls === 1
            ? [
                {
                  index: 1,
                  title: 'Roland',
                  description: 'Frankish military leader under Charlemagne',
                  categories: ['778 deaths', 'Frankish warriors'],
                  extract: 'Roland was a Frankish military leader under Charlemagne.',
                  pageviews: { '2026-11-20': 8000 },
                },
              ]
            : [
                {
                  index: 1,
                  title: 'Roland Corporation',
                  description: 'Japanese musical equipment manufacturer',
                  categories: ['Synthesizer manufacturing companies of Japan'],
                  extract:
                    'Roland Corporation is a Japanese manufacturer of electronic musical instrument gear.',
                  pageviews: { '2026-11-20': 6000 },
                },
              ],
        )(input, init);
      },
    })({ question: gearQ, rawInput: 'Roland' });
    expect(rolandAccepted.valid).toBe(true);

    const moogAccepted = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Moog',
          description: 'Topics referred to by the same term',
          categories: ['Disambiguation pages'],
          extract: 'Moog may refer to:',
          pageviews: { '2026-11-20': 100 },
        },
        {
          index: 2,
          title: 'Moog Music',
          description: 'American synthesizer manufacturer',
          categories: ['Synthesizer manufacturing companies of the United States'],
          extract: 'Moog Music is an American synthesizer manufacturer.',
          pageviews: { '2026-11-20': 5000 },
        },
      ]),
    })({ question: gearQ, rawInput: 'Moog' });
    expect(moogAccepted.valid).toBe(true);

    const labelQ: CuratedQuestion = {
      id: 'music-labels-festivals',
      category: 'music',
      text: 'Famous record labels',
      poolSize: 'open',
      estimatedAnswerCount: 150,
      answers: [],
      verifyRule: {
        requireAny: ['record label', 'record labels'],
        excludeAny: ['studio album'],
        disambigHint: 'record label',
      },
    };
    let thrillerCalls = 0;
    const thrillerLabelRejected = await createWikipediaVerifier({
      fetchImpl: (input, init) => {
        thrillerCalls += 1;
        return makeMock(
          thrillerCalls === 1
            ? [
                {
                  index: 1,
                  title: 'Thriller',
                  description: 'Topics referred to by the same term',
                  categories: ['Disambiguation pages'],
                  extract: 'Thriller may refer to:',
                  pageviews: { '2026-11-20': 500 },
                },
                {
                  index: 2,
                  title: 'Thriller (album)',
                  description: '1982 studio album by Michael Jackson',
                  categories: ['1982 albums', 'Michael Jackson albums'],
                  extract: 'Thriller is the sixth studio album by American singer Michael Jackson.',
                  pageviews: { '2026-11-20': 50000 },
                },
              ]
            : [
                {
                  index: 1,
                  title: 'Thriller Records',
                  description: 'American independent record label',
                  categories: ['American record labels', 'Heavy metal record labels'],
                  extract: 'Thriller Records is an American independent record label.',
                  pageviews: { '2026-11-20': 1500 },
                },
              ],
        )(input, init);
      },
    })({ question: labelQ, rawInput: 'Thriller' });
    expect(thrillerLabelRejected.valid).toBe(false);
  });

  const makeMock = (pages: Array<Record<string, unknown>>) => {
    return async (_input: RequestInfo | URL, _init?: RequestInit) => {
      const pagesObj: Record<string, unknown> = {};
      for (const p of pages) {
        const pageid = 9000 + Number(p.index ?? 1);
        pagesObj[String(pageid)] = { pageid, ...p };
      }
      return new Response(JSON.stringify({ query: { pages: pagesObj } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };
  };

  it('blocks real human biographies on superheroes while allowing Pass 2 disambiguation over bio/film homonyms', async () => {

    const marvelQ: CuratedQuestion = {
      id: 'heroes-marvel-roster',
      category: 'superheroes',
      text: 'Marvel superheroes & anti-heroes',
      poolSize: 'open',
      estimatedAnswerCount: 140,
      answers: [],
      verifyRule: {
        requireAny: ['marvel comics', 'avengers', 'x-men'],
        requireAlsoAny: ['superhero', 'superheroes', 'fictional character'],
        excludeAny: ['dc comics', 'justice league'],
        disambigHint: 'Marvel Comics character',
      },
    };

    for (const bio of [
      {
        title: 'Stan Lee',
        description: 'American comic book writer (1922–2018)',
        categories: ['2018 deaths', 'Marvel Comics', 'American comic book writers'],
        extract: 'Stan Lee was an American comic book writer and editor for Marvel Comics.',
      },
      {
        title: 'Robert Downey Jr.',
        description: 'American actor (born 1965)',
        categories: ['Living people', 'American male film actors', 'Marvel Cinematic Universe'],
        extract: 'Robert Downey Jr. is an American actor who portrayed Tony Stark in Marvel films.',
      },
    ]) {
      const bioRes = await createWikipediaVerifier({
        fetchImpl: makeMock([
          {
            index: 1,
            ...bio,
            pageviews: { '2026-11-20': 25000 },
          },
        ]),
      })({ question: marvelQ, rawInput: bio.title });
      expect(bioRes.valid).toBe(false);
    }

    const dbQ: CuratedQuestion = {
      id: 'heroes-v2-dragon-ball-characters',
      category: 'superheroes',
      text: 'Dragon Ball characters',
      poolSize: 'open',
      estimatedAnswerCount: 160,
      answers: [],
      verifyRule: {
        requireAny: ['dragon ball'],
        requireAlsoAny: ['fictional character', 'character', 'protagonist'],
        excludeAny: ['naruto', 'one piece'],
        disambigHint: 'Dragon Ball character',
      },
    };
    const toriyamaRes = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Akira Toriyama',
          description: 'Japanese manga artist (1955–2024)',
          categories: ['2024 deaths', 'Dragon Ball', 'Japanese manga artists'],
          extract: 'Akira Toriyama was a Japanese manga artist who created Dragon Ball.',
          pageviews: { '2026-11-20': 30000 },
        },
      ]),
    })({ question: dbQ, rawInput: 'Akira Toriyama' });
    expect(toriyamaRes.valid).toBe(false);

    const vgQ: CuratedQuestion = {
      id: 'heroes-video-game-protagonists',
      category: 'superheroes',
      text: 'Video game heroes & protagonists',
      poolSize: 'open',
      estimatedAnswerCount: 140,
      answers: [],
      verifyRule: {
        requireAny: ['video game character', 'video game characters', 'devil may cry'],
        requireAlsoAny: ['fictional character', 'protagonist', 'character'],
        excludeAny: ['italian poets'],
        disambigHint: 'video game character',
      },
    };
    let danteCalls = 0;
    const danteRes = await createWikipediaVerifier({
      fetchImpl: (input, init) => {
        danteCalls += 1;
        return makeMock(
          danteCalls === 1
            ? [
                {
                  index: 1,
                  title: 'Dante Alighieri',
                  description: 'Italian poet and philosopher (c. 1265–1321)',
                  categories: ['1321 deaths', 'Italian poets'],
                  extract: 'Dante Alighieri was a major Italian poet of the Late Middle Ages.',
                  pageviews: { '2026-11-20': 15000 },
                },
              ]
            : [
                {
                  index: 1,
                  title: 'Dante (Devil May Cry)',
                  description: 'Fictional character in the Devil May Cry series',
                  categories: ['Devil May Cry characters', 'Male characters in video games'],
                  extract: 'Dante is a fictional character and protagonist of Devil May Cry.',
                  pageviews: { '2026-11-20': 6000 },
                },
              ],
        )(input, init);
      },
    })({ question: vgQ, rawInput: 'Dante' });
    expect(danteRes.valid).toBe(true);
    expect(danteCalls).toBe(2);

    const tvQ: CuratedQuestion = {
      id: 'heroes-v2-live-action-superhero-tv',
      category: 'superheroes',
      text: 'Live-action superhero TV shows',
      poolSize: 'open',
      estimatedAnswerCount: 110,
      answers: [],
      verifyRule: {
        requireAny: ['television series'],
        requireAlsoAny: ['superhero', 'marvel comics', 'dc comics'],
        excludeAny: ['superhero film', 'animated television series'],
        disambigHint: 'television series',
      },
    };
    let daredevilCalls = 0;
    const daredevilTv = await createWikipediaVerifier({
      fetchImpl: (input, init) => {
        daredevilCalls += 1;
        return makeMock(
          daredevilCalls === 1
            ? [
                {
                  index: 1,
                  title: 'Daredevil (film)',
                  description: '2003 superhero film by Mark Steven Johnson',
                  categories: ['2003 films', 'American superhero films'],
                  extract: 'Daredevil is a 2003 American superhero film.',
                  pageviews: { '2026-11-20': 8000 },
                },
              ]
            : [
                {
                  index: 1,
                  title: 'Daredevil (TV series)',
                  description: 'American superhero television series',
                  categories: ['American superhero television series', 'Marvel Comics television series'],
                  extract: 'Daredevil is an American superhero television series.',
                  pageviews: { '2026-11-20': 14000 },
                },
              ],
        )(input, init);
      },
    })({ question: tvQ, rawInput: 'Daredevil' });
    expect(daredevilTv.valid).toBe(true);
    expect(daredevilCalls).toBe(2);

    let batmanCalls = 0;
    const batmanOnMarvel = await createWikipediaVerifier({
      fetchImpl: (input, init) => {
        batmanCalls += 1;
        return makeMock(
          batmanCalls === 1
            ? [
                {
                  index: 1,
                  title: 'Batman',
                  description: 'DC Comics superhero',
                  categories: ['DC Comics superheroes'],
                  extract: 'Batman is a superhero in American comic books published by DC Comics.',
                  pageviews: { '2026-11-20': 40000 },
                },
              ]
            : [
                {
                  index: 1,
                  title: 'Batman / Spider-Man',
                  description: 'Crossover comic book',
                  categories: ['Marvel Comics crossovers', 'DC Comics superheroes'],
                  extract: 'Batman crossed over with Marvel Comics characters.',
                  pageviews: { '2026-11-20': 2000 },
                },
              ],
        )(input, init);
      },
    })({ question: marvelQ, rawInput: 'Batman' });
    expect(batmanOnMarvel.valid).toBe(false);

    const vgVillainQ: CuratedQuestion = {
      id: 'heroes-v2-video-game-villains',
      category: 'superheroes',
      text: 'Iconic video game villains',
      poolSize: 'open',
      estimatedAnswerCount: 180,
      answers: [],
      verifyRule: {
        requireAny: ['villain', 'antagonist', 'boss', 'fictional mad scientists'],
        requireAlsoAny: ['video game', 'video game character', 'sonic the hedgehog', 'mario (franchise)'],
        excludeAny: ['marvel comics', 'dc comics'],
        disambigHint: 'video game villain character',
      },
    };
    const marioNotWario = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Mario',
          description: 'Video game character',
          categories: ['Nintendo characters', 'Video game mascots'],
          extract: 'Mario is the main hero character of the Mario video game franchise.',
          pageviews: { '2026-11-20': 50000 },
        },
        {
          index: 2,
          title: 'Wario',
          description: 'Video game character',
          categories: ['Mario bosses', 'Video game bosses', 'Video game villains'],
          extract: 'Wario is a greedy rival and villain in the Mario franchise.',
          pageviews: { '2026-11-20': 9000 },
        },
      ]),
    })({ question: vgVillainQ, rawInput: 'Mario' });
    expect(marioNotWario.valid).toBe(false);

    const eggmanAccepted = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Doctor Eggman',
          description: 'Video game character',
          categories: ['Fictional mad scientists', 'Sonic the Hedgehog characters'],
          extract: 'Dr. Eggman is the main antagonist of the Sonic the Hedgehog video game series.',
          pageviews: { '2026-11-20': 18000 },
        },
      ]),
    })({ question: vgVillainQ, rawInput: 'Dr. Eggman' });
    expect(eggmanAccepted.valid).toBe(true);

    const pubQ: CuratedQuestion = {
      id: 'heroes-v2-comic-publishers-imprints',
      category: 'superheroes',
      text: 'Comic book publishers & imprints',
      poolSize: 'open',
      estimatedAnswerCount: 100,
      answers: [],
      verifyRule: {
        requireAny: ['imprint', 'comic book publisher', 'publishing company'],
        requireAlsoAny: ['comics', 'comic book'],
        excludeAny: ['fictional character'],
        disambigHint: 'comic book publisher',
      },
    };
    const vertigoAccepted = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 2,
          title: 'Vertigo Comics',
          description: 'Imprint of comic-book publisher DC Comics',
          categories: ['DC Comics imprints'],
          extract: 'Vertigo Comics is an imprint of American comic book publisher DC Comics.',
          pageviews: { '2026-11-20': 7000 },
        },
      ]),
    })({ question: pubQ, rawInput: 'Vertigo' });
    expect(vertigoAccepted.valid).toBe(true);

    const storyQ: CuratedQuestion = {
      id: 'heroes-v2-comic-storylines-events',
      category: 'superheroes',
      text: 'Iconic comic book storylines & events',
      poolSize: 'open',
      estimatedAnswerCount: 130,
      answers: [],
      verifyRule: {
        requireAny: ['graphic novel', 'storyline'],
        requireAlsoAny: ['dc comics', 'batman'],
        excludeAny: ['fictional character'],
        disambigHint: 'comics storyline',
      },
    };
    const killingJokeAccepted = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 2,
          title: 'Batman: The Killing Joke',
          description: '1988 graphic novel by Alan Moore and Brian Bolland',
          categories: ['1988 graphic novels', 'Batman graphic novels'],
          extract: 'Batman: The Killing Joke is a 1988 DC Comics one-shot graphic novel.',
          pageviews: { '2026-11-20': 14000 },
        },
      ]),
    })({ question: storyQ, rawInput: 'The Killing Joke' });
    expect(killingJokeAccepted.valid).toBe(true);

    const headquartersQ: CuratedQuestion = {
      id: 'heroes-v2-headquarters-lairs',
      category: 'superheroes',
      text: 'Superhero headquarters, bases & lairs',
      poolSize: 'open',
      estimatedAnswerCount: 65,
      answers: [],
      verifyRule: {
        requireAny: ['marvel comics location', 'tower'],
        requireAlsoAny: ['marvel comics', 'avengers'],
      },
    };
    const avengersTowerAccepted = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Stark Tower',
          description: 'Marvel Comics location',
          categories: ['Fictional buildings and structures in Marvel Comics'],
          extract: 'Stark Tower, later known as Avengers Tower, is a fictional building appearing in American comic books published by Marvel Comics.',
          pageviews: { '2026-11-20': 12000 },
        },
      ]),
    })({ question: headquartersQ, rawInput: 'Avengers Tower' });
    expect(avengersTowerAccepted.valid).toBe(true);
  });

  it('blocks real biographies, enables Pass 2 disambiguation, and accepts car/tea/spacecraft title variants on random', async () => {
    const carQ: CuratedQuestion = {
      id: 'random-v2-car-brands',
      category: 'random',
      text: 'Car brands & automakers',
      poolSize: 'open',
      estimatedAnswerCount: 200,
      answers: [],
      verifyRule: {
        requireAny: ['car brand', 'car brands', 'car manufacturer', 'automobile manufacturer'],
        excludeAny: ['mammal', 'electrical engineer', 'inventor'],
        disambigHint: 'car manufacturer',
      },
    };
    const teslaRejected = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Nikola Tesla',
          description: 'Serbian-American inventor and electrical engineer (1856–1943)',
          categories: ['1856 births', '1943 deaths', 'Serbian inventors'],
          extract: 'Nikola Tesla was a Serbian-American engineer, futurist, and inventor.',
          pageviews: { '2026-11-20': 40000 },
        },
      ]),
    })({ question: carQ, rawInput: 'Nikola Tesla' });
    expect(teslaRejected.valid).toBe(false);

    let jaguarCalls = 0;
    const jaguarAccepted = await createWikipediaVerifier({
      fetchImpl: (input, init) => {
        jaguarCalls += 1;
        return makeMock(
          jaguarCalls === 1
            ? [
                {
                  index: 1,
                  title: 'Jaguar',
                  description: 'Large felid native to the Americas',
                  categories: ['Panthera', 'Mammals of South America'],
                  extract: 'The jaguar is a large cat species and the only living member of the genus Panthera native to the Americas.',
                  pageviews: { '2026-11-20': 25000 },
                },
              ]
            : [
                {
                  index: 1,
                  title: 'Jaguar Cars',
                  description: 'British luxury car marque',
                  categories: ['Car brands', 'Luxury motor vehicle manufacturers'],
                  extract: 'Jaguar is the luxury vehicle brand of Jaguar Land Rover.',
                  pageviews: { '2026-11-20': 14000 },
                },
              ],
        )(input, init);
      },
    })({ question: carQ, rawInput: 'Jaguar' });
    expect(jaguarAccepted.valid).toBe(true);
    expect(jaguarCalls).toBe(2);

    const fruitQ: CuratedQuestion = {
      id: 'random-fruits-botanical',
      category: 'random',
      text: 'Fruits & berries',
      poolSize: 'open',
      estimatedAnswerCount: 250,
      answers: [],
      verifyRule: {
        requireAny: ['fruit', 'edible fruit'],
        excludeAny: ['technology company', 'multinational technology'],
        disambigHint: 'fruit',
      },
    };
    let appleCalls = 0;
    const appleAccepted = await createWikipediaVerifier({
      fetchImpl: (input, init) => {
        appleCalls += 1;
        return makeMock(
          appleCalls === 1
            ? [
                {
                  index: 1,
                  title: 'Apple Inc.',
                  description: 'American multinational technology company',
                  categories: ['Technology companies based in California'],
                  extract: 'Apple Inc. is an American multinational corporation and technology company.',
                  pageviews: { '2026-11-20': 60000 },
                },
              ]
            : [
                {
                  index: 1,
                  title: 'Apple',
                  description: 'Edible fruit',
                  categories: ['Apples', 'Fruits originating in Asia'],
                  extract: 'An apple is a round, edible fruit produced by an apple tree.',
                  pageviews: { '2026-11-20': 22000 },
                },
              ],
        )(input, init);
      },
    })({ question: fruitQ, rawInput: 'Apple' });
    expect(appleAccepted.valid).toBe(true);
    expect(appleCalls).toBe(2);

    const spaceQ: CuratedQuestion = {
      id: 'random-v2-spacecraft-rockets',
      category: 'random',
      text: 'Space telescopes, rockets & probes',
      poolSize: 'medium',
      estimatedAnswerCount: 120,
      answers: [],
      verifyRule: {
        requireAny: ['spacecraft', 'space telescope', 'space telescopes', 'space shuttle', 'space shuttles'],
        excludeAny: ['astronomer'],
        disambigHint: 'spacecraft',
      },
    };
    const edwinRejected = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Edwin Hubble',
          description: 'American astronomer (1889–1953)',
          categories: ['1889 births', '1953 deaths', 'American astronomers'],
          extract: 'Edwin Powell Hubble was an American astronomer.',
          pageviews: { '2026-11-20': 12000 },
        },
      ]),
    })({ question: spaceQ, rawInput: 'Edwin Hubble' });
    expect(edwinRejected.valid).toBe(false);

    const challengerAccepted = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Space Shuttle Challenger',
          description: 'NASA Space Shuttle orbiter',
          categories: ['Space Shuttles', 'Spacecraft launched in 1983'],
          extract: 'Space Shuttle Challenger was a NASA Space Shuttle orbiter.',
          pageviews: { '2026-11-20': 18000 },
        },
      ]),
    })({ question: spaceQ, rawInput: 'Challenger' });
    expect(challengerAccepted.valid).toBe(true);

    const hubbleAccepted = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Hubble Space Telescope',
          description: 'Space telescope launched in 1990',
          categories: ['Space telescopes', 'NASA space observatories'],
          extract: 'The Hubble Space Telescope is a space telescope that was launched into low Earth orbit in 1990.',
          pageviews: { '2026-11-20': 25000 },
        },
      ]),
    })({ question: spaceQ, rawInput: 'Hubble' });
    expect(hubbleAccepted.valid).toBe(true);

    const coffeeQ: CuratedQuestion = {
      id: 'random-v2-coffee-tea-drinks',
      category: 'random',
      text: 'Coffee drinks & tea varieties',
      poolSize: 'medium',
      estimatedAnswerCount: 100,
      answers: [],
      verifyRule: {
        requireAny: ['coffee', 'coffee drinks', 'tea', 'flavored teas'],
        excludeAny: ['soft drink'],
        disambigHint: 'coffee tea',
      },
    };
    const americanoAccepted = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Caffè Americano',
          description: 'Type of coffee drink',
          categories: ['Coffee drinks'],
          extract: 'Caffè Americano is a type of coffee drink prepared by diluting an espresso shot with hot water.',
          pageviews: { '2026-11-20': 9000 },
        },
      ]),
    })({ question: coffeeQ, rawInput: 'Americano' });
    expect(americanoAccepted.valid).toBe(true);

    const earlGreyAccepted = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Earl Grey tea',
          description: 'Tea blend flavoured with bergamot oil',
          categories: ['Flavored teas', 'Black teas'],
          extract: 'Earl Grey tea is a tea blend flavoured with oil of bergamot.',
          pageviews: { '2026-11-20': 11000 },
        },
      ]),
    })({ question: coffeeQ, rawInput: 'Earl Grey' });
    expect(earlGreyAccepted.valid).toBe(true);

    const currencyQ: CuratedQuestion = {
      id: 'random-world-currencies',
      category: 'random',
      text: 'Official world currencies',
      poolSize: 'open',
      estimatedAnswerCount: 180,
      answers: [],
      verifyRule: {
        requireAny: ['currency', 'official currency'],
        disambigHint: 'currency',
      },
    };
    const usdAccepted = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'United States dollar',
          description: 'Currency',
          categories: ['Circulating currencies', 'Currencies with ISO 4217 code'],
          extract: 'The United States dollar (symbol: $; currency code: USD) is the official currency of the United States.',
          pageviews: { '2026-11-20': 25000 },
        },
      ]),
    })({ question: currencyQ, rawInput: 'US Dollar' });
    expect(usdAccepted.valid).toBe(true);

    const weatherQ: CuratedQuestion = {
      id: 'random-v2-weather-phenomena',
      category: 'random',
      text: 'Weather & atmospheric phenomena',
      poolSize: 'medium',
      estimatedAnswerCount: 100,
      answers: [],
      verifyRule: {
        requireAny: ['meteorological phenomena', 'tropical cyclone'],
        disambigHint: 'weather',
      },
    };
    const hurricaneAccepted = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Tropical cyclone',
          description: 'Rapidly rotating storm system',
          categories: ['Meteorological phenomena', 'Tropical cyclones'],
          extract: 'A tropical cyclone is a rapidly rotating storm system with a low-pressure area, a closed low-level atmospheric circulation, strong winds, and a spiral arrangement of thunderstorms that produce heavy rain and squalls. Depending on its location and strength, a tropical cyclone is called a hurricane (), typhoon (), tropical storm, cyclonic storm, or simply cyclone.',
          pageviews: { '2026-11-20': 15000 },
        },
      ]),
    })({ question: weatherQ, rawInput: 'Hurricane' });
    expect(hurricaneAccepted.valid).toBe(true);

    const treeQ: CuratedQuestion = {
      id: 'random-v2-trees',
      category: 'random',
      text: 'Trees of the world',
      poolSize: 'open',
      estimatedAnswerCount: 300,
      answers: [],
      verifyRule: {
        requireAny: ['tree', 'trees', 'deciduous'],
        disambigHint: 'tree',
      },
    };
    const baobabAccepted = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Adansonia',
          description: 'Genus of trees known as baobab',
          categories: ['Malvaceae genera'],
          extract: 'Adansonia is a genus of medium-to-large deciduous trees known as baobabs ( ; also UK: , US: ) or boababs.',
          pageviews: { '2026-11-20': 9000 },
        },
      ]),
    })({ question: treeQ, rawInput: 'Baobab' });
    expect(baobabAccepted.valid).toBe(true);

    const flowerQ: CuratedQuestion = {
      id: 'random-v2-flowers',
      category: 'random',
      text: 'Flowers & flowering plants',
      poolSize: 'open',
      estimatedAnswerCount: 400,
      answers: [],
      verifyRule: {
        requireAny: ['flowering plant', 'flowering plants', 'flower', 'flowers'],
        excludeAny: ['color', 'shades of'],
        disambigHint: 'flower',
      },
    };
    const lavenderAccepted = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Lavandula',
          description: 'Genus of plants',
          categories: ['Lamiaceae genera', 'Melliferous flowers'],
          extract: 'Lavandula (common name lavender) is a genus of 47 known species of perennial flowering plants in the sage family, Lamiaceae.',
          pageviews: { '2026-11-20': 8000 },
        },
        {
          index: 2,
          title: 'Lavender (color)',
          description: 'Light shade of purple',
          categories: ['Shades of purple'],
          extract: 'Lavender is a light shade of purple or violet.',
          pageviews: { '2026-11-20': 6000 },
        },
      ]),
    })({ question: flowerQ, rawInput: 'Lavender' });
    expect(lavenderAccepted.valid).toBe(true);

    const sunflowerAccepted = await createWikipediaVerifier({
      fetchImpl: makeMock([
        {
          index: 1,
          title: 'Common sunflower',
          description: 'Species of flowering plant',
          categories: ['Helianthus', 'Garden plants of North America'],
          extract: 'The common sunflower (Helianthus annuus) is a large annual forb in the daisy family Asteraceae.',
          pageviews: { '2026-11-20': 14000 },
        },
      ]),
    })({ question: flowerQ, rawInput: 'Sunflower' });
    expect(sunflowerAccepted.valid).toBe(true);
  });
});
