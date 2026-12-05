-- A badge pairs the way a TV signs in: it shows a short code, a signed-in member confirms it, and the badge polls for its token.
CREATE TABLE badge_pairings (
  device_hash TEXT PRIMARY KEY,
  user_code   TEXT NOT NULL UNIQUE,
  member      TEXT,
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL
);

-- Only hashes are kept, so a copy of the database cannot read anyone's card.
CREATE TABLE badges (
  token_hash TEXT PRIMARY KEY,
  member     TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  seen_at    INTEGER
);
CREATE INDEX badges_by_member ON badges (member);

-- The R2 key of the member's latest card bundle, drawn by their browser.
ALTER TABLE members ADD COLUMN badge TEXT;
