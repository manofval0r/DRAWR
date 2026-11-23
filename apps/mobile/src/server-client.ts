import type {
  CircleConfig,
  CircleSummary,
  DailyLeaderboardEntry,
  GlobalOlaEntry,
  RarityTier,
} from '@deepcut/shared';
import { detectLiveLanServerHost } from './settings';

export function sanitizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function parseCircleDeepLink(url: string): string | null {
  const match = url.match(/\/c\/([A-Za-z0-9]{4,6})(?:[/?#]|$)/i);
  if (!match?.[1]) return null;
  return sanitizeRoomCode(match[1]);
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

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 3200,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function checkServerHealth(
  hostOverride?: string,
): Promise<{ ok: boolean; host: string; runtime?: string }> {
  const { http, host } = getServerBaseUrls(hostOverride);
  try {
    const res = await fetchWithTimeout(`${http}/health`, {}, 2500);
    if (!res.ok) return { ok: false, host };
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; runtime?: string };
    return { ok: Boolean(data.ok), host, runtime: data.runtime };
  } catch {
    return { ok: false, host };
  }
}

export async function fetchPublicCircles(hostOverride?: string): Promise<CircleSummary[]> {
  const { http } = getServerBaseUrls(hostOverride);
  const res = await fetchWithTimeout(`${http}/circles`, {}, 3000);
  if (!res.ok) return [];
  const data = (await res.json()) as { circles?: CircleSummary[] };
  return data.circles ?? [];
}

export async function createCircleOnServer(
  config: Partial<CircleConfig>,
  hostOverride?: string,
): Promise<{ code: string; config: CircleConfig }> {
  const { http } = getServerBaseUrls(hostOverride);
  const res = await fetchWithTimeout(
    `${http}/circles`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config),
    },
    3200,
  );
  if (!res.ok) {
    throw new Error('Could not create Circle');
  }
  return (await res.json()) as { code: string; config: CircleConfig };
}

export async function fetchDailyLeaderboard(
  dateKey: string,
  hostOverride?: string,
): Promise<{ dateKey: string; entries: DailyLeaderboardEntry[]; live: boolean }> {
  const { http } = getServerBaseUrls(hostOverride);
  try {
    const res = await fetchWithTimeout(
      `${http}/daily-leaderboard?date=${encodeURIComponent(dateKey)}`,
      {},
      3000,
    );
    if (!res.ok) return { dateKey, entries: [], live: false };
    const data = (await res.json()) as { dateKey?: string; entries?: DailyLeaderboardEntry[] };
    return {
      dateKey: data.dateKey ?? dateKey,
      entries: data.entries ?? [],
      live: true,
    };
  } catch {
    return { dateKey, entries: [], live: false };
  }
}

export async function submitDailyScore(
  entry: Omit<DailyLeaderboardEntry, 'submittedAt'>,
  hostOverride?: string,
): Promise<DailyLeaderboardEntry[] | null> {
  const { http } = getServerBaseUrls(hostOverride);
  try {
    const res = await fetchWithTimeout(
      `${http}/daily-leaderboard`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entry),
      },
      3200,
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { entries?: DailyLeaderboardEntry[] };
    return data.entries ?? [];
  } catch {
    return null;
  }
}

export async function validateAnswerOnline(
  input: {
    questionId: string;
    text: string;
    usedKeys: string[];
    playerName: string;
    remainingMs: number;
  },
  hostOverride?: string,
): Promise<{
  valid: boolean;
  canonical?: string;
  canonicalKey?: string;
  baseRarityScore?: number;
  tier?: RarityTier;
  points?: number;
  reason?: string;
} | null> {
  const EDGE_CLOUD_HTTP = 'https://deepcut-server.drawr-edge.workers.dev';
  const { http } = getServerBaseUrls(hostOverride);
  const candidates = http === EDGE_CLOUD_HTTP ? [http] : [http, EDGE_CLOUD_HTTP];

  for (const baseUrl of candidates) {
    try {
      const res = await fetchWithTimeout(
        `${baseUrl}/validate`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        },
        3600,
      );
      if (!res.ok) continue;
      return (await res.json()) as {
        valid: boolean;
        canonical?: string;
        canonicalKey?: string;
        baseRarityScore?: number;
        tier?: RarityTier;
        points?: number;
        reason?: string;
      };
    } catch {
      // Try next candidate (e.g., Edge Cloud fallback when LAN server is unreachable)
    }
  }
  return null;
}

export async function fetchGlobalOlaLeaderboard(
  hostOverride?: string,
): Promise<{ entries: GlobalOlaEntry[]; live: boolean }> {
  const { http } = getServerBaseUrls(hostOverride);
  try {
    const res = await fetchWithTimeout(`${http}/ola-leaderboard`, {}, 3000);
    if (!res.ok) return { entries: [], live: false };
    const data = (await res.json()) as { entries?: GlobalOlaEntry[] };
    return { entries: data.entries ?? [], live: true };
  } catch {
    return { entries: [], live: false };
  }
}

export async function syncGlobalOlaStanding(
  entry: Omit<GlobalOlaEntry, 'updatedAt'>,
  hostOverride?: string,
): Promise<boolean> {
  const { http } = getServerBaseUrls(hostOverride);
  try {
    const res = await fetchWithTimeout(
      `${http}/ola-leaderboard`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entry),
      },
      2500,
    );
    return res.ok;
  } catch {
    return false;
  }
}
