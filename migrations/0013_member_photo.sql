-- One photo per member, kept whole; layout, zoom and shift (mm on the 53.98 × 85.60 mm card) frame it.
-- Every image stored before this was cut to 5:7, which is the default ratio.
ALTER TABLE members ADD COLUMN photo TEXT;
ALTER TABLE members ADD COLUMN photo_ratio REAL NOT NULL DEFAULT 0.7142857;
ALTER TABLE members ADD COLUMN layout TEXT NOT NULL DEFAULT 'full';
ALTER TABLE members ADD COLUMN zoom REAL NOT NULL DEFAULT 100;
ALTER TABLE members ADD COLUMN shift_x REAL NOT NULL DEFAULT 0;
ALTER TABLE members ADD COLUMN shift_y REAL NOT NULL DEFAULT 0;

UPDATE members SET photo = coalesce(portrait, background), layout = iif(portrait IS NULL, 'full', 'portrait');
