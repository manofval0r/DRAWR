import { describe, expect, it } from 'vitest';
import {
  createDefaultProfile,
  loadGuestProfile,
  sanitizeUsername,
  saveGuestProfile,
  type StorageLike,
} from '../profile';
import {
  getServerBaseUrls,
  parseCircleDeepLink,
  sanitizeRoomCode,
} from '../server-client';
import { computeCrewPositions } from '../crew-layout';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    async getItem(k) {
      return map.get(k) ?? null;
    },
    async setItem(k, v) {
      map.set(k, v);
    },
  };
}

describe('Mobile guest profile & deep-link helpers', () => {
  it('sanitizes usernames and persists guest profiles locally with 900 Ola floor', async () => {
    const storage = createMemoryStorage();
    expect(sanitizeUsername('  Tomi!!@#  ')).toBe('Tomi');
    expect(sanitizeUsername('   ')).toBe('DeskPlayer');

    const initial = await loadGuestProfile(storage);
    expect(initial.ola).toBe(1000);

    const saved = await saveGuestProfile(storage, {
      ...initial,
      username: 'Aisha_7',
      mascot: 'owl',
      ola: 750, // below floor -> clamped to 900
    });
    expect(saved.ola).toBe(900);

    const reloaded = await loadGuestProfile(storage);
    expect(reloaded.username).toBe('Aisha_7');
    expect(reloaded.mascot).toBe('owl');
    expect(reloaded.ola).toBe(900);
  });

  it('parses deep links and sanitizes room codes', () => {
    expect(parseCircleDeepLink('drawr://c/k7m2')).toBe('K7M2');
    expect(parseCircleDeepLink('https://drawr.app/c/C4R9?invite=1')).toBe('C4R9');
    expect(parseCircleDeepLink('https://drawr.app/home')).toBeNull();
    expect(sanitizeRoomCode(' k7-m2 ')).toBe('K7M2');
  });

  it('resolves local vs production server HTTP and WebSocket URLs', () => {
    expect(getServerBaseUrls('192.168.1.42:8787')).toEqual({
      http: 'http://192.168.1.42:8787',
      ws: 'ws://192.168.1.42:8787',
    });
    expect(getServerBaseUrls('drawr-api.workers.dev')).toEqual({
      http: 'https://drawr-api.workers.dev',
      ws: 'wss://drawr-api.workers.dev',
    });
  });

  it('creates deterministic default profile structure', () => {
    const p = createDefaultProfile(1000);
    expect(p.playerId).toContain('guest_');
    expect(p.ola).toBe(1000);
  });

  it('positions 2 to 10 crew members cleanly inside phone bounds with valid clock angles', () => {
    for (const count of [2, 4, 6, 8, 10]) {
      const pts = computeCrewPositions(count, 360, 420);
      expect(pts).toHaveLength(count);
      for (const pt of pts) {
        expect(pt.x).toBeGreaterThanOrEqual(40);
        expect(pt.x).toBeLessThanOrEqual(320);
        expect(pt.y).toBeGreaterThanOrEqual(40);
        expect(pt.y).toBeLessThanOrEqual(380);
        expect(pt.pointerAngleDeg).toBeGreaterThanOrEqual(0);
        expect(pt.pointerAngleDeg).toBeLessThan(360);
      }
    }
  });
});
