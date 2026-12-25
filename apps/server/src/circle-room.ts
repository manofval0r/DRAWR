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
  type CircleConfig,
  type LeaderboardEntry,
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

export interface RoomSnapshot {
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
  /** A turn in which we couldn't check an answer costs no leaf. */
  private uncheckedTurn = 0;
  /** Random order: who has had a turn this round. */
  private hadTurn = new Set<string>();
  private usedDisconnectPass = new Set<string>();
  /** Questions this room or its players have seen, oldest first. */
  private asked = new Set<string>();
  /** Counts matches in this room so each is rated once. */
  matchNumber = 0;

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
    player: { playerId: string; username: string; mascot: MascotId; vp?: number; ola?: number },
    now = Date.now(),
  ): { ok: boolean; role?: 'player' | 'spectator'; reason?: string } {
    const incomingVp = player.vp ?? player.ola;
    const existing = this.seats.find((s) => s.playerId === player.playerId);
    if (existing) {
      existing.connected = true;
      // A lone host who dropped had nobody to hand the room to.
      if (!this.hostId && !isBotId(existing.playerId)) this.hostId = existing.playerId;
      existing.username = player.username;
      existing.mascot = player.mascot;
      if (incomingVp) {
        existing.vp = incomingVp;
        existing.ola = incomingVp;
      }
      return { ok: true, role: 'player' };
    }

    // Once a match has started, newcomers cannot enter active seats — they spectate!
    if (this.status === 'playing') {
      if (!this.spectators.some((sp) => sp.playerId === player.playerId)) {
        const rating = incomingVp ?? DEFAULT_STARTING_VP;
        this.spectators.push({
          playerId: player.playerId,
          username: player.username,
          vp: rating,
          ola: rating,
          joinedAt: now,
        });
      }
      return { ok: true, role: 'spectator' };
    }

    if (this.seats.length >= this.config.maxPlayers) {
      return { ok: false, reason: 'Circle is full.' };
    }

    const rating = incomingVp ?? DEFAULT_STARTING_VP;
    const seat: PlayerSeat = {
      playerId: player.playerId,
      username: player.username,
      mascot: player.mascot,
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
    const res = this.join({ playerId: id(), username: name, mascot: level === 'loki' ? 'mask' : 'owl' }, now);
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

  disconnect(playerId: string): ServerMessage | null {
    const seat = this.seats.find((s) => s.playerId === playerId);
    if (!seat) return null;
    seat.connected = false;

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
    const nextMin = patch.minPlayers ?? this.config.minPlayers;
    const nextMax = patch.maxPlayers ?? this.config.maxPlayers;
    const cap = validateCircleCapacity(nextMin, nextMax);
    if (!cap.valid) return { ok: false, reason: cap.reason };

    if (patch.difficulty !== undefined && !Object.hasOwn(DIFFICULTY_CLOCK, patch.difficulty)) {
      return { ok: false, reason: 'Unknown difficulty.' };
    }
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
    this.inkMarks = [];
    this.turnId = 0;
    this.uncheckedTurn = 0;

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
    if (this.status === 'playing' && this.activePlayerId) {
      this.turnStartedAt = now;
      this.turnEndsAt = now + this.turnDurationMs;
      this.graceEndsAt = this.turnEndsAt + this.graceDurationMs;
    }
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
    if (this.status !== 'playing' || playerId !== this.activePlayerId || !this.currentQuestion || !this.lifecycle) {
      return { valid: false, reason: 'invalid', retryAllowed: false };
    }

    const seat = this.seats.find((s) => s.playerId === playerId);
    if (!seat) return { valid: false, reason: 'invalid', retryAllowed: false };
    if (this.graceEndsAt !== null && now > this.graceEndsAt + SUBMIT_LENIENCY_MS) {
      return { valid: false, reason: 'invalid', retryAllowed: false };
    }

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

  private drawNextQuestion(): void {
    if (this.questionQueue.length === 0) {
      this.questionQueue = shuffleQuestions(
        this.questionPool,
        this.currentQuestion?.id,
        () => (this.nextSeed() >>> 0) / 2 ** 32,
        [...this.asked],
      );
    }
    const next = this.questionQueue.shift() ?? this.allPacks[0]!;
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
