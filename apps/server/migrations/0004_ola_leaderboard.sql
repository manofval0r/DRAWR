-- Migration 0004: Global Ola Standings Leaderboard
CREATE TABLE IF NOT EXISTS ola_rankings (
  player_id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  ola INTEGER NOT NULL DEFAULT 1000,
  matches_played INTEGER NOT NULL DEFAULT 0,
  double_crowns INTEGER NOT NULL DEFAULT 0,
  drawn_once_total INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ola_rankings_top
  ON ola_rankings(ola DESC, double_crowns DESC, updated_at DESC);
