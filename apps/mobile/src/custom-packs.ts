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
