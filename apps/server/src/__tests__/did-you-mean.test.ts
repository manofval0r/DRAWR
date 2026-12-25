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
    expect(await validate('countries-ending-a', 'chin')).toEqual({ valid: false, reason: 'invalid', suggestion: 'China' });
  });

  it('still lets full answers and typos score', async () => {
    expect((await validate('countries-ending-a', 'China')).valid).toBe(true);
    expect((await validate('countries-ending-a', 'Argentnia')).valid).toBe(true);
  });
});
