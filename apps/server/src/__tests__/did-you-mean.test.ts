import { describe, expect, it } from 'vitest';
import { ALL_QUESTION_PACKS } from '../packs';
import { AnswerValidator } from '../validator';

const validate = (questionId: string, rawInput: string) =>
  new AnswerValidator(ALL_QUESTION_PACKS).validate({
    questionId,
    rawInput,
    playerName: 'A',
    usedCanonicalKeys: new Set(),
    remainingMs: 5_000,
  });

describe('word fragments', () => {
  it('are offered back as a suggestion instead of scoring', async () => {
    const q = ALL_QUESTION_PACKS.find((p) => p.answers.some((a) => a.canonical === 'South Korea') && p.answers.some((a) => a.canonical === 'China'))!;
    expect(await validate(q.id, 'kore')).toEqual({ valid: false, reason: 'invalid', suggestion: 'South Korea' });
  });

  it('still lets full answers and typos score', async () => {
    expect((await validate('countries-ending-a', 'chin')).valid).toBe(true);
    expect((await validate('countries-ending-a', 'China')).valid).toBe(true);
    expect((await validate('countries-ending-a', 'Argentnia')).valid).toBe(true);
  });
});
