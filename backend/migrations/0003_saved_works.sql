CREATE TABLE IF NOT EXISTS saved_works (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  id TEXT NOT NULL CHECK (length(id) = 64 AND id NOT GLOB '*[^0-9a-f]*'),
  mode TEXT NOT NULL CHECK (mode IN ('text','social','idea','image','video','music')),
  kind TEXT NOT NULL CHECK (kind IN ('demo','ai')),
  prompt TEXT NOT NULL CHECK (length(prompt) <= 4000),
  body TEXT NOT NULL CHECK (length(trim(body)) > 0 AND length(body) <= 30000),
  created_at INTEGER NOT NULL CHECK (created_at > 0),
  PRIMARY KEY (user_id, id)
);
