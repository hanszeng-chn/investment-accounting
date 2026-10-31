/// <reference types="jest" />
import { portfolioRecords } from '../src/domain/portfolio';
import { summarize, valuationSeries } from '../src/domain/ledger';
import type { LedgerRecord } from '../src/domain/types';
function record(
  assetId: string,
  id: string,
  date: string,
  amount: string,
  type: LedgerRecord['type'] = 'TOTAL_ASSETS',
  hour = 12,
): LedgerRecord {
  return {
    assetId,
    id,
    businessDate: date,
    amount,
    type,
    note: null,
    composition: null,
    channel: null,
    linkId: null,
    createdAt: `${date}T${hour}:00:00.000Z`,
    updatedAt: `${date}T${hour}:00:00.000Z`,
  };
}
it('treats an asset joining later as a contribution, not portfolio profit', () => {
  const combined = portfolioRecords([
    [
      record('a', 'a1', '2026-01-01', '1000'),
      record('a', 'a2', '2026-01-10', '1100'),
    ],
    [
      record('b', 'b1', '2026-01-05', '2000'),
      record('b', 'b2', '2026-01-10', '2100', 'TOTAL_ASSETS', 13),
    ],
  ]);
  expect(summarize(combined)).toMatchObject({
    currentValue: '3200',
    netInvested: '3000',
    profit: '200',
  });
  expect(
    valuationSeries(combined).find((point) => point.date === '2026-01-05')
      ?.profit,
  ).toBe('0');
});
it('cancels transfers within a portfolio while preserving each asset closing value', () => {
  const combined = portfolioRecords([
    [
      record('a', 'a1', '2026-01-01', '1000'),
      record('a', 'a2', '2026-01-02', '-200', 'TRANSFER'),
      record('a', 'a3', '2026-01-02', '800', 'TOTAL_ASSETS', 13),
    ],
    [
      record('b', 'b1', '2026-01-01', '2000', 'TOTAL_ASSETS', 13),
      record('b', 'b2', '2026-01-02', '200', 'TRANSFER'),
      record('b', 'b3', '2026-01-02', '2200', 'TOTAL_ASSETS', 14),
    ],
  ]);
  expect(summarize(combined)).toMatchObject({
    currentValue: '3000',
    netInvested: '3000',
    profit: '0',
  });
});

it('includes a zero-valued asset when it joins, without losing the other assets', () => {
  const combined = portfolioRecords([
    [record('a', 'a1', '2026-01-01', '1000')],
    [record('b', 'b1', '2026-01-02', '0'), record('b', 'b2', '2026-01-03', '200', 'TRANSFER'), record('b', 'b3', '2026-01-03', '210', 'TOTAL_ASSETS', 13)],
  ]);
  expect(summarize(combined)).toMatchObject({ currentValue: '1210', netInvested: '1200', profit: '10' });
});
