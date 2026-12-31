import * as Crypto from 'expo-crypto';
import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

import { MIGRATIONS, SCHEMA_VERSION } from './schema';

declare global {
  var __changqianDb: SQLiteDatabase | undefined;
  var __changqianSchemaVersion: number | undefined;
}

export function getDb(): SQLiteDatabase {
  if (globalThis.__changqianDb) {
    if (globalThis.__changqianSchemaVersion !== SCHEMA_VERSION) {
      migrate(globalThis.__changqianDb);
      globalThis.__changqianSchemaVersion = SCHEMA_VERSION;
    }
    return globalThis.__changqianDb;
  }

  const db = openDatabaseSync('changqian.db');
  db.execSync('PRAGMA journal_mode = WAL;');
  db.execSync('PRAGMA foreign_keys = ON;');
  migrate(db);
  ensureLedgerId(db);
  globalThis.__changqianDb = db;
  globalThis.__changqianSchemaVersion = SCHEMA_VERSION;
  return db;
}

export function getLedgerId(db: SQLiteDatabase = getDb()): string {
  const row = db.getFirstSync<{ value: string }>("SELECT value FROM meta WHERE key = 'ledger_id'");
  if (!row) throw new Error('账本标识未初始化');
  return row.value;
}

function migrate(db: SQLiteDatabase): void {
  const row = db.getFirstSync<{ user_version: number }>('PRAGMA user_version');
  const currentVersion = row?.user_version ?? 0;
  if (currentVersion >= SCHEMA_VERSION) return;

  for (let version = currentVersion; version < MIGRATIONS.length; version += 1) {
    db.withTransactionSync(() => {
      db.execSync(MIGRATIONS[version]);
      db.execSync(`PRAGMA user_version = ${version + 1};`);
    });
  }
}

function ensureLedgerId(db: SQLiteDatabase): void {
  db.runSync(
    "INSERT INTO meta(key, value) VALUES ('ledger_id', ?) ON CONFLICT(key) DO NOTHING",
    Crypto.randomUUID(),
  );
  db.runSync(
    "INSERT INTO meta(key, value) VALUES ('created_at', ?) ON CONFLICT(key) DO NOTHING",
    new Date().toISOString(),
  );
}
