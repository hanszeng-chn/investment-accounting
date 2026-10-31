/// <reference types="jest" />
import { summarize, valuationSeries } from '../src/domain/ledger';
import type { LedgerRecord } from '../src/domain/types';

const base = {
  assetId: 'asset-1',
  note: null,
  composition: null,
  channel: null,
  linkId: null,
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function record(overrides: Partial<LedgerRecord> & Pick<LedgerRecord, 'id' | 'type' | 'amount' | 'businessDate' | 'createdAt'>): LedgerRecord {
  return { ...base, ...overrides };
}

describe('ledger summary', () => {
  it('treats the earliest TOTAL_ASSETS as initial principal and later valuations as value', () => {
    const records = [
      record({ id: 'r2', type: 'TRANSFER', amount: '2000', businessDate: '2026-01-02', createdAt: '2026-01-02T01:00:00Z' }),
      record({ id: 'r1', type: 'TOTAL_ASSETS', amount: '10000', businessDate: '2026-01-01', createdAt: '2026-01-01T01:00:00Z' }),
      record({ id: 'r3', type: 'TOTAL_ASSETS', amount: '12100', businessDate: '2026-01-03', createdAt: '2026-01-03T01:00:00Z' }),
    ];

    expect(summarize(records)).toMatchObject({
      initialPrincipal: '10000',
      netInvested: '12000',
      currentValue: '12100',
      profit: '100',
      asOf: '2026-01-03',
    });
  });

  it('does not count later transfers in earlier valuation points', () => {
    const records = [
      record({ id: 'r1', type: 'TOTAL_ASSETS', amount: '10000', businessDate: '2026-01-01', createdAt: '2026-01-01T01:00:00Z' }),
      record({ id: 'r2', type: 'TOTAL_ASSETS', amount: '10100', businessDate: '2026-01-02', createdAt: '2026-01-02T01:00:00Z' }),
      record({ id: 'r3', type: 'TRANSFER', amount: '2000', businessDate: '2026-01-02', createdAt: '2026-01-02T02:00:00Z' }),
      record({ id: 'r4', type: 'TOTAL_ASSETS', amount: '12300', businessDate: '2026-01-03', createdAt: '2026-01-03T01:00:00Z' }),
    ];

    expect(valuationSeries(records)).toEqual([
      { date: '2026-01-01', value: '10000', profit: '0' },
      { date: '2026-01-02', value: '10100', profit: '100' },
      { date: '2026-01-03', value: '12300', profit: '300' },
    ]);
  });

  it('returns empty summary when no valuation exists', () => {
    expect(summarize([])).toMatchObject({ currentValue: null, profit: null });
  });
});
