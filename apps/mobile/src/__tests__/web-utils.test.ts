import { afterEach, describe, expect, it, vi } from 'vitest';
import { PRODUCTION_WEB_ORIGIN } from '../settings';
import { isEditableEventTarget, matchDeskHotkey } from '../web-hotkeys';
import {
  buildCustomPackImportUrl,
  buildGhostChallengePath,
  buildGhostChallengeUrl,
  buildWebUrl,
  getRecentDailyDates,
  parseGhostChallengeParams,
  sanitizeDailyDateKey,
  shareOrCopyText,
} from '../web-share';

describe('Desktop Web hotkey router (matchDeskHotkey)', () => {
  const baseOpts = {
    isTypingInput: false,
    canSkip: true,
    canSayonara: true,
    canReact: true,
  };

  it('ignores IME composing events and Ctrl/Meta browser shortcuts', () => {
    expect(matchDeskHotkey({ key: 'Escape', isComposing: true }, baseOpts)).toBeNull();
    expect(matchDeskHotkey({ key: 's', altKey: true, keyCode: 229 }, baseOpts)).toBeNull();
    expect(matchDeskHotkey({ key: 's', ctrlKey: true, altKey: true }, baseOpts)).toBeNull();
    expect(matchDeskHotkey({ key: 'b', metaKey: true, altKey: true }, baseOpts)).toBeNull();
  });

  it('maps Escape regardless of input focus', () => {
    expect(matchDeskHotkey({ key: 'Escape' }, { ...baseOpts, isTypingInput: true })).toBe('escape');
    expect(matchDeskHotkey({ key: 'Escape' }, { ...baseOpts, isTypingInput: false })).toBe('escape');
  });

  it('maps Alt+1/2/3 to chalk reactions when canReact is true (including macOS code fallback)', () => {
    expect(matchDeskHotkey({ key: '1', altKey: true }, baseOpts)).toBe('react_clap');
    expect(matchDeskHotkey({ key: '2', altKey: true }, baseOpts)).toBe('react_spark');
    expect(matchDeskHotkey({ key: '3', altKey: true }, baseOpts)).toBe('react_respect');
    expect(matchDeskHotkey({ key: '¡', code: 'Digit1', altKey: true }, baseOpts)).toBe('react_clap');
    expect(
      matchDeskHotkey({ key: '1', altKey: true }, { ...baseOpts, canReact: false }),
    ).toBeNull();
  });

  it('maps Alt+S and Alt+B everywhere, including while typing inside an input', () => {
    const typingOpts = { ...baseOpts, isTypingInput: true };
    expect(matchDeskHotkey({ key: 's', altKey: true }, typingOpts)).toBe('skip');
    expect(matchDeskHotkey({ key: 'ß', code: 'KeyS', altKey: true }, typingOpts)).toBe('skip');
    expect(matchDeskHotkey({ key: 'b', altKey: true }, typingOpts)).toBe('sayonara');
    expect(matchDeskHotkey({ key: '∫', code: 'KeyB', altKey: true }, typingOpts)).toBe('sayonara');
    expect(matchDeskHotkey({ key: 's', altKey: true }, { ...typingOpts, canSkip: false })).toBeNull();
    expect(
      matchDeskHotkey({ key: 'b', altKey: true }, { ...typingOpts, canSayonara: false }),
    ).toBeNull();
  });

  it('guards Shift+S, Shift+B, and / when focused inside a text input', () => {
    const typingOpts = { ...baseOpts, isTypingInput: true };
    expect(matchDeskHotkey({ key: 'S', shiftKey: true }, typingOpts)).toBeNull();
    expect(matchDeskHotkey({ key: 'B', shiftKey: true }, typingOpts)).toBeNull();
    expect(matchDeskHotkey({ key: '/' }, typingOpts)).toBeNull();

    expect(matchDeskHotkey({ key: 'S', shiftKey: true }, baseOpts)).toBe('skip');
    expect(matchDeskHotkey({ key: 'B', shiftKey: true }, baseOpts)).toBe('sayonara');
    expect(matchDeskHotkey({ key: '/' }, baseOpts)).toBe('focus_input');
  });

  it('identifies editable DOM targets cleanly', () => {
    expect(isEditableEventTarget({ tagName: 'INPUT' })).toBe(true);
    expect(isEditableEventTarget({ tagName: 'textarea' })).toBe(true);
    expect(isEditableEventTarget({ tagName: 'DIV', isContentEditable: true })).toBe(true);
    expect(isEditableEventTarget({ tagName: 'BUTTON' })).toBe(false);
    expect(isEditableEventTarget(null)).toBe(false);
  });
});

describe('Web URL, Share/Copy, Daily Archive, and Ghost Challenge helpers', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('builds web URLs using window.location.origin on web and PRODUCTION_WEB_ORIGIN on native', () => {
    expect(buildWebUrl('/c/K7M2')).toBe(`${PRODUCTION_WEB_ORIGIN}/c/K7M2`);
    expect(buildWebUrl('solo?mode=daily')).toBe(`${PRODUCTION_WEB_ORIGIN}/solo?mode=daily`);
    expect(buildWebUrl('/c/K7M2', 'https://play.deepcut.gg/')).toBe('https://play.deepcut.gg/c/K7M2');

    vi.stubGlobal('window', { location: { origin: 'https://classroom.deepcut.app' } });
    expect(buildWebUrl('/circle/AB12?projector=1')).toBe(
      'https://classroom.deepcut.app/circle/AB12?projector=1',
    );
  });

  it('copies text via navigator.clipboard on desktop web and prefers navigator.share on mobile web', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const share = vi.fn().mockResolvedValue(undefined);

    vi.stubGlobal('window', { location: { origin: 'https://deepcut.app' } });
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      clipboard: { writeText },
      share,
    });

    const desktopRes = await shareOrCopyText({
      title: 'Deepcut',
      text: 'Beat my score!',
      url: 'https://deepcut.app/solo?mode=daily',
    });
    expect(desktopRes).toBe('copied');
    expect(writeText).toHaveBeenCalledWith('Beat my score!\nhttps://deepcut.app/solo?mode=daily');
    expect(share).not.toHaveBeenCalled();

    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148',
      clipboard: { writeText },
      share,
    });
    const mobileRes = await shareOrCopyText({
      title: 'Deepcut',
      text: 'Join Circle #K7M2',
      url: 'https://deepcut.app/c/K7M2',
    });
    expect(mobileRes).toBe('shared');
    expect(share).toHaveBeenCalledWith({
      title: 'Deepcut',
      text: 'Join Circle #K7M2',
      url: 'https://deepcut.app/c/K7M2',
    });
  });

  it('generates a deterministic 7-day UTC Daily Chalkboard archive strip', () => {
    const ref = new Date('2026-11-27T14:30:00.000Z');
    const days = getRecentDailyDates(7, ref);
    expect(days).toHaveLength(7);
    expect(days[0]).toEqual({
      dateKey: '2026-11-27',
      label: 'Today',
      shortLabel: 'Today',
      isToday: true,
    });
    expect(days[1]).toEqual({
      dateKey: '2026-11-26',
      label: 'Yesterday',
      shortLabel: 'Yesterday',
      isToday: false,
    });
    expect(days[2]?.dateKey).toBe('2026-11-25');
    expect(days[2]?.label).toBe('Nov 25');
    expect(days[6]?.dateKey).toBe('2026-11-21');
  });

  it('validates daily date keys and builds/parses Ghost Challenge & Deck Import URLs', () => {
    const ref = new Date('2026-11-27T10:00:00.000Z');
    expect(sanitizeDailyDateKey('2026-11-24', ref)).toBe('2026-11-24');
    expect(sanitizeDailyDateKey('2026-02-31', ref)).toBe('2026-11-27');
    expect(sanitizeDailyDateKey('not-a-date', ref)).toBe('2026-11-27');

    const path = buildGhostChallengePath({
      dateKey: '2026-11-25',
      targetScore: 42,
      challenger: '  Alex Rivera ',
    });
    expect(path).toBe('/solo?mode=daily&date=2026-11-25&targetScore=42&challenger=Alex+Rivera');

    const url = buildGhostChallengeUrl(
      { dateKey: '2026-11-25', targetScore: 42, challenger: 'Alex' },
      'https://deepcut.app',
    );
    expect(url).toBe('https://deepcut.app/solo?mode=daily&date=2026-11-25&targetScore=42&challenger=Alex');

    expect(
      parseGhostChallengeParams(
        { mode: 'daily', date: '2026-11-25', targetScore: '42', challenger: 'Alex' },
        ref,
      ),
    ).toEqual({
      isDaily: true,
      dateKey: '2026-11-25',
      targetScore: 42,
      challenger: 'Alex',
    });

    expect(
      parseGhostChallengeParams({ mode: 'daily', date: 'bad', targetScore: '-5' }, ref),
    ).toEqual({
      isDaily: true,
      dateKey: '2026-11-27',
      targetScore: null,
      challenger: null,
    });

    expect(buildCustomPackImportUrl('DCK1:abc+123==', 'https://deepcut.app')).toBe(
      'https://deepcut.app/create-pack?import=DCK1%3Aabc%2B123%3D%3D',
    );
  });
});
