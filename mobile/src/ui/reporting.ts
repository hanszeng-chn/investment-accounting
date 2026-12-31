import Big from 'big.js';
import type { ThemeColors } from './theme';
import { compareRecords, sortRecords } from '../domain/ledger';
import { calculateReturn, type ReturnResult } from '../domain/returns';
import type { LedgerRecord, Perspective } from '../domain/types';

export function assetReturn(
  records: readonly LedgerRecord[],
  perspective: Perspective,
): ReturnResult {
  const ordered = sortRecords(records);
  const valuations = ordered.filter((r) => r.type === 'TOTAL_ASSETS');
  const first = valuations[0];
  const last = valuations[valuations.length - 1];
  const method = perspective === 'MANAGER' ? 'TWR' : 'MWR';
  if (!first || !last) return { method, value: null, annualized: null };
  if (first.businessDate === last.businessDate)
    return {
      method,
      value:
        new Big(first.amount).eq(last.amount) &&
        !ordered.some((record) => record.type === 'TRANSFER')
          ? 0
          : null,
      annualized: null,
    };
  return calculateReturn({
    method,
    startDate: first.businessDate,
    endDate: last.businessDate,
    startValue: first.amount,
    endValue: last.amount,
    flows: ordered
      .filter((r) => r.type === 'TRANSFER' && compareRecords(r, first) > 0 && compareRecords(r, last) <= 0)
      .map((r) => ({ date: r.businessDate, amount: r.amount })),
    valuations: valuations.map((r) => ({
      date: r.businessDate,
      value: r.amount,
    })),
  });
}
export function percent(value: number | null) {
  return value === null ? '暂无' : `${(value * 100).toFixed(2)}%`;
}

export function amountColor(value: string | null, colors: ThemeColors): string {
  if (value === null) return colors.textSub;
  const amount = new Big(value);
  return amount.gt(0)
    ? colors.danger
    : amount.lt(0)
      ? colors.success
      : colors.text;
}
