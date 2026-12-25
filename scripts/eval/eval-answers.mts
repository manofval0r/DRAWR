// Offline accuracy + latency of the curated matcher on a labelled set.
// Run from apps/server: npx tsx ../../scripts/eval/eval-answers.mts
import { readFileSync } from 'node:fs';
import { QUESTION_BY_ID, findCuratedMatch } from '../../packages/shared/src/index.ts';

const set: Record<string, { accept: [string, string][]; reject: string[] }> = JSON.parse(
  readFileSync(new URL('./answers.json', import.meta.url), 'utf8'),
);
const times: number[] = [];
const misses: string[] = [];
const falseAccepts: string[] = [];
let accepts = 0;
let rejects = 0;
let suggested = 0;

for (const [id, cases] of Object.entries(set)) {
  const question = QUESTION_BY_ID.get(id)!;
  const run = (input: string) => {
    const start = performance.now();
    const match = findCuratedMatch(question, input);
    times.push(performance.now() - start);
    return match as (ReturnType<typeof findCuratedMatch> & { confident?: boolean }) | null;
  };
  for (const [input, expected] of cases.accept) {
    accepts++;
    const m = run(input);
    if (!m || m.confident === false || m.answer.canonical !== expected) {
      if (m?.confident === false && m.answer.canonical === expected) suggested++;
      misses.push(`${id}: ${input} -> ${m ? `${m.answer.canonical} (${m.matchMethod})` : 'none'}`);
    }
  }
  for (const input of cases.reject) {
    rejects++;
    const m = run(input);
    if (m && m.confident !== false) falseAccepts.push(`${id}: ${input} -> ${m.answer.canonical} (${m.matchMethod})`);
  }
}
times.sort((a, b) => a - b);
const pct = (p: number) => times[Math.min(times.length - 1, Math.floor(p * times.length))]!.toFixed(3);
console.log(`cases ${accepts + rejects} (accept ${accepts}, reject ${rejects})`);
console.log(`correct accepts ${accepts - misses.length}/${accepts}  (offered as suggestion: ${suggested})`);
console.log(`wrong accepts  ${falseAccepts.length}/${rejects}`);
console.log(`accuracy ${(((accepts - misses.length + rejects - falseAccepts.length) / (accepts + rejects)) * 100).toFixed(1)}%`);
console.log(`latency ms p50 ${pct(0.5)} p95 ${pct(0.95)} max ${pct(1)}`);
if (process.argv.includes('-v')) console.log(['MISSED', ...misses, 'WRONGLY ACCEPTED', ...falseAccepts].join('\n'));
