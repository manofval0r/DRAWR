import { describe, expect, it } from 'vitest';
import type { CuratedQuestion } from '../packs/types';
import { createTieredFallback } from '../llm-fallback';
import { createWikipediaVerifier } from '../wikipedia-verifier';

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
});
