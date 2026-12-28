-- Spectator bets: free, non-purchasable chips. Balances and bets are only ever written by the server.
CREATE TABLE IF NOT EXISTS chips (
  player_id TEXT PRIMARY KEY,
  balance INTEGER NOT NULL CHECK (balance >= 0),
  topped_up_on TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS bets (
  match_id TEXT NOT NULL,
  player_id TEXT NOT NULL,
  room_code TEXT NOT NULL,
  target_id TEXT NOT NULL,
  stake INTEGER NOT NULL CHECK (stake > 0),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'won', 'lost', 'refunded')),
  payout INTEGER NOT NULL DEFAULT 0,
  placed_at INTEGER NOT NULL,
  PRIMARY KEY (match_id, player_id)
);

CREATE INDEX IF NOT EXISTS idx_bets_open ON bets (status, room_code, placed_at);
