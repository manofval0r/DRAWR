import { describe, expect, it, vi } from 'vitest';
import { ALL_QUESTION_PACKS } from '../packs';
import { createFastLlmFallback, parseFallbackJson } from '../llm-fallback';

describe('Fast LLM fallback validator', () => {
  it('returns undefined when no API keys are configured', () => {
    expect(createFastLlmFallback({})).toBeUndefined();
  });

  it('parses structured JSON safely even when wrapped in markdown fences', () => {
    expect(parseFallbackJson('```json\n{"valid":true,"canonical":"Suriname","rarity":0.94}\n```')).toEqual({
      valid: true,
      canonical: 'Suriname',
      baseRarityScore: 0.94,
    });
    expect(parseFallbackJson('not json')).toEqual({ valid: false });
  });

  it('validates via Groq endpoint and clamps rarity score safely', async () => {
    const fakeFetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: '{"valid":true,"canonical":"San Marino","rarity":0.95}' } }],
      }),
    })) as unknown as typeof fetch;

    const fallback = createFastLlmFallback({
      groqApiKey: 'test-key',
      fetchImpl: fakeFetch,
      timeoutMs: 500,
    })!;

    const res = await fallback({
      question: ALL_QUESTION_PACKS[0]!,
      rawInput: 'San Marino',
    });

    expect(res).toEqual({
      valid: true,
      canonical: 'San Marino',
      baseRarityScore: 0.95,
    });
  });

  it('fails closed cleanly if network request throws or times out', async () => {
    const failingFetch = vi.fn(async () => {
      throw new Error('AbortError');
    }) as unknown as typeof fetch;

    const fallback = createFastLlmFallback({
      geminiApiKey: 'test-key',
      fetchImpl: failingFetch,
    })!;

    const res = await fallback({
      question: ALL_QUESTION_PACKS[0]!,
      rawInput: 'Nowhere',
    });
    expect(res).toEqual({ valid: false });
  });
});
