-- Tier 2 Hybrid Knowledge Base (Wikidata + QRank + TMDB + GeoNames + MusicBrainz)
-- Uses Cloudflare D1 native FTS5 Trigram tokenizer + Double Metaphone phonetic column
-- for <15ms long-tail entity lookup well within D1's 5 GB free tier.

CREATE TABLE IF NOT EXISTS knowledge_entities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL,
  question_id TEXT,
  canonical_key TEXT NOT NULL,
  canonical_label TEXT NOT NULL,
  aliases_text TEXT NOT NULL DEFAULT '',
  phonetic TEXT NOT NULL DEFAULT '',
  base_rarity_score REAL NOT NULL DEFAULT 0.65,
  qrank INTEGER NOT NULL DEFAULT 0,
  UNIQUE(category, canonical_key)
);

CREATE INDEX IF NOT EXISTS idx_knowledge_cat_key
  ON knowledge_entities (category, canonical_key);

CREATE INDEX IF NOT EXISTS idx_knowledge_cat_phonetic
  ON knowledge_entities (category, phonetic);

CREATE VIRTUAL TABLE IF NOT EXISTS knowledge_fts USING fts5(
  canonical_label,
  aliases_text,
  category UNINDEXED,
  canonical_key UNINDEXED,
  content='knowledge_entities',
  content_rowid='id',
  tokenize='trigram'
);
