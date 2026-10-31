import * as Crypto from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { exportExcel, parseExcel, type ExcelAccount } from '../domain/excel';
import { buildPayload } from './backup-service';
import { getDb } from './db';

export async function pickExcelAccounts(): Promise<ExcelAccount[] | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'], multiple: true, copyToCacheDirectory: true });
  if (result.canceled) return null;
  const accounts: ExcelAccount[] = [];
  for (const item of result.assets) {
    const file = new File(item.uri);
    if (file.size > 20 * 1024 * 1024) throw new Error(`${item.name} 超过 20 MB`);
    accounts.push(...parseExcel(await file.bytes()));
  }
  return accounts;
}

export function importExcelAccounts(accounts: ExcelAccount[]) {
  const db = getDb();
  let added = 0;
  let skipped = 0;
  db.withTransactionSync(() => {
    for (const account of accounts) {
      const matches = db.getAllSync<{ id: string }>('SELECT id FROM assets WHERE name = ?', account.name);
      if (matches.length > 1) throw new Error(`存在多个同名资产「${account.name}」，请先重命名后导入`);
      const id = matches[0]?.id ?? Crypto.randomUUID();
      const now = new Date().toISOString();
      if (!matches.length) db.runSync('INSERT INTO assets (id,name,type,perspective,note,sort_order,created_at,updated_at) VALUES (?,?,?,?,?,(SELECT COALESCE(MAX(sort_order),-1)+1 FROM assets),?,?)', id, account.name, account.type, 'INVESTOR', account.note, now, now);
      const existing = db.getAllSync<{ business_date: string; type: string; amount: string; created_at: string; note: string | null; composition: string | null }>('SELECT business_date,type,amount,created_at,note,composition FROM records WHERE asset_id=?', id);
      const key = (r: typeof existing[number]) => JSON.stringify([r.business_date, r.type, Number(r.amount), Date.parse(r.created_at), r.note || '', r.composition || '']);
      const counts = new Map<string, number>();
      existing.forEach(r => counts.set(key(r), (counts.get(key(r)) ?? 0) + 1));
      for (const r of account.records) {
        const k = key({ business_date: r.businessDate, type: r.type, amount: r.amount, created_at: r.createdAt, note: r.note, composition: r.composition });
        const count = counts.get(k) ?? 0;
        if (count) { counts.set(k, count - 1); skipped++; continue; }
        db.runSync('INSERT INTO records VALUES (?,?,?,?,?,?,?,?,?,?,?)', Crypto.randomUUID(), id, r.businessDate, r.type, r.amount, r.note, r.composition, r.channel, r.linkId, r.createdAt, r.updatedAt);
        added++;
      }
    }
  });
  return { added, skipped };
}

export async function exportExcelFile(assetId?: string) {
  const payload = buildPayload();
  const file = new File(Paths.cache, `changqian-${Date.now()}.xlsx`);
  file.write(exportExcel(assetId ? payload.assets.filter(a => a.id === assetId) : payload.assets, payload.records));
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(file.uri, { mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', dialogTitle: '导出 Excel' });
  return file.uri;
}
