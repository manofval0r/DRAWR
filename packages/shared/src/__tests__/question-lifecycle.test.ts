import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LIFECYCLE_CONFIG,
  computeQuestionMaxAnswers,
  createQuestionLifecycle,
  getEffectiveTurnDurationMs,
  recordQuestionOutcome,
} from '../question-lifecycle';

describe('QuestionLifecycleEngine', () => {
  it('scales max answers with alive players so 2 players rotate much faster than 10', () => {
    const twoPlayersOpen = computeQuestionMaxAnswers({
      alivePlayers: 2,
      poolSize: 'open',
      estimatedAnswerCount: 150,
      seed: 42,
    });
    const tenPlayersOpen = computeQuestionMaxAnswers({
      alivePlayers: 10,
      poolSize: 'open',
      estimatedAnswerCount: 150,
      seed: 42,
    });

    expect(twoPlayersOpen).toBeGreaterThanOrEqual(6);
    expect(twoPlayersOpen).toBeLessThanOrEqual(8);
    expect(tenPlayersOpen).toBeGreaterThanOrEqual(18);
    expect(tenPlayersOpen).toBeLessThanOrEqual(20);
    expect(tenPlayersOpen).toBeGreaterThan(twoPlayersOpen);
  });

  it('caps tight pool max answers to a safe fraction of estimated answers', () => {
    const tightCap = computeQuestionMaxAnswers({
      alivePlayers: 10,
      poolSize: 'tight',
      estimatedAnswerCount: 6,
      seed: 7,
    });
    expect(tightCap).toBeLessThanOrEqual(4);
    expect(tightCap).toBeGreaterThanOrEqual(3);
  });

  it('gives 1 grace turn after the first failure on a tight pool, then expires', () => {
    let state = createQuestionLifecycle({
      alivePlayers: 6,
      poolSize: 'tight',
      estimatedAnswerCount: 7,
      seed: 11,
    });

    // 1st failure triggers 1 grace turn (not expired yet)
    state = recordQuestionOutcome(state, 'fail');
    expect(state.expired).toBe(false);
    expect(state.graceTurnsRemaining).toBe(1);

    // Next player answers (valid or fail) -> question now expires
    state = recordQuestionOutcome(state, 'valid');
    expect(state.expired).toBe(true);
    expect(state.expireReason).toBe('grace_exhausted');
  });

  it('requires 2 failures before entering grace turn on a medium pool', () => {
    let state = createQuestionLifecycle({
      alivePlayers: 5,
      poolSize: 'medium',
      estimatedAnswerCount: 30,
      seed: 3,
    });

    state = recordQuestionOutcome(state, 'fail');
    expect(state.expired).toBe(false);
    expect(state.graceTurnsRemaining).toBeNull();

    state = recordQuestionOutcome(state, 'fail');
    expect(state.expired).toBe(false);
    expect(state.graceTurnsRemaining).toBe(1);

    state = recordQuestionOutcome(state, 'valid');
    expect(state.expired).toBe(true);
  });

  it('expires an open pool after reaching maxAnswers or 3 failures', () => {
    let state = createQuestionLifecycle({
      alivePlayers: 4,
      poolSize: 'open',
      estimatedAnswerCount: 200,
      seed: 9,
    });

    state = recordQuestionOutcome(state, 'fail');
    state = recordQuestionOutcome(state, 'fail');
    expect(state.expired).toBe(false);
    state = recordQuestionOutcome(state, 'fail');
    expect(state.expired).toBe(true);
    expect(state.expireReason).toBe('fail_limit');
  });

  it('trims turn duration past 65% of maxAnswers on open pools without dropping below floor', () => {
    let state = createQuestionLifecycle({
      alivePlayers: 4,
      poolSize: 'open',
      estimatedAnswerCount: 200,
      seed: 1,
    });

    const base = getEffectiveTurnDurationMs(state, 10_000, 0);
    expect(base).toBe(10_000);

    // Push past 65% valid answers
    const threshold = Math.ceil(state.maxAnswers * 0.65);
    for (let i = 0; i < threshold + 4; i++) {
      if (!state.expired) {
        state = recordQuestionOutcome(state, 'valid');
      }
    }

    const pressured = getEffectiveTurnDurationMs(state, 10_000, 0);
    expect(pressured).toBeLessThan(10_000);
    expect(pressured).toBeGreaterThanOrEqual(DEFAULT_LIFECYCLE_CONFIG.minTurnDurationMs);

    // Top 40% bonus time still adds on top
    const withBonus = getEffectiveTurnDurationMs(state, 10_000, 2_500);
    expect(withBonus).toBe(pressured + 2_500);
  });
});
