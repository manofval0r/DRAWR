// Recall on single slips of real answers, and false accepts on real answers of *other* questions.
// Run from apps/server: npx tsx ../../scripts/eval/eval-near-miss.mts
import { ALL_QUESTION_PACKS, findCuratedMatch, normalizeGuess } from '../../packages/shared/src/index.ts';

let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)]!;
const keys = (q: (typeof ALL_QUESTION_PACKS)[number]) =>
  new Set(q.answers.flatMap((a) => [a.canonical, ...(a.aliases ?? [])]).map(normalizeGuess));

const slip = { total: 0, fixed: 0, asked: 0, wrong: 0 };
const other = { total: 0, accepted: [] as string[], asked: 0 };
for (const q of ALL_QUESTION_PACKS) {
  const own = keys(q);
  const siblings = ALL_QUESTION_PACKS.filter((x) => x.category === q.category && x.id !== q.id);
  for (let i = 0; i < 12; i++) {
    const answer = pick(q.answers).canonical;
    if (answer.length >= 4) {
      const at = 1 + Math.floor(random() * (answer.length - 2));
      const typed =
        i % 2 ? answer.slice(0, at) + answer.slice(at + 1) : answer.slice(0, at) + answer[at + 1] + answer[at] + answer.slice(at + 2);
      if (!own.has(normalizeGuess(typed))) {
        slip.total++;
        const m = findCuratedMatch(q, typed);
        if (m && m.answer.canonical !== answer) slip.wrong++;
        else if (m?.confident === false) slip.asked++;
        else if (m) slip.fixed++;
      }
    }
    const foreign = pick(pick(siblings).answers).canonical;
    if (own.has(normalizeGuess(foreign))) continue;
    other.total++;
    const m = findCuratedMatch(q, foreign);
    if (m?.confident === false) other.asked++;
    else if (m) other.accepted.push(`${q.id}: ${foreign} -> ${m.answer.canonical} (${m.matchMethod})`);
  }
}
console.log({ slips: slip, otherQuestionsAnswers: { total: other.total, scored: other.accepted.length, asked: other.asked } });
for (let i = 0; i < 20 && i < other.accepted.length; i++) console.log(pick(other.accepted));
