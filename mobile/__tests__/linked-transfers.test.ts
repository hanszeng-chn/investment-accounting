/// <reference types="node" />
import { createRequire } from 'node:module';
import type { DatabaseSync as DatabaseType } from 'node:sqlite';
import { MIGRATIONS } from '../src/data/schema';
import { addRecordBatch, listRecords, updateRecord } from '../src/data/repositories';

const { DatabaseSync } = createRequire(__filename)('node:sqlite') as typeof import('node:sqlite');
jest.mock('expo-crypto', () => ({ randomUUID: () => `test-${Math.random()}-${Date.now()}` }));
let mockDb: {
  runSync: (sql: string, ...args: (string | number | null)[]) => unknown;
  getFirstSync: (sql: string, ...args: (string | number | null)[]) => unknown;
  getAllSync: (sql: string, ...args: (string | number | null)[]) => unknown;
  withTransactionSync: (fn: () => void) => void;
};
jest.mock('../src/data/db', () => ({ getDb: () => mockDb }));
let sqlite: DatabaseType;
beforeEach(() => {
  sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys=ON;');
  for (const migration of MIGRATIONS) sqlite.exec(migration);
  mockDb = {
    runSync: (sql, ...args) => sqlite.prepare(sql).run(...args),
    getFirstSync: (sql, ...args) => sqlite.prepare(sql).get(...args),
    getAllSync: (sql, ...args) => sqlite.prepare(sql).all(...args),
    withTransactionSync: fn => { sqlite.exec('BEGIN'); try { fn(); sqlite.exec('COMMIT'); } catch (e) { sqlite.exec('ROLLBACK'); throw e; } },
  };
  for (const id of ['a', 'b']) sqlite.prepare('INSERT INTO assets (id,name,type,perspective,created_at,updated_at) VALUES (?,?,?,?,?,?)').run(id, id, 'LONGTERM', 'INVESTOR', '', '');
});
afterEach(() => sqlite.close());
test('linked transfer writes equal opposite records and updates both atomically', () => {
  const records = addRecordBatch([{ assetId: 'a', type: 'TRANSFER', amount: '-125.25', businessDate: '2026-10-31', transferTargetAssetId: 'b' }]);
  expect(records).toHaveLength(2);
  expect(records[0].linkId).toBe(records[1].linkId);
  expect(listRecords('b')[0].amount).toBe('125.25');
  updateRecord(records[0].id, { amount: '-150', businessDate: '2026-10-30' });
  expect(listRecords('b')[0]).toMatchObject({ amount: '150', businessDate: '2026-10-30' });
  expect(() => updateRecord(records[0].id, { amount: '150' })).toThrow();
  expect(listRecords('a')[0].amount).toBe('-150');
});
test('invalid transfer target rolls back the entire batch', () => {
  expect(() => addRecordBatch([
    { assetId: 'a', type: 'TOTAL_ASSETS', amount: '1000', businessDate: '2026-10-31' },
    { assetId: 'a', type: 'TRANSFER', amount: '-10', businessDate: '2026-10-31', transferTargetAssetId: 'missing' },
  ])).toThrow();
  expect(listRecords('a')).toHaveLength(0);
});
