import type { BotLevel, BotPersonaId, Difficulty, CuratedQuestion, SoloDeskRelic, CategoryId, CircleSummary, MatchWinners, OlaDeltaResult, PlayerSeat, RarityTier, ReactionId, TurnMode } from '@deepcut/shared';


export interface RoundInfo { number: number; of: number; locked: string[]; reveal: Array<{ playerId: string; word: string; tier: RarityTier; points: number; shared?: boolean }> | null; revealed?: { number: number; prompt: string } | null }
export interface CircleViewProps {
  /** Same Prompt only: everyone answers at once. */
  round: RoundInfo | null;
  calls: Record<string, string>;
  onCall: (targetId: string) => void;
  predictionScores: Record<string, number>;
  voted: string[];
  difficulty: Difficulty;
  rounds: number;
  /** How many seats this room holds. */
  seatCap: number;
  onRules: (patch: { mode?: TurnMode; difficulty?: Difficulty; rounds?: number }) => void;
  onPredict: (targetId: string) => void;
  onVote: (category: CategoryId) => void;
  wsConnected: boolean;
  /** Why you aren't in the room yet; null once you are, and in practice. */
  door: { state: 'opening' | 'lost' | 'refused' | 'moved'; why?: string } | null;
  onReopen: () => void;
  /** Practice, because no room could be opened. */
  offline?: boolean;
  /** Players whose standing earns 3 extra seconds. */
  bonusPlayerIds: string[];
  systemKeyboard: boolean;
  onSystemKeyboard: (own: boolean) => void;
  keyboardInset: number;
  code: string;
  inviteUrl: string;
  shortJoinPath: string;
  wsReconnecting: boolean;
  matchStatus: 'waiting' | 'playing' | 'finished';
  isHost: boolean;
  isSpectator: boolean;
  isProjectorMode: boolean;
  isYourTurn: boolean;
  isValidating: boolean;
  missShakeTrigger?: number;
  myPlayerId?: string;
  myLeaves: number;
  mode: TurnMode;
  categories: CategoryId[];
  currentPrompt: CuratedQuestion;
  displaySeats: PlayerSeat[];
  activePlayerId: string;
  drawnHistory: DrawnWordEntry[];
  remainingMs: number;
  totalTurnMs: number;
  graceRemainingMs: number;
  lossTrigger: number;
  beatNonce: number;
  draft: string;
  suggestions: string[];
  retryNotice: string | null;
  sayonaraBanner: string | null;
  copiedLink: boolean;
  reactions: ActiveReactionBurst[];
  winners: MatchWinners | null;
  olaDelta: OlaDeltaResult | null;
  lifecycleValid: number;
  lifecycleMax: number;
  onBack: () => void;
  onShareInvite: () => void;
  onToggleProjector: (enable: boolean) => void;
  onToggleCategory: (cat: CategoryId) => void;
  onSetCategories: (cats: CategoryId[]) => void;
  onAddSeat: (level?: BotLevel) => void;
  onHostStart: () => void;
  onChangeDraft: (text: string) => void;
  onSubmitAnswer: (override?: string) => void;
  onSkipTurn: () => void;
  onSayonara: () => void;
  onSendReaction: (id: ReactionId) => void;
  onPlayAgain: () => void;
}

export interface SoloViewProps {
  /** The player's own character. */
  avatar?: number;
  systemKeyboard: boolean;
  onSystemKeyboard: (own: boolean) => void;
  keyboardInset: number;
  /** Offered after a boss wave; the run waits until one is picked. */
  relics: SoloDeskRelic[] | null;
  onPickRelic: (relic: SoloDeskRelic) => void;
  username: string;
  soloMode: 'endless' | 'daily';
  phaseState: 'ready' | 'playing' | 'ended';
  wave: number;
  waveAnswers: number;
  effectiveMinAnswers: number;
  wavePoints: number;
  waveQuotaPoints: number;
  isBossWave: boolean;
  totalPoints: number;
  leaves: number;
  drawnOnceCount: number;
  phantomCount: number;
  bestScore: number | null;
  ghostPaceLabel: string;
  selectedCategories: CategoryId[];
  currentPrompt: CuratedQuestion;
  remainingMs: number;
  totalTurnMs: number;
  graceRemainingMs: number;
  lossTrigger: number;
  beatNonce: number;
  draft: string;
  suggestions: string[];
  isValidating: boolean;
  missShakeTrigger?: number;
  notice: string | null;
  sayonaraBanner: string | null;
  olaSummary: { nextOla: number; delta: number; capped: boolean } | null;
  streakAwardNote: string | null;
  dailyShareFeedback: string | null;
  onBack: () => void;
  onToggleCategory: (cat: CategoryId) => void;
  onSetCategories: (cats: CategoryId[]) => void;
  onStartRun: (mode: 'endless' | 'daily') => void;
  onChangeDraft: (text: string) => void;
  onSubmitAnswer: (override?: string) => void;
  onSkipQuestion: () => void;
  onSayonara: () => void;
  onShareDaily: () => void;
  onOpenLeaderboard: () => void;
}

export interface HomeViewProps {
  /** Which step to open on. */
  start?: 'home' | 'room' | 'solo';
  /** The player's own character. */
  avatar?: number;
  username: string;
  vp: number;
  rankLabel: string;
  streakDays: number;
  freezeCount: number;
  serverStatus: 'checking' | 'live' | 'offline';
  publicCircles: CircleSummary[];
  joinCode: string;
  onChangeJoinCode: (v: string) => void;
  onJoinCode: () => void;
  onScanCode: (code: string) => void;
  selectedCats: CategoryId[];
  onToggleCategory: (cat: CategoryId) => void;
  onSetSelectedCats: (cats: CategoryId[]) => void;
  mode: TurnMode;
  onSetMode: (m: TurnMode) => void;
  maxPlayers: number;
  onSetMaxPlayers: (n: number) => void;
  isPublic: boolean;
  onSetIsPublic: (p: boolean) => void;
  creatingCircle: boolean;
  /** First visit: open How to play once. */ showRules?: boolean;
  onHostCircle: () => void;
  onOpenSettings: () => void;
  onStartSoloBot: (bot: BotPersonaId, playType?: SoloPlayType) => void;
}

export type SoloPlayType = 'duel' | 'sprint';

export interface ActiveReactionBurst {
  id: string;
  username: string;
  reactionId: ReactionId;
  offsetX: number;
}

export interface DrawnWordEntry {
  fixed?: boolean;
  id: string;
  word: string;
  tier: RarityTier;
  points: number;
  playerName: string;
}

export interface ClockRarityStamp {
  id: string;
  tier: Exclude<RarityTier, 'common'>;
  word: string;
  points: number;
  subtitle?: string;
}
