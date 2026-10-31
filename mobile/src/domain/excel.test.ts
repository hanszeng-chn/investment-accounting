/// <reference types="node" />
import * as XLSX from 'xlsx';
import { exportExcel, parseExcel } from './excel';
import type { Asset, LedgerRecord } from './types';

test('imports the source exports and round-trips their records', () => {
  const wb = XLSX.utils.book_new();
  for (const name of ['示例股票', '示例债券']) {
    const rows = [
      ['账户名称', '账户目标', '预期年化收益率', '预计投资时间', '币种', '四笔钱'],
      [name, '', '5%', '3年以上', '人民币', '长期投资'], [],
      ['记录类型', '记账时间', '转入转出金额', '总资产金额', '投资日志', '创建时间', '明细'],
      ['记总资产', 46000, null, 1000, '期初', 46000, ''],
      ['转入转出', 46001, -100, null, '示例转出', 46001.5, ''],
      ['记总资产', 46002, null, 950, '', 46002, ''],
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), name);
  }
  const accounts = parseExcel(new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' })));
  expect(accounts).toHaveLength(2);
  expect(accounts.reduce((n, a) => n + a.records.length, 0)).toBe(6);
  const assets: Asset[] = accounts.map((a, i) => ({ id: String(i), name: a.name, type: a.type, perspective: 'INVESTOR', note: a.note, sortOrder: i, archivedAt: null, createdAt: '', updatedAt: '' }));
  const records: LedgerRecord[] = accounts.flatMap((a, i) => a.records.map((r, j) => ({ ...r, assetId: String(i), id: `${i}-${j}` })));
  const roundTrip = parseExcel(exportExcel(assets, records));
  expect(roundTrip.map(a => a.records)).toEqual(accounts.map(a => a.records));
  expect(accounts[0].records.find(r => r.note === '示例转出')?.amount).toBe('-100');
});

test('rejects wrong currency, malformed amounts, unknown record types and invalid dates', () => {
  const rows = [
    ['账户名称', '账户目标', '预期年化收益率', '预计投资时间', '币种', '四笔钱'],
    ['测试', '', '', '', '人民币', '长期投资'], [],
    ['记录类型', '记账时间', '转入转出金额', '总资产金额', '投资日志', '创建时间', '明细'],
    ['记总资产', 46000, null, 100, '', 46000, ''],
  ];
  const parse = (data: unknown[][]) => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(data), '测试');
    return parseExcel(new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' })));
  };
  expect(parse(rows)[0].records[0].businessDate).toBe('2025-12-09');
  for (const [r, c, v] of [[1, 4, '美元'], [4, 3, 'abc'], [4, 0, '其他'], [4, 1, 'bad']] as const) {
    const copy = rows.map(row => [...row]);
    copy[r][c] = v;
    expect(() => parse(copy)).toThrow();
  }
});
