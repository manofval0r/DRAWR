import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CategoryId, CuratedQuestion } from '@deepcut/shared';

const CUSTOM_PACKS_KEY = 'deepcut.custom_packs.v1';

export interface CustomPromptPack {
  id: string;
  title: string;
  prompt: string;
  answers: string[];
  category: CategoryId;
  createdAt: string;
}

export function parseAnswerList(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const token of raw.split(/[\n,]+/)) {
    const cleaned = token.trim().replace(/\s+/g, ' ');
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
  }
  return result;
}

export function validateCustomPackInput(
  title: string,
  prompt: string,
  answers: string[],
): string | null {
  if (title.trim().length < 2) {
    return 'Give your deck a title (at least 2 characters).';
  }
  if (prompt.trim().length < 5) {
    return 'Write a prompt question (at least 5 characters).';
  }
  if (answers.length < 5) {
    return `Add at least 5 unique answers (${answers.length}/5 so far).`;
  }
  return null;
}

export function customPackToQuestion(pack: CustomPromptPack): CuratedQuestion {
  const count = Math.max(1, pack.answers.length);
  const poolSize: CuratedQuestion['poolSize'] =
    count <= 12 ? 'tight' : count <= 40 ? 'medium' : 'open';

  return {
    id: `custom_${pack.id}`,
    category: pack.category,
    text: pack.prompt.trim(),
    poolSize,
    estimatedAnswerCount: count,
    answers: pack.answers.map((canonical, idx) => {
      const ratio = count <= 1 ? 0.5 : idx / (count - 1);
      const baseRarityScore = Number((0.25 + ratio * 0.6).toFixed(2));
      return {
        canonical,
        baseRarityScore,
      };
    }),
  };
}

export async function loadCustomPacks(): Promise<CustomPromptPack[]> {
  try {
    const raw = await AsyncStorage.getItem(CUSTOM_PACKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CustomPromptPack[]) : [];
  } catch {
    return [];
  }
}

export async function getCustomPackById(id: string): Promise<CustomPromptPack | null> {
  const packs = await loadCustomPacks();
  return packs.find((p) => p.id === id) ?? null;
}

export async function saveCustomPack(
  input: Omit<CustomPromptPack, 'id' | 'createdAt'> & { id?: string },
): Promise<CustomPromptPack[]> {
  const packs = await loadCustomPacks();
  const nextPack: CustomPromptPack = {
    id: input.id ?? `pack_${Date.now().toString(36)}`,
    title: input.title.trim(),
    prompt: input.prompt.trim(),
    answers: input.answers,
    category: input.category,
    createdAt: new Date().toISOString(),
  };
  const next = [nextPack, ...packs.filter((p) => p.id !== nextPack.id)].slice(0, 30);
  await AsyncStorage.setItem(CUSTOM_PACKS_KEY, JSON.stringify(next));
  return next;
}

export async function deleteCustomPack(id: string): Promise<CustomPromptPack[]> {
  const packs = await loadCustomPacks();
  const next = packs.filter((p) => p.id !== id);
  await AsyncStorage.setItem(CUSTOM_PACKS_KEY, JSON.stringify(next));
  return next;
}

const SHARE_CODE_PREFIX = 'DCK1:';

function toBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
  return typeof btoa === 'function' ? btoa(binary) : Buffer.from(bytes).toString('base64');
}

function fromBase64Utf8(b64: string): string {
  if (typeof atob === 'function') {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  return Buffer.from(b64, 'base64').toString('utf8');
}

/**
 * Encodes a custom prompt pack into a compact shareable code (`DCK1:...`)
 * so players can paste or share custom decks with friends.
 */
export function encodeCustomPackCode(
  pack: Pick<CustomPromptPack, 'title' | 'prompt' | 'answers' | 'category'>,
): string {
  const payload = {
    t: pack.title.trim().slice(0, 48),
    p: pack.prompt.trim().slice(0, 90),
    c: pack.category,
    a: pack.answers.slice(0, 60),
  };
  return `${SHARE_CODE_PREFIX}${toBase64Utf8(JSON.stringify(payload))}`;
}

/**
 * Decodes and validates a `DCK1:...` shareable deck code.
 * Returns null if malformed or failing pack validation rules.
 */
export function decodeCustomPackCode(
  rawCode: string,
): Omit<CustomPromptPack, 'id' | 'createdAt'> | null {
  const trimmed = rawCode.trim();
  const idx = trimmed.indexOf(SHARE_CODE_PREFIX);
  if (idx === -1) return null;
  const token = trimmed.slice(idx + SHARE_CODE_PREFIX.length).split(/\s+/)[0] ?? '';
  if (!token) return null;

  try {
    const parsed = JSON.parse(fromBase64Utf8(token)) as {
      t?: unknown;
      p?: unknown;
      c?: unknown;
      a?: unknown;
    };
    if (
      typeof parsed.t !== 'string' ||
      typeof parsed.p !== 'string' ||
      typeof parsed.c !== 'string' ||
      !Array.isArray(parsed.a)
    ) {
      return null;
    }
    const answers = parseAnswerList(
      parsed.a.filter((x): x is string => typeof x === 'string').join('\n'),
    );
    if (validateCustomPackInput(parsed.t, parsed.p, answers)) {
      return null;
    }
    return {
      title: parsed.t.trim().slice(0, 48),
      prompt: parsed.p.trim().slice(0, 90),
      category: parsed.c as CategoryId,
      answers,
    };
  } catch {
    return null;
  }
}
