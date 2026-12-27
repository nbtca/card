-- A pass shows a small square picture, so events take an image instead of a video loop. No event ever had a video;
-- the old column stays because the release before this one still writes to it.
ALTER TABLE events ADD COLUMN image TEXT;
