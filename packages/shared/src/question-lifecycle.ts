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

  minAnswersFloor: number;
  largePoolOpenMinEstimate: number;
  largePoolMediumMinEstimate: number;
  largePoolOpenHardMax: number;
  largePoolMediumHardMax: number;
  slowAnswerRatioThreshold: number;

  graceTurnsAfterFailThreshold: number;
  pressureStartRatio: number;
  pressureStepMs: number;
  minTurnDurationMs: number;
}

export const DEFAULT_LIFECYCLE_CONFIG: LifecycleConfig = {
  tightMultiplier: 1.15,
  tightMin: 5,
  tightMax: 14,
  tightPoolRatioCap: 0.85,
  tightFailsBeforeGrace: 1,

  mediumMultiplier: 1.8,
  mediumMin: 5,
  mediumMax: 24,
  mediumFailsBeforeGrace: 2,

  openMultiplier: 2.4,
  openMin: 5,
  openMax: 30,
  openFailLimit: 3,

  minAnswersFloor: 5,
  largePoolOpenMinEstimate: 40,
  largePoolMediumMinEstimate: 60,
  largePoolOpenHardMax: 60,
  largePoolMediumHardMax: 32,
  slowAnswerRatioThreshold: 0.28,

  graceTurnsAfterFailThreshold: 1,
  pressureStartRatio: 0.65,
  pressureStepMs: 1_000,
  minTurnDurationMs: 4_500,
};

export interface QuestionLifecycleInput {
  alivePlayers: number;
  poolSize: PoolSize;
  estimatedAnswerCount: number;
  questionNumber?: number;
  seed?: number;
  config?: LifecycleConfig;
}

export interface QuestionLifecycleState {
  alivePlayers: number;
  poolSize: PoolSize;
  estimatedAnswerCount: number;
  questionNumber: number;
  initialMaxAnswers: number;
  maxAnswers: number;
  validAnswers: number;
  failures: number;
  missCount: number;
  slowAnswersCount: number;
  extensionsUsed: number;
  isStruggling: boolean;
  graceTurnsRemaining: number | null;
  expired: boolean;
  expireReason: 'max_answers' | 'grace_exhausted' | 'fail_limit' | null;
  config: LifecycleConfig;
}

export interface OutcomeTelemetry {
  /** Fraction of turn clock remaining when valid answer arrived (0..1) */
  responseRatioRemaining?: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function seededJitter(seed: number, minOffset: number, maxOffset: number): number {
  const span = maxOffset - minOffset + 1;
  const hash = Math.abs(Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b)) % span;
  return minOffset + hash;
}

function computeStruggleFlag(
  failures: number,
  missCount: number,
  slowAnswersCount: number,
  alivePlayers: number,
): boolean {
  return (
    failures >= 1 ||
    missCount >= Math.max(3, alivePlayers) ||
    slowAnswersCount >= Math.max(2, Math.ceil(alivePlayers * 0.6))
  );
}

function getLargePoolHardCeiling(state: {
  poolSize: PoolSize;
  estimatedAnswerCount: number;
  initialMaxAnswers: number;
  maxAnswers: number;
  config: LifecycleConfig;
}): number {
  if (
    state.poolSize === 'open' &&
    state.estimatedAnswerCount >= state.config.largePoolOpenMinEstimate
  ) {
    return Math.min(
      state.config.largePoolOpenHardMax,
      Math.max(state.initialMaxAnswers, Math.floor(state.estimatedAnswerCount * 0.75)),
    );
  }
  if (
    state.poolSize === 'medium' &&
    state.estimatedAnswerCount >= state.config.largePoolMediumMinEstimate
  ) {
    return Math.min(
      state.config.largePoolMediumHardMax,
      Math.max(state.initialMaxAnswers, Math.floor(state.estimatedAnswerCount * 0.65)),
    );
  }
  return state.maxAnswers;
}

export function computeQuestionMaxAnswers({
  alivePlayers,
  poolSize,
  estimatedAnswerCount,
  questionNumber = 1,
  seed = Date.now(),
  config = DEFAULT_LIFECYCLE_CONFIG,
}: QuestionLifecycleInput): number {
  const players = clamp(Math.floor(alivePlayers), 2, 10);
  const est = Math.max(1, Math.floor(estimatedAnswerCount));
  const qNum = Math.max(1, Math.floor(questionNumber));
  const intensityMult = 1 + Math.min(0.45, (qNum - 1) * 0.08);
  const floor = est < 5 ? est : Math.max(5, config.minAnswersFloor);

  if (poolSize === 'tight') {
    const raw =
      Math.round(players * config.tightMultiplier * intensityMult + 2) +
      seededJitter(seed, 0, 1);
    const poolCeiling =
      est < 5 ? est : Math.max(floor, Math.floor(est * config.tightPoolRatioCap));
    return clamp(raw, Math.min(floor, poolCeiling), Math.min(config.tightMax, poolCeiling));
  }

  if (poolSize === 'medium') {
    const raw =
      Math.round(players * config.mediumMultiplier * intensityMult + 2) +
      seededJitter(seed, 0, 2);
    const poolCeiling = est < 5 ? est : Math.max(floor, Math.floor(est * 0.85));
    return clamp(raw, Math.min(floor, poolCeiling), Math.min(config.mediumMax, poolCeiling));
  }

  const raw =
    Math.round(players * config.openMultiplier * intensityMult + 2) +
    seededJitter(seed, 0, 2);
  const poolCeiling = est < 5 ? est : Math.max(floor, Math.floor(est * 0.85));
  return clamp(raw, Math.min(floor, poolCeiling), Math.min(config.openMax, poolCeiling));
}

export function createQuestionLifecycle(
  input: QuestionLifecycleInput,
): QuestionLifecycleState {
  const config = input.config ?? DEFAULT_LIFECYCLE_CONFIG;
  const maxAnswers = computeQuestionMaxAnswers(input);
  return {
    alivePlayers: clamp(Math.floor(input.alivePlayers), 2, 10),
    poolSize: input.poolSize,
    estimatedAnswerCount: Math.max(1, Math.floor(input.estimatedAnswerCount)),
    questionNumber: Math.max(1, Math.floor(input.questionNumber ?? 1)),
    initialMaxAnswers: maxAnswers,
    maxAnswers,
    validAnswers: 0,
    failures: 0,
    missCount: 0,
    slowAnswersCount: 0,
    extensionsUsed: 0,
    isStruggling: false,
    graceTurnsRemaining: null,
    expired: false,
    expireReason: null,
    config,
  };
}

export function recordQuestionMiss(
  state: QuestionLifecycleState,
): QuestionLifecycleState {
  if (state.expired) return state;
  const missCount = state.missCount + 1;
  const isStruggling = computeStruggleFlag(
    state.failures,
    missCount,
    state.slowAnswersCount,
    state.alivePlayers,
  );
  return {
    ...state,
    missCount,
    isStruggling,
  };
}

export function recordQuestionOutcome(
  state: QuestionLifecycleState,
  outcome: 'valid' | 'fail',
  telemetry?: OutcomeTelemetry,
): QuestionLifecycleState {
  if (state.expired) return state;

  const validAnswers = state.validAnswers + (outcome === 'valid' ? 1 : 0);
  const failures = state.failures + (outcome === 'fail' ? 1 : 0);
  const isSlowValid =
    outcome === 'valid' &&
    telemetry?.responseRatioRemaining !== undefined &&
    telemetry.responseRatioRemaining <= state.config.slowAnswerRatioThreshold;
  const slowAnswersCount = state.slowAnswersCount + (isSlowValid ? 1 : 0);
  const isStruggling = computeStruggleFlag(
    failures,
    state.missCount,
    slowAnswersCount,
    state.alivePlayers,
  );

  // If already in grace mode, this turn consumes a grace turn
  if (state.graceTurnsRemaining !== null) {
    const nextGrace = state.graceTurnsRemaining - 1;
    if (nextGrace <= 0) {
      return {
        ...state,
        validAnswers,
        failures,
        slowAnswersCount,
        isStruggling,
        graceTurnsRemaining: 0,
        expired: true,
        expireReason: 'grace_exhausted',
      };
    }
    return {
      ...state,
      validAnswers,
      failures,
      slowAnswersCount,
      isStruggling,
      graceTurnsRemaining: nextGrace,
    };
  }

  if (validAnswers >= state.maxAnswers) {
    const hardCeiling = getLargePoolHardCeiling(state);
    if (!isStruggling && state.maxAnswers < hardCeiling) {
      const step = Math.max(2, Math.ceil(state.alivePlayers * 0.5));
      const nextMax = Math.min(hardCeiling, state.maxAnswers + step);
      if (nextMax > state.maxAnswers) {
        return {
          ...state,
          validAnswers,
          failures,
          slowAnswersCount,
          isStruggling,
          maxAnswers: nextMax,
          extensionsUsed: state.extensionsUsed + 1,
        };
      }
    }
    return {
      ...state,
      validAnswers,
      failures,
      slowAnswersCount,
      isStruggling,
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
        slowAnswersCount,
        isStruggling,
        graceTurnsRemaining: state.config.graceTurnsAfterFailThreshold,
      };
    }
    if (state.poolSize === 'medium' && failures >= state.config.mediumFailsBeforeGrace) {
      return {
        ...state,
        validAnswers,
        failures,
        slowAnswersCount,
        isStruggling,
        graceTurnsRemaining: state.config.graceTurnsAfterFailThreshold,
      };
    }
    if (state.poolSize === 'open' && failures >= state.config.openFailLimit) {
      return {
        ...state,
        validAnswers,
        failures,
        slowAnswersCount,
        isStruggling,
        expired: true,
        expireReason: 'fail_limit',
      };
    }
  }

  return {
    ...state,
    validAnswers,
    failures,
    slowAnswersCount,
    isStruggling,
  };
}

export function getEffectiveTurnDurationMs(
  state: QuestionLifecycleState,
  baseTurnDurationMs: number,
  bonusTimeMs: number,
): number {
  let effective = baseTurnDurationMs;

  if (state.poolSize === 'open') {
    const threshold = Math.ceil(state.initialMaxAnswers * state.config.pressureStartRatio);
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
