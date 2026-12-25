import { normalizeGuess } from './packs/phonetic';
export type BotPersonaId = 'valor' | 'loki';

export type BotLevel = 'rookie' | 'valor' | 'loki';

/** One table for the server's bots and on-device practice. Rarity is the band a bot reaches for. */
export const BOT_LEVELS: Record<
  BotLevel,
  { name: string; findRate: number; fumbleRate: number; medianMs: number; minRarity: number; maxRarity: number }
> = {
  rookie: { name: 'Rookie', findRate: 0.65, fumbleRate: 0.2, medianMs: 11_000, minRarity: 0, maxRarity: 0.35 },
  valor: { name: 'Valor', findRate: 0.82, fumbleRate: 0.1, medianMs: 8_000, minRarity: 0.35, maxRarity: 0.65 },
  loki: { name: 'Loki', findRate: 0.93, fumbleRate: 0.04, medianMs: 6_000, minRarity: 0.65, maxRarity: 1 },
};

/** Decides one bot turn: what it answers (if anything), whether it slips first, and when. */
export function planBotAnswer<A extends { canonical: string; baseRarityScore: number }>(input: {
  level: BotLevel;
  answers: readonly A[];
  usedKeys: ReadonlySet<string>;
  turnDurationMs: number;
  random?: () => number;
}): { answer: A | null; fumble: boolean; delayMs: number } {
  const { level, answers, usedKeys, turnDurationMs, random = Math.random } = input;
  const bot = BOT_LEVELS[level];
  const open = answers.filter((a) => !usedKeys.has(normalizeGuess(a.canonical)));
  const band = open.filter((a) => a.baseRarityScore >= bot.minRarity && a.baseRarityScore <= bot.maxRarity);
  const pool = band.length > 0 ? band : open;
  const answer = random() < bot.findRate ? (pool[Math.floor(random() * pool.length)] ?? null) : null;
  const fumble = random() < bot.fumbleRate;
  // Median at r = 0.5, with a long tail so it doesn't answer like clockwork.
  const delayMs = Math.round(Math.min(turnDurationMs * 0.85, bot.medianMs * (0.6 + 1.6 * random() ** 2)));
  return { answer, fumble, delayMs };
}

export interface BotPersonaMeta {
  id: BotPersonaId;
  name: string;
  formerName?: string;
  title: string;
  tagline: string;
  difficulty: 'chill' | 'rival';
  accent: string;
  baseTypingSpeedMs: number;
  maxVpBonusMultiplier: number;
}

export const LOKI_MAX_SHRINK_RATIO = 0.32;
export const LOKI_TURN_FLOOR_MS = 5500;
export const LOKI_MIN_VP_MULTIPLIER = 1.1;
export const LOKI_MAX_VP_MULTIPLIER = 1.35;

export const BOT_PERSONAS: Record<BotPersonaId, BotPersonaMeta> = {
  valor: {
    id: 'valor',
    name: 'Valor',
    formerName: 'Amina',
    title: 'Steady Desk Partner',
    tagline: 'Smart, conservative, and easy-going. Built for Solo warm-ups and calm practice desks.',
    difficulty: 'chill',
    accent: '#2f7a44',
    baseTypingSpeedMs: 3600,
    maxVpBonusMultiplier: 1.0,
  },
  loki: {
    id: 'loki',
    name: 'Loki',
    title: 'Razor-Sharp Rival',
    tagline: 'Fast-typing trickster who siphons your clock when you get hot — and pays up to 1.35x VPs if you break him.',
    difficulty: 'rival',
    accent: '#c53a27',
    baseTypingSpeedMs: 1900,
    maxVpBonusMultiplier: LOKI_MAX_VP_MULTIPLIER,
  },
};

export interface LokiClockShrinkInput {
  baseTurnMs: number;
  playerAvgResponseMs: number;
  playerRarityPts: number;
  lokiRarityPts: number;
  playerStreak: number;
  /** 0..1 score reflecting how well the player adapts across categories / rarity tiers */
  adaptabilityScore: number;
}

export interface LokiClockShrinkResult {
  effectiveTurnMs: number;
  shrinkMs: number;
  shrinkRatio: number;
  active: boolean;
  pressureLevel: 'idle' | 'warming' | 'siphon' | 'overdrive';
  /** Up to 1.35x VP bonus multiplier on victory against Loki */
  vpBonusMultiplier: number;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

/**
 * Computes Loki's adaptive clock shrink.
 * ONLY trims time (up to 32% max, never below the 5500ms floor) when the player
 * is performing strongly (fast responses, high adaptability, strong streak, or leading Loki in rarity points).
 */
export function computeLokiClockShrinkMs(input: LokiClockShrinkInput): LokiClockShrinkResult {
  const baseTurnMs = Math.max(1000, Math.round(input.baseTurnMs));
  const avgResp = Math.max(0, input.playerAvgResponseMs);
  const playerPts = Math.max(0, input.playerRarityPts);
  const lokiPts = Math.max(0, input.lokiRarityPts);
  const streak = Math.max(0, Math.floor(input.playerStreak));
  const adapt = clamp01(input.adaptabilityScore);

  // 1. Speed signal: triggers when player answers noticeably faster than 60% of the clock
  const fastThreshold = baseTurnMs * 0.6;
  const peakThreshold = baseTurnMs * 0.22;
  let speedScore = 0;
  if (avgResp > 0 && avgResp < fastThreshold) {
    speedScore = clamp01((fastThreshold - avgResp) / Math.max(1, fastThreshold - peakThreshold));
  }

  // 2. Rarity lead signal: triggers only when leading Loki in rarity points
  const leadMargin = playerPts - lokiPts;
  const leadScore = leadMargin > 0 ? clamp01(leadMargin / Math.max(20, lokiPts * 0.5 || 20)) : 0;

  // 3. Adaptability signal: triggers above 0.50 adaptability
  const adaptScore = adapt > 0.5 ? clamp01((adapt - 0.5) / 0.5) : 0;

  // 4. Streak signal: triggers at streak >= 2
  const streakScore = streak >= 2 ? clamp01((streak - 1) / 5) : 0;

  // Gate: do NOT punish struggling or trailing players
  const playerIsStrong =
    leadMargin > 0 || speedScore >= 0.35 || adaptScore >= 0.35 || streak >= 3;

  if (!playerIsStrong || baseTurnMs <= LOKI_TURN_FLOOR_MS) {
    return {
      effectiveTurnMs: baseTurnMs,
      shrinkMs: 0,
      shrinkRatio: 0,
      active: false,
      pressureLevel: 'idle',
      vpBonusMultiplier: LOKI_MIN_VP_MULTIPLIER,
    };
  }

  const weightedIntensity = clamp01(
    leadScore * 0.34 + speedScore * 0.30 + adaptScore * 0.22 + streakScore * 0.14,
  );
  const targetRatio = Math.min(LOKI_MAX_SHRINK_RATIO, weightedIntensity * LOKI_MAX_SHRINK_RATIO);
  const rawShrinkMs = Math.round(baseTurnMs * targetRatio);
  const effectiveTurnMs = Math.max(LOKI_TURN_FLOOR_MS, baseTurnMs - rawShrinkMs);
  const shrinkMs = Math.max(0, baseTurnMs - effectiveTurnMs);
  const actualRatio = baseTurnMs > 0 ? Number((shrinkMs / baseTurnMs).toFixed(4)) : 0;

  const active = shrinkMs > 0;
  const pressureLevel: LokiClockShrinkResult['pressureLevel'] = !active
    ? 'idle'
    : actualRatio >= 0.24
      ? 'overdrive'
      : actualRatio >= 0.12
        ? 'siphon'
        : 'warming';

  const bonusSpan = LOKI_MAX_VP_MULTIPLIER - LOKI_MIN_VP_MULTIPLIER;
  const vpBonusMultiplier = Number(
    Math.min(
      LOKI_MAX_VP_MULTIPLIER,
      LOKI_MIN_VP_MULTIPLIER + (actualRatio / LOKI_MAX_SHRINK_RATIO) * bonusSpan,
    ).toFixed(2),
  );

  return {
    effectiveTurnMs,
    shrinkMs,
    shrinkRatio: actualRatio,
    active,
    pressureLevel,
    vpBonusMultiplier,
  };
}

export interface BotTurnTimingInput {
  bot: BotPersonaId | 'other';
  answerLength: number;
  turnDurationMs: number;
  difficulty?: 'casual' | 'sharp' | 'grandmaster';
}

export interface BotTurnTimingResult {
  thinkMs: number;
  keystrokeMs: number;
  commitMs: number;
  totalEstimatedMs: number;
}

/**
 * Budgets a bot's think delay, per-character keystroke speed, and commit delay
 * against the active turn clock so bots never accidentally time out mid-word on
 * long multi-word answers (e.g. "Cavalier King Charles Spaniel") or tight clocks.
 */
export function computeBotTurnTiming(input: BotTurnTimingInput): BotTurnTimingResult {
  const chars = Math.max(1, Math.floor(input.answerLength));
  const turnMs = Math.max(3000, Math.round(input.turnDurationMs));

  const isLoki = input.bot === 'loki';
  const isValor = input.bot === 'valor';

  const baseThink = isLoki
    ? 680
    : isValor
      ? 1350
      : input.difficulty === 'grandmaster'
        ? 850
        : input.difficulty === 'casual'
          ? 1850
          : 1300;
  const baseKey = isLoki
    ? 78
    : isValor
      ? 125
      : input.difficulty === 'grandmaster'
        ? 95
        : input.difficulty === 'casual'
          ? 155
          : 120;
  const commitMs = isLoki ? 160 : 240;

  // Hard ceiling: bot must finish well inside the turn clock (never bleed into grace)
  const maxTotalMs = Math.max(2200, Math.floor(turnMs * (isLoki ? 0.58 : 0.72)));
  const rawTotal = baseThink + chars * baseKey + commitMs;

  if (rawTotal <= maxTotalMs) {
    return {
      thinkMs: baseThink,
      keystrokeMs: baseKey,
      commitMs,
      totalEstimatedMs: rawTotal,
    };
  }

  const thinkMs = Math.min(baseThink, Math.floor(maxTotalMs * 0.28));
  const availableForTyping = Math.max(400, maxTotalMs - thinkMs - commitMs);
  const keystrokeMs = Math.max(28, Math.floor(availableForTyping / chars));
  return {
    thinkMs,
    keystrokeMs,
    commitMs,
    totalEstimatedMs: thinkMs + chars * keystrokeMs + commitMs,
  };
}

export type BotQuipEvent =
  | 'match_start'
  | 'player_common'
  | 'player_clever'
  | 'player_rare'
  | 'player_phantom'
  | 'player_miss'
  | 'player_timeout'
  | 'clock_shrink'
  | 'bot_turn'
  | 'player_win'
  | 'bot_win'
  | 'practice_tip';

export interface PickBotQuipInput {
  bot: BotPersonaId;
  event: BotQuipEvent;
  playerLastWord?: string | null;
  playerMissedWord?: string | null;
  playerLeading?: boolean;
  seed?: number;
}

function cleanWord(word?: string | null): string | null {
  const trimmed = word?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

function chooseLine(lines: string[], seed?: number): string {
  if (lines.length === 0) return '';
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    const idx = Math.abs(Math.floor(seed)) % lines.length;
    return lines[idx]!;
  }
  const idx = Math.floor(Math.random() * lines.length);
  return lines[idx]!;
}

export function pickBotQuip(input: PickBotQuipInput): string {
  const last = cleanWord(input.playerLastWord);
  const missed = cleanWord(input.playerMissedWord);
  const leading = Boolean(input.playerLeading);

  if (input.bot === 'valor') {
    switch (input.event) {
      case 'match_start':
        return chooseLine(
          [
            'Fresh slate. Take clean lines first and find your pace.',
            'Welcome to the desk. Reach for deeper cuts when ready.',
            'Good to share a desk. Let us see what rare ink shows up.',
          ],
          input.seed,
        );
      case 'player_common':
        return chooseLine(
          [
            last ? `"${last}" keeps you safe. Go one step rarer next.` : 'Safe pick. Keeps your streak alive.',
            'Solid footing. Now swing for a rarer cut.',
          ],
          input.seed,
        );
      case 'player_clever':
        return chooseLine(
          [
            last ? `Nice read with "${last}". Clean pace.` : 'Clever pull — right in the sweet spot.',
            'Sharp recall. You are finding the quieter corners.',
          ],
          input.seed,
        );
      case 'player_rare':
      case 'player_phantom':
        return chooseLine(
          [
            last ? `"${last}" is a genuine deep cut. Well played.` : 'Outstanding pull under a live clock.',
            last ? `Did not even have "${last}" on my pad. Bravo.` : 'Rare ink on the board. Trust that instinct.',
          ],
          input.seed,
        );
      case 'player_miss':
        return chooseLine(
          [
            missed ? `"${missed}" missed — tweak it or grab a clean match.` : 'Shake it off. Grab the next clean word.',
            'No harm done. Steady breath and try again.',
          ],
          input.seed,
        );
      case 'player_timeout':
        return chooseLine(
          [
            'Clock slipped away. Bank a quick word early if tight.',
            'Tough buzzer. Keep the next answer short and certain.',
          ],
          input.seed,
        );
      case 'clock_shrink':
        return 'No clock tricks on my desk — take your full turn.';
      case 'bot_turn':
        return chooseLine(
          [
            'Taking a modest line and leaving deeper cuts open.',
            'Jotting a steady word to keep the round moving.',
          ],
          input.seed,
        );
      case 'player_win':
        return chooseLine(
          [
            last ? `Closing with "${last}" sealed it cleanly.` : 'Great round. Sharper every wave.',
            'You owned the board. Ready for Loki when you want heat.',
          ],
          input.seed,
        );
      case 'bot_win':
        return chooseLine(
          [
            'Edged that one on patience. Run it back.',
            'Close desk. One rarer pull flips that whole match.',
          ],
          input.seed,
        );
      case 'practice_tip':
        return chooseLine(
          [
            'Tip: one Obscure word outscores three safe ones.',
            'Tip: aliases and shorthand count too.',
            'Tip: ahead on leaves? Swing for Phantom ink.',
          ],
          input.seed,
        );
    }
  }

  // Loki — razor-sharp rival with crisp, never-truncated taunts
  switch (input.event) {
    case 'match_start':
      return chooseLine(
        [
          'Stretch your thumbs. I never leave rare words behind.',
          'Play safe and I outscore you. Get hot and I steal time.',
          'Valor was warm-up. Let us test your nerves on my clock.',
        ],
        input.seed,
      );
    case 'player_common':
      return chooseLine(
        [
          last ? `"${last}"? Textbook trivia. Dig deeper.` : 'Safe trivia. Keep that up and I will lap you.',
          leading && last ? `Leading with "${last}"? Try something rare.` : 'Safe ink buys survival, not respect.',
        ],
        input.seed,
      );
    case 'player_clever':
      return chooseLine(
        [
          last ? `"${last}" — alright, you are awake.` : 'Not bad. Almost interesting.',
          leading ? 'Holding the lead? Cute. Watch your clock.' : 'Better. Still chasing my dust.',
        ],
        input.seed,
      );
    case 'player_rare':
      return chooseLine(
        [
          last ? `Okay, "${last}" stung. Do not expect applause.` : 'Sharp pull. You have my attention now.',
          leading && last ? `"${last}" while ahead? Now do it faster.` : 'Obscure ink. Good — I was getting bored.',
        ],
        input.seed,
      );
    case 'player_phantom':
      return chooseLine(
        [
          last ? `"${last}"?! Fine — that was surgical.` : 'Phantom ink under my clock? Respect.',
          last ? `"${last}" earned a nod. Keep swinging.` : 'Begrudging respect. Most desks fold early.',
        ],
        input.seed,
      );
    case 'player_miss':
      return chooseLine(
        [
          missed ? `"${missed}"? Creative fiction, wrong board.` : 'Swung for glory, hit chalk dust.',
          missed ? `Still thinking about "${missed}"? Clock is moving.` : 'Missed. Your clover looks nervous.',
        ],
        input.seed,
      );
    case 'player_timeout':
      return chooseLine(
        [
          missed ? `Froze after "${missed}"? Brass waits for nobody.` : 'Buzzer beat you. Speed is half the game.',
          'Tick, tock, leaf gone. Type first, hesitate later.',
        ],
        input.seed,
      );
    case 'clock_shrink':
      return chooseLine(
        [
          last ? `Too cozy after "${last}"? Trimming your clock.` : 'Too hot — clock siphon engaged. Type faster.',
          leading ? 'Leading me? Let us see you on a shorter fuse.' : 'Nice rhythm. Testing it on a tighter spring.',
        ],
        input.seed,
      );
    case 'bot_turn':
      return chooseLine(
        [
          'Typed it before you finished reading the prompt.',
          'Watch how you pull rarity without breaking stride.',
        ],
        input.seed,
      );
    case 'player_win':
      return chooseLine(
        [
          last ? `"${last}" sealed it. Take the VP bounty.` : 'You broke my clock. Take your bonus VPs.',
          'Kept your nerve under a shrinking clock. Well played.',
        ],
        input.seed,
      );
    case 'bot_win':
      return chooseLine(
        [
          missed ? `Turned right when you whiffed "${missed}".` : 'Too quick, too deep. Warm up with Valor.',
          'Desk cleared. Bring more Phantoms next time.',
        ],
        input.seed,
      );
    case 'practice_tip':
      return 'Want my 1.35x VP bounty? Survive the clock siphon.';
  }
}
