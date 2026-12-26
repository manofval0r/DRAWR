// Live measurement of curated + Wikipedia judging on rare/local answers. Needs network.
// Run from apps/server: npx tsx ../../scripts/eval/eval-rare.mts
// Behind an HTTP proxy, set NODE_USE_ENV_PROXY=1 or every lookup reads as unavailable.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { ALL_QUESTION_PACKS } from '../../packages/shared/src/index.ts';
import { AnswerValidator } from '../../apps/server/src/validator.ts';
import { createWikipediaVerifier } from '../../apps/server/src/wikipedia-verifier.ts';

const set: Record<string, { accept: string[]; reject: string[] }> = JSON.parse(
  readFileSync(new URL('./rare.json', import.meta.url), 'utf8'),
);
// Good responses are kept, so a throttled run can be resumed by running again.
const CACHE = process.env.EVAL_CACHE ?? '/tmp/drawr-eval-cache.json';
const cache: Record<string, string> = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {};
let next = 0;
let waited = 0;
// Wikimedia throttles anonymous callers: space requests and honour Retry-After.
const paced = (async (url: string, init?: RequestInit) => {
  const key = String(url);
  if (cache[key]) return new Response(cache[key], { headers: { 'Content-Type': 'application/json' } });
  for (let attempt = 0; ; attempt++) {
    const gap = Math.max(0, next - Date.now());
    next = Math.max(Date.now(), next) + Number(process.env.GAP_MS ?? 10_000);
    await new Promise((r) => setTimeout(r, gap));
    waited += gap;
    const headers = { ...(init?.headers as Record<string, string>), 'User-Agent': 'DrawrEval/1.0 (offline test script)' };
    const res = await fetch(url, { ...init, headers, signal: undefined });
    if (res.ok) {
      const body = await res.clone().text();
      if (!body.includes('"error":{')) {
        cache[key] = body;
        writeFileSync(CACHE, JSON.stringify(cache));
      }
    }
    if (res.status !== 429 || attempt === 6) return res;
    next = Date.now() + (Number(res.headers.get('retry-after')) || 10) * 1_000 + 1_000;
  }
}) as typeof fetch;

const validator = new AnswerValidator(ALL_QUESTION_PACKS, {
  fallback: createWikipediaVerifier({ fetchImpl: paced, timeoutMs: 120_000 }),
});
const out = { ok: 0, lost: [] as string[], false: [] as string[], unavailable: [] as string[], accepts: 0, rejects: 0 };
const times: number[] = [];

for (const [questionId, cases] of Object.entries(set)) {
  for (const [rawInput, truth] of [...cases.accept.map((w) => [w, true] as const), ...cases.reject.map((w) => [w, false] as const)]) {
    truth ? out.accepts++ : out.rejects++;
    const before = waited;
    const start = Date.now();
    const res = await validator.validate({ questionId, rawInput, playerName: 'eval', usedCanonicalKeys: new Set(), remainingMs: 1 });
    times.push(Date.now() - start - (waited - before));
    if (!res.valid && res.reason === 'unavailable') out.unavailable.push(rawInput);
    else if (truth && !res.valid) out.lost.push(rawInput);
    else if (!truth && res.valid) out.false.push(`${rawInput} -> ${res.canonical}`);
    else out.ok++;
  }
}
times.sort((a, b) => a - b);
console.log(JSON.stringify({ ...out, p50ms: times[times.length >> 1], p95ms: times[Math.floor(times.length * 0.95)] }));
