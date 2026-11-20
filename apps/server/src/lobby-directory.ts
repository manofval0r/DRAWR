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

export class LobbyDirectoryStore {
  private rooms = new Map<string, DirectoryEntry>();

  upsert(entry: Omit<DirectoryEntry, 'updatedAt'>): void {
    const code = entry.code.toUpperCase();
    if (entry.playerCount <= 0) {
      this.rooms.delete(code);
      return;
    }
    this.rooms.set(code, {
      ...entry,
      code,
      updatedAt: Date.now(),
    });
  }

  remove(code: string): void {
    this.rooms.delete(code.toUpperCase());
  }

  getByCode(code: string): DirectoryEntry | undefined {
    return this.rooms.get(code.toUpperCase());
  }

  listPublic(): CircleSummary[] {
    return Array.from(this.rooms.values())
      .filter((r) => r.isPublic && r.playerCount > 0)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map(({ isPublic: _p, updatedAt: _u, ...summary }) => summary);
  }
}
