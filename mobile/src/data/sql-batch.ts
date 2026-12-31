import { getDb } from './db';
/** Internal table names only; values always bound. Chunk below SQLite variable limits. */
export function insertRows(table: string, columns: readonly string[], rows: readonly (readonly (string | number | null)[])[], conflict = '') {
  const db = getDb();
  for (let offset = 0; offset < rows.length; offset += 150) {
    const batch = rows.slice(offset, offset + 150);
    db.runSync(`INSERT INTO ${table} (${columns.join(',')}) VALUES ${batch.map(() => `(${columns.map(() => '?').join(',')})`).join(',')} ${conflict}`, ...batch.flat());
  }
}
