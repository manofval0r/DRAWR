import {
  CachedLeaderboard,
  DEFAULT_STARTING_VP,
  DIFFICULTY_CLOCK,
  STARTING_CLOVER_LEAVES,
  applyCloverReward,
  BOT_LEVELS,
  planBotAnswer,
  type BotLevel,
  computeGraceDurationMs,
  computeTurnTimerPlan,
  createQuestionLifecycle,
  mixSeed,
  pickNextTurnPlayer,
  recordQuestionMiss,
  recordQuestionOutcome,
  resolveMatchWinners,
  shuffleQuestions,
  transferHostFifo,
  validateCircleCapacity,
  type CategoryId,
  type CircleConfig,
  type LeaderboardEntry,
  MASCOTS,
  type MascotId,
  type MatchWinners,
  type PlayerSeat,
  type QuestionLifecycleState,
  type RarityTier,
  type ServerMessage,
  type SpectatorSeat,
} from '@deepcut/shared';
import type { CuratedQuestion } from './packs/types';
import { getQuestionsForCategories } from './packs';
import type { AnswerValidator, ValidateAnswerResult } from './validator';

export interface InkStampMark {
  id: string;
  word: string;
  tier: RarityTier;
  playerName: string;
  firstDrawnBy: string;
}

/** Pause between Same Prompt rounds so everyone can read the reveal. */
export const ROUND_REVEAL_MS = 6_000;
const ROUND_MS = 30_000;

export interface RoundReveal {
  playerId: string;
  word: string;
  tier: RarityTier;
  points: number;
  /** Someone else gave the same answer, so it paid less. */
  shared: boolean;
}

interface LockedAnswer {
  key: string;
  word: string;
  tier: RarityTier;
  base: number;
  speed: number;
  ms: number;
}

export interface RoomSnapshot {
  /** Correct "who goes out next" calls per knocked-out player: a side title, not match points. */
  predictionScores: Record<string, number>;
  /** Who has voted for the next category (not what they chose). */
  voted: string[];
  /** Who each watcher thinks will win. */
  calls: Record<string, string>;
  /** Same Prompt only. `reveal` is the previous round; this round's words are never sent. */
  round: { number: number; of: number; locked: string[]; reveal: RoundReveal[] | null; revealed: { number: number; prompt: string } | null } | null;
  config: CircleConfig;
  hostId: string | null;
  status: 'waiting' | 'playing' | 'finished';
  seats: PlayerSeat[];
  spectators: SpectatorSeat[];
  activePlayerId: string | null;
  turnId: number;
  turnStartedAt: number | null;
  turnEndsAt: number | null;
  graceEndsAt: number | null;
  serverNow: number;
  turnDurationMs: number;
  graceDurationMs: number;
  currentQuestion: {
    id: string;
    category: CuratedQuestion['category'];
    text: string;
    poolSize: CuratedQuestion['poolSize'];
    maxAnswers: number;
    validAnswers: number;
    failures: number;
    extensionsUsed?: number;
    isStruggling?: boolean;
    graceTurnsRemaining: number | null;
    visualClue?: CuratedQuestion['visualClue'];
  } | null;
  standings: LeaderboardEntry[];
  inkMarks: InkStampMark[];
  winners: MatchWinners | null;
}

const isInt = (v: unknown, min: number, max: number) => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const CONFIG_CHECKS: Partial<Record<keyof CircleConfig, (v: unknown) => boolean>> = {
  title: (v) => typeof v === 'string' && v.length <= 60,
  isPublic: (v) => typeof v === 'boolean',
  minPlayers: (v) => isInt(v, 2, 10),
  maxPlayers: (v) => isInt(v, 2, 10),
  categories: (v) => Array.isArray(v) && v.length > 0 && v.length <= 20 && v.every((c) => typeof c === 'string' && c.length <= 30),
  mode: (v) => v === 'sequence' || v === 'random' || v === 'same_prompt',
  difficulty: (v) => typeof v === 'string' && Object.hasOwn(DIFFICULTY_CLOCK, v),
  rounds: (v) => isInt(v, 3, 10),
  baseTurnDurationMs: (v) => isInt(v, 5_000, 120_000),
};

/** A client's settings, limited to known fields. The room code is never taken from here. */
export function cleanConfig(patch: unknown): { config: Partial<CircleConfig>; invalid: string | null } {
  const config: Record<string, unknown> = {};
  let invalid: string | null = null;
  for (const [key, value] of Object.entries((patch ?? {}) as Record<string, unknown>)) {
    const check = CONFIG_CHECKS[key as keyof CircleConfig];
    if (!check || value === undefined) continue;
    if (check(value)) config[key] = value;
    else invalid = key;
  }
  return { config: config as Partial<CircleConfig>, invalid };
}

/** How long a Same Prompt round waits for someone whose connection dropped. */
const DROP_GRACE_MS = 5_000;

/** Network slack after the grace deadline before a submission counts as late. */
export const SUBMIT_LENIENCY_MS = 350;

export const isBotId = (playerId: string) => playerId.startsWith('bot_');
/** Ids look like bot_loki or bot_rookie_2; the middle part is the level. */
const botLevelOf = (playerId: string) => playerId.split('_')[1] as BotLevel;

export interface BotMove {
  turnId: number;
  playerId: string;
  delayMs: number;
  /** Null: the bot draws a blank and lets the clock run out. */
  answer: string | null;
  /** A used word the bot blurts first, like a person would; the room rejects it. */
  fumble: string | null;
}

export class CircleRoomEngine {
  private config: CircleConfig;
  private validator: AnswerValidator;
  private allPacks: CuratedQuestion[];
  private seats: PlayerSeat[] = [];
  private spectators: SpectatorSeat[] = [];
  private hostId: string | null = null;
  private status: 'waiting' | 'playing' | 'finished' = 'waiting';
  private activePlayerId: string | null = null;
  private turnId = 0;
  private turnStartedAt: number | null = null;
  private turnEndsAt: number | null = null;
  private graceEndsAt: number | null = null;
  private turnDurationMs: number;
  private graceDurationMs = 2_200;
  private leaderboard: CachedLeaderboard;
  private questionPool: CuratedQuestion[] = [];
  private questionQueue: CuratedQuestion[] = [];
  private currentQuestion: CuratedQuestion | null = null;
  private questionNumber = 0;
  private lifecycle: QuestionLifecycleState | null = null;
  private usedCanonicalKeys = new Set<string>();
  private inkMarks: InkStampMark[] = [];
  private winners: MatchWinners | null = null;
  private seedCounter = 1;
  private pendingChecks = 0;
  /** Players with a check in flight: one at a time, so nobody can flood lookups or the ledger. */
  private checking = new Set<string>();
  private disconnectedAt = new Map<string, number>();
  private lastTickAt = 0;
  private watcherMascots = new Map<string, MascotId>();
  private locked = new Map<string, LockedAnswer>();
  /** Knocked-out players' side games. */
  private predictions = new Map<string, string>();
  private calls = new Map<string, string>();
  private predictionScores = new Map<string, number>();
  private votes = new Map<string, CategoryId>();
  private reveal: RoundReveal[] | null = null;
  private roundNumber = 0;
  /** Which round the reveal on screen belongs to: the next one has already begun. */
  private revealed: { number: number; prompt: string } | null = null;
  /** Set while the last round's answers are on show: when the match then ends. */
  private finishAt: number | null = null;
  /** Total time each player took to lock in; breaks point ties. */
  private answerMs = new Map<string, number>();
  private botQueue: Array<{ playerId: string; word: string; at: number }> = [];
  /** A turn in which we couldn't check an answer costs no leaf. */
  private uncheckedTurn = 0;
  /** Random order: who has had a turn this round. */
  private hadTurn = new Set<string>();
  private usedDisconnectPass = new Set<string>();
  /** Questions this room or its players have seen, oldest first. */
  private asked = new Set<string>();
  /** Counts matches in this room so each is rated once. */
  matchNumber = 0;
  /** Unique across restarts, so one match is never taken for another. */
  matchId = '';

  constructor(
    config: CircleConfig,
    validator: AnswerValidator,
    allPacks: CuratedQuestion[],
  ) {
    this.config = { ...config };
    this.validator = validator;
    this.allPacks = allPacks;
    this.turnDurationMs = config.baseTurnDurationMs;
    this.leaderboard = new CachedLeaderboard([]);
  }

  join(
    player: { playerId: string; username: string; mascot: MascotId; vp?: number; ola?: number; watch?: boolean },
    now = Date.now(),
  ): { ok: boolean; role?: 'player' | 'spectator'; reason?: string } {
    const incomingVp = player.vp ?? player.ola;
    // Comes straight off the socket and is sent to everyone in the room.
    const mascot = MASCOTS.includes(player.mascot) ? player.mascot : MASCOTS[0];
    const existing = this.seats.find((s) => s.playerId === player.playerId);
    if (existing) {
      existing.connected = true;
      // A lone host who dropped had nobody to hand the room to.
      if (!this.hostId && !isBotId(existing.playerId)) this.hostId = existing.playerId;
      existing.username = player.username;
      existing.mascot = mascot;
      if (incomingVp) {
        existing.vp = incomingVp;
        existing.ola = incomingVp;
      }
      return { ok: true, role: 'player' };
    }

    const watching = this.spectators.find((sp) => sp.playerId === player.playerId);
    // Once a match has started, newcomers cannot enter active seats — they spectate!
    if (this.status === 'playing' || player.watch) {
      this.watcherMascots.set(player.playerId, player.mascot);
      if (watching) watching.watch = player.watch;
      else {
        const rating = incomingVp ?? DEFAULT_STARTING_VP;
        this.spectators.push({
          playerId: player.playerId,
          username: player.username,
          vp: rating,
          ola: rating,
          joinedAt: now,
          watch: player.watch,
        });
      }
      return { ok: true, role: 'spectator' };
    }

    if (this.seats.length >= this.config.maxPlayers) {
      return { ok: false, reason: 'Circle is full.' };
    }

    if (watching) this.spectators = this.spectators.filter((sp) => sp !== watching);
    const rating = incomingVp ?? DEFAULT_STARTING_VP;
    const seat: PlayerSeat = {
      playerId: player.playerId,
      username: player.username,
      mascot,
      vp: rating,
      ola: rating,
      joinedAt: now,
      connected: true,
      readyForNext: true,
      leaves: STARTING_CLOVER_LEAVES,
      points: 0,
      lastWord: null,
      lastTier: null,
      liveTyping: '',
    };

    this.seats.push(seat);
    this.leaderboard.addPlayer(seat.playerId, seat.joinedAt);

    if (!this.hostId) {
      this.hostId = seat.playerId;
    }

    return { ok: true, role: 'player' };
  }

  /** Marks questions as seen: asked here, or reported by a joining player's device. */
  remember(ids: readonly string[]): void {
    for (const id of ids) {
      this.asked.delete(id);
      this.asked.add(id);
    }
    for (const id of this.asked) {
      if (this.asked.size <= 600) break;
      this.asked.delete(id);
    }
  }

  seenQuestionIds(): string[] {
    return [...this.asked];
  }

  private roundMs(): number {
    return Math.round(ROUND_MS * this.clockScale());
  }

  private startRound(at: number): void {
    this.finishAt = null;
    this.roundNumber += 1;
    this.turnId += 1;
    this.locked.clear();
    this.turnDurationMs = this.roundMs();
    this.graceDurationMs = 0;
    this.turnStartedAt = at;
    this.turnEndsAt = at + this.turnDurationMs;
    this.graceEndsAt = this.turnEndsAt;
    this.botQueue = [];
    for (const bot of this.seats.filter((s) => isBotId(s.playerId))) {
      const plan = planBotAnswer({
        level: botLevelOf(bot.playerId),
        answers: this.currentQuestion!.answers,
        usedKeys: new Set(),
        turnDurationMs: this.turnDurationMs,
        random: () => (this.nextSeed() >>> 0) / 2 ** 32,
      });
      if (plan.answer) this.botQueue.push({ playerId: bot.playerId, word: plan.answer.canonical, at: at + plan.delayMs });
    }
    this.botQueue.sort((a, b) => a.at - b.at);
  }

  private async lockAnswer(
    playerId: string,
    rawInput: string,
    receivedAt: number,
  ): Promise<ValidateAnswerResult & { retryAllowed?: boolean; stale?: boolean }> {
    const seat = this.seats.find((s) => s.playerId === playerId);
    if (
      this.status !== 'playing' || !seat || !this.currentQuestion || this.locked.has(playerId) ||
      receivedAt < this.turnStartedAt! || receivedAt > this.turnEndsAt! + SUBMIT_LENIENCY_MS
    ) {
      return { valid: false, reason: 'invalid', retryAllowed: false };
    }
    if (this.checking.has(playerId)) return { valid: false, reason: 'invalid', retryAllowed: false, stale: true };
    this.checking.add(playerId);
    const turnId = this.turnId;
    // Speed is measured by when the server got the answer, not by anything the client says.
    const ms = receivedAt - this.turnStartedAt!;
    const remaining = Math.max(0, this.turnEndsAt! - receivedAt);
    this.pendingChecks += 1;
    let result: ValidateAnswerResult;
    try {
      result = await this.validator.validate({
        questionId: this.currentQuestion.id,
        rawInput,
        playerName: seat.username,
        usedCanonicalKeys: new Set(),
        remainingMs: remaining,
        record: !isBotId(playerId),
      });
    } finally {
      this.pendingChecks -= 1;
      this.checking.delete(playerId);
    }
    if (this.turnId !== turnId || this.locked.has(playerId)) return { valid: false, reason: 'invalid', stale: true };
    if (!result.valid) return { ...result, retryAllowed: true };

    // Ten times the turn-mode scale so speed (up to half again) matters even on common answers.
    const base = result.points * 10;
    const speed = Math.round((base * 0.5 * remaining) / this.turnDurationMs);
    this.locked.set(playerId, { key: result.canonicalKey, word: result.canonical, tier: result.tier, base, speed, ms });
    this.score(seat, base + speed); // provisional until we know who shares it
    this.closeRoundIfDone(receivedAt);
    return { ...result, points: base + speed, retryAllowed: false };
  }

  private score(seat: PlayerSeat, delta: number): void {
    seat.points += delta;
    this.leaderboard.addPoints(seat.playerId, delta);
  }

  private closeRoundIfDone(now: number, timedOut = false): void {
    // Nothing to close while a reveal is on screen (a disconnect can land here).
    if (this.pendingChecks > 0 || this.status !== 'playing' || this.finishAt !== null || now < this.turnStartedAt!) return;
    // A blip shouldn't cost the round: a dropped player is waited for briefly.
    const waiting = this.seats.some(
      (s) => !this.locked.has(s.playerId) && (s.connected || now - this.disconnectedAt.get(s.playerId)! < DROP_GRACE_MS),
    );
    if (waiting && !timedOut) return;

    const uses = new Map<string, number>();
    for (const a of this.locked.values()) uses.set(a.key, (uses.get(a.key) ?? 0) + 1);
    this.revealed = { number: this.roundNumber, prompt: this.currentQuestion!.text };
    this.reveal = [...this.locked].map(([playerId, a]) => {
      const shared = uses.get(a.key)! > 1;
      // A shared answer keeps half its rarity points and its speed bonus.
      const points = (shared ? Math.ceil(a.base / 2) : a.base) + a.speed;
      const seat = this.seats.find((s) => s.playerId === playerId)!;
      this.score(seat, points - (a.base + a.speed));
      seat.lastWord = a.word;
      seat.lastTier = a.tier;
      this.answerMs.set(playerId, (this.answerMs.get(playerId) ?? 0) + a.ms);
      return { playerId, word: a.word, tier: a.tier, points, shared };
    });

    if (this.roundNumber >= Math.max(3, Math.min(10, this.config.rounds ?? 5))) {
      this.holdFinalReveal(now);
      return;
    }
    this.drawNextQuestion();
    this.startRound(now + ROUND_REVEAL_MS);
  }

  /** The app shows the reveal while more time is left than a turn lasts, so keep both true until the end. */
  private holdFinalReveal(now: number): void {
    this.locked.clear();
    this.botQueue = [];
    this.turnId += 1;
    this.finishAt = now + ROUND_REVEAL_MS;
    this.turnDurationMs = 1;
    // Past the finish, so the countdown can't run out on screen before the result arrives.
    this.turnStartedAt = this.turnEndsAt = this.graceEndsAt = this.finishAt + 2_000;
  }

  private finishSamePrompt(): void {
    this.finishAt = null;
    this.status = 'finished';
    this.clearTurnClockTimestamps();
    this.locked.clear();
    // Most points; a tie goes to whoever locked in faster overall, then who joined first.
    const [best] = [...this.seats].sort(
      (a, b) =>
        b.points - a.points ||
        (this.answerMs.get(a.playerId) ?? Infinity) - (this.answerMs.get(b.playerId) ?? Infinity) ||
        a.joinedAt - b.joinedAt,
    );
    const winnerId = best?.playerId ?? null;
    this.winners = { winnerId, rarityWinnerId: winnerId, survivorWinnerId: null };
  }

  /** When the server should next call `tick`; null outside a Same Prompt match. */
  nextWakeAt(): number | null {
    if (this.config.mode !== 'same_prompt' || this.status !== 'playing') return null;
    const dropGrace = this.seats
      .filter((s) => !s.connected && !this.locked.has(s.playerId))
      .map((s) => this.disconnectedAt.get(s.playerId)! + DROP_GRACE_MS)
      .filter((at) => at > this.lastTickAt);
    return this.finishAt ?? Math.min(this.botQueue[0]?.at ?? Infinity, this.turnEndsAt! + SUBMIT_LENIENCY_MS, ...dropGrace);
  }

  /** Plays due bot answers and closes the round once its clock has run out. */
  async tick(now = Date.now()): Promise<void> {
    if (this.nextWakeAt() === null) return;
    this.lastTickAt = now;
    if (this.finishAt !== null) {
      if (now >= this.finishAt) this.finishSamePrompt();
      return;
    }
    while (this.botQueue[0] && this.botQueue[0].at <= now && this.status === 'playing') {
      const { playerId, word, at } = this.botQueue.shift()!;
      await this.lockAnswer(playerId, word, at);
    }
    if (this.status !== 'playing' || this.finishAt !== null || now < this.turnStartedAt!) return;
    this.closeRoundIfDone(now, now >= this.turnEndsAt! + SUBMIT_LENIENCY_MS);
  }

  /** Friendly calls on who will win: nothing is staked. Only people who aren't playing, until two are left. */
  callWinner(callerId: string, targetId: string): { ok: boolean } {
    const seat = this.seats.find((s) => s.playerId === callerId);
    const open = this.status === 'playing' && this.config.mode !== 'same_prompt' && this.seats.filter((s) => s.leaves > 0).length > 2;
    const watching = seat ? seat.leaves === 0 : this.spectators.some((s) => s.playerId === callerId);
    if (!open || !watching || !this.seats.some((s) => s.playerId === targetId)) return { ok: false };
    this.calls.set(callerId, targetId);
    return { ok: true };
  }

  private reopenLobby(): void {
    if (this.status !== 'finished') return;
    this.status = 'waiting';
    this.winners = null;
  }

  addBot(requesterId: string, level: BotLevel = 'valor', now = Date.now()): { ok: boolean; reason?: string } {
    if (this.status === 'playing') return { ok: false, reason: 'Bots join between matches.' };
    if (requesterId !== this.hostId) return { ok: false, reason: 'Only the host can add bots.' };
    if (!Object.hasOwn(BOT_LEVELS, level)) return { ok: false, reason: 'Unknown bot level.' };
    this.reopenLobby();
    let n = 1;
    const id = () => (n === 1 ? `bot_${level}` : `bot_${level}_${n}`);
    while (this.seats.some((s) => s.playerId === id())) n += 1;
    const name = n === 1 ? BOT_LEVELS[level].name : `${BOT_LEVELS[level].name} ${n}`;
    const res = this.join({ playerId: id(), username: name, mascot: level === 'loki' ? 'mask' : level === 'rookie' ? 'kiwi' : 'owl' }, now);
    return { ok: res.ok, reason: res.reason };
  }

  /** What the active bot will do this turn; null when it is a person's turn. */
  planBotMove(random: () => number = Math.random): BotMove | null {
    const playerId = this.activePlayerId;
    if (this.status !== 'playing' || !playerId || !isBotId(playerId) || !this.currentQuestion) return null;
    const plan = planBotAnswer({
      level: botLevelOf(playerId),
      answers: this.currentQuestion.answers,
      usedKeys: this.usedCanonicalKeys,
      turnDurationMs: this.turnDurationMs,
      random,
    });
    const used = [...this.usedCanonicalKeys];
    return {
      turnId: this.turnId,
      playerId,
      delayMs: plan.delayMs,
      answer: plan.answer?.canonical ?? null,
      fumble: plan.fumble ? (used[Math.floor(random() * used.length)] ?? null) : null,
    };
  }

  kickPlayer(requesterId: string, targetPlayerId: string): { ok: boolean; reason?: string } {
    if (this.status === 'playing') {
      return { ok: false, reason: 'Can only remove seats while waiting in lobby.' };
    }
    if (requesterId !== this.hostId) {
      return { ok: false, reason: 'Only the host can remove players.' };
    }
    if (targetPlayerId === this.hostId) {
      return { ok: false, reason: 'Host cannot kick themselves.' };
    }
    this.reopenLobby();
    const before = this.seats.length;
    this.seats = this.seats.filter((s) => s.playerId !== targetPlayerId);
    if (this.seats.length === before) {
      return { ok: false, reason: 'Player not found.' };
    }
    this.leaderboard = new CachedLeaderboard(
      this.seats.map((s) => ({ playerId: s.playerId, joinedAt: s.joinedAt })),
    );
    return { ok: true };
  }

  disconnect(playerId: string, now = Date.now()): ServerMessage | null {
    this.spectators = this.spectators.filter((s) => s.playerId !== playerId);
    const seat = this.seats.find((s) => s.playerId === playerId);
    if (!seat) return null;
    seat.connected = false;
    this.disconnectedAt.set(playerId, now);

    if (this.hostId === playerId) {
      const nextHostId = transferHostFifo(this.seats.filter((s) => !isBotId(s.playerId)), this.hostId, {
        requireReady: false,
      });
      this.hostId = nextHostId;
      if (nextHostId) {
        const nextSeat = this.seats.find((s) => s.playerId === nextHostId);
        return {
          type: 'host_migrated',
          newHostId: nextHostId,
          newHostName: nextSeat?.username ?? 'Host',
        };
      }
    }
    return null;
  }

  updateConfig(
    requesterId: string,
    patch: Partial<CircleConfig>,
  ): { ok: boolean; reason?: string } {
    if (requesterId !== this.hostId) {
      return { ok: false, reason: 'Only the Circle host can change settings.' };
    }
    if (this.status === 'playing') return { ok: false, reason: 'Settings change between matches.' };
    const clean = cleanConfig(patch);
    if (clean.invalid) return { ok: false, reason: `Invalid setting: ${clean.invalid}.` };
    patch = clean.config;
    const nextMin = patch.minPlayers ?? this.config.minPlayers;
    const nextMax = patch.maxPlayers ?? this.config.maxPlayers;
    const cap = validateCircleCapacity(nextMin, nextMax);
    if (!cap.valid) return { ok: false, reason: cap.reason };

    this.config = { ...this.config, ...patch };
    return { ok: true };
  }

  startMatch(
    requesterId: string,
    seed = (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) | 0,
    now = Date.now(),
  ): { ok: boolean; reason?: string } {
    if (requesterId !== this.hostId) {
      return { ok: false, reason: 'Only the Circle host can start the match.' };
    }
    if (this.status === 'playing') return { ok: false, reason: 'The match is already running.' };
    const required = Math.max(2, this.config.minPlayers);
    const connected = this.seats.filter((s) => s.connected);
    if (connected.length < required) {
      return {
        ok: false,
        reason: `Need at least ${required} players to start.`,
      };
    }

    this.seedCounter = seed;
    this.status = 'playing';
    this.winners = null;
    this.matchNumber += 1;
    this.matchId = `${this.config.code}-${now}-${Math.random().toString(36).slice(2, 10)}`;
    this.inkMarks = [];
    this.turnId = 0;
    this.uncheckedTurn = 0;
    this.predictions.clear();
    this.predictionScores.clear();
    this.calls.clear();
    this.votes.clear();

    // People who left sit this one out; people who arrived mid-match take a seat.
    this.seats = this.seats.filter((s) => s.connected);
    const waiting = this.spectators.filter((s) => !s.watch);
    this.spectators = this.spectators.filter((s) => s.watch);
    this.status = 'waiting';
    for (const watcher of waiting) {
      const mascot = this.watcherMascots.get(watcher.playerId) ?? 'owl';
      const seated = this.join({ playerId: watcher.playerId, username: watcher.username, mascot }, watcher.joinedAt);
      // Table full: they keep watching (and calling).
      if (!seated.ok) this.spectators.push(watcher);
    }
    this.status = 'playing';
    this.disconnectedAt.clear();

    // Reset seats and cached leaderboard
    for (const s of this.seats) {
      s.leaves = STARTING_CLOVER_LEAVES;
      s.points = 0;
      s.lastWord = null;
      s.lastTier = null;
      s.liveTyping = '';
    }
    this.leaderboard = new CachedLeaderboard(
      this.seats.map((s) => ({ playerId: s.playerId, joinedAt: s.joinedAt })),
    );

    const matching = getQuestionsForCategories(this.config.categories);
    this.questionPool = matching.length > 0 ? [...matching] : [...this.allPacks];
    this.questionQueue = [];
    this.questionNumber = 0;

    this.drawNextQuestion();
    if (this.config.mode === 'same_prompt') {
      this.activePlayerId = null;
      this.roundNumber = 0;
      this.reveal = null;
      this.revealed = null;
      this.answerMs.clear();
      this.startRound(now);
      return { ok: true };
    }
    this.activePlayerId = pickNextTurnPlayer({
      mode: 'random',
      seats: this.seats.map((s) => ({ playerId: s.playerId, alive: s.leaves > 0 })),
      currentPlayerId: null,
      seed: this.nextSeed(),
    });
    this.hadTurn = new Set(this.activePlayerId ? [this.activePlayerId] : []);
    this.usedDisconnectPass.clear();
    this.refreshTurnDuration();
    this.armTurnClockTimestamps(now);

    return { ok: true };
  }

  forceQuestionForTest(questionId: string, now = Date.now()): void {
    const found = this.allPacks.find((q) => q.id === questionId);
    if (!found) return;
    this.currentQuestion = found;
    this.questionNumber = Math.max(1, this.questionNumber);
    this.usedCanonicalKeys.clear();
    const aliveCount = Math.max(2, this.seats.filter((s) => s.leaves > 0).length);
    this.lifecycle = createQuestionLifecycle({
      alivePlayers: aliveCount,
      poolSize: found.poolSize,
      estimatedAnswerCount: found.estimatedAnswerCount,
      questionNumber: this.questionNumber,
      seed: this.nextSeed(),
    });
    this.refreshTurnDuration();
    if (this.config.mode === 'same_prompt') {
      this.roundNumber -= 1;
      this.startRound(now);
    } else if (this.status === 'playing' && this.activePlayerId) {
      this.turnStartedAt = now;
      this.turnEndsAt = now + this.turnDurationMs;
      this.graceEndsAt = this.turnEndsAt + this.graceDurationMs;
    }
  }

  /** Test hooks: move on without anyone losing a leaf. */
  passTurnForTest(now = Date.now()): void {
    this.advanceAfterTurn(now);
  }

  expireQuestionForTest(now = Date.now()): void {
    this.lifecycle!.expired = true;
    this.advanceAfterTurn(now);
  }

  setLiveTyping(playerId: string, text: string): ServerMessage | null {
    if (this.status !== 'playing' || playerId !== this.activePlayerId) {
      return null;
    }
    const seat = this.seats.find((s) => s.playerId === playerId);
    if (!seat) return null;
    const trimmed = text.slice(0, 32);
    seat.liveTyping = trimmed;
    return { type: 'typing_update', playerId, text: trimmed };
  }

  async submitAnswer(
    playerId: string,
    rawInput: string,
    remainingMs: number,
    now = Date.now(),
  ): Promise<
    ValidateAnswerResult & {
      retryAllowed?: boolean;
      questionExpired?: boolean;
      matchFinished?: boolean;
      /** The turn moved on while this answer was being checked; nothing was applied. */
      stale?: boolean;
    }
  > {
    if (this.config.mode === 'same_prompt') return this.lockAnswer(playerId, rawInput, now);
    if (this.status !== 'playing' || playerId !== this.activePlayerId || !this.currentQuestion || !this.lifecycle) {
      return { valid: false, reason: 'invalid', retryAllowed: false };
    }

    const seat = this.seats.find((s) => s.playerId === playerId);
    if (!seat) return { valid: false, reason: 'invalid', retryAllowed: false };
    if (this.graceEndsAt !== null && now > this.graceEndsAt + SUBMIT_LENIENCY_MS) {
      return { valid: false, reason: 'invalid', retryAllowed: false };
    }

    if (this.checking.has(playerId)) return { valid: false, reason: 'invalid', retryAllowed: false, stale: true };
    this.checking.add(playerId);
    const turnId = this.turnId;
    const questionId = this.currentQuestion.id;
    const checkStartedAt = Date.now();
    this.pendingChecks += 1;
    let result: ValidateAnswerResult;
    try {
      result = await this.validator.validate({
        questionId,
        rawInput,
        playerName: seat.username,
        usedCanonicalKeys: this.usedCanonicalKeys,
        remainingMs,
        record: !isBotId(playerId),
      });
    } finally {
      this.pendingChecks -= 1;
      this.checking.delete(playerId);
    }
    if (this.turnId !== turnId || this.currentQuestion.id !== questionId || this.status !== 'playing') {
      return { valid: false, reason: 'invalid', retryAllowed: false, stale: true };
    }

    if (!result.valid) {
      // Wrong or duplicate answer: reject instantly so the player keeps trying until time runs out!
      seat.liveTyping = '';
      if (result.reason === 'unavailable') this.uncheckedTurn = turnId;
      if (result.reason === 'invalid' || result.reason === 'duplicate') {
        this.lifecycle = recordQuestionMiss(this.lifecycle);
      }
      return { ...result, retryAllowed: true, questionExpired: false, matchFinished: false };
    }

    seat.liveTyping = '';
    this.usedCanonicalKeys.add(result.canonicalKey);
    seat.points += result.points;
    seat.lastWord = result.canonical;
    seat.lastTier = result.tier;
    this.leaderboard.addPoints(seat.playerId, result.points);

    if (result.leavesInkMark) {
      this.inkMarks.push({
        id: `${this.currentQuestion.id}-${result.canonicalKey}`,
        word: result.canonical,
        tier: result.tier,
        playerName: seat.username,
        firstDrawnBy: result.firstDrawnBy,
      });
    }

    const responseRatioRemaining =
      this.turnDurationMs > 0
        ? Math.max(0, Math.min(1, remainingMs / this.turnDurationMs))
        : 0;
    this.lifecycle = recordQuestionOutcome(this.lifecycle, 'valid', {
      responseRatioRemaining,
    });
    // The next turn's clock starts when the verdict lands, not when the answer was sent.
    const { questionExpired, matchFinished } = this.advanceAfterTurn(now + Math.floor((Date.now() - checkStartedAt) / 100) * 100);
    return { ...result, retryAllowed: false, questionExpired, matchFinished };
  }

  handleTimeout(
    playerId: string,
    now = Date.now(),
  ): {
    eliminated: boolean;
    remainingLeaves: number;
    questionExpired: boolean;
    matchFinished: boolean;
    /** An in-time answer is still being checked; call again shortly. */
    deferred?: boolean;
  } {
    const seat = this.seats.find((s) => s.playerId === playerId);
    if (!seat || this.status !== 'playing' || playerId !== this.activePlayerId || !this.lifecycle) {
      return { eliminated: false, remainingLeaves: seat?.leaves ?? 0, questionExpired: false, matchFinished: false };
    }
    if (this.pendingChecks > 0) {
      return { eliminated: false, remainingLeaves: seat.leaves, questionExpired: false, matchFinished: false, deferred: true };
    }

    seat.liveTyping = '';
    // A dropped connection shouldn't cost a leaf the first time; after that the clock is the clock.
    if (this.uncheckedTurn === this.turnId) {
      // Our side failed, not the player.
    } else if (!seat.connected && !this.usedDisconnectPass.has(playerId)) {
      this.usedDisconnectPass.add(playerId);
    } else {
      seat.leaves = Math.max(0, seat.leaves - 1);
    }
    const eliminated = seat.leaves === 0;
    if (eliminated) {
      seat.lastWord = 'Out · 0s';
      this.leaderboard.retire(playerId);
      for (const [predictor, target] of this.predictions) {
        if (target === playerId) this.predictionScores.set(predictor, (this.predictionScores.get(predictor) ?? 0) + 1);
      }
      this.predictions.clear(); // everyone picks again for the next knockout
    }

    this.lifecycle = recordQuestionOutcome(this.lifecycle, 'fail');
    const { questionExpired, matchFinished } = this.advanceAfterTurn(now);

    return {
      eliminated,
      remainingLeaves: seat.leaves,
      questionExpired,
      matchFinished,
    };
  }

  getRemainingTurnMs(now = Date.now()): number {
    if (this.status !== 'playing' || this.turnEndsAt === null) {
      return this.turnDurationMs;
    }
    return Math.max(0, this.turnEndsAt - now);
  }

  getSnapshot(now = Date.now()): RoomSnapshot {
    return {
      config: { ...this.config },
      predictionScores: Object.fromEntries(this.predictionScores),
      voted: [...this.votes.keys()],
      calls: Object.fromEntries(this.calls),
      round:
        this.config.mode === 'same_prompt' && this.status !== 'waiting'
          ? {
              number: this.roundNumber,
              of: Math.max(3, Math.min(10, this.config.rounds ?? 5)),
              locked: [...this.locked.keys()],
              reveal: this.reveal,
              revealed: this.revealed,
            }
          : null,
      hostId: this.hostId,
      status: this.status,
      seats: this.seats.map((s) => ({ ...s })),
      spectators: this.spectators.map((sp) => ({ ...sp })),
      activePlayerId: this.activePlayerId,
      turnId: this.turnId,
      turnStartedAt: this.turnStartedAt,
      turnEndsAt: this.turnEndsAt,
      graceEndsAt: this.graceEndsAt,
      serverNow: now,
      turnDurationMs: this.turnDurationMs,
      graceDurationMs: this.graceDurationMs,
      currentQuestion:
        this.currentQuestion && this.lifecycle
          ? {
              id: this.currentQuestion.id,
              category: this.currentQuestion.category,
              text: this.currentQuestion.text,
              poolSize: this.currentQuestion.poolSize,
              maxAnswers: this.lifecycle.maxAnswers,
              validAnswers: this.lifecycle.validAnswers,
              failures: this.lifecycle.failures,
              extensionsUsed: this.lifecycle.extensionsUsed,
              isStruggling: this.lifecycle.isStruggling,
              graceTurnsRemaining: this.lifecycle.graceTurnsRemaining,
              visualClue: this.currentQuestion.visualClue,
            }
          : null,
      standings: this.leaderboard.getStandings().map((e) => ({ ...e })),
      inkMarks: [...this.inkMarks],
      winners: this.winners ? { ...this.winners } : null,
    };
  }

  private armTurnClockTimestamps(now = Date.now()): void {
    this.turnId += 1;
    this.turnStartedAt = now;
    this.turnEndsAt = now + this.turnDurationMs;
    this.graceEndsAt = this.turnEndsAt + this.graceDurationMs;
  }

  private clearTurnClockTimestamps(): void {
    this.turnStartedAt = null;
    this.turnEndsAt = null;
    this.graceEndsAt = null;
  }

  private advanceAfterTurn(now = Date.now()): { questionExpired: boolean; matchFinished: boolean } {
    const alive = this.seats.filter((s) => s.leaves > 0);
    if (alive.length <= 1) {
      this.status = 'finished';
      this.activePlayerId = null;
      this.clearTurnClockTimestamps();
      this.winners = resolveMatchWinners(
        this.seats.map((s) => ({
          playerId: s.playerId,
          leaves: s.leaves,
          points: s.points,
        })),
      );
      return { questionExpired: false, matchFinished: true };
    }

    let questionExpired = false;
    if (this.lifecycle?.expired) {
      questionExpired = true;
      const rewardedIds = this.leaderboard.completeQuestionAndCheckStreaks();
      for (const pid of rewardedIds) {
        const s = this.seats.find((x) => x.playerId === pid);
        if (s && s.leaves > 0) {
          s.leaves = applyCloverReward(s.leaves);
        }
      }
      this.drawNextQuestion();
    }

    if (alive.every((s) => this.hadTurn.has(s.playerId))) this.hadTurn.clear();
    const eligible = (id: string) => this.config.mode !== 'random' || !this.hadTurn.has(id);
    this.activePlayerId = pickNextTurnPlayer({
      mode: this.config.mode,
      seats: this.seats.map((s) => ({ playerId: s.playerId, alive: s.leaves > 0 && eligible(s.playerId) })),
      currentPlayerId: this.activePlayerId,
      seed: this.nextSeed(),
    });
    if (this.activePlayerId) this.hadTurn.add(this.activePlayerId);
    this.refreshTurnDuration();
    this.armTurnClockTimestamps(now);

    return { questionExpired, matchFinished: false };
  }

  private isKnockedOut(playerId: string): boolean {
    return this.status === 'playing' && this.seats.some((s) => s.playerId === playerId && s.leaves === 0);
  }

  predict(playerId: string, targetId: string): { ok: boolean } {
    const target = this.seats.find((s) => s.playerId === targetId);
    if (!this.isKnockedOut(playerId) || !target || target.leaves === 0) return { ok: false };
    this.predictions.set(playerId, targetId);
    return { ok: true };
  }

  voteCategory(playerId: string, category: CategoryId): { ok: boolean } {
    if (!this.isKnockedOut(playerId) || !this.config.categories.includes(category)) return { ok: false };
    this.votes.set(playerId, category);
    return { ok: true };
  }

  /** The most-voted category, or null (no votes or a tie): the normal order then applies. */
  private votedCategory(): CategoryId | null {
    const tally = new Map<CategoryId, number>();
    for (const c of this.votes.values()) tally.set(c, (tally.get(c) ?? 0) + 1);
    const [first, second] = [...tally].sort((a, b) => b[1] - a[1]);
    return first && first[1] !== second?.[1] ? first[0] : null;
  }

  private drawNextQuestion(): void {
    if (this.questionQueue.length === 0) {
      this.questionQueue = shuffleQuestions(
        this.questionPool,
        this.currentQuestion?.id,
        () => (this.nextSeed() >>> 0) / 2 ** 32,
        [...this.asked],
      );
    }
    const voted = this.votedCategory();
    this.votes.clear();
    const votedAt = voted ? this.questionQueue.findIndex((q) => q.category === voted) : -1;
    const next =
      (votedAt >= 0 ? this.questionQueue.splice(votedAt, 1)[0] : this.questionQueue.shift()) ?? this.allPacks[0]!;
    this.currentQuestion = next;
    this.remember([next.id]);
    this.questionNumber += 1;
    this.usedCanonicalKeys.clear();
    const aliveCount = Math.max(2, this.seats.filter((s) => s.leaves > 0).length);
    this.lifecycle = createQuestionLifecycle({
      alivePlayers: aliveCount,
      poolSize: next.poolSize,
      estimatedAnswerCount: next.estimatedAnswerCount,
      questionNumber: this.questionNumber,
      seed: this.nextSeed(),
    });
  }

  private refreshTurnDuration(): void {
    if (!this.lifecycle || !this.activePlayerId) {
      this.turnDurationMs = this.config.baseTurnDurationMs;
      this.graceDurationMs = 2_200;
      return;
    }
    const activeSeat = this.seats.find((s) => s.playerId === this.activePlayerId);
    const hasTop40Bonus = this.leaderboard.hasBonusTime(this.activePlayerId);
    const alivePlayers = Math.max(2, this.seats.filter((s) => s.leaves > 0).length);

    const plan = computeTurnTimerPlan({
      poolSize: this.lifecycle.poolSize,
      validAnswersSoFar: this.lifecycle.validAnswers,
      maxAnswers: this.lifecycle.maxAnswers,
      alivePlayers,
      hasTop40Bonus,
    });
    this.turnDurationMs = Math.round(plan.turnDurationMs * this.clockScale());
    this.graceDurationMs = computeGraceDurationMs({
      leaves: activeSeat?.leaves ?? 1,
      hasTop40Bonus,
    });
  }

  private clockScale(): number {
    return DIFFICULTY_CLOCK[this.config.difficulty ?? 'standard'];
  }

  private nextSeed(): number {
    this.seedCounter = (Math.imul(this.seedCounter, 1664525) + 1013904223) | 0;
    return mixSeed(this.seedCounter) | 0;
  }
}
