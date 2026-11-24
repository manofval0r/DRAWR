import { describe, expect, it } from 'vitest';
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
});
