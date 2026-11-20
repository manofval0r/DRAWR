-- Deepcut D1 schema (free-tier SQLite)
-- Tracks global Drawn Once first-drawer credit and write-through LLM validations.

CREATE TABLE IF NOT EXISTS drawn_once_ledger (
  question_id TEXT NOT NULL,
  canonical_key TEXT NOT NULL,
  canonical_label TEXT NOT NULL,
  draw_count INTEGER NOT NULL DEFAULT 1,
  first_drawn_by TEXT NOT NULL,
  first_drawn_at INTEGER NOT NULL,
  PRIMARY KEY (question_id, canonical_key)
);

CREATE TABLE IF NOT EXISTS cached_fallback_answers (
  question_id TEXT NOT NULL,
  normalized_input TEXT NOT NULL,
  canonical_label TEXT NOT NULL,
  base_rarity_score REAL NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (question_id, normalized_input)
);
