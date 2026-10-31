import * as XLSX from 'xlsx';
import type { Asset, LedgerRecord } from './types';

export interface ExcelAccount { name: string; type: Asset['type']; note: string; records: Omit<LedgerRecord, 'id' | 'assetId'>[] }
const headers = ['记录类型', '记账时间', '转入转出金额', '总资产金额', '投资日志', '创建时间', '明细'];
const text = (v: unknown) => v == null ? '' : String(v).trim();
function date(v: unknown, date1904: boolean): string {
  if (typeof v === 'number') {
    const p = XLSX.SSF.parse_date_code(v, { date1904 });
    if (!p || p.y < 1900 || p.y > 9999) throw new Error('日期无效');
    return `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}T${String(p.H).padStart(2, '0')}:${String(p.M).padStart(2, '0')}:${String(p.S).padStart(2, '0')}+08:00`;
  }
  const s = text(v).replace(/\//g, '-').replace(' ', 'T');
  if (!/^\d{4}-\d{2}-\d{2}(T.*)?$/.test(s) || !Number.isFinite(Date.parse(s))) throw new Error('日期无效');
  return s.length === 10 ? `${s}T00:00:00+08:00` : /(?:Z|[+-]\d\d:\d\d)$/.test(s) ? s : `${s}+08:00`;
}

export function parseExcel(bytes: Uint8Array): ExcelAccount[] {
  const wb = XLSX.read(bytes, { type: 'array', cellDates: false });
  return wb.SheetNames.map((sheetName) => {
    const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[sheetName], { header: 1, defval: null });
    if (text(rows[0]?.[0]) !== '账户名称' || !headers.every((h, i) => text(rows[3]?.[i]) === h)) throw new Error(`${sheetName}：不是支持的有知有行导出格式`);
    const meta = rows[1];
    if (!text(meta?.[0]) || text(meta?.[4]) !== '人民币') throw new Error(`${sheetName}：账户名称为空或币种不是人民币`);
    const records: ExcelAccount['records'] = [];
    rows.slice(4).forEach((r, i) => {
      if (r.every(v => !text(v))) return;
      try {
        const kind = text(r[0]);
        if (kind !== '记总资产' && kind !== '转入转出') throw new Error('未知记录类型');
        const amount = text(r[kind === '记总资产' ? 3 : 2]);
        if (!/^-?\d+(\.\d+)?$/.test(amount) || (kind === '记总资产' && Number(amount) < 0)) throw new Error('金额无效');
        const businessDate = date(r[1], !!wb.Workbook?.WBProps?.date1904).slice(0, 10);
        const createdAt = date(r[5] ?? r[1], !!wb.Workbook?.WBProps?.date1904);
        records.push({ type: kind === '记总资产' ? 'TOTAL_ASSETS' : 'TRANSFER', amount, businessDate, createdAt, updatedAt: createdAt, note: text(r[4]) || null, composition: text(r[6]) || null, channel: null, linkId: null });
      } catch (e) { throw new Error(`${sheetName} 第 ${i + 5} 行：${(e as Error).message}`); }
    });
    return { name: text(meta[0]), type: text(meta[5]) === '稳健理财' ? 'STEADY' : text(meta[5]) === '活钱' ? 'SPARE' : 'LONGTERM', note: `账户目标：${text(meta[1])}；预期年化收益率：${text(meta[2])}；预计投资时间：${text(meta[3])}`, records };
  });
}

export function exportExcel(assets: Asset[], records: LedgerRecord[]): Uint8Array {
  const wb = XLSX.utils.book_new();
  assets.forEach((a, i) => {
    const rows: unknown[][] = [
      ['账户名称', '账户目标', '预期年化收益率', '预计投资时间', '币种', '四笔钱'],
      [a.name, a.note ?? '', '', '', '人民币', a.type === 'STEADY' ? '稳健理财' : a.type === 'SPARE' ? '活钱' : '长期投资'], [], headers,
      ...records.filter(r => r.assetId === a.id).map(r => [r.type === 'TOTAL_ASSETS' ? '记总资产' : '转入转出', r.businessDate, r.type === 'TRANSFER' ? r.amount : null, r.type === 'TOTAL_ASSETS' ? r.amount : null, r.note, r.createdAt, r.composition]),
    ];
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [24, 26, 22, 22, 40, 34, 40].map(wch => ({ wch }));
    XLSX.utils.book_append_sheet(wb, ws, `${i + 1}-${a.name}`.replace(/[\\/?*\[\]:]/g, '_').slice(0, 31));
  });
  if (!assets.length) throw new Error('暂无可导出的资产');
  return new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }));
}
