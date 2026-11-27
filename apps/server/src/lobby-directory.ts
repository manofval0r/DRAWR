import type { CircleSummary } from '@deepcut/shared';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(length = 4): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    const idx = Math.floor(Math.random() * CODE_ALPHABET.length);
    out += CODE_ALPHABET[idx] ?? 'K';
  }
  return out;
}

export interface DirectoryEntry extends CircleSummary {
  isPublic: boolean;
  updatedAt: number;
}

export const STALE_LOBBY_TTL_MS = 2 * 60 * 60 * 1000;

export class LobbyDirectoryStore {
  private rooms = new Map<string, DirectoryEntry>();

  upsert(entry: Omit<DirectoryEntry, 'updatedAt'> & { updatedAt?: number }): void {
    const code = entry.code.toUpperCase();
    if (entry.playerCount <= 0) {
      this.rooms.delete(code);
      return;
    }
    this.rooms.set(code, {
      ...entry,
      code,
      updatedAt: typeof entry.updatedAt === 'number' ? entry.updatedAt : Date.now(),
    });
  }

  pruneStale(now = Date.now(), ttlMs = STALE_LOBBY_TTL_MS): boolean {
    let removed = false;
    for (const [code, entry] of this.rooms.entries()) {
      if (now - entry.updatedAt > ttlMs) {
        this.rooms.delete(code);
        removed = true;
      }
    }
    return removed;
  }

  hydrateEntries(entries: DirectoryEntry[] | null | undefined, now = Date.now()): void {
    if (!Array.isArray(entries)) return;
    for (const entry of entries) {
      if (entry?.code && entry.playerCount > 0 && now - entry.updatedAt <= STALE_LOBBY_TTL_MS) {
        this.rooms.set(entry.code.toUpperCase(), entry);
      }
    }
  }

  exportEntries(): DirectoryEntry[] {
    return Array.from(this.rooms.values());
  }

  remove(code: string): void {
    this.rooms.delete(code.toUpperCase());
  }

  getByCode(code: string): DirectoryEntry | undefined {
    return this.rooms.get(code.toUpperCase());
  }

  listPublic(now = Date.now()): CircleSummary[] {
    this.pruneStale(now);
    return Array.from(this.rooms.values())
      .filter((r) => r.isPublic && r.playerCount > 0)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map(({ isPublic: _p, updatedAt: _u, ...summary }) => summary);
  }
}
