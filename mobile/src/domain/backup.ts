import { z } from 'zod';
import { marketBackupSchema } from './holdings';

export const BACKUP_FORMAT = 'changqian-ledger';
export const BACKUP_SCHEMA_VERSION = 2;

const amountSchema = z.string().regex(/^-?\d+(\.\d+)?$/, '金额格式无效');
const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '日期格式无效');

const assetSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  type: z.enum(['SPARE', 'STEADY', 'LONGTERM']),
  perspective: z.enum(['INVESTOR', 'MANAGER']),
  note: z.string().nullable(),
  sortOrder: z.number().int(),
  archivedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const recordSchema = z.object({
  id: z.string().min(1),
  assetId: z.string().min(1),
  businessDate: isoDateSchema,
  type: z.enum(['TOTAL_ASSETS', 'TRANSFER']),
  amount: amountSchema,
  note: z.string().nullable(),
  composition: z.string().nullable(),
  channel: z.string().nullable(),
  linkId: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const transferLinkSchema = z.object({
  id: z.string().min(1),
  fromRecordId: z.string().min(1),
  toRecordId: z.string().min(1),
  createdAt: z.string(),
});

const groupSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  colorIndex: z.number().int(),
  createdAt: z.string(),
});

const groupMemberSchema = z.object({
  groupId: z.string().min(1),
  assetId: z.string().min(1),
});

const benchmarkPointSchema = z.object({
  code: z.string().min(1),
  date: isoDateSchema,
  value: z.string(),
  source: z.string().optional(),
});

export const backupSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  schemaVersion: z.number().int().positive(),
  appVersion: z.string(),
  exportedAt: z.string(),
  ledgerId: z.string().min(1),
  assets: z.array(assetSchema),
  records: z.array(recordSchema),
  transferLinks: z.array(transferLinkSchema),
  groups: z.array(groupSchema),
  groupMembers: z.array(groupMemberSchema),
  preferences: z.record(z.string(), z.string()),
  benchmarkPoints: z.array(benchmarkPointSchema),
  market: marketBackupSchema.optional(),
  checksum: z.string().optional(),
});

export type BackupPayload = z.infer<typeof backupSchema>;

export function backupCounts(payload: BackupPayload): string {
  return `${payload.assets.length} 个资产、${payload.records.length} 条记录、${payload.groups.length} 个分组`;
}
