export const SCHEMA_VERSION = 2;

export const MIGRATIONS: readonly string[] = [
  `
  CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS assets (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    perspective TEXT NOT NULL,
    note TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    archived_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS records (
    id TEXT PRIMARY KEY,
    asset_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
    business_date TEXT NOT NULL,
    type TEXT NOT NULL,
    amount TEXT NOT NULL,
    note TEXT,
    composition TEXT,
    channel TEXT,
    link_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS transfer_links (
    id TEXT PRIMARY KEY,
    from_record_id TEXT NOT NULL REFERENCES records(id) ON DELETE CASCADE,
    to_record_id TEXT NOT NULL REFERENCES records(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS groups (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    color_index INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS group_members (
    group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    asset_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
    PRIMARY KEY (group_id, asset_id)
  );

  CREATE TABLE IF NOT EXISTS preferences (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS benchmark_points (
    code TEXT NOT NULL,
    date TEXT NOT NULL,
    value TEXT NOT NULL,
    PRIMARY KEY (code, date)
  );

  CREATE INDEX IF NOT EXISTS idx_records_asset_date
    ON records(asset_id, business_date, created_at);
  CREATE INDEX IF NOT EXISTS idx_assets_order
    ON assets(sort_order, created_at);
  `,
  `
  CREATE TABLE holding_books (asset_id TEXT PRIMARY KEY REFERENCES assets(id) ON DELETE CASCADE, data TEXT NOT NULL);
  CREATE TABLE market_quotes (instrument_id TEXT NOT NULL, date TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY(instrument_id,date));
  CREATE TABLE corporate_actions (id TEXT PRIMARY KEY, instrument_id TEXT NOT NULL, data TEXT NOT NULL);
  CREATE TABLE valuation_snapshots (asset_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE, date TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY(asset_id,date));
  CREATE TABLE generated_records (record_id TEXT PRIMARY KEY REFERENCES records(id) ON DELETE CASCADE, asset_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE, kind TEXT NOT NULL, source_id TEXT NOT NULL, UNIQUE(asset_id,kind,source_id));
  CREATE TABLE market_sync (key TEXT PRIMARY KEY, data TEXT NOT NULL);
  ALTER TABLE benchmark_points ADD COLUMN source TEXT NOT NULL DEFAULT 'LEGACY_UNVERIFIED';
  `,
];
