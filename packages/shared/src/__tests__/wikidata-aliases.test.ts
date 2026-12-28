import { describe, expect, it } from 'vitest';
import { WIKIDATA_COUNTRIES_PACK } from '../packs/wikidata/countries';
import { WIKIDATA_FAMOUS_PEOPLE_PACK } from '../packs/wikidata/famous_people';

describe('generated packs', () => {
  it('do not accept nicknames as answers', () => {
    const aliases = [...WIKIDATA_COUNTRIES_PACK, ...WIKIDATA_FAMOUS_PEOPLE_PACK].flatMap((q) => q.answers.flatMap((a) => a.aliases ?? []));
    for (const bad of ['Papa', 'Mr Green', 'Bahia', 'Jack Frost']) expect(aliases).not.toContain(bad);
  });
});
