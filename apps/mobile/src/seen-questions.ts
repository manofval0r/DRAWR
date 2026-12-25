import AsyncStorage from '@react-native-async-storage/async-storage';
import { shuffleQuestions, type CuratedQuestion } from '@deepcut/shared';

const KEY = 'deepcut.seen_questions.v1';
const LIMIT = 600;
let seen: string[] = [];

/** Loaded once at startup; decks built before it resolves are still random, just without memory. */
export const seenReady = AsyncStorage.getItem(KEY)
  .then((raw) => {
    const stored: unknown = JSON.parse(raw ?? '[]');
    if (Array.isArray(stored)) seen = [...stored.map(String), ...seen].slice(-LIMIT);
  })
  .catch(() => undefined);

/** What we tell a room. Kept small: the server refuses join frames over 4 KB. */
export function recentQuestionIds(): string[] {
  return seen.slice(-80);
}

export function markQuestionSeen(id: string): void {
  if (seen.at(-1) === id) return;
  seen = [...seen.filter((x) => x !== id), id].slice(-LIMIT);
  void AsyncStorage.setItem(KEY, JSON.stringify(seen)).catch(() => undefined);
}

/** A shuffled deck with questions this device hasn't seen lately at the front. */
export function freshDeck(pool: CuratedQuestion[], avoidFirstId?: string): CuratedQuestion[] {
  return shuffleQuestions(pool, avoidFirstId, Math.random, seen);
}
