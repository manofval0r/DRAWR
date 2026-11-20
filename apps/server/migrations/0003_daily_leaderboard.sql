-- Migration 0003: Global Daily Chalkboard Leaderboard
CREATE TABLE IF NOT EXISTS daily_scores (
  date_key TEXT NOT NULL,
  player_id TEXT NOT NULL,
  username TEXT NOT NULL,
  ola INTEGER NOT NULL DEFAULT 1000,
  score INTEGER NOT NULL,
  leaves_left INTEGER NOT NULL,
  drawn_once_count INTEGER NOT NULL DEFAULT 0,
  phantom_count INTEGER NOT NULL DEFAULT 0,
  submitted_at INTEGER NOT NULL,
  PRIMARY KEY (date_key, player_id)
);

CREATE INDEX IF NOT EXISTS idx_daily_scores_rank
  ON daily_scores(date_key, score DESC, leaves_left DESC, submitted_at ASC);
