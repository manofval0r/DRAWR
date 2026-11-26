import { describe, expect, it, vi } from 'vitest';
import {
  AnswerValidator,
  InMemoryDrawnOnceLedger,
  normalizeAnswer,
} from '../validator';
import { ALL_QUESTION_PACKS } from '../packs';

describe('Fast answer validator and Drawn Once ledger', () => {
  it('normalizes accents, punctuation, casing, and leading articles', () => {
    expect(normalizeAnswer('  The Matrix! ')).toBe('matrix');
    expect(normalizeAnswer('Kylian Mbappé')).toBe('kylian mbappe');
    expect(normalizeAnswer('Austria-Hungary')).toBe('austria hungary');
  });

  it('rejects duplicate answers in the same room even via aliases', async () => {
    const validator = new AnswerValidator(ALL_QUESTION_PACKS);
    const used = new Set<string>();

    const first = await validator.validate({
      questionId: 'countries-ending-a',
      rawInput: 'Nigeria',
      playerName: 'Tomi',
      usedCanonicalKeys: used,
      remainingMs: 6000,
    });
    expect(first.valid).toBe(true);
    if (first.valid) used.add(first.canonicalKey);

    const dup = await validator.validate({
      questionId: 'countries-ending-a',
      rawInput: 'nigeria!',
      playerName: 'Aisha',
      usedCanonicalKeys: used,
      remainingMs: 6000,
    });
    expect(dup.valid).toBe(false);
    if (!dup.valid) expect(dup.reason).toBe('duplicate');
  });

  it('matches minor mobile typos via fuzzy matching and stays under 20ms', async () => {
    const validator = new AnswerValidator(ALL_QUESTION_PACKS);
    const start = performance.now();

    const result = await validator.validate({
      questionId: 'countries-ending-a',
      rawInput: 'Andora', // missing one 'r'
      playerName: 'Aisha',
      usedCanonicalKeys: new Set(),
      remainingMs: 5000,
    });

    const elapsed = performance.now() - start;
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.canonical).toBe('Andorra');
    }
    expect(elapsed).toBeLessThan(20);
  });

  it('awards Drawn Once on first-ever ultra-rare draw, records firstDrawnBy, and drops to Phantom on 2nd draw', async () => {
    const ledger = new InMemoryDrawnOnceLedger();
    const validator = new AnswerValidator(ALL_QUESTION_PACKS, { ledger });

    const first = await validator.validate({
      questionId: 'countries-ending-a',
      rawInput: 'Andorra',
      playerName: 'Tomi',
      usedCanonicalKeys: new Set(),
      remainingMs: 1100,
    });

    expect(first.valid).toBe(true);
    if (first.valid) {
      expect(first.tier).toBe('drawn_once');
      expect(first.points).toBe(30);
      expect(first.firstDrawnBy).toBe('Tomi');
      expect(first.isBuzzerBeater).toBe(true);
    }

    const second = await validator.validate({
      questionId: 'countries-ending-a',
      rawInput: 'Andorra',
      playerName: 'Kofi',
      usedCanonicalKeys: new Set(),
      remainingMs: 6000,
    });

    expect(second.valid).toBe(true);
    if (second.valid) {
      expect(second.tier).toBe('phantom');
      expect(second.points).toBe(16);
      expect(second.firstDrawnBy).toBe('Tomi');
    }
  });

  it('uses optional LLM fallback on cache miss and writes through to local cache', async () => {
    const fallback = vi.fn(async () => ({
      valid: true,
      canonical: 'Abkhazia',
      baseRarityScore: 0.94,
    }));

    const validator = new AnswerValidator(ALL_QUESTION_PACKS, { fallback });

    const first = await validator.validate({
      questionId: 'countries-ending-a',
      rawInput: 'Abkhazia',
      playerName: 'Nadia',
      usedCanonicalKeys: new Set(),
      remainingMs: 4000,
    });
    expect(first.valid).toBe(true);
    expect(fallback).toHaveBeenCalledTimes(1);

    // Second lookup hits write-through cache without calling fallback again
    const second = await validator.validate({
      questionId: 'countries-ending-a',
      rawInput: 'abkhazia',
      playerName: 'Sam',
      usedCanonicalKeys: new Set(),
      remainingMs: 4000,
    });
    expect(second.valid).toBe(true);
    expect(fallback).toHaveBeenCalledTimes(1);
  });

  it('constructs lazily across all question packs under 200ms and builds per-question indices on demand', async () => {
    const start = performance.now();
    const validator = new AnswerValidator(ALL_QUESTION_PACKS);
    const constructMs = performance.now() - start;
    expect(constructMs).toBeLessThan(200);

    const unknown = await validator.validate({
      questionId: 'does-not-exist',
      rawInput: 'Anything',
      playerName: 'Nadia',
      usedCanonicalKeys: new Set(),
      remainingMs: 5000,
    });
    expect(unknown).toEqual({ valid: false, reason: 'unknown_question' });

    const hit = await validator.validate({
      questionId: 'korea-kdramas',
      rawInput: 'Squid Game',
      playerName: 'Nadia',
      usedCanonicalKeys: new Set(),
      remainingMs: 5000,
    });
    expect(hit.valid).toBe(true);
    if (hit.valid) {
      expect(hit.canonical).toBe('Squid Game');
    }
  });

  it('rejects non-person media parentheticals on famous_people before exactMap matching', async () => {
    const validator = new AnswerValidator(ALL_QUESTION_PACKS);

    const rejected = await validator.validate({
      questionId: 'people-v2-physicists',
      rawInput: 'Oppenheimer (film)',
      playerName: 'Tester',
      usedCanonicalKeys: new Set(),
      remainingMs: 10000,
    });
    expect(rejected).toEqual({ valid: false, reason: 'invalid' });

    const accepted = await validator.validate({
      questionId: 'people-v2-physicists',
      rawInput: 'Oppenheimer',
      playerName: 'Tester',
      usedCanonicalKeys: new Set(),
      remainingMs: 10000,
    });
    expect(accepted.valid).toBe(true);
    if (accepted.valid) {
      expect(accepted.canonical).toBe('J. Robert Oppenheimer');
    }
  });

  it('rejects non-music film/game/book parentheticals on music before exactMap matching', async () => {
    const validator = new AnswerValidator(ALL_QUESTION_PACKS);

    const rejected = await validator.validate({
      questionId: 'music-v2-movie-soundtrack-songs',
      rawInput: 'Ghostbusters (film)',
      playerName: 'Tester',
      usedCanonicalKeys: new Set(),
      remainingMs: 10000,
    });
    expect(rejected).toEqual({ valid: false, reason: 'invalid' });

    const accepted = await validator.validate({
      questionId: 'music-v2-movie-soundtrack-songs',
      rawInput: 'Ghostbusters',
      playerName: 'Tester',
      usedCanonicalKeys: new Set(),
      remainingMs: 10000,
    });
    expect(accepted.valid).toBe(true);
    if (accepted.valid) {
      expect(accepted.canonical).toBe('Ghostbusters');
    }
  });
});
