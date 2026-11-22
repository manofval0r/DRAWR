import { describe, expect, it } from 'vitest';
import {
  BOT_PERSONAS,
  LOKI_MAX_SHRINK_RATIO,
  LOKI_MAX_VP_MULTIPLIER,
  LOKI_TURN_FLOOR_MS,
  computeBotTurnTiming,
  computeLokiClockShrinkMs,
  pickBotQuip,
} from '../bots';

describe('Two-bot system (Valor & Loki)', () => {
  it('defines Valor (formerly Amina) and Loki personas with distinct styles and VP bonuses', () => {
    expect(BOT_PERSONAS.valor.name).toBe('Valor');
    expect(BOT_PERSONAS.valor.formerName).toBe('Amina');
    expect(BOT_PERSONAS.valor.difficulty).toBe('chill');
    expect(BOT_PERSONAS.valor.maxVpBonusMultiplier).toBe(1.0);

    expect(BOT_PERSONAS.loki.name).toBe('Loki');
    expect(BOT_PERSONAS.loki.difficulty).toBe('rival');
    expect(BOT_PERSONAS.loki.maxVpBonusMultiplier).toBe(LOKI_MAX_VP_MULTIPLIER);
    expect(BOT_PERSONAS.loki.baseTypingSpeedMs).toBeLessThan(
      BOT_PERSONAS.valor.baseTypingSpeedMs,
    );
  });

  it('never shrinks the clock when the player is struggling or trailing Loki', () => {
    const res = computeLokiClockShrinkMs({
      baseTurnMs: 12_000,
      playerAvgResponseMs: 9_500,
      playerRarityPts: 14,
      lokiRarityPts: 28,
      playerStreak: 0,
      adaptabilityScore: 0.25,
    });

    expect(res.active).toBe(false);
    expect(res.shrinkMs).toBe(0);
    expect(res.effectiveTurnMs).toBe(12_000);
    expect(res.pressureLevel).toBe('idle');
  });

  it('shrinks the clock up to 32% max when player dominates, never dropping below 5500ms floor, and grants up to 1.35x VP bonus', () => {
    const dominant = computeLokiClockShrinkMs({
      baseTurnMs: 14_000,
      playerAvgResponseMs: 2_100,
      playerRarityPts: 85,
      lokiRarityPts: 30,
      playerStreak: 6,
      adaptabilityScore: 0.98,
    });

    expect(dominant.active).toBe(true);
    expect(dominant.shrinkRatio).toBeLessThanOrEqual(LOKI_MAX_SHRINK_RATIO);
    expect(dominant.shrinkMs).toBeGreaterThan(0);
    expect(dominant.effectiveTurnMs).toBeGreaterThanOrEqual(LOKI_TURN_FLOOR_MS);
    expect(dominant.vpBonusMultiplier).toBeGreaterThan(1.2);
    expect(dominant.vpBonusMultiplier).toBeLessThanOrEqual(LOKI_MAX_VP_MULTIPLIER);

    // Tight base clock must still respect the 5500ms hard floor
    const tightBase = computeLokiClockShrinkMs({
      baseTurnMs: 6_000,
      playerAvgResponseMs: 1_000,
      playerRarityPts: 90,
      lokiRarityPts: 20,
      playerStreak: 7,
      adaptabilityScore: 1.0,
    });
    expect(tightBase.effectiveTurnMs).toBe(LOKI_TURN_FLOOR_MS);
    expect(tightBase.shrinkMs).toBe(500);
  });

  it('generates dynamic memory-callback quips for both Valor and Loki', () => {
    const lokiPhantom = pickBotQuip({
      bot: 'loki',
      event: 'player_phantom',
      playerLastWord: 'Petrichor',
      playerLeading: true,
      seed: 0,
    });
    expect(lokiPhantom).toContain('Petrichor');

    const lokiMiss = pickBotQuip({
      bot: 'loki',
      event: 'player_miss',
      playerMissedWord: 'Atlantis',
      playerLeading: false,
      seed: 0,
    });
    expect(lokiMiss).toContain('Atlantis');

    const valorRare = pickBotQuip({
      bot: 'valor',
      event: 'player_rare',
      playerLastWord: 'Eswatini',
      playerLeading: true,
      seed: 0,
    });
    expect(valorRare).toContain('Eswatini');

    const valorTip = pickBotQuip({
      bot: 'valor',
      event: 'practice_tip',
      seed: 1,
    });
    expect(valorTip.length).toBeGreaterThan(15);
  });

  it('budgets Valor and Loki typing timing inside tight turn clocks even for long multi-word answers', () => {
    const longAnswerLen = 'Cavalier King Charles Spaniel'.length; // 29 chars
    const valorTight = computeBotTurnTiming({
      bot: 'valor',
      answerLength: longAnswerLen,
      turnDurationMs: 5500,
    });
    const lokiTight = computeBotTurnTiming({
      bot: 'loki',
      answerLength: longAnswerLen,
      turnDurationMs: 5500,
    });

    // Neither bot may bleed past 80% of the turn clock on a valid answer
    expect(valorTight.totalEstimatedMs).toBeLessThan(5500 * 0.8);
    expect(lokiTight.totalEstimatedMs).toBeLessThan(5500 * 0.7);
    expect(lokiTight.totalEstimatedMs).toBeLessThan(valorTight.totalEstimatedMs);
  });
});
