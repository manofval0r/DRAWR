import type { BotLevel } from './bots';
import type { VpDeltaResult } from './ola';
export type CategoryId =
  | 'sports'
  | 'countries'
  | 'movies'
  | 'famous_people'
  | 'music'
  | 'superheroes'
  | 'korea'
  | 'nigeria'
  | 'animals'
  | 'random'
  | 'computer_hardware'
  | 'computer_software'
  | 'history'
  | 'english';

export const ALL_CATEGORY_IDS: readonly CategoryId[] = [
  'sports',
  'countries',
  'movies',
  'famous_people',
  'music',
  'superheroes',
  'korea',
  'nigeria',
  'animals',
  'random',
  'computer_hardware',
  'computer_software',
  'history',
  'english',
] as const;

export type TurnMode = 'sequence' | 'random' | 'same_prompt';

/** Shown to everyone in the lobby: it only changes how long the clock runs. */
export type Difficulty = 'relaxed' | 'standard' | 'sharp';
export const DIFFICULTY_CLOCK: Record<Difficulty, number> = { relaxed: 1.35, standard: 1, sharp: 0.75 };

export type PoolSize = 'tight' | 'medium' | 'open';

export type RarityTier =
  | 'common'
  | 'clever'
  | 'obscure'
  | 'phantom'
  | 'drawn_once';

/** Which character a player picked. Some ids are older than the characters they now stand for. */
export const MASCOTS = ['plane', 'mask', 'cassette', 'kingfisher', 'eraser', 'owl', 'toucan', 'peacock', 'mug', 'kiwi'] as const;
/** Valor and Loki. Players cannot pick these, so nobody looks like the bot they are facing. */
export const BOT_MASCOTS: readonly MascotId[] = ['owl', 'mask'];
export const PLAYER_MASCOTS: readonly MascotId[] = MASCOTS.filter((m) => !BOT_MASCOTS.includes(m));
export type MascotId = (typeof MASCOTS)[number];

export type ReactionId = 'clap' | 'spark' | 'respect';

export interface PlayerSeat {
  playerId: string;
  username: string;
  mascot: MascotId;
  /** Valoran Points (VPs); `ola` is kept as a backward-compatible alias */
  vp?: number;
  ola?: number;
  joinedAt: number;
  connected: boolean;
  readyForNext: boolean;
  leaves: number;
  points: number;
  lastWord: string | null;
  lastTier: RarityTier | null;
  liveTyping: string;
}

export interface SpectatorSeat {
  playerId: string;
  username: string;
  vp?: number;
  ola: number;
  joinedAt: number;
  /** Came only to watch, so the next match doesn't give them a seat. */
  watch?: boolean;
}

export interface CircleConfig {
  code: string;
  title: string;
  isPublic: boolean;
  minPlayers: number;
  maxPlayers: number;
  categories: CategoryId[];
  mode: TurnMode;
  baseTurnDurationMs: number;
  difficulty?: Difficulty;
  /** Same Prompt only: 3 to 10, default 5. */
  rounds?: number;
}

export interface QuestionPrompt {
  id: string;
  category: CategoryId;
  text: string;
  poolSize: PoolSize;
  estimatedAnswerCount: number;
}

export interface CircleSummary {
  code: string;
  title: string;
  categories: CategoryId[];
  mode: TurnMode;
  playerCount: number;
  maxPlayers: number;
  status: 'waiting' | 'playing';
}

export interface DailyLeaderboardEntry {
  dateKey: string;
  playerId: string;
  username: string;
  vp?: number;
  ola: number;
  score: number;
  leavesLeft: number;
  drawnOnceCount: number;
  phantomCount: number;
  submittedAt: number;
}

export interface GlobalOlaEntry {
  playerId: string;
  username: string;
  vp?: number;
  ola: number;
  matchesPlayed: number;
  doubleCrowns: number;
  drawnOnceTotal: number;
  updatedAt: number;
}

export type GlobalVpEntry = GlobalOlaEntry;

export type ClientMessage =
  | { type: 'join'; playerId: string; username: string; mascot: MascotId; writeKey?: string; recent?: string[]; /** Watch, don't take a seat. */ watch?: boolean; /** Open the room if nobody has. */ create?: boolean }
  | { type: 'ready'; ready: boolean }
  | { type: 'start_game' }
  /** Players who are out, and spectators. The stake is whole chips. See docs/specs/spectator-bets.md. */
  | { type: 'place_bet'; targetId: string; stake: number }
  | { type: 'get_chips' }
  /** Knocked-out players only. */
  | { type: 'predict'; targetId: string }
  | { type: 'vote_category'; category: CategoryId }
  | { type: 'add_bot'; level?: BotLevel }
  | { type: 'sync_clock' }
  | { type: 'typing'; text: string }
  | { type: 'submit_answer'; text: string }
  | { type: 'reaction'; reactionId: ReactionId }
  | { type: 'kick_player'; targetPlayerId: string }
  | { type: 'update_config'; config: Partial<CircleConfig> };

export type ServerMessage =
  | { type: 'error'; message: string }
  | { type: 'typing_update'; playerId: string; text: string }
  | { type: 'reaction_burst'; playerId: string; username: string; reactionId: ReactionId }
  | {
      type: 'answer_result';
      playerId: string;
      username?: string;
      word: string;
      valid: boolean;
      reason?: 'duplicate' | 'invalid' | 'timeout' | 'unavailable';
      suggestion?: string;
      tier?: RarityTier;
      points?: number;
      isBuzzerBeater?: boolean;
      leavesInkMark?: boolean;
      firstDrawnBy?: string;
    }
  | {
      type: 'rating_update';
      /** Server-computed; the client only displays and stores it. */
      deltas: VpDeltaResult[];
    }
  /** Sent to the whole room when betting opens, closes or a bet lands. */
  | { type: 'bet_pool'; open: boolean; pool: number; byTarget: Record<string, number>; bettors: number }
  /** Private: your balance and your bet on the current match. */
  | { type: 'chips'; balance: number; bet: { targetId: string; stake: number } | null }
  | { type: 'bet_rejected'; reason: string }
  /** Private, once per match you bet on. `payout` is what came back to you (0 if lost). */
  | { type: 'bet_settled'; outcome: 'won' | 'lost' | 'refunded'; payout: number; balance: number }
  | { type: 'player_eliminated'; playerId: string; reason: 'timeout' | 'no_leaves' }
  | { type: 'host_migrated'; newHostId: string; newHostName: string };
