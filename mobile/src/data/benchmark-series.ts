import { getDb } from './db';
import { compareRecords, sortRecords } from '../domain/ledger';
import type { LedgerRecord } from '../domain/types';
export function comparisonWindow(code: string, records: readonly LedgerRecord[]) {
  const dates = new Set(records.filter(r => r.type === 'TOTAL_ASSETS').map(r => r.businessDate));
  const ordered = [...dates].sort();
  const points = getDb().getAllSync<{ date: string; value: string }>("SELECT date,value FROM benchmark_points WHERE code=? AND date>=? AND date<=? AND source<>'LEGACY_UNVERIFIED' ORDER BY date", code, ordered[0] ?? '', ordered.at(-1) ?? '').filter(p => dates.has(p.date));
  const first = points[0], last = points.at(-1);
  if (points.length < 2 || !first || !last) return null;
  return { start: first.date, end: last.date, points, records: closingComparisonRecords(records, first.date, last.date), value: Number(last.value) / Number(first.value) - 1 };
}

export function closingComparisonRecords(records: readonly LedgerRecord[], start: string, end: string): LedgerRecord[] {
  const closing = new Map<string, LedgerRecord>();
  const ordered = sortRecords(records).filter(r => r.businessDate >= start && r.businessDate <= end);
  for (const r of ordered) if (r.type === 'TOTAL_ASSETS') closing.set(r.businessDate, r);
  const first = [...closing.values()][0], last = [...closing.values()].at(-1);
  if (!first || !last) return [];
  return ordered.filter(r => r.type === 'TOTAL_ASSETS' ? closing.get(r.businessDate)?.id === r.id : compareRecords(r, first) > 0 && compareRecords(r, last) <= 0);
}
