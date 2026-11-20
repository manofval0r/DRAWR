export type CategoryId =
  | 'sports'
  | 'countries'
  | 'movies'
  | 'famous_people'
  | 'music'
  | 'superheroes'
  | 'korea';

export type TurnMode = 'sequence' | 'random';

export type PoolSize = 'tight' | 'medium' | 'open';

export type RarityTier =
  | 'common'
  | 'clever'
  | 'obscure'
  | 'phantom'
  | 'drawn_once';

export type MascotId =
  | 'plane'
  | 'owl'
  | 'eraser'
  | 'mug'
  | 'cassette'
  | 'mask';

export interface PlayerSeat {
  playerId: string;
  username: string;
  mascot: MascotId;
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
  ola: number;
  joinedAt: number;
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

export type ClientMessage =
  | { type: 'join'; playerId: string; username: string; mascot: MascotId }
  | { type: 'ready'; ready: boolean }
  | { type: 'start_game' }
  | { type: 'typing'; text: string }
  | { type: 'submit_answer'; text: string }
  | { type: 'update_config'; config: Partial<CircleConfig> };

export type ServerMessage =
  | { type: 'error'; message: string }
  | { type: 'typing_update'; playerId: string; text: string }
  | {
      type: 'answer_result';
      playerId: string;
      word: string;
      valid: boolean;
      reason?: 'duplicate' | 'invalid' | 'timeout';
      tier?: RarityTier;
      points?: number;
      isBuzzerBeater?: boolean;
      leavesInkMark?: boolean;
      firstDrawnBy?: string;
    }
  | { type: 'player_eliminated'; playerId: string; reason: 'timeout' | 'no_leaves' }
  | { type: 'host_migrated'; newHostId: string; newHostName: string };
