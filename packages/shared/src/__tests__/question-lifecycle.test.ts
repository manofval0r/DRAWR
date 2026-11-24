import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LIFECYCLE_CONFIG,
  computeQuestionMaxAnswers,
  createQuestionLifecycle,
  getEffectiveTurnDurationMs,
  recordQuestionMiss,
  recordQuestionOutcome,
} from '../question-lifecycle';

describe('QuestionLifecycleEngine', () => {
  it('enforces a minimum of 5 answers per question while scaling with player count and question number', () => {
    const twoPlayersTight = computeQuestionMaxAnswers({
      alivePlayers: 2,
      poolSize: 'tight',
      estimatedAnswerCount: 14,
      seed: 42,
    });
    const twoPlayersOpen = computeQuestionMaxAnswers({
      alivePlayers: 2,
      poolSize: 'open',
      estimatedAnswerCount: 150,
      seed: 42,
    });
    const threePlayersOpen = computeQuestionMaxAnswers({
      alivePlayers: 3,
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
    const lateOpen = computeQuestionMaxAnswers({
      alivePlayers: 3,
      poolSize: 'open',
      estimatedAnswerCount: 150,
      questionNumber: 6,
      seed: 42,
    });

    expect(twoPlayersTight).toBeGreaterThanOrEqual(5);
    expect(twoPlayersOpen).toBeGreaterThanOrEqual(5);
    expect(threePlayersOpen).toBeGreaterThan(twoPlayersOpen);
    expect(tenPlayersOpen).toBeGreaterThan(threePlayersOpen);
    expect(lateOpen).toBeGreaterThan(threePlayersOpen);
  });

  it('guarantees at least 5 answers for standard pools and guards only when total curated/estimated count is under 5', () => {
    const standardSix = computeQuestionMaxAnswers({
      alivePlayers: 2,
      poolSize: 'tight',
      estimatedAnswerCount: 6,
      seed: 7,
    });
    expect(standardSix).toBeGreaterThanOrEqual(5);

    const exoticFour = computeQuestionMaxAnswers({
      alivePlayers: 4,
      poolSize: 'tight',
      estimatedAnswerCount: 4,
      seed: 7,
    });
    expect(exoticFour).toBe(4);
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

  it('extends large open pools beyond initial maxAnswers until participants start struggling', () => {
    let smooth = createQuestionLifecycle({
      alivePlayers: 3,
      poolSize: 'open',
      estimatedAnswerCount: 140,
      seed: 12,
    });
    const startMax = smooth.maxAnswers;
    expect(startMax).toBeGreaterThanOrEqual(8);

    // Players answer smoothly with plenty of time left -> question extends instead of ending!
    for (let i = 0; i < startMax; i++) {
      smooth = recordQuestionOutcome(smooth, 'valid', { responseRatioRemaining: 0.7 });
    }
    expect(smooth.expired).toBe(false);
    expect(smooth.extensionsUsed).toBeGreaterThanOrEqual(1);
    expect(smooth.maxAnswers).toBeGreaterThan(startMax);
    expect(smooth.isStruggling).toBe(false);

    // Once participants accumulate misses, reaching maxAnswers wraps up the question cleanly
    smooth = recordQuestionMiss(smooth);
    smooth = recordQuestionMiss(smooth);
    smooth = recordQuestionMiss(smooth);
    expect(smooth.isStruggling).toBe(true);

    while (!smooth.expired && smooth.validAnswers < smooth.maxAnswers + 5) {
      smooth = recordQuestionOutcome(smooth, 'valid', { responseRatioRemaining: 0.7 });
    }
    expect(smooth.expired).toBe(true);
    expect(smooth.expireReason).toBe('max_answers');

    // Slow last-second rescues also mark participants as struggling
    let slow = createQuestionLifecycle({
      alivePlayers: 3,
      poolSize: 'open',
      estimatedAnswerCount: 140,
      seed: 12,
    });
    for (let i = 0; i < slow.maxAnswers; i++) {
      slow = recordQuestionOutcome(slow, 'valid', { responseRatioRemaining: 0.12 });
    }
    expect(slow.isStruggling).toBe(true);
    expect(slow.expired).toBe(true);
    expect(slow.expireReason).toBe('max_answers');
  });
});
