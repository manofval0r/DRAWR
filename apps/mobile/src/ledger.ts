import type { CategoryId } from '@deepcut/shared';
import type { StorageLike } from './profile';

export interface DrawnOnceDiscovery {
  id: string;
  word: string;
  category: CategoryId;
  promptText: string;
  discoveredBy: string;
  discoveredAt: number;
}

export const LEDGER_STORAGE_KEY = 'deepcut.drawn_once_ledger.v1';

export async function loadDrawnOnceLedger(
  storage: StorageLike,
): Promise<DrawnOnceDiscovery[]> {
  try {
    const raw = await storage.getItem(LEDGER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DrawnOnceDiscovery[]) : [];
  } catch {
    return [];
  }
}

export async function recordDrawnOnceDiscovery(
  storage: StorageLike,
  entry: Omit<DrawnOnceDiscovery, 'id' | 'discoveredAt'>,
): Promise<DrawnOnceDiscovery[]> {
  const existing = await loadDrawnOnceLedger(storage);
  const key = `${entry.category}:${entry.word.toLowerCase()}`;
  if (existing.some((e) => `${e.category}:${e.word.toLowerCase()}` === key)) {
    return existing;
  }
  const next: DrawnOnceDiscovery[] = [
    {
      ...entry,
      id: `${key}-${Date.now()}`,
      discoveredAt: Date.now(),
    },
    ...existing,
  ].slice(0, 100);
  await storage.setItem(LEDGER_STORAGE_KEY, JSON.stringify(next));
  return next;
}
