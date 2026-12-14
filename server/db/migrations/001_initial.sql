-- PLAN travel agency — initial schema.
-- Timestamps are ISO-8601 strings in UTC, so they sort and compare correctly as text.

-- ---------------------------------------------------------------------------
-- Catalogue
-- ---------------------------------------------------------------------------

CREATE TABLE regions (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  tagline     TEXT NOT NULL,
  photo       TEXT NOT NULL,
  alt         TEXT NOT NULL,
  sort_order  INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE region_cities (
  region_id  TEXT NOT NULL REFERENCES regions (id) ON DELETE CASCADE,
  position   INTEGER NOT NULL,
  name       TEXT NOT NULL,
  PRIMARY KEY (region_id, position)
);

CREATE TABLE tours (
  id                  TEXT PRIMARY KEY,
  slug                TEXT NOT NULL UNIQUE,
  title               TEXT NOT NULL,
  keyword             TEXT NOT NULL,
  country             TEXT NOT NULL,
  city                TEXT NOT NULL,
  region_id           TEXT NOT NULL REFERENCES regions (id),
  days                INTEGER NOT NULL CHECK (days BETWEEN 1 AND 60),
  price               INTEGER NOT NULL CHECK (price > 0),
  -- Aggregate of reviews collected before the site existed; new approved reviews are added on top.
  base_rating         REAL NOT NULL CHECK (base_rating BETWEEN 0 AND 5),
  base_reviews_count  INTEGER NOT NULL DEFAULT 0 CHECK (base_reviews_count >= 0),
  popularity          INTEGER NOT NULL DEFAULT 100 CHECK (popularity >= 1),
  group_size          TEXT NOT NULL,
  summary             TEXT NOT NULL,
  -- Paragraphs separated by a blank line.
  description         TEXT NOT NULL,
  photo               TEXT NOT NULL,
  alt                 TEXT NOT NULL,
  hotel_name          TEXT NOT NULL,
  hotel_stars         INTEGER NOT NULL CHECK (hotel_stars BETWEEN 1 AND 5),
  hotel_area          TEXT NOT NULL,
  meals               TEXT NOT NULL,
  is_published        INTEGER NOT NULL DEFAULT 1 CHECK (is_published IN (0, 1)),
  created_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX idx_tours_region ON tours (region_id);
CREATE INDEX idx_tours_published_popularity ON tours (is_published, popularity);

CREATE TABLE tour_types (
  tour_id   TEXT NOT NULL REFERENCES tours (id) ON DELETE CASCADE,
  type      TEXT NOT NULL CHECK (type IN ('beach', 'excursion', 'adventure', 'family', 'romance', 'luxury', 'city-break')),
  -- The first type is the tour's headline category.
  position  INTEGER NOT NULL,
  PRIMARY KEY (tour_id, type)
);

CREATE INDEX idx_tour_types_type ON tour_types (type);

CREATE TABLE tour_seasons (
  tour_id  TEXT NOT NULL REFERENCES tours (id) ON DELETE CASCADE,
  month    INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
  PRIMARY KEY (tour_id, month)
);

CREATE TABLE tour_highlights (
  tour_id   TEXT NOT NULL REFERENCES tours (id) ON DELETE CASCADE,
  position  INTEGER NOT NULL,
  text      TEXT NOT NULL,
  PRIMARY KEY (tour_id, position)
);

CREATE TABLE tour_inclusions (
  tour_id      TEXT NOT NULL REFERENCES tours (id) ON DELETE CASCADE,
  is_included  INTEGER NOT NULL CHECK (is_included IN (0, 1)),
  position     INTEGER NOT NULL,
  text         TEXT NOT NULL,
  PRIMARY KEY (tour_id, is_included, position)
);

CREATE TABLE tour_photos (
  tour_id   TEXT NOT NULL REFERENCES tours (id) ON DELETE CASCADE,
  position  INTEGER NOT NULL,
  photo     TEXT NOT NULL,
  alt       TEXT NOT NULL,
  PRIMARY KEY (tour_id, position)
);

CREATE TABLE itinerary_days (
  tour_id      TEXT NOT NULL REFERENCES tours (id) ON DELETE CASCADE,
  day          INTEGER NOT NULL CHECK (day >= 1),
  title        TEXT NOT NULL,
  description  TEXT NOT NULL,
  PRIMARY KEY (tour_id, day)
);

-- ---------------------------------------------------------------------------
-- Staff
-- ---------------------------------------------------------------------------

CREATE TABLE admins (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  email          TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name           TEXT NOT NULL,
  password_hash  TEXT NOT NULL,
  created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  last_login_at  TEXT
);

CREATE TABLE sessions (
  -- SHA-256 of the bearer token: a leaked database does not leak usable tokens.
  token_hash  TEXT PRIMARY KEY,
  admin_id    INTEGER NOT NULL REFERENCES admins (id) ON DELETE CASCADE,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  expires_at  TEXT NOT NULL
);

CREATE INDEX idx_sessions_admin ON sessions (admin_id);
CREATE INDEX idx_sessions_expires ON sessions (expires_at);

-- ---------------------------------------------------------------------------
-- Reviews
-- ---------------------------------------------------------------------------

CREATE TABLE tour_reviews (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  tour_id       TEXT NOT NULL REFERENCES tours (id) ON DELETE CASCADE,
  author_name   TEXT NOT NULL,
  author_city   TEXT NOT NULL,
  rating        INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  text          TEXT NOT NULL,
  -- seed: part of the historical aggregate in tours.base_*; site: left through the website.
  source        TEXT NOT NULL DEFAULT 'site' CHECK (source IN ('seed', 'site')),
  status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  moderated_at  TEXT,
  moderated_by  INTEGER REFERENCES admins (id) ON DELETE SET NULL
);

CREATE INDEX idx_tour_reviews_tour_status ON tour_reviews (tour_id, status);
CREATE INDEX idx_tour_reviews_status_created ON tour_reviews (status, created_at);

-- Current rating of every tour: the historical aggregate plus reviews approved on the site.
CREATE VIEW tour_ratings AS
SELECT
  t.id AS tour_id,
  COALESCE(
    ROUND((t.base_rating * t.base_reviews_count + COALESCE(SUM(r.rating), 0)) * 1.0
          / NULLIF(t.base_reviews_count + COUNT(r.id), 0), 1),
    t.base_rating
  ) AS rating,
  t.base_reviews_count + COUNT(r.id) AS reviews_count
FROM tours t
LEFT JOIN tour_reviews r
  ON r.tour_id = t.id AND r.status = 'approved' AND r.source = 'site'
GROUP BY t.id;

-- ---------------------------------------------------------------------------
-- Bookings
-- ---------------------------------------------------------------------------

CREATE TABLE bookings (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  -- Human-friendly number such as PLAN-2026-00042, filled in by a trigger.
  reference          TEXT UNIQUE,
  tour_id            TEXT REFERENCES tours (id) ON DELETE SET NULL,
  -- Kept as text so the booking stays readable even if the tour is removed.
  destination_label  TEXT NOT NULL,
  customer_name      TEXT NOT NULL,
  phone              TEXT NOT NULL,
  email              TEXT NOT NULL,
  travel_date        TEXT NOT NULL,
  travellers         INTEGER NOT NULL CHECK (travellers BETWEEN 1 AND 20),
  comment            TEXT NOT NULL DEFAULT '',
  status             TEXT NOT NULL DEFAULT 'new'
                       CHECK (status IN ('new', 'in_progress', 'confirmed', 'completed', 'cancelled')),
  admin_note         TEXT NOT NULL DEFAULT '',
  created_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX idx_bookings_status_created ON bookings (status, created_at);
CREATE INDEX idx_bookings_created ON bookings (created_at);
CREATE INDEX idx_bookings_tour ON bookings (tour_id);

-- Status history of every booking: who changed it, when and why.
CREATE TABLE booking_events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  booking_id  INTEGER NOT NULL REFERENCES bookings (id) ON DELETE CASCADE,
  status      TEXT NOT NULL CHECK (status IN ('new', 'in_progress', 'confirmed', 'completed', 'cancelled')),
  note        TEXT NOT NULL DEFAULT '',
  admin_id    INTEGER REFERENCES admins (id) ON DELETE SET NULL,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX idx_booking_events_booking ON booking_events (booking_id, created_at);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

CREATE TRIGGER trg_bookings_reference
AFTER INSERT ON bookings
FOR EACH ROW WHEN NEW.reference IS NULL
BEGIN
  UPDATE bookings
  SET reference = 'PLAN-' || strftime('%Y', NEW.created_at) || '-' || printf('%05d', NEW.id)
  WHERE id = NEW.id;
END;

CREATE TRIGGER trg_bookings_touch
AFTER UPDATE ON bookings
FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE bookings SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;

CREATE TRIGGER trg_tours_touch
AFTER UPDATE ON tours
FOR EACH ROW WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE tours SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;
