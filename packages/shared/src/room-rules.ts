import type { TurnMode } from './types';

export const MIN_CIRCLE_PLAYERS = 2;
export const MAX_CIRCLE_PLAYERS = 10;

export function validateCircleCapacity(
  minPlayers: number,
  maxPlayers: number,
): { valid: boolean; reason?: string } {
  if (!Number.isInteger(minPlayers) || !Number.isInteger(maxPlayers)) {
    return { valid: false, reason: 'Player limits must be whole numbers.' };
  }
  if (minPlayers < MIN_CIRCLE_PLAYERS) {
    return { valid: false, reason: `A Circle needs at least ${MIN_CIRCLE_PLAYERS} players.` };
  }
  if (maxPlayers > MAX_CIRCLE_PLAYERS) {
    return { valid: false, reason: `A Circle can hold at most ${MAX_CIRCLE_PLAYERS} players.` };
  }
  if (minPlayers > maxPlayers) {
    return { valid: false, reason: 'Minimum players cannot exceed maximum players.' };
  }
  return { valid: true };
}

export interface TurnSeat {
  playerId: string;
  alive: boolean;
}

export interface NextTurnInput {
  mode: TurnMode;
  seats: TurnSeat[];
  currentPlayerId: string | null;
  seed?: number;
}

/** Scrambles a seed so nearby or linearly generated seeds don't give patterned picks. */
export function mixSeed(seed: number): number {
  let h = Math.imul(seed ^ (seed >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

export function pickNextTurnPlayer({
  mode,
  seats,
  currentPlayerId,
  seed = Date.now(),
}: NextTurnInput): string | null {
  const aliveSeats = seats.filter((s) => s.alive);
  if (aliveSeats.length === 0) return null;

  if (mode === 'random' || currentPlayerId === null) {
    const candidates =
      currentPlayerId !== null && aliveSeats.length > 1
        ? aliveSeats.filter((s) => s.playerId !== currentPlayerId)
        : aliveSeats;
    const pool = candidates.length > 0 ? candidates : aliveSeats;
    const idx = mixSeed(seed) % pool.length;
    return pool[idx]?.playerId ?? null;
  }

  const currentIdx = seats.findIndex((s) => s.playerId === currentPlayerId);
  if (currentIdx === -1) {
    return aliveSeats[0]?.playerId ?? null;
  }

  for (let offset = 1; offset <= seats.length; offset++) {
    const candidate = seats[(currentIdx + offset) % seats.length];
    if (candidate?.alive) {
      return candidate.playerId;
    }
  }

  return null;
}

export interface HostCandidate {
  playerId: string;
  joinedAt: number;
  connected: boolean;
  readyForNext: boolean;
}

/**
 * Transfers host role to the earliest-joined eligible player (FIFO)
 * if the current host left or is not ready for the next game.
 */
export function transferHostFifo(
  players: HostCandidate[],
  currentHostId: string,
  options: { requireReady: boolean },
): string | null {
  const eligible = players
    .filter((p) => p.connected && (!options.requireReady || p.readyForNext))
    .sort((a, b) => a.joinedAt - b.joinedAt);

  if (eligible.length === 0) return null;

  const currentStillEligible = eligible.find((p) => p.playerId === currentHostId);
  if (currentStillEligible) return currentStillEligible.playerId;

  return eligible[0]?.playerId ?? null;
}
