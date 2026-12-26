import type {
  CircleConfig,
  CircleSummary,
  DailyLeaderboardEntry,
  GlobalOlaEntry,
  RarityTier,
} from '@deepcut/shared';
import { PRODUCTION_EDGE_HOST, detectLiveLanServerHost, PRODUCTION_WEB_ORIGIN } from './settings';

export function sanitizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function parseCircleDeepLink(url: string): string | null {
  const match = url.match(/\/c\/([A-Za-z0-9]{4,6})(?:[/?#]|$)/i);
  if (!match?.[1]) return null;
  return sanitizeRoomCode(match[1]);
}

/** What a scanned QR code means: a room code if it is one of ours, otherwise null. Links to any other site are refused. */
export function roomCodeFromScan(text: string): string | null {
  const raw = text.trim();
  if (/^[A-Za-z0-9]{4,6}$/.test(raw)) return sanitizeRoomCode(raw);
  const link = raw.match(/^(?:https:\/\/([^/?#@]+)|deepcut:\/)\/c\/([A-Za-z0-9]{4,6})\/?(?:[?#].*)?$/i);
  if (!link || (link[1] && link[1].toLowerCase() !== PRODUCTION_WEB_ORIGIN.replace('https://', ''))) return null;
  return sanitizeRoomCode(link[2]!);
}

function isLocalOrLanHost(host: string): boolean {
  const lower = host.toLowerCase();
  if (
    lower.startsWith('localhost') ||
    lower.startsWith('127.') ||
    lower.startsWith('10.') ||
    lower.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(lower) ||
    /^\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?$/.test(lower) ||
    lower.includes('.local')
  ) {
    return true;
  }
  return /:(8787|3000|8080|8081)$/.test(lower);
}

export function getServerBaseUrls(hostOverride?: string): { http: string; ws: string; host: string } {
  const raw = (hostOverride?.trim() || detectLiveLanServerHost()).trim();
  const explicitHttp = raw.startsWith('http://') || raw.startsWith('ws://');
  const explicitHttps = raw.startsWith('https://') || raw.startsWith('wss://');
  const host = raw
    .replace(/^https?:\/\//i, '')
    .replace(/^wss?:\/\//i, '')
    .replace(/\/+$/, '');

  const usePlain = explicitHttp || (!explicitHttps && isLocalOrLanHost(host));
  return {
    host,
    http: `${usePlain ? 'http' : 'https'}://${host}`,
    ws: `${usePlain ? 'ws' : 'wss'}://${host}`,
  };
}

export function getServerCandidates(
  hostOverride?: string,
): Array<{ http: string; ws: string; host: string }> {
  const primary = getServerBaseUrls(hostOverride);
  const edge = getServerBaseUrls(PRODUCTION_EDGE_HOST);
  return primary.http === edge.http ? [primary] : [primary, edge];
}

export function getServerWsCandidates(hostOverride?: string): string[] {
  return getServerCandidates(hostOverride).map((c) => c.ws);
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 5200,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export interface ResilientFetchOptions {
  hostOverride?: string;
  timeoutMs?: number;
  retries?: number;
  retryBaseDelayMs?: number;
}

/**
 * Cold-start & mobile-radio resilient fetch:
 * - Retries transient network / timeout / 5xx failures with jittered backoff so a waking
 *   Cloudflare Worker or cellular handshake never causes a false "offline" state.
 * - Automatically falls back to PRODUCTION_EDGE_HOST if a configured dev/LAN host is unreachable.
 */
async function fetchResilient(
  path: string,
  init: RequestInit = {},
  opts: ResilientFetchOptions = {},
): Promise<{ res: Response; host: string } | null> {
  const { hostOverride, timeoutMs = 5200, retries = 1, retryBaseDelayMs = 380 } = opts;
  const candidates = getServerCandidates(hostOverride);

  for (let cIdx = 0; cIdx < candidates.length; cIdx++) {
    const candidate = candidates[cIdx]!;
    // Give primary host `retries + 1` attempts; fallback candidate gets 1 clean attempt
    const maxAttempts = cIdx === 0 ? retries + 1 : 1;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const attemptTimeout = attempt === 0 ? timeoutMs : timeoutMs + 1400;
      try {
        const res = await fetchWithTimeout(`${candidate.http}${path}`, init, attemptTimeout);
        if (res.status >= 500 || res.status === 408 || res.status === 429) {
          if (attempt + 1 < maxAttempts) {
            await sleep(retryBaseDelayMs * Math.pow(1.8, attempt) + Math.floor(Math.random() * 160));
            continue;
          }
          break;
        }
        return { res, host: candidate.host };
      } catch {
        if (attempt + 1 < maxAttempts) {
          await sleep(retryBaseDelayMs * Math.pow(1.8, attempt) + Math.floor(Math.random() * 160));
          continue;
        }
      }
    }
  }
  return null;
}

export async function checkServerHealth(
  hostOverride?: string,
  opts?: Pick<ResilientFetchOptions, 'timeoutMs' | 'retries' | 'retryBaseDelayMs'>,
): Promise<{ ok: boolean; host: string; runtime?: string }> {
  const primary = getServerBaseUrls(hostOverride);
  const hit = await fetchResilient('/health', {}, { hostOverride, timeoutMs: 5200, retries: 1, ...opts });
  if (!hit || !hit.res.ok) return { ok: false, host: primary.host };
  const data = (await hit.res.json().catch(() => ({}))) as { ok?: boolean; runtime?: string };
  return { ok: Boolean(data.ok), host: hit.host, runtime: data.runtime };
}

export async function fetchPublicCircles(hostOverride?: string): Promise<CircleSummary[]> {
  const hit = await fetchResilient('/circles', {}, { hostOverride, timeoutMs: 5200, retries: 1 });
  if (!hit || !hit.res.ok) return [];
  const data = (await hit.res.json().catch(() => ({}))) as { circles?: CircleSummary[] };
  return data.circles ?? [];
}

export async function createCircleOnServer(
  config: Partial<CircleConfig>,
  hostOverride?: string,
): Promise<{ code: string; config: CircleConfig }> {
  const hit = await fetchResilient(
    '/circles',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config),
    },
    { hostOverride, timeoutMs: 5500, retries: 1 },
  );
  if (!hit || !hit.res.ok) {
    throw new Error('Could not create Circle');
  }
  return (await hit.res.json()) as { code: string; config: CircleConfig };
}

export async function fetchDailyLeaderboard(
  dateKey: string,
  hostOverride?: string,
): Promise<{ dateKey: string; entries: DailyLeaderboardEntry[]; live: boolean }> {
  const hit = await fetchResilient(
    `/daily-leaderboard?date=${encodeURIComponent(dateKey)}`,
    {},
    { hostOverride, timeoutMs: 5000, retries: 1 },
  );
  if (!hit || !hit.res.ok) return { dateKey, entries: [], live: false };
  const data = (await hit.res.json().catch(() => ({}))) as {
    dateKey?: string;
    entries?: DailyLeaderboardEntry[];
  };
  return {
    dateKey: data.dateKey ?? dateKey,
    entries: data.entries ?? [],
    live: true,
  };
}

export async function submitDailyScore(
  entry: Omit<DailyLeaderboardEntry, 'submittedAt'> & {
    /** The server scores the run from these. */
    answers: Array<{ wave: number; word: string }>;
    writeKey?: string;
  },
  hostOverride?: string,
): Promise<DailyLeaderboardEntry[] | null> {
  const hit = await fetchResilient(
    '/daily-leaderboard',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    },
    { hostOverride, timeoutMs: 5200, retries: 1 },
  );
  if (!hit || !hit.res.ok) return null;
  const data = (await hit.res.json().catch(() => ({}))) as { entries?: DailyLeaderboardEntry[] };
  return data.entries ?? [];
}

type OnlineValidationResponse = {
  valid: boolean;
  canonical?: string;
  canonicalKey?: string;
  baseRarityScore?: number;
  tier?: RarityTier;
  points?: number;
  reason?: string;
  suggestion?: string;
};

const validationCache = new Map<string, OnlineValidationResponse>();

export async function validateAnswerOnline(
  input: {
    questionId: string;
    text: string;
    usedKeys: string[];
    playerName: string;
    remainingMs: number;
  },
  hostOverride?: string,
): Promise<OnlineValidationResponse | null> {
  const cacheKey = `${input.questionId}:${input.text.trim().toLowerCase()}`;
  const cached = validationCache.get(cacheKey);
  if (cached) {
    if (cached.valid && cached.canonicalKey && input.usedKeys.includes(cached.canonicalKey)) {
      return { valid: false, reason: 'duplicate', canonical: cached.canonical, canonicalKey: cached.canonicalKey };
    }
    return cached;
  }

  // Fast fail (2.4s, 0 retries): in a timed word game, a multi-retry hang feels broken.
  const hit = await fetchResilient(
    '/validate',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    },
    { hostOverride, timeoutMs: 2400, retries: 0 },
  );
  if (!hit || !hit.res.ok) return null;
  const parsed = (await hit.res.json()) as OnlineValidationResponse;
  if (parsed.reason === 'unavailable') return parsed; // try again next time
  if (validationCache.size >= 300) {
    const firstKey = validationCache.keys().next().value;
    if (firstKey) validationCache.delete(firstKey);
  }
  validationCache.set(cacheKey, parsed);
  return parsed;
}

export async function fetchGlobalOlaLeaderboard(
  hostOverride?: string,
): Promise<{ entries: GlobalOlaEntry[]; live: boolean }> {
  const hit = await fetchResilient('/ola-leaderboard', {}, { hostOverride, timeoutMs: 5000, retries: 1 });
  if (!hit || !hit.res.ok) return { entries: [], live: false };
  const data = (await hit.res.json().catch(() => ({}))) as { entries?: GlobalOlaEntry[] };
  return { entries: data.entries ?? [], live: true };
}

export async function syncGlobalOlaStanding(
  entry: Omit<GlobalOlaEntry, 'updatedAt'> & { writeKey?: string },
  hostOverride?: string,
): Promise<boolean> {
  const hit = await fetchResilient(
    '/ola-leaderboard',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    },
    { hostOverride, timeoutMs: 4500, retries: 1 },
  );
  return Boolean(hit?.res.ok);
}
