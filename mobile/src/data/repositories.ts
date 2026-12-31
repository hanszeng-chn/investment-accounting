import Big from 'big.js';
import * as Crypto from 'expo-crypto';

import { nowISO, todayISO } from '../domain/dates';
import { toAmountString } from '../domain/money';
import type {
  Asset,
  AssetGroup,
  AssetType,
  DecimalString,
  ISODate,
  LedgerRecord,
  Perspective,
  RecordType,
} from '../domain/types';
import { getDb } from './db';

interface AssetRow {
  id: string;
  name: string;
  type: AssetType;
  perspective: Perspective;
  note: string | null;
  sort_order: number;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

interface RecordRow {
  id: string;
  asset_id: string;
  business_date: string;
  type: RecordType;
  amount: string;
  note: string | null;
  composition: string | null;
  channel: string | null;
  link_id: string | null;
  created_at: string;
  updated_at: string;
}

interface GroupRow {
  id: string;
  name: string;
  color_index: number;
  created_at: string;
}

export interface CreateAssetInput {
  name: string;
  amount: string;
  type: AssetType;
  perspective: Perspective;
  groupIds?: readonly string[];
  note?: string | null;
}

export interface UpdateAssetInput {
  name?: string;
  type?: AssetType;
  perspective?: Perspective;
  note?: string | null;
  sortOrder?: number;
}

export interface AddRecordInput {
  assetId: string;
  type: RecordType;
  amount: DecimalString;
  businessDate: ISODate;
  note?: string | null;
  composition?: string | null;
  channel?: string | null;
  transferTargetAssetId?: string;
}

export interface UpdateRecordInput {
  amount?: DecimalString;
  businessDate?: ISODate;
  note?: string | null;
}

export function listAssets(includeArchived = false): Asset[] {
  const db = getDb();
  const rows = db.getAllSync<AssetRow>(
    `SELECT * FROM assets
     ${includeArchived ? '' : 'WHERE archived_at IS NULL'}
     ORDER BY archived_at IS NOT NULL, sort_order, created_at`,
  );
  return rows.map(mapAsset);
}

export function getAsset(id: string): Asset | null {
  const row = getDb().getFirstSync<AssetRow>(
    'SELECT * FROM assets WHERE id = ?',
    id,
  );
  return row ? mapAsset(row) : null;
}

export function createAsset(input: CreateAssetInput): Asset {
  const db = getDb();
  const id = Crypto.randomUUID();
  const timestamp = nowISO();
  const businessDate = todayISO();
  const amount = toAmountString(new Big(input.amount));

  db.withTransactionSync(() => {
    const nextOrder =
      db.getFirstSync<{ next_order: number }>(
        'SELECT COALESCE(MAX(sort_order), -1) + 1 AS next_order FROM assets',
      )?.next_order ?? 0;

    db.runSync(
      `INSERT INTO assets
        (id, name, type, perspective, note, sort_order, archived_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
      id,
      input.name.trim(),
      input.type,
      input.perspective,
      input.note?.trim() || null,
      nextOrder,
      timestamp,
      timestamp,
    );

    db.runSync(
      `INSERT INTO records
        (id, asset_id, business_date, type, amount, note, composition, channel, link_id, created_at, updated_at)
       VALUES (?, ?, ?, 'TOTAL_ASSETS', ?, NULL, NULL, NULL, NULL, ?, ?)`,
      Crypto.randomUUID(),
      id,
      businessDate,
      amount,
      timestamp,
      timestamp,
    );

    db.runSync('UPDATE assets SET updated_at = ? WHERE id = ?', timestamp, id);
    const storedDefault = getPreference('summary:default');
    const defaultSummary = storedDefault
      ? (JSON.parse(storedDefault) as {
          deleted?: boolean;
          assetIds?: string[];
        })
      : {};
    if (!defaultSummary.deleted) {
      const included =
        input.groupIds === undefined || input.groupIds.includes('default');
      if (defaultSummary.assetIds || !included) {
        const members =
          defaultSummary.assetIds ?? listAssets(true).map((asset) => asset.id);
        setPreference(
          'summary:default',
          JSON.stringify({
            ...defaultSummary,
            assetIds: [
              ...new Set(
                included
                  ? [...members, id]
                  : members.filter((member) => member !== id),
              ),
            ],
          }),
        );
      }
    }
    input.groupIds
      ?.filter((groupId) => groupId !== 'default')
      .forEach((groupId) =>
        db.runSync(
          'INSERT INTO group_members(group_id, asset_id) VALUES (?, ?)',
          groupId,
          id,
        ),
      );
  });

  const created = getAsset(id);
  if (!created) throw new Error('资产创建失败');
  return created;
}

export function updateAsset(id: string, input: UpdateAssetInput): Asset {
  const db = getDb();
  const current = getAsset(id);
  if (!current) throw new Error('资产不存在');

  db.runSync(
    `UPDATE assets SET
       name = ?, type = ?, perspective = ?, note = ?, sort_order = ?, updated_at = ?
     WHERE id = ?`,
    input.name?.trim() ?? current.name,
    input.type ?? current.type,
    input.perspective ?? current.perspective,
    input.note !== undefined ? input.note?.trim() || null : current.note,
    input.sortOrder ?? current.sortOrder,
    nowISO(),
    id,
  );

  const updated = getAsset(id);
  if (!updated) throw new Error('资产更新失败');
  return updated;
}

export function setAssetArchived(id: string, archived: boolean): void {
  getDb().runSync(
    'UPDATE assets SET archived_at = ?, updated_at = ? WHERE id = ?',
    archived ? nowISO() : null,
    nowISO(),
    id,
  );
}

export function deleteAsset(id: string): void {
  const db = getDb();
  const linked =
    db.getFirstSync<{ count: number }>(
      'SELECT COUNT(*) AS count FROM records WHERE asset_id = ? AND link_id IS NOT NULL',
      id,
    )?.count ?? 0;
  if (linked > 0) throw new Error('请先处理该资产的关联转账');
  db.runSync('DELETE FROM assets WHERE id = ?', id);
}

export function listRecords(assetId: string): LedgerRecord[] {
  const rows = getDb().getAllSync<RecordRow>(
    `SELECT * FROM records
     WHERE asset_id = ?
     ORDER BY business_date, created_at`,
    assetId,
  );
  const bookRow = getDb().getFirstSync<{data:string}>('SELECT data FROM holding_books WHERE asset_id=?',assetId);
  const book = bookRow ? JSON.parse(bookRow.data) as {cutover:string;stoppedAt?:string;baseline?:string} : null;
  const completeThrough = rows.filter(row=>row.id.startsWith(`auto:${assetId}:`)).at(-1)?.business_date;
  const firstManualValue = rows.find(row => row.type === 'TOTAL_ASSETS' && !row.id.startsWith('auto:'));
  return rows.filter(row => !(book?.baseline==='HOLDINGS'&&row.id===firstManualValue?.id)).filter(row => !book || book.stoppedAt || row.type !== 'TRANSFER' || !completeThrough || row.business_date <= completeThrough).filter(row => row.id === firstManualValue?.id || !book || row.type !== 'TOTAL_ASSETS' || row.business_date < book.cutover || (book.stoppedAt && row.business_date > book.stoppedAt) || row.id.startsWith(`auto:${assetId}:`)).map(mapRecord);
}

export function addRecord(input: AddRecordInput): LedgerRecord {
  return addRecordBatch([input])[0];
}

export function addRecordBatch(
  inputs: readonly AddRecordInput[],
): LedgerRecord[] {
  const db = getDb();
  const ids: string[] = [];
  db.withTransactionSync(() => {
    inputs.forEach((input, index) => {
      const bookRow = db.getFirstSync<{data:string}>('SELECT data FROM holding_books WHERE asset_id=?',input.assetId);
      if (bookRow) { const book = JSON.parse(bookRow.data) as {cutover:string;stoppedAt?:string}; if(input.businessDate >= book.cutover && (!book.stoppedAt || input.businessDate <= book.stoppedAt)) throw new Error('自动估值期间请在持仓操作中记录买卖或修改初始化'); }
      const id = Crypto.randomUUID();
      // Preserve entry order even when multiple records are saved within one millisecond.
      const timestamp = new Date(Date.now() + index).toISOString();
      db.runSync(
        `INSERT INTO records (id, asset_id, business_date, type, amount, note, composition, channel, link_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
        id,
        input.assetId,
        input.businessDate,
        input.type,
        toAmountString(new Big(input.amount)),
        input.note?.trim() || null,
        input.composition ?? null,
        input.channel ?? null,
        timestamp,
        timestamp,
      );
      db.runSync(
        'UPDATE assets SET updated_at = ? WHERE id = ?',
        timestamp,
        input.assetId,
      );
      ids.push(id);
      if (input.transferTargetAssetId) {
        if (input.type !== 'TRANSFER' || !new Big(input.amount).lt(0) || input.transferTargetAssetId === input.assetId) throw new Error('关联转账的转出资产或金额无效');
        const target = db.getFirstSync<{ id: string }>('SELECT id FROM assets WHERE id=? AND archived_at IS NULL', input.transferTargetAssetId);
        if (!target) throw new Error('转入资产不存在或已归档');
        const counterpartId = Crypto.randomUUID();
        const linkId = Crypto.randomUUID();
        db.runSync('INSERT INTO records (id,asset_id,business_date,type,amount,note,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)', counterpartId, target.id, input.businessDate, 'TRANSFER', new Big(input.amount).abs().toFixed(), input.note?.trim() || null, timestamp, timestamp);
        db.runSync('INSERT INTO transfer_links VALUES (?,?,?,?)', linkId, id, counterpartId, timestamp);
        db.runSync('UPDATE records SET link_id=? WHERE id IN (?,?)', linkId, id, counterpartId);
        db.runSync('UPDATE assets SET updated_at=? WHERE id=?', timestamp, target.id);
        ids.push(counterpartId);
      }
    });
  });
  return ids.map((id) => getRecord(id)!);
}

export function updateRecord(
  id: string,
  input: UpdateRecordInput,
): LedgerRecord {
  const db = getDb();
  const current = getRecord(id);
  if (!current) throw new Error('记录不存在');
  if (db.getFirstSync('SELECT record_id FROM generated_records WHERE record_id=?',id)) throw new Error('请在持仓操作中修改来源记录');
  if (db.getFirstSync("SELECT asset_id FROM holding_books, json_each(holding_books.data,'$.operations') AS op WHERE json_extract(op.value,'$.linkedRecordId')=? LIMIT 1",id)) throw new Error('该资金记录已关联持仓，请在持仓操作中修改');

  db.withTransactionSync(() => {
  db.runSync(
    `UPDATE records SET amount = ?, business_date = ?, note = ?, updated_at = ? WHERE id = ?`,
    input.amount !== undefined
      ? toAmountString(new Big(input.amount))
      : current.amount,
    input.businessDate ?? current.businessDate,
    input.note !== undefined ? input.note?.trim() || null : current.note,
    nowISO(),
    id,
  );
  if (current.linkId) {
    const amount = input.amount !== undefined ? toAmountString(new Big(input.amount)) : current.amount;
    if (new Big(amount).eq(0) || new Big(amount).gt(0) !== new Big(current.amount).gt(0)) throw new Error('关联转账不能更改方向或设为零');
    db.runSync('UPDATE records SET amount=?,business_date=?,updated_at=? WHERE link_id=? AND id<>?', new Big(amount).neg().toFixed(), input.businessDate ?? current.businessDate, nowISO(), current.linkId, id);
  }
  });

  const updated = getRecord(id);
  if (!updated) throw new Error('记录更新失败');
  return updated;
}

export function deleteRecord(id: string): void {
  const db = getDb();
  db.withTransactionSync(() => {
    const record = getRecord(id);
    if (!record) return;
    if (db.getFirstSync('SELECT record_id FROM generated_records WHERE record_id=?',id)) throw new Error('请在持仓操作中删除来源记录');
    if (db.getFirstSync("SELECT asset_id FROM holding_books, json_each(holding_books.data,'$.operations') AS op WHERE json_extract(op.value,'$.linkedRecordId')=? LIMIT 1",id)) throw new Error('该资金记录已关联持仓，请先在持仓操作中解除关联');
    if (record.linkId) {
      db.runSync(
        'UPDATE records SET link_id = NULL WHERE link_id = ? AND id <> ?',
        record.linkId,
        id,
      );
      db.runSync('DELETE FROM transfer_links WHERE id = ?', record.linkId);
    }
    db.runSync('DELETE FROM records WHERE id = ?', id);
    db.runSync(
      'UPDATE assets SET updated_at = ? WHERE id = ?',
      nowISO(),
      record.assetId,
    );
  });
}

export function getRecord(id: string): LedgerRecord | null {
  const row = getDb().getFirstSync<RecordRow>(
    'SELECT * FROM records WHERE id = ?',
    id,
  );
  return row ? mapRecord(row) : null;
}

export function getPreference(key: string): string | null {
  const row = getDb().getFirstSync<{ value: string }>(
    'SELECT value FROM preferences WHERE key = ?',
    key,
  );
  return row?.value ?? null;
}

export function setPreference(key: string, value: string): void {
  getDb().runSync(
    `INSERT INTO preferences(key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    key,
    value,
  );
}

export function listGroups(): AssetGroup[] {
  return getDb()
    .getAllSync<GroupRow>('SELECT * FROM groups ORDER BY created_at')
    .map(mapGroup);
}

export function createGroup(
  name: string,
  colorIndex: number,
  assetIds: readonly string[] = [],
): AssetGroup {
  const trimmedName = name.trim();
  if (!trimmedName || trimmedName.length > 30)
    throw new Error('汇总名称需为 1 至 30 个字');
  const db = getDb();
  const id = Crypto.randomUUID();
  const createdAt = nowISO();
  db.withTransactionSync(() => {
    db.runSync(
      'INSERT INTO groups(id, name, color_index, created_at) VALUES (?, ?, ?, ?)',
      id,
      trimmedName,
      colorIndex,
      createdAt,
    );
    for (const assetId of new Set(assetIds)) {
      db.runSync(
        'INSERT INTO group_members(group_id, asset_id) VALUES (?, ?)',
        id,
        assetId,
      );
    }
  });
  return { id, name: trimmedName, colorIndex, createdAt };
}

export function setGroupMembers(
  groupId: string,
  assetIds: readonly string[],
): void {
  const db = getDb();
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM group_members WHERE group_id = ?', groupId);
    for (const assetId of assetIds) {
      db.runSync(
        'INSERT INTO group_members(group_id, asset_id) VALUES (?, ?)',
        groupId,
        assetId,
      );
    }
  });
}

export function listGroupIdsForAsset(assetId: string): string[] {
  return getDb()
    .getAllSync<{ group_id: string }>(
      'SELECT group_id FROM group_members WHERE asset_id = ?',
      assetId,
    )
    .map((row) => row.group_id);
}

function mapAsset(row: AssetRow): Asset {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    perspective: row.perspective,
    note: row.note,
    sortOrder: row.sort_order,
    archivedAt: row.archived_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapRecord(row: RecordRow): LedgerRecord {
  return {
    id: row.id,
    assetId: row.asset_id,
    businessDate: row.business_date,
    type: row.type,
    amount: row.amount,
    note: row.note,
    composition: row.composition,
    channel: row.channel,
    linkId: row.link_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapGroup(row: GroupRow): AssetGroup {
  return {
    id: row.id,
    name: row.name,
    colorIndex: row.color_index,
    createdAt: row.created_at,
  };
}
