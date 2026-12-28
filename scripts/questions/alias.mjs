// Wikidata "also known as" includes nicknames and pen names ("Papa", "Bahia") that would score
// the wrong answer. Keep only an alias that shares a real word with the name, or is its initials.
const words = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[a-z0-9]+/g) ?? [];
const FILLER = new Set(['the', 'of', 'and', 'city', 'de', 'da', 'del', 'la', 'le', 'san', 'saint', 'new', 'mr', 'mrs']);

export function safeAlias(alias, canonical) {
  const name = words(canonical);
  const initials = name.map((w) => w[0]).join('');
  return words(alias).some((w) => w.length > 2 && !FILLER.has(w) && name.includes(w)) || (initials.length > 1 && words(alias).join('') === initials);
}
