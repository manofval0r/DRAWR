import { describe, expect, it } from 'vitest';
import { QUESTION_BY_ID, findCuratedMatch } from '../index';

describe('a real name is not treated as a misspelling of another', () => {
  it.each([
    ['animals-v2-farm-livestock', 'Gharial', 'Gayal'],
    ['sw-v2-python-libraries', 'Vitest', 'Pytest'],
    ['music-v2-2010s-hits', 'RedOne', 'Redbone'],
    ['people-explorers-astronauts', 'Erik Erikson', 'Leif Erikson'],
  ])('%s: %s does not score as %s', (id, typed, other) => {
    const match = findCuratedMatch(QUESTION_BY_ID.get(id)!, typed);
    expect(match === null || match.confident === false || match.answer.canonical !== other).toBe(true);
  });
});
