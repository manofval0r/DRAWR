import type { CuratedAnswer } from '../types';

export const a = (
  canonical: string,
  baseRarityScore: number,
  aliases?: string[],
): CuratedAnswer => ({
  canonical,
  baseRarityScore,
  ...(aliases && aliases.length > 0 ? { aliases } : {}),
});
