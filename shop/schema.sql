CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts INTEGER NOT NULL,
  day TEXT NOT NULL,
  sid TEXT NOT NULL,
  ev TEXT NOT NULL,
  path TEXT,
  prod TEXT,
  meta TEXT,
  ref TEXT
);

CREATE INDEX IF NOT EXISTS idx_events_day_ev ON events(day, ev);
CREATE INDEX IF NOT EXISTS idx_events_prod ON events(prod, ev);
CREATE INDEX IF NOT EXISTS idx_events_sid ON events(sid);
