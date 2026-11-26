import type { FallbackValidator } from './validator';
import { createWikipediaVerifier } from './wikipedia-verifier';

export interface LlmFallbackOptions {
  groqApiKey?: string;
  geminiApiKey?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

interface ParsedFallbackPayload {
  valid?: boolean;
  canonical?: string;
  rarity?: number;
}

export function parseFallbackJson(rawText: string): {
  valid: boolean;
  canonical?: string;
  baseRarityScore?: number;
} {
  try {
    const start = rawText.indexOf('{');
    const end = rawText.lastIndexOf('}');
    if (start === -1 || end === -1 || end <= start) return { valid: false };
    const parsed = JSON.parse(rawText.slice(start, end + 1)) as ParsedFallbackPayload;
    if (!parsed.valid || typeof parsed.canonical !== 'string' || !parsed.canonical.trim()) {
      return { valid: false };
    }
    const score =
      typeof parsed.rarity === 'number' && Number.isFinite(parsed.rarity)
        ? Math.max(0.05, Math.min(0.98, parsed.rarity))
        : 0.72;
    return {
      valid: true,
      canonical: parsed.canonical.trim(),
      baseRarityScore: score,
    };
  } catch {
    return { valid: false };
  }
}

/**
 * Low-latency structured-JSON fallback validator using Groq (llama-3.1-8b-instant)
 * or Gemini Flash-Lite with a strict timeout (default 600ms) so retries stay snappy.
 */
export function createFastLlmFallback(options: LlmFallbackOptions): FallbackValidator | undefined {
  const groqKey = options.groqApiKey?.trim();
  const geminiKey = options.geminiApiKey?.trim();
  if (!groqKey && !geminiKey) return undefined;

  const timeoutMs = options.timeoutMs ?? 600;
  const fetchFn = options.fetchImpl ?? fetch;

  return async ({ question, rawInput }) => {
    const prompt = [
      'You are a strict, fast trivia judge for a word game.',
      `Prompt: "${question.text}" (category: ${question.category}).`,
      `Player answer: "${rawInput}".`,
      'Reply ONLY with compact JSON: {"valid":boolean,"canonical":string,"rarity":number}.',
      'rarity is 0.10 (very common) to 0.96 (extremely obscure).',
    ].join('\n');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      if (groqKey) {
        const res = await fetchFn('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${groqKey}`,
          },
          body: JSON.stringify({
            model: 'llama-3.1-8b-instant',
            temperature: 0,
            max_tokens: 64,
            messages: [{ role: 'user', content: prompt }],
          }),
        });
        if (!res.ok) return { valid: false };
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        return parseFallbackJson(data.choices?.[0]?.message?.content ?? '');
      }

      if (geminiKey) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent?key=${encodeURIComponent(geminiKey)}`;
        const res = await fetchFn(url, {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0, maxOutputTokens: 64 },
          }),
        });
        if (!res.ok) return { valid: false };
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        return parseFallbackJson(data.candidates?.[0]?.content?.parts?.[0]?.text ?? '');
      }

      return { valid: false };
    } catch {
      return { valid: false };
    } finally {
      clearTimeout(timer);
    }
  };
}

/**
 * Tiered open-knowledge fallback chain:
 * 1. If GROQ_API_KEY or GEMINI_API_KEY is configured, tries the fast LLM judge first.
 * 2. Always falls back to the Tier 2.5 Zero-Key Wikipedia Verifier so ultra-rare
 *    valid answers (e.g. "banded seacrait" -> "Banded sea krait") are never rejected
 *    and get write-through cached into D1 for sub-5ms future hits.
 */
export function createTieredFallback(options?: LlmFallbackOptions): FallbackValidator {
  const llm = options ? createFastLlmFallback(options) : undefined;
  const wiki = createWikipediaVerifier({
    timeoutMs: options?.timeoutMs ? Math.max(options.timeoutMs, 4000) : 5500,
    fetchImpl: options?.fetchImpl,
  });

  return async (input) => {
    if (llm) {
      const llmResult = await llm(input);
      if (llmResult.valid) return llmResult;
    }
    return wiki(input);
  };
}
