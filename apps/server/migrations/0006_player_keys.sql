-- First writer claims a player ID; later leaderboard writes must present the same key (stored hashed).
CREATE TABLE IF NOT EXISTS player_keys (
  player_id TEXT PRIMARY KEY,
  key_hash TEXT NOT NULL
);
