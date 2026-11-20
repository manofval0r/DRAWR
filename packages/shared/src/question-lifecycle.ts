import type { PoolSize } from './types';

export interface LifecycleConfig {
  tightMultiplier: number;
  tightMin: number;
  tightMax: number;
  tightPoolRatioCap: number;
  tightFailsBeforeGrace: number;

  mediumMultiplier: number;
  mediumMin: number;
  mediumMax: number;
  mediumFailsBeforeGrace: number;

  openMultiplier: number;
  openMin: number;
  openMax: number;
  openFailLimit: number;

  graceTurnsAfterFailThreshold: number;
  pressureStartRatio: number;
  pressureStepMs: number;
  minTurnDurationMs: number;
}

export const DEFAULT_LIFECYCLE_CONFIG: LifecycleConfig = {
  tightMultiplier: 0.75,
  tightMin: 3,
  tightMax: 8,
  tightPoolRatioCap: 0.7,
  tightFailsBeforeGrace: 1,

  mediumMultiplier: 1.4,
  mediumMin: 5,
  mediumMax: 14,
  mediumFailsBeforeGrace: 2,

  openMultiplier: 2.0,
  openMin: 6,
  openMax: 20,
  openFailLimit: 3,

  graceTurnsAfterFailThreshold: 1,
  pressureStartRatio: 0.65,
  pressureStepMs: 1_000,
  minTurnDurationMs: 4_500,
};

export interface QuestionLifecycleInput {
  alivePlayers: number;
  poolSize: PoolSize;
  estimatedAnswerCount: number;
  seed?: number;
  config?: LifecycleConfig;
}

export interface QuestionLifecycleState {
  alivePlayers: number;
  poolSize: PoolSize;
  maxAnswers: number;
  validAnswers: number;
  failures: number;
  graceTurnsRemaining: number | null;
  expired: boolean;
  expireReason: 'max_answers' | 'grace_exhausted' | 'fail_limit' | null;
  config: LifecycleConfig;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function seededJitter(seed: number, minOffset: number, maxOffset: number): number {
  const span = maxOffset - minOffset + 1;
  const hash = Math.abs(Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b)) % span;
  return minOffset + hash;
}

export function computeQuestionMaxAnswers({
  alivePlayers,
  poolSize,
  estimatedAnswerCount,
  seed = Date.now(),
  config = DEFAULT_LIFECYCLE_CONFIG,
}: QuestionLifecycleInput): number {
  const players = clamp(Math.floor(alivePlayers), 2, 10);

  if (poolSize === 'tight') {
    const raw = Math.round(players * config.tightMultiplier) + seededJitter(seed, -1, 1);
    const poolCeiling = Math.max(
      config.tightMin,
      Math.floor(estimatedAnswerCount * config.tightPoolRatioCap),
    );
    return clamp(raw, config.tightMin, Math.min(config.tightMax, poolCeiling));
  }

  if (poolSize === 'medium') {
    const raw = Math.round(players * config.mediumMultiplier) + seededJitter(seed, -1, 2);
    const poolCeiling = Math.max(config.mediumMin, Math.floor(estimatedAnswerCount * 0.8));
    return clamp(raw, config.mediumMin, Math.min(config.mediumMax, poolCeiling));
  }

  const raw = Math.round(players * config.openMultiplier) + seededJitter(seed, -2, 2);
  return clamp(raw, config.openMin, config.openMax);
}

export function createQuestionLifecycle(
  input: QuestionLifecycleInput,
): QuestionLifecycleState {
  const config = input.config ?? DEFAULT_LIFECYCLE_CONFIG;
  return {
    alivePlayers: clamp(Math.floor(input.alivePlayers), 2, 10),
    poolSize: input.poolSize,
    maxAnswers: computeQuestionMaxAnswers(input),
    validAnswers: 0,
    failures: 0,
    graceTurnsRemaining: null,
    expired: false,
    expireReason: null,
    config,
  };
}

export function recordQuestionOutcome(
  state: QuestionLifecycleState,
  outcome: 'valid' | 'fail',
): QuestionLifecycleState {
  if (state.expired) return state;

  const validAnswers = state.validAnswers + (outcome === 'valid' ? 1 : 0);
  const failures = state.failures + (outcome === 'fail' ? 1 : 0);

  // If already in grace mode, this turn consumes a grace turn
  if (state.graceTurnsRemaining !== null) {
    const nextGrace = state.graceTurnsRemaining - 1;
    if (nextGrace <= 0) {
      return {
        ...state,
        validAnswers,
        failures,
        graceTurnsRemaining: 0,
        expired: true,
        expireReason: 'grace_exhausted',
      };
    }
    return {
      ...state,
      validAnswers,
      failures,
      graceTurnsRemaining: nextGrace,
    };
  }

  if (validAnswers >= state.maxAnswers) {
    return {
      ...state,
      validAnswers,
      failures,
      expired: true,
      expireReason: 'max_answers',
    };
  }

  if (outcome === 'fail') {
    if (state.poolSize === 'tight' && failures >= state.config.tightFailsBeforeGrace) {
      return {
        ...state,
        validAnswers,
        failures,
        graceTurnsRemaining: state.config.graceTurnsAfterFailThreshold,
      };
    }
    if (state.poolSize === 'medium' && failures >= state.config.mediumFailsBeforeGrace) {
      return {
        ...state,
        validAnswers,
        failures,
        graceTurnsRemaining: state.config.graceTurnsAfterFailThreshold,
      };
    }
    if (state.poolSize === 'open' && failures >= state.config.openFailLimit) {
      return {
        ...state,
        validAnswers,
        failures,
        expired: true,
        expireReason: 'fail_limit',
      };
    }
  }

  return {
    ...state,
    validAnswers,
    failures,
  };
}

export function getEffectiveTurnDurationMs(
  state: QuestionLifecycleState,
  baseTurnDurationMs: number,
  bonusTimeMs: number,
): number {
  let effective = baseTurnDurationMs;

  if (state.poolSize === 'open') {
    const threshold = Math.ceil(state.maxAnswers * state.config.pressureStartRatio);
    if (state.validAnswers >= threshold) {
      const over = state.validAnswers - threshold;
      const stepEvery = Math.max(2, Math.floor(state.alivePlayers / 2));
      const trims = Math.floor(over / stepEvery) + 1;
      effective = Math.max(
        state.config.minTurnDurationMs,
        baseTurnDurationMs - trims * state.config.pressureStepMs,
      );
    }
  }

  return effective + Math.max(0, bonusTimeMs);
}
