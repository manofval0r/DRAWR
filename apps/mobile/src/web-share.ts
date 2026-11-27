import { PRODUCTION_WEB_ORIGIN } from './settings';

export type ShareOrCopyResult = 'shared' | 'copied' | 'dismissed';

export interface ShareTextPayload {
  title?: string;
  text: string;
  url?: string;
}

export interface DailyArchiveDateOption {
  dateKey: string;
  label: string;
  shortLabel: string;
  isToday: boolean;
}

export interface GhostChallengeParams {
  isDaily: boolean;
  dateKey: string;
  targetScore: number | null;
  challenger: string | null;
}

const DAILY_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

function getRuntimePlatformOS(): string {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const rn = require('react-native') as { Platform?: { OS?: string } };
    if (rn?.Platform?.OS) return rn.Platform.OS;
  } catch {
    // Headless Node / Vitest environment
  }
  return typeof window !== 'undefined' ? 'web' : 'node';
}

function isLikelyMobileWebBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent ?? '';
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return true;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    try {
      return window.matchMedia('(pointer: coarse)').matches;
    } catch {
      return false;
    }
  }
  return false;
}

function formatClipboardPayload(payload: ShareTextPayload): string {
  const text = payload.text.trim();
  const url = payload.url?.trim();
  if (!url) return text;
  if (!text) return url;
  return text.includes(url) ? text : `${text}\n${url}`;
}

function copyWithExecCommandFallback(content: string): boolean {
  if (typeof document === 'undefined' || !document.body) return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = content;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = typeof document.execCommand === 'function' && document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Builds an absolute web URL for Deepcut routes.
 * Uses the active browser origin on web, and falls back to PRODUCTION_WEB_ORIGIN on native.
 */
export function buildWebUrl(pathWithQuery: string, originOverride?: string): string {
  const normalizedPath = pathWithQuery.startsWith('/') ? pathWithQuery : `/${pathWithQuery}`;
  const detectedOrigin =
    originOverride?.trim() ||
    (getRuntimePlatformOS() === 'web' &&
    typeof window !== 'undefined' &&
    window.location?.origin &&
    window.location.origin !== 'null'
      ? window.location.origin
      : PRODUCTION_WEB_ORIGIN);
  const cleanOrigin = detectedOrigin.replace(/\/+$/, '');
  return `${cleanOrigin}${normalizedPath}`;
}

/**
 * Unified share / copy helper across desktop web, mobile web, iOS, and Android.
 * - Mobile web: prefers navigator.share, falls back to clipboard.
 * - Desktop web: prefers navigator.clipboard.writeText cleanly.
 * - Native (iOS/Android): falls back to React Native Share.share.
 */
export async function shareOrCopyText(payload: ShareTextPayload): Promise<ShareOrCopyResult> {
  const os = getRuntimePlatformOS();
  const combined = formatClipboardPayload(payload);

  if (os === 'web' || (os === 'node' && typeof navigator !== 'undefined')) {
    const nav = typeof navigator !== 'undefined' ? navigator : undefined;
    const canWebShare = typeof nav?.share === 'function';
    const canClipboard = typeof nav?.clipboard?.writeText === 'function';

    if (canWebShare && (isLikelyMobileWebBrowser() || !canClipboard)) {
      try {
        await nav.share({
          title: payload.title,
          text: payload.text,
          url: payload.url,
        });
        return 'shared';
      } catch (err) {
        const name = (err as { name?: string } | null)?.name;
        if (name === 'AbortError') return 'dismissed';
        // Fall through to clipboard copy if share is rejected/unsupported
      }
    }

    if (canClipboard) {
      try {
        await nav.clipboard.writeText(combined);
        return 'copied';
      } catch {
        // Fall through to execCommand fallback
      }
    }

    if (copyWithExecCommandFallback(combined)) {
      return 'copied';
    }

    if (canWebShare) {
      try {
        await nav.share({
          title: payload.title,
          text: payload.text,
          url: payload.url,
        });
        return 'shared';
      } catch {
        return 'dismissed';
      }
    }

    return 'dismissed';
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const rn = require('react-native') as {
      Share?: {
        share: (content: { title?: string; message: string; url?: string }) => Promise<{
          action?: string;
        }>;
        dismissedAction?: string;
      };
    };
    if (!rn?.Share?.share) return 'dismissed';
    const res = await rn.Share.share({
      title: payload.title,
      message: combined,
      url: payload.url,
    });
    if (res?.action && rn.Share.dismissedAction && res.action === rn.Share.dismissedAction) {
      return 'dismissed';
    }
    return 'shared';
  } catch {
    return 'dismissed';
  }
}

export function formatUtcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Validates a YYYY-MM-DD calendar date key, falling back to today's UTC date key.
 */
export function sanitizeDailyDateKey(
  raw: string | undefined | null,
  fallbackDate: Date = new Date(),
): string {
  const fallback = formatUtcDateKey(fallbackDate);
  if (!raw || !DAILY_DATE_RE.test(raw)) return fallback;
  const [yStr, mStr, dStr] = raw.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (Number.isNaN(parsed.getTime())) return fallback;
  return formatUtcDateKey(parsed) === raw ? raw : fallback;
}

/**
 * Builds the 7-day Daily Chalkboard archive strip (Today, Yesterday, and past 5 UTC dates).
 */
export function getRecentDailyDates(
  count = 7,
  referenceDate: Date = new Date(),
): DailyArchiveDateOption[] {
  const safeCount = Math.max(1, Math.min(30, Math.floor(count)));
  const baseYear = referenceDate.getUTCFullYear();
  const baseMonth = referenceDate.getUTCMonth();
  const baseDay = referenceDate.getUTCDate();

  const items: DailyArchiveDateOption[] = [];
  for (let offset = 0; offset < safeCount; offset += 1) {
    const d = new Date(Date.UTC(baseYear, baseMonth, baseDay - offset));
    const dateKey = formatUtcDateKey(d);
    const monthDay = `${SHORT_MONTHS[d.getUTCMonth()]!} ${d.getUTCDate()}`;
    items.push({
      dateKey,
      label: offset === 0 ? 'Today' : offset === 1 ? 'Yesterday' : monthDay,
      shortLabel: offset === 0 ? 'Today' : offset === 1 ? 'Yesterday' : monthDay,
      isToday: offset === 0,
    });
  }
  return items;
}

export function buildGhostChallengePath(opts: {
  dateKey: string;
  targetScore: number;
  challenger: string;
}): string {
  const safeDate = sanitizeDailyDateKey(opts.dateKey);
  const safeScore = Math.max(1, Math.min(9999, Math.round(opts.targetScore)));
  const cleanName = opts.challenger.trim().replace(/\s+/g, ' ').slice(0, 18) || 'Deskmate';
  const query = new URLSearchParams({
    mode: 'daily',
    date: safeDate,
    targetScore: String(safeScore),
    challenger: cleanName,
  });
  return `/solo?${query.toString()}`;
}

export function buildGhostChallengeUrl(
  opts: {
    dateKey: string;
    targetScore: number;
    challenger: string;
  },
  originOverride?: string,
): string {
  return buildWebUrl(buildGhostChallengePath(opts), originOverride);
}

export function parseGhostChallengeParams(
  params: {
    mode?: string;
    date?: string;
    targetScore?: string;
    challenger?: string;
  },
  referenceDate: Date = new Date(),
): GhostChallengeParams {
  const isDaily = params.mode === 'daily';
  const dateKey = sanitizeDailyDateKey(params.date, referenceDate);
  const rawScore = params.targetScore ? Number(params.targetScore) : NaN;
  const targetScore =
    Number.isFinite(rawScore) && Number.isInteger(rawScore) && rawScore > 0 && rawScore <= 9999
      ? rawScore
      : null;
  const cleanChallenger = params.challenger?.trim().replace(/\s+/g, ' ').slice(0, 18) || null;
  return {
    isDaily,
    dateKey,
    targetScore,
    challenger: targetScore !== null ? cleanChallenger || 'Deskmate' : cleanChallenger,
  };
}

export function buildCustomPackImportUrl(deckCode: string, originOverride?: string): string {
  const query = new URLSearchParams({ import: deckCode.trim() });
  return buildWebUrl(`/create-pack?${query.toString()}`, originOverride);
}
