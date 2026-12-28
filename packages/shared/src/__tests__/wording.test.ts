import { describe, expect, it } from 'vitest';
import { ALL_QUESTION_PACKS } from '../packs';
import { QUESTION_WORDING } from '../packs/wording';
import { COUNTRIES_PACK } from '../packs/countries';
import { SPORTS_PACK } from '../packs/sports';
import { MOVIES_PACK } from '../packs/movies';
import { FAMOUS_PEOPLE_PACK } from '../packs/famous-people';
import { MUSIC_PACK } from '../packs/music';
import { SUPERHEROES_PACK } from '../packs/superheroes';
import { KOREA_PACK } from '../packs/korea';
import { EXPANDED_QUESTION_PACKS } from '../packs/expanded-packs';
import { NEW_CATEGORY_PACKS } from '../packs/new-categories';
import { MEGA_EXPANSION_PACKS } from '../packs/mega-expansion';
import { EXPANSION_V2_PACKS } from '../packs/expansion-v2';
import { WIKIDATA_PACKS } from '../packs/wikidata';

// "classic" is the scope here: dropping it would widen the question.
const BANNED_EXEMPT = new Set(['english-classic-literature', 'english-v2-fictional-characters']);

const ORIGINAL = new Map(
  [...COUNTRIES_PACK, ...SPORTS_PACK, ...MOVIES_PACK, ...FAMOUS_PEOPLE_PACK, ...MUSIC_PACK, ...SUPERHEROES_PACK, ...KOREA_PACK, ...EXPANDED_QUESTION_PACKS, ...NEW_CATEGORY_PACKS, ...MEGA_EXPANSION_PACKS, ...EXPANSION_V2_PACKS, ...WIKIDATA_PACKS].map((q) => [q.id, q.text]),
);

describe('question wording', () => {
  it('gives every pack question one clean, unique wording and keeps the original for judging', () => {
    const texts = new Set<string>();
    for (const q of ALL_QUESTION_PACKS) {
      // Generated packs are written in the player-facing form already.
      const text = QUESTION_WORDING[q.id] ?? ORIGINAL.get(q.id);
      expect(text, q.id).toMatch(/^Name an? .+\.$/);
      expect(q.text, q.id).toBe(text);
      expect(q.judgeText, q.id).toBe(ORIGINAL.get(q.id));
      expect(texts.has(q.text), `duplicate: ${q.text}`).toBe(false);
      texts.add(q.text);
      if (!BANNED_EXEMPT.has(q.id)) {
        expect(q.text, q.id).not.toMatch(/\b(famous|iconic|legendary|classic|great|popular|major|notable)\b/i);
      }
    }
    expect(Object.keys(QUESTION_WORDING)).toHaveLength(ALL_QUESTION_PACKS.length - WIKIDATA_PACKS.length);
  });
});
