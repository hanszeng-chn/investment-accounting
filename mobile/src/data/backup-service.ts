import * as Crypto from 'expo-crypto';
import { exportMarket, restoreMarket } from './holdings-service';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { BACKUP_SCHEMA_VERSION, backupSchema, type BackupPayload } from '../domain/backup';
import type {
  Asset,
  AssetGroup,
  GroupMember,
  LedgerRecord,
  TransferLink,
} from '../domain/types';
import { getDb, getLedgerId } from './db';

interface BenchmarkRow {
  code: string;
  date: string;
  value: string;
  source?: string;
}

export interface RestoreSummary {
  assets: number;
  records: number;
  groups: number;
  warnings: string[];
}

export async function exportBackupFile(): Promise<string> {
  const payload = buildPayload();
  const checksum = await checksumFor(payload);
  const serialized = JSON.stringify({ ...payload, checksum }, null, 2);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const file = new File(Paths.cache, `changqian-ledger-${stamp}.json`);
  if (file.exists) file.delete();
  await file.write(serialized);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      dialogTitle: '导出长钱账本',
    });
  }
  return file.uri;
}

export async function pickBackupFile(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: 'application/json',
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled) return null;
  return result.assets[0]?.uri ?? null;
}

export async function readAndValidateBackup(uri: string): Promise<BackupPayload> {
  const text = await new File(uri).text();
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('备份文件不是有效 JSON');
  }
  const parsed = backupSchema.parse(raw);
  if (parsed.schemaVersion > BACKUP_SCHEMA_VERSION) {
    throw new Error(`备份版本 ${parsed.schemaVersion} 高于当前支持的 ${BACKUP_SCHEMA_VERSION}`);
  }
  if (!parsed.checksum) throw new Error('备份缺少校验和');
  const expected = await checksumFor(parsed);
  if (expected !== parsed.checksum) throw new Error('备份校验和不匹配，文件可能已损坏或被修改');
  return parsed;
}

export function restoreBackup(input: BackupPayload): RestoreSummary {
  const payload = backupSchema.parse(input);
  if (payload.schemaVersion > BACKUP_SCHEMA_VERSION) throw new Error('不支持的备份版本');
  if (payload.schemaVersion === 2 && !payload.market) throw new Error('备份缺少持仓数据');
  const db = getDb();
  const warnings: string[] = [];

  db.withTransactionSync(() => {
    db.execSync('DELETE FROM generated_records; DELETE FROM valuation_snapshots; DELETE FROM holding_books; DELETE FROM market_quotes; DELETE FROM corporate_actions; DELETE FROM market_sync;');
    db.execSync('DELETE FROM transfer_links;');
    db.execSync('DELETE FROM group_members;');
    db.execSync('DELETE FROM records;');
    db.execSync('DELETE FROM groups;');
    db.execSync('DELETE FROM assets;');
    db.execSync('DELETE FROM benchmark_points;');
    db.execSync('DELETE FROM preferences;');

    for (const asset of payload.assets) {
      db.runSync(
        `INSERT INTO assets
          (id, name, type, perspective, note, sort_order, archived_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        asset.id,
        asset.name,
        asset.type,
        asset.perspective,
        asset.note,
        asset.sortOrder,
        asset.archivedAt,
        asset.createdAt,
        asset.updatedAt,
      );
    }

    for (const record of payload.records) {
      db.runSync(
        `INSERT INTO records
          (id, asset_id, business_date, type, amount, note, composition, channel, link_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        record.id,
        record.assetId,
        record.businessDate,
        record.type,
        record.amount,
        record.note,
        record.composition,
        record.channel,
        record.linkId,
        record.createdAt,
        record.updatedAt,
      );
    }

    for (const link of payload.transferLinks) {
      db.runSync(
        'INSERT INTO transfer_links (id, from_record_id, to_record_id, created_at) VALUES (?, ?, ?, ?)',
        link.id,
        link.fromRecordId,
        link.toRecordId,
        link.createdAt,
      );
    }

    for (const group of payload.groups) {
      db.runSync(
        'INSERT INTO groups (id, name, color_index, created_at) VALUES (?, ?, ?, ?)',
        group.id,
        group.name,
        group.colorIndex,
        group.createdAt,
      );
    }

    for (const member of payload.groupMembers) {
      db.runSync(
        'INSERT INTO group_members (group_id, asset_id) VALUES (?, ?)',
        member.groupId,
        member.assetId,
      );
    }

    for (const [key, value] of Object.entries(payload.preferences)) {
      db.runSync('INSERT INTO preferences (key, value) VALUES (?, ?)', key, value);
    }

    for (const point of payload.benchmarkPoints) {
      db.runSync(
        'INSERT INTO benchmark_points (code, date, value, source) VALUES (?, ?, ?, ?)',
        point.code,
        point.date,
        point.value,
        point.source ?? 'LEGACY_UNVERIFIED',
      );
    }

    if (payload.market) restoreMarket(payload.market);

    db.runSync(
      "INSERT INTO meta (key, value) VALUES ('ledger_id', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      payload.ledgerId,
    );
  });

  if (payload.records.length === 0) warnings.push('备份中没有任何记录');
  const orphanLinks = payload.transferLinks.filter(
    (link) =>
      !payload.records.some((record) => record.id === link.fromRecordId) ||
      !payload.records.some((record) => record.id === link.toRecordId),
  );
  if (orphanLinks.length > 0) warnings.push(`${orphanLinks.length} 条关联转账缺少对应记录`);

  return {
    assets: payload.assets.length,
    records: payload.records.length,
    groups: payload.groups.length,
    warnings,
  };
}

export function buildPayload(): Omit<BackupPayload, 'checksum'> {
  const db = getDb();
  return {
    market: exportMarket(),
    format: 'changqian-ledger',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    appVersion: '0.1.0',
    exportedAt: new Date().toISOString(),
    ledgerId: getLedgerId(db),
    assets: db.getAllSync<Asset>(
      `SELECT id, name, type, perspective, note, sort_order AS sortOrder,
              archived_at AS archivedAt, created_at AS createdAt, updated_at AS updatedAt
       FROM assets ORDER BY sort_order, created_at`,
    ),
    records: db.getAllSync<LedgerRecord>(
      `SELECT id, asset_id AS assetId, business_date AS businessDate, type, amount, note,
              composition, channel, link_id AS linkId, created_at AS createdAt, updated_at AS updatedAt
       FROM records ORDER BY business_date, created_at`,
    ),
    transferLinks: db.getAllSync<TransferLink>(
      `SELECT id, from_record_id AS fromRecordId, to_record_id AS toRecordId, created_at AS createdAt
       FROM transfer_links ORDER BY created_at`,
    ),
    groups: db.getAllSync<AssetGroup>(
      `SELECT id, name, color_index AS colorIndex, created_at AS createdAt
       FROM groups ORDER BY created_at`,
    ),
    groupMembers: db.getAllSync<GroupMember>(
      'SELECT group_id AS groupId, asset_id AS assetId FROM group_members',
    ),
    preferences: Object.fromEntries(
      db
        .getAllSync<{ key: string; value: string }>('SELECT key, value FROM preferences')
        .map((row) => [row.key, row.value]),
    ),
    benchmarkPoints: db.getAllSync<BenchmarkRow>(
      'SELECT code, date, value, source FROM benchmark_points ORDER BY code, date',
    ),
  };
}

async function checksumFor(payload: Omit<BackupPayload, 'checksum'> & { checksum?: string }): Promise<string> {
  const { checksum, ...rest } = payload;
  void checksum;
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    canonicalJson(rest),
  );
}

/**
 * Key-order-independent JSON so a checksum survives pretty-printing or a
 * different producer writing the same object.
 */
function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(',')}]`;
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
      .map(([key, item]) => `${JSON.stringify(key)}:${canonicalJson(item)}`);
    return `{${entries.join(',')}}`;
  }
  return JSON.stringify(value);
}
