import type { CircleConfig, CircleSummary } from '@drawr/shared';

export function sanitizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function parseCircleDeepLink(url: string): string | null {
  const match = url.match(/\/c\/([A-Za-z0-9]{4,6})(?:[/?#]|$)/i);
  if (!match?.[1]) return null;
  return sanitizeRoomCode(match[1]);
}

export function getServerBaseUrls(hostOverride?: string): { http: string; ws: string } {
  const host = (hostOverride || process.env.EXPO_PUBLIC_SERVER_HOST || 'localhost:8787')
    .replace(/^https?:\/\//, '')
    .replace(/^wss?:\/\//, '')
    .replace(/\/+$/, '');

  const isLocal = host.startsWith('localhost') || host.startsWith('127.') || host.startsWith('192.168.') || host.startsWith('10.');
  return {
    http: `${isLocal ? 'http' : 'https'}://${host}`,
    ws: `${isLocal ? 'ws' : 'wss'}://${host}`,
  };
}

export async function fetchPublicCircles(hostOverride?: string): Promise<CircleSummary[]> {
  const { http } = getServerBaseUrls(hostOverride);
  const res = await fetch(`${http}/circles`);
  if (!res.ok) return [];
  const data = (await res.json()) as { circles?: CircleSummary[] };
  return data.circles ?? [];
}

export async function createCircleOnServer(
  config: Partial<CircleConfig>,
  hostOverride?: string,
): Promise<{ code: string; config: CircleConfig }> {
  const { http } = getServerBaseUrls(hostOverride);
  const res = await fetch(`${http}/circles`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config),
  });
  if (!res.ok) {
    throw new Error('Could not create Circle');
  }
  return (await res.json()) as { code: string; config: CircleConfig };
}
