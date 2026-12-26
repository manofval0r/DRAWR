import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { played, os } = vi.hoisted(() => ({ played: [] as string[], os: { OS: 'android' } }));
vi.mock('react-native', () => ({ Platform: os }));
vi.mock('expo-haptics', () => ({
  performAndroidHapticsAsync: async (e: string) => { played.push(e); if (e === 'reject') throw new Error('old Android'); },
  impactAsync: async (e: string) => { played.push(e); }, notificationAsync: async (e: string) => { played.push(e); }, selectionAsync: async () => { played.push('selection'); },
}));
import { HAPTICS, haptic, setHapticsEnabled } from '../haptics';

describe('haptics', () => {
  beforeEach(() => { vi.useFakeTimers(); played.length = 0; os.OS = 'android'; });
  afterEach(() => { vi.advanceTimersByTime(5000); vi.useRealTimers(); setHapticsEnabled(true); });

  it('keeps every pattern short, with gaps a finger can feel', () => {
    for (const [name, p] of Object.entries(HAPTICS)) for (const steps of [p.android, p.ios]) {
      expect(steps[0]![0], name).toBe(0);
      steps.slice(1).forEach(([at], i) => expect(at - steps[i]![0], name).toBeGreaterThanOrEqual(50));
      expect(steps.at(-1)![0], name).toBeLessThanOrEqual(600);
    }
    const key = HAPTICS.key; expect([key.android.length, key.ios.length]).toEqual([1, 1]);
  });
  it('feels stronger the rarer the answer', () => {
    const n = (['common', 'clever', 'obscure', 'phantom', 'drawn_once'] as const).map((t) => HAPTICS[t].android.length);
    expect(n).toEqual([...n].sort((a, b) => a - b)); expect(new Set(n).size).toBe(5);
  });
  it('lets the important event win, both ways round', () => {
    haptic('leafLost'); haptic('key'); haptic('beat3'); vi.advanceTimersByTime(300);
    expect(played.filter((e) => e === 'keyboard-tap')).toEqual([]); expect(played.at(-1)).toBe('long-press');
    vi.advanceTimersByTime(1000); played.length = 0;
    haptic('beat2'); haptic('wrong'); vi.advanceTimersByTime(300);
    expect(played).not.toContain('virtual-key'); // the second half of the heartbeat was cancelled
  });
  it('falls back on older Android, and stays silent when turned off', async () => {
    haptic('wrong'); await vi.advanceTimersByTimeAsync(10); expect(played).toEqual(['reject', 'long-press']);
    played.length = 0; vi.advanceTimersByTime(1000); setHapticsEnabled(false); haptic('win'); vi.advanceTimersByTime(1000); expect(played).toEqual([]);
  });
  it('uses the iPhone effects on iPhone', () => { os.OS = 'ios'; haptic('wrong'); expect(played).toEqual(['error']); });
});
