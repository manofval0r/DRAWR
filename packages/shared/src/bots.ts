export type BotPersonaId = 'valor' | 'loki';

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
            'Fresh slate, steady breath. Take the clean lines first and build your rhythm.',
            'Welcome to the Practice Desk. No rush — reach for the deeper cuts when you feel ready.',
            'Good to share a desk with you. Let us see what rare ink turns up today.',
          ],
          input.seed,
        );
      case 'player_common':
        return chooseLine(
          [
            last
              ? `"${last}" keeps the clover safe. Next turn, try one step further off the beaten path.`
              : 'Safe pick — keeps your streak alive while you scan for rarer words.',
            'Solid footing. Safe answers buy you breathing room for the big rarity swings.',
          ],
          input.seed,
        );
      case 'player_clever':
        return chooseLine(
          [
            last
              ? `Nice read with "${last}". That is the exact pace that climbs the board.`
              : 'Clever pull — right in the sweet spot.',
            'Clean recall. You are starting to find the quieter corners of the deck.',
          ],
          input.seed,
        );
      case 'player_rare':
      case 'player_phantom':
        return chooseLine(
          [
            last
              ? `"${last}" was a genuine deep cut. That is desk-craft right there.`
              : 'Outstanding pull — hardly anyone reaches for that one under a live clock.',
            last
              ? `I did not even have "${last}" on my scratchpad. Well played.`
              : 'Rare ink on the board. Keep trusting that instinct.',
          ],
          input.seed,
        );
      case 'player_miss':
        return chooseLine(
          [
            missed
              ? `"${missed}" was close in spirit — shake it off and grab the next clean match.`
              : 'Happens to every sharp desk. Reset and focus on the next prompt.',
            'No harm done. Slow the fingers by half a beat and let the word settle.',
          ],
          input.seed,
        );
      case 'player_timeout':
        return chooseLine(
          [
            'Clock slipped away on that one. Bank an easy word early if the prompt feels tight.',
            'Tough buzzer. Keep your next answer short and certain to steady the tempo.',
          ],
          input.seed,
        );
      case 'clock_shrink':
        return 'No clock tricks on my desk — take your full turn and think clearly.';
      case 'bot_turn':
        return chooseLine(
          [
            'I will take a modest line here and leave the deeper cuts open for you.',
            'Let me jot down a steady answer so we keep the round moving.',
          ],
          input.seed,
        );
      case 'player_win':
        return chooseLine(
          [
            last
              ? `Well earned — closing with "${last}" sealed the desk cleanly.`
              : 'Great round. Your recall looked sharper every wave.',
            'You owned the chalkboard today. Ready for Loki whenever you want more heat.',
          ],
          input.seed,
        );
      case 'bot_win':
        return chooseLine(
          [
            'I edged this one out, mostly on patience. Run it back — you were right there.',
            'Close desk. One rarer pull in the middle waves flips that entire result.',
          ],
          input.seed,
        );
      case 'practice_tip':
        return chooseLine(
          [
            'Practice Desk tip: one Obscure word outscores three safe ones — mix safety with ambition.',
            'Practice Desk tip: watch the category phrasing closely; aliases and shorthand count too.',
            'Practice Desk tip: when you are ahead on leaves, swing for Phantom territory.',
          ],
          input.seed,
        );
    }
  }

  // Loki — razor-sharp rival with dynamic memory callbacks, roasts, and begrudging respect
  switch (input.event) {
    case 'match_start':
      return chooseLine(
        [
          'Hope you stretched your thumbs. I do not leave common words on the table.',
          'Welcome to my desk. Play safe and I outscore you; play fast and I steal your clock.',
          'Valor was the warm-up. Let us see how your Valoran Points hold up under real pressure.',
        ],
        input.seed,
      );
    case 'player_common':
      return chooseLine(
        [
          last
            ? `"${last}"? Really? That is textbook front-page trivia. Dig deeper.`
            : 'Play-it-safe trivia. Keep feeding me commons and I will lap you.',
          leading && last
            ? `Enjoying that lead with "${last}"? Try something the rest of the room has not memorized.`
            : 'Safe ink buys survival, not respect.',
        ],
        input.seed,
      );
    case 'player_clever':
      return chooseLine(
        [
          last
            ? `"${last}" — alright, you are awake. Let us turn the screws a little.`
            : 'Not bad. Almost interesting.',
          leading
            ? 'Holding the lead with clever pulls? Cute. Watch the timer.'
            : 'Better. Still chasing my dust, though.',
        ],
        input.seed,
      );
    case 'player_rare':
      return chooseLine(
        [
          last
            ? `Okay, "${last}" actually stung. Do not expect me to clap.`
            : 'Sharp pull. Fine — you have my full attention now.',
          leading && last
            ? `"${last}" while ahead? Alright, respect. Now do it with less air on the clock.`
            : 'Obscure ink. Good — I was getting bored.',
        ],
        input.seed,
      );
    case 'player_phantom':
      return chooseLine(
        [
          last
            ? `"${last}"?! Where did you even pull that from? Fine — that was elite.`
            : 'Phantom ink under my clock? I hate to admit it, that was surgical.',
          last
            ? `Alright, "${last}" earned a nod. Keep swinging like that and those bonus VPs are yours.`
            : 'Begrudging respect. Most desks fold before they ever find a cut that deep.',
        ],
        input.seed,
      );
    case 'player_miss':
      return chooseLine(
        [
          missed
            ? `"${missed}"? Creative fiction, wrong chalkboard.`
            : 'Swung for glory, hit pure chalk dust.',
          missed
            ? `Still thinking about "${missed}"? The timer does not grade on effort.`
            : 'Missed it. Careful — your clover is looking nervous.',
        ],
        input.seed,
      );
    case 'player_timeout':
      return chooseLine(
        [
          missed
            ? `Froze right after "${missed}"? The brass clock waits for nobody.`
            : 'Buzzer beat you. Speed is half the game on my side of the room.',
          'Tick, tock, leaf gone. Type first, hesitate later.',
        ],
        input.seed,
      );
    case 'clock_shrink':
      return chooseLine(
        [
          last
            ? `Getting comfortable after "${last}"? Let me trim a few seconds off your clock.`
            : 'You are playing too well — clock siphon engaged. Show me that speed now.',
          leading
            ? 'Leading me in rarity points? Cute. Let us see how you type with a shorter fuse.'
            : 'Nice rhythm. Let us test it under a tighter brass spring.',
        ],
        input.seed,
      );
    case 'bot_turn':
      return chooseLine(
        [
          'Already typed it before you finished reading the prompt.',
          'Watch closely — this is how you pull rarity without breaking stride.',
        ],
        input.seed,
      );
    case 'player_win':
      return chooseLine(
        [
          last
            ? `Closing on "${last}"... fine. Take the rival VP bonus. Rematch whenever you dare.`
            : 'You actually broke my clock. Take your bonus Valoran Points — you earned every one.',
          'Alright, I will give it to you: you kept your nerve when the timer shrank. Well played.',
        ],
        input.seed,
      );
    case 'bot_win':
      return chooseLine(
        [
          missed
            ? `The round turned the second you whiffed "${missed}". Come back sharper.`
            : 'Too quick, too deep. Warm up with Valor if the clock feels heavy.',
          'Desk cleared. Next time, bring more Phantoms and fewer safe guesses.',
        ],
        input.seed,
      );
    case 'practice_tip':
      return 'Want my 1.35x VP bounty? Out-score me in rarity and survive the clock siphon.';
  }
}
