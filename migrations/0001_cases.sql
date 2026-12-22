-- Keep credentials and conversation contents out of searchable columns.
CREATE TABLE IF NOT EXISTS cases (
  id TEXT PRIMARY KEY,
  tenant TEXT NOT NULL,
  ndr_key TEXT NOT NULL,
  contact TEXT NOT NULL,
  status TEXT NOT NULL,
  due INTEGER,
  version INTEGER NOT NULL DEFAULT 0,
  sealed TEXT NOT NULL,
  UNIQUE(tenant, ndr_key)
);
CREATE INDEX IF NOT EXISTS cases_due ON cases(due) WHERE due IS NOT NULL;
CREATE INDEX IF NOT EXISTS cases_contact ON cases(contact);
CREATE TABLE IF NOT EXISTS suppressed (
  contact TEXT PRIMARY KEY,
  at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS quota (
  tenant TEXT PRIMARY KEY,
  blocked INTEGER NOT NULL DEFAULT 0,
  stamps TEXT NOT NULL DEFAULT '[]'
);
