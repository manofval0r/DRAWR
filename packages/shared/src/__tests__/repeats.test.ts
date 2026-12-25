import { describe, expect, it } from 'vitest';
import { ALL_QUESTION_PACKS, pickNextTurnPlayer, shuffleQuestions } from '../index';

describe('question repeats across many matches', () => {
  it('never repeats a question until the rest of the pool has been used', () => {
    const pool = ALL_QUESTION_PACKS.filter((q) => q.category === 'countries');
    const recent: string[] = [];
    let tooSoon = 0;
    for (let match = 0; match < 300; match++) {
      for (const q of shuffleQuestions(pool, undefined, Math.random, recent).slice(0, 8)) {
        if (recent.slice(-(pool.length - 8)).includes(q.id)) tooSoon++;
        const at = recent.indexOf(q.id);
        if (at >= 0) recent.splice(at, 1);
        recent.push(q.id);
      }
    }
    expect(tooSoon).toBe(0);
  });
});

describe('random turn order', () => {
  it('does not fall into a short cycle when seeds come from a linear generator', () => {
    let state = 12345;
    const seats = ['a', 'b', 'c'].map((playerId) => ({ playerId, alive: true }));
    const picks: string[] = [];
    let current: string | null = null;
    for (let i = 0; i < 400; i++) {
      state = (Math.imul(state, 1664525) + 1013904223) | 0;
      current = pickNextTurnPlayer({ mode: 'random', seats, currentPlayerId: current, seed: state })!;
      picks.push(current);
    }
    const window = picks.slice(0, 16).join('');
    expect(picks.slice(16).join('').split(window).length - 1).toBe(0);
    for (const p of ['a', 'b', 'c']) expect(picks.filter((x) => x === p).length).toBeGreaterThan(90);
  });
});
