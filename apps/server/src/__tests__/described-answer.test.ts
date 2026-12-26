import { describe, expect, it } from 'vitest';
import { AnswerValidator } from '../validator';
import { createWikipediaVerifier } from '../wikipedia-verifier';

const question = {
  id: 'oz', category: 'movies', text: 'Name a character from The Wizard of Oz.', poolSize: 'open',
  answers: [{ canonical: 'Winged Monkeys', baseRarityScore: 0.6 }],
} as never;

describe('described answers', () => {
  it('offers the name back instead of scoring the description', async () => {
    const fetchImpl = (async (url: string) => new Response(JSON.stringify(
      decodeURIComponent(String(url)).includes('henchmen of the witch Wizard Oz')
        ? { query: { pages: [{ index: 1, title: 'Winged Monkeys', categories: [], extract: '' }] } }
        : { query: { pages: [] } },
    ))) as unknown as typeof fetch;
    const validator = new AnswerValidator([question], { fallback: createWikipediaVerifier({ fetchImpl }) });
    const out = await validator.validate({ questionId: 'oz', rawInput: 'henchmen of the witch', usedCanonicalKeys: new Set(), playerName: 'a', remainingMs: 5000 } as never);
    expect(out).toMatchObject({ valid: false, suggestion: 'Winged Monkeys' });
  });
});
