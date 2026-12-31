import * as Crypto from 'expo-crypto';
import { ZodError, z } from 'zod';
import { isValidISODate } from '../domain/dates';
import { getDb } from './db';
import { insertRows } from './sql-batch';
import { bookSchema, quoteSchema, actionSchema, validBook, replayHoldings, marketToday, previousDate, type HoldingBook, type Quote, type CorporateAction, type Snapshot, type Replay, marketBackupSchema, type MarketBackup, snapshotSchema } from '../domain/holdings';
import { fetchQuotes, fetchActions, fetchBenchmark } from './market-providers';
import { getPreference, setPreference } from './repositories';

export function readBook(assetId: string): HoldingBook | null {
  const row = getDb().getFirstSync<{ data: string }>('SELECT data FROM holding_books WHERE asset_id=?', assetId);
  return row ? bookSchema.parse(JSON.parse(row.data)) : null;
}
export function allBooks(): HoldingBook[] { return getDb().getAllSync<{ data: string }>('SELECT data FROM holding_books').map(r => bookSchema.parse(JSON.parse(r.data))); }
export function readQuotes(): Quote[] { return getDb().getAllSync<{ data: string }>('SELECT data FROM market_quotes ORDER BY date').map(r => quoteSchema.parse(JSON.parse(r.data))); }
export function readActions(): CorporateAction[] { return getDb().getAllSync<{ data: string }>('SELECT data FROM corporate_actions').map(r => actionSchema.parse(JSON.parse(r.data))); }
export function readSnapshots(assetId: string): Snapshot[] { return getDb().getAllSync<{ data: string }>('SELECT data FROM valuation_snapshots WHERE asset_id=? ORDER BY date', assetId).map(r => snapshotSchema.parse(JSON.parse(r.data))); }
export function bookQuotes(book: HoldingBook): Quote[] {
  const ids = [...new Set(book.positions.map(p => p.instrument.id))];
  if (!ids.length) return [];
  return getDb().getAllSync<{ data: string }>(`SELECT data FROM market_quotes WHERE instrument_id IN (${ids.map(() => '?').join(',')}) ORDER BY date`, ...ids).map(r => quoteSchema.parse(JSON.parse(r.data)));
}
export function replayBook(book: HoldingBook, until = previousDate(marketToday())): Replay { return replayHoldings(book, bookQuotes(book), readActions(), until); }
export function cacheQuotes(quotes: Quote[]) {
  const parsed = quotes.map(q => quoteSchema.parse(q));
  getDb().withTransactionSync(() => insertRows('market_quotes', ['instrument_id', 'date', 'data'], parsed.map(q => [q.instrumentId, q.date, JSON.stringify(q)]), 'ON CONFLICT(instrument_id,date) DO UPDATE SET data=excluded.data'));
}
export function cacheActions(actions: CorporateAction[]) {
  const parsed = actions.map(a => actionSchema.parse(a));
  getDb().withTransactionSync(() => insertRows('corporate_actions', ['id', 'instrument_id', 'data'], parsed.map(a => [a.id, a.instrumentId, JSON.stringify(a)]), 'ON CONFLICT(id) DO UPDATE SET data=excluded.data'));
}
function publish(book: HoldingBook, replay: Replay) {
  const db = getDb(), now = new Date().toISOString();
  db.runSync('DELETE FROM records WHERE id IN (SELECT record_id FROM generated_records WHERE asset_id=?)', book.assetId);
  db.runSync('DELETE FROM valuation_snapshots WHERE asset_id=?', book.assetId);
  insertRows('valuation_snapshots', ['asset_id', 'date', 'data'], replay.snapshots.map(s => [book.assetId, s.date, JSON.stringify(s)]));
  const recordRows: (string | null)[][] = [], linkRows: string[][] = [];
  for (const s of replay.snapshots) {
    // Partial snapshots remain inspectable, but are not published to financial reports.
    if (s.status !== 'COMPLETE' || s.value === null) continue;
    const id = `auto:${book.assetId}:${s.date}`;
    recordRows.push([id, book.assetId, s.date, 'TOTAL_ASSETS', s.value, '自动估值 · 数据完整', JSON.stringify(s), `${s.date}T23:59:59.999Z`, now]);
    linkRows.push([id, book.assetId, 'VALUATION', s.date]);
  }
  const completeThrough = replay.snapshots.filter(s => s.status === 'COMPLETE').at(-1)?.date ?? '';
  for (const f of replay.flows.filter(f => f.date <= completeThrough)) {
    if (f.linkedRecordId) {
      const linked = db.getFirstSync<{ amount: string; business_date: string; type: string; asset_id: string }>('SELECT * FROM records WHERE id=?', f.linkedRecordId);
      if (!linked || linked.type !== 'TRANSFER' || linked.asset_id !== book.assetId || linked.business_date !== f.date || Number(linked.amount) !== Number(f.amount)) throw new Error('关联资金记录的资产、日期或金额与操作不符');
      continue;
    }
    const id = `flow:${book.assetId}:${f.id}`;
    const op = book.operations.find(o => o.id === f.operationId), e = replay.entitlements.find(e => e.id === f.operationId);
    recordRows.push([id, book.assetId, f.date, 'TRANSFER', f.amount, op ? `${op.kind === 'BUY' ? '买入／申购' : '卖出／赎回'} · ${op.note}` : `${e?.name ?? ''} · 现金分红`, null, `${f.date}T12:00:00.000Z`, now]);
    linkRows.push([id, book.assetId, 'OPERATION', f.operationId]);
  }
  insertRows('records', ['id', 'asset_id', 'business_date', 'type', 'amount', 'note', 'composition', 'created_at', 'updated_at'], recordRows);
  insertRows('generated_records', ['record_id', 'asset_id', 'kind', 'source_id'], linkRows);
  db.runSync('UPDATE assets SET updated_at=? WHERE id=?', now, book.assetId);
}
export function saveBook(input: HoldingBook, expectedRevision?: number) {
  const book = validBook(input), db = getDb();
  // Validate the full operation horizon, including today's entered trades.
  replayHoldings(book, bookQuotes(book), readActions(), marketToday());
  const replay = replayBook(book);
  const initial = replay.snapshots.find(s => s.date === book.cutover);
  if (!initial || initial.status !== 'COMPLETE') throw new Error('切换日须有全部持仓的有效当日价格，请选择共同有报价的交易日');
  db.withTransactionSync(() => {
    const current = readBook(book.assetId);
    if (expectedRevision !== undefined && (current?.revision ?? 0) !== expectedRevision) throw new Error('持仓已变化，请重新打开后保存');
    const originalInitial = db.getFirstSync<{ business_date: string }>("SELECT business_date FROM records WHERE asset_id=? AND type='TOTAL_ASSETS' AND id NOT IN (SELECT record_id FROM generated_records) ORDER BY business_date LIMIT 1", book.assetId);
    if (!current && book.stoppedAt) throw new Error('不能初始化已停用的持仓');
    const originals = db.getAllSync<{ type: string; business_date: string }>('SELECT type,business_date FROM records WHERE asset_id=? AND id NOT IN (SELECT record_id FROM generated_records)', book.assetId);
    const newAsset = book.baseline === 'HOLDINGS' && originals.length === 1 && originals[0].type === 'TOTAL_ASSETS' && originals[0].business_date >= book.cutover;
    if (!current && !newAsset && originalInitial && originalInitial.business_date > book.cutover) throw new Error('切换日不能早于账本首条记录，请先调整初始历史日期');
    if (!current && book.baseline === 'HOLDINGS' && originals.length > 1) throw new Error('已有多条历史记录，不能重置初始本金');
    const next = { ...book, baseline: book.baseline ?? 'EXISTING' as const, revision: (current?.revision ?? 0) + 1 };
    db.runSync('INSERT INTO holding_books VALUES (?,?) ON CONFLICT(asset_id) DO UPDATE SET data=excluded.data', book.assetId, JSON.stringify(next));
    publish(next, replay);
  });
}
export function reviseBook(assetId: string, mutate: (book: HoldingBook) => void) {
  const current = readBook(assetId); if (!current) throw new Error('持仓不存在');
  const next = JSON.parse(JSON.stringify(current)) as HoldingBook;
  next.revisions.push({ at: new Date().toISOString(), before: JSON.stringify({ ...current, revisions: [] }) });
  mutate(next); saveBook(next, current.revision);
}
export function generatedSource(recordId: string) {
  const generated = getDb().getFirstSync<{ asset_id: string; kind: string; source_id: string }>('SELECT * FROM generated_records WHERE record_id=?', recordId);
  if (generated) return generated;
  for (const book of allBooks()) { const op = book.operations.find(o => o.linkedRecordId === recordId); if (op) return { asset_id: book.assetId, kind: 'OPERATION', source_id: op.id }; }
  return null;
}
export function sourceCompleteRecords(assetId: string) {
  const book = readBook(assetId); if (!book) return null;
  const snapshots = readSnapshots(assetId); return snapshots.filter(s => s.status === 'COMPLETE');
}
export const newId = () => Crypto.randomUUID();
export interface SyncStatus { running: boolean; message: string; errors: string[]; finishedAt?: string }
let status: SyncStatus = { running: false, message: '尚未更新', errors: [] };
const listeners = new Set<() => void>();
let statusLoaded = false;
export const getSyncStatus = () => {
  if (!statusLoaded) { statusLoaded = true; try { const row = getDb().getFirstSync<{ data: string }>('SELECT data FROM market_sync WHERE key=?', 'last'); if (row) { const saved = JSON.parse(row.data) as SyncStatus; if (Array.isArray(saved.errors) && typeof saved.message === 'string') status = { ...saved, running: false }; } } catch {/* First launch has no previous sync. */ } }
  return status;
};
export function subscribeSync(callback: () => void) { listeners.add(callback); return () => { listeners.delete(callback); }; }
function report(next: SyncStatus) { statusLoaded = true; status = next; for (const callback of listeners) callback(); }
let inFlight: Promise<SyncStatus> | null = null;
export function syncMarket(full = false): Promise<SyncStatus> {
  if (inFlight) return inFlight;
  inFlight = runSync(full).catch(e => {
    const failed = { running: false, message: '更新失败，已保留原数据', errors: [errorMessage(e)], finishedAt: new Date().toISOString() }; report(failed); return failed;
  }).finally(() => { inFlight = null; }); return inFlight;
}
async function runSync(full: boolean): Promise<SyncStatus> {
  const errors: string[] = [], to = previousDate(marketToday());
  const month = marketToday().slice(0, 7);
  report({ running: true, message: '正在更新行情与分红…', errors: [] });
  const books = allBooks().filter(b => !b.stoppedAt), instruments = new Map(books.flatMap(b => b.positions.map(p => [p.instrument.id, p.instrument] as const)));
  for (const instrument of instruments.values()) {
    const earliest = books.filter(b => b.positions.some(p => p.instrument.id === instrument.id)).map(b => b.cutover).sort()[0];
    const covered = getDb().getFirstSync<{ date: string }>('SELECT MAX(date) AS date FROM market_quotes WHERE instrument_id=?', instrument.id)?.date;
    const quoteMonth = getDb().getFirstSync<{ data: string }>('SELECT data FROM market_sync WHERE key=?', `quote-month:${instrument.id}`)?.data;
    const from = full || quoteMonth !== month || !covered ? earliest : [earliest, new Date(Date.parse(covered + 'T00:00:00Z') - 30 * 86400000).toISOString().slice(0, 10)].sort().at(-1)!;
    report({ running: true, message: `正在更新 ${instrument.name}`, errors: [...errors] });
    try { const result = await fetchQuotes(instrument, from, to); cacheQuotes(result.quotes); getDb().runSync('INSERT INTO market_sync VALUES (?,?) ON CONFLICT(key) DO UPDATE SET data=excluded.data', `quote-month:${instrument.id}`, month); } catch (e) { errors.push(`${instrument.code} 行情：${errorMessage(e)}`); }
    try { cacheActions(await fetchActions(instrument)); } catch (e) { errors.push(`${instrument.code} 权益：${errorMessage(e)}`); }
  }
  // Re-read books after all awaits, so editing while fetching cannot be overwritten.
  for (const book of allBooks().filter(b => !b.stoppedAt)) {
    try { saveBook(book, book.revision); } catch (e) { errors.push(`${book.assetId} 重算：${errorMessage(e)}`); }
  }
  let earliest = getDb().getFirstSync<{ date: string }>('SELECT MIN(business_date) AS date FROM records')?.date ?? '2010-01-01';
  if (earliest < '2000-01-01') earliest = '2000-01-01';
  for (const code of ['000985', '000300', '399006', '000012', 'SP500']) {
    const known = getDb().getFirstSync<{ date: string }>('SELECT MAX(date) AS date FROM benchmark_points WHERE code=? AND source<>?', code, 'LEGACY_UNVERIFIED')?.date;
    const benchmarkMonth = getDb().getFirstSync<{ data: string }>('SELECT data FROM market_sync WHERE key=?', `benchmark-month:${code}`)?.data;
    const from = full || benchmarkMonth !== month || !known ? earliest : new Date(Date.parse(known + 'T00:00:00Z') - 30 * 86400000).toISOString().slice(0, 10);
    try {
      const points = await fetchBenchmark(code, from, to);
      if (!points.length) throw new Error('无有效历史数据');
      for (const p of points) if (!/^\d{4}-\d{2}-\d{2}$/.test(p.date) || !Number.isFinite(Number(p.value)) || Number(p.value) <= 0) throw new Error('无效指数点');
      getDb().withTransactionSync(() => insertRows('benchmark_points', ['code', 'date', 'value', 'source'], points.map(p => [code, p.date, p.value, code === 'SP500' ? 'FRED·价格指数' : code === '399006' ? '腾讯证券·399606全收益' : '中证指数']), 'ON CONFLICT(code,date) DO UPDATE SET value=excluded.value,source=excluded.source'));
      getDb().runSync('INSERT INTO market_sync VALUES (?,?) ON CONFLICT(key) DO UPDATE SET data=excluded.data', `benchmark-month:${code}`, month);
    } catch (e) { errors.push(`基准 ${code}：${errorMessage(e)}`); }
  }
  const finishedAt = new Date().toISOString();
  const final = { running: false, message: errors.length ? '更新完成，部分数据待更新' : '更新完成', errors, finishedAt };
  setPreference('market:last-attempt', marketToday());
  if (!errors.length) setPreference('market:verified-month', month);
  getDb().runSync('INSERT INTO market_sync VALUES (?,?) ON CONFLICT(key) DO UPDATE SET data=excluded.data', 'last', JSON.stringify(final));
  report(final); return final;
}
export function maybeSync(): Promise<SyncStatus> | undefined {
  const hour = Number(new Date(Date.now() + 8 * 3600000).toISOString().slice(11, 13));
  if (hour >= 8 && getPreference('market:last-attempt') !== marketToday()) return syncMarket();
}
export function errorMessage(e: unknown) { if (e instanceof ZodError) return '数据格式或输入不完整，请检查日期、份额和金额；若来自数据源，可稍后重试。'; return e instanceof Error ? e.message : '更新失败，请重试'; }
export function exportMarket(): MarketBackup {
  const db = getDb(); return {    
books: allBooks(), quotes: readQuotes(), actions: readActions(),
    snapshots: db.getAllSync('SELECT asset_id AS assetId,date,data FROM valuation_snapshots'),
    links: db.getAllSync('SELECT record_id AS recordId,asset_id AS assetId,kind,source_id AS sourceId FROM generated_records'),
    sync: db.getAllSync('SELECT key,data FROM market_sync')  
};
}
export function restoreMarket(raw: MarketBackup) {
  const data = marketBackupSchema.parse(raw), db = getDb();
  for (const b of data.books) { validBook(b); db.runSync('INSERT INTO holding_books VALUES (?,?)', b.assetId, JSON.stringify(b)); }
  for (const q of data.quotes) db.runSync('INSERT INTO market_quotes VALUES (?,?,?)', q.instrumentId, q.date, JSON.stringify(q));
  for (const a of data.actions) db.runSync('INSERT INTO corporate_actions VALUES (?,?,?)', a.id, a.instrumentId, JSON.stringify(a));
  for (const s of data.snapshots) { const snapshot = JSON.parse(s.data) as Snapshot; if (snapshot.date !== s.date || !Array.isArray(snapshot.lines)) throw new Error('估值快照损坏'); db.runSync('INSERT INTO valuation_snapshots VALUES (?,?,?)', s.assetId, s.date, s.data); }
  for (const l of data.links) {
    const record = db.getFirstSync<{ asset_id: string; type: string }>('SELECT asset_id,type FROM records WHERE id=?', l.recordId);
    if (!record || record.asset_id !== l.assetId || (l.kind === 'VALUATION' ? record.type !== 'TOTAL_ASSETS' || l.recordId !== `auto:${l.assetId}:${l.sourceId}` : record.type !== 'TRANSFER' || l.recordId !== `flow:${l.assetId}:${l.sourceId}`)) throw new Error('派生记录关联无效');
    db.runSync('INSERT INTO generated_records VALUES (?,?,?,?)', l.recordId, l.assetId, l.kind, l.sourceId);
  }
  for (const s of data.sync) db.runSync('INSERT INTO market_sync VALUES (?,?)', s.key, s.data);
}

export function importBenchmarks(input: unknown) {
  const maps: Record<string, string> = { '000985': 'H00985', '000300': 'H00300', '000012': 'H11001', '399006': '399606', 'SP500': 'SP500' };
  const rows = z.array(z.object({ code: z.string(), sourceCode: z.string(), date: z.string().refine(isValidISODate), value: z.string().refine(v => Number.isFinite(Number(v)) && Number(v) > 0), source: z.string().min(1) })).parse(input);
  if (rows.some(r => maps[r.code] !== r.sourceCode)) throw new Error('基准来源代码或收益口径不匹配');
  getDb().withTransactionSync(() => insertRows('benchmark_points', ['code', 'date', 'value', 'source'], rows.map(r => [r.code, r.date, r.value, r.source]), 'ON CONFLICT(code,date) DO UPDATE SET value=excluded.value,source=excluded.source'));
}
