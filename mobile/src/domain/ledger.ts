import Big from 'big.js';

import { toAmountString } from './money';
import type {
  DecimalString,
  LedgerRecord,
  LedgerSummary,
  ValuationPoint,
} from './types';

export function compareRecords(a: LedgerRecord, b: LedgerRecord): number {
  if (a.businessDate !== b.businessDate) {
    return a.businessDate < b.businessDate ? -1 : 1;
  }
  if (a.type === 'TOTAL_ASSETS' && b.type === 'TOTAL_ASSETS' && a.id.startsWith('auto:') !== b.id.startsWith('auto:')) return a.id.startsWith('auto:') ? 1 : -1;
  if (a.createdAt !== b.createdAt) {
    return a.createdAt < b.createdAt ? -1 : 1;
  }
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function sortRecords(records: readonly LedgerRecord[]): LedgerRecord[] {
  return [...records].sort(compareRecords);
}

export function isValuation(record: LedgerRecord): boolean {
  return record.type === 'TOTAL_ASSETS';
}

export function isFlow(record: LedgerRecord): boolean {
  return record.type === 'TRANSFER';
}

export function initialValuation(records: readonly LedgerRecord[]): LedgerRecord | null {
  return sortRecords(records).find(isValuation) ?? null;
}

export function latestValuation(records: readonly LedgerRecord[]): LedgerRecord | null {
  const sorted = sortRecords(records);
  for (let index = sorted.length - 1; index >= 0; index -= 1) {
    if (isValuation(sorted[index])) return sorted[index];
  }
  return null;
}

export function sumFlows(records: readonly LedgerRecord[]): Big {
  return records.reduce((total, record) => {
    if (!isFlow(record)) return total;
    return total.plus(new Big(record.amount));
  }, new Big(0));
}

export function summarize(records: readonly LedgerRecord[]): LedgerSummary {
  const initial = initialValuation(records);
  const latest = latestValuation(records);
  if (!initial || !latest) {
    return {
      currentValue: null,
      initialPrincipal: null,
      netInvested: null,
      profit: null,
      profitRate: null,
      asOf: null,
    };
  }

  const initialPrincipal = new Big(initial.amount);
  const netInvested = initialPrincipal.plus(sumFlows(records));
  const currentValue = new Big(latest.amount);
  const profit = currentValue.minus(netInvested);
  const profitRate = netInvested.gt(0) ? profit.div(netInvested).toNumber() : null;

  return {
    currentValue: toAmountString(currentValue),
    initialPrincipal: toAmountString(initialPrincipal),
    netInvested: toAmountString(netInvested),
    profit: toAmountString(profit),
    profitRate,
    asOf: latest.businessDate,
  };
}

export function valuationSeries(records: readonly LedgerRecord[]): ValuationPoint[] {
  const sorted = sortRecords(records);
  const initial = sorted.find(isValuation);
  if (!initial) return [];
  const initialPrincipal = new Big(initial.amount);

  return sorted.filter(isValuation).map((record) => {
    const flows = sorted.filter(
      (candidate) => isFlow(candidate) && compareRecords(candidate, record) <= 0,
    );
    const netInvested = initialPrincipal.plus(sumFlows(flows));
    const value = new Big(record.amount);
    return {
      date: record.businessDate,
      value: toAmountString(value),
      profit: toAmountString(value.minus(netInvested)),
    };
  });
}

export function sumByType(
  records: readonly LedgerRecord[],
  type: LedgerRecord['type'],
): DecimalString {
  return toAmountString(
    records
      .filter((record) => record.type === type)
      .reduce((total, record) => total.plus(new Big(record.amount)), new Big(0)),
  );
}
