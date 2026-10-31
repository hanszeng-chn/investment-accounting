import Big from 'big.js';
import { sortRecords } from './ledger';
import type { LedgerRecord } from './types';

/** Combine recorded asset values, carrying the last known value between updates.
 * An asset joining after the first valuation contributes its initial value as a flow.
 */
export function portfolioRecords(
  assets: readonly (readonly LedgerRecord[])[],
): LedgerRecord[] {
  const source = sortRecords(assets.flatMap((records) => [...records]));
  const values = new Map<string, Big>();
  const output: LedgerRecord[] = [];
  for (const record of source) {
    const previous = values.get(record.assetId);
    const amount = new Big(record.amount);
    if (record.type === 'TRANSFER') {
      values.set(record.assetId, (previous ?? new Big(0)).plus(amount));
      output.push({
        ...record,
        id: `portfolio-flow:${record.id}`,
        assetId: 'portfolio',
      });
      continue;
    }
    if (!previous && output.some((item) => item.type === 'TOTAL_ASSETS')) {
      output.push({
        ...record,
        id: `portfolio-entry:${record.id}`,
        assetId: 'portfolio',
        type: 'TRANSFER',
      });
    }
    values.set(record.assetId, amount);
    output.push({
      ...record,
      id: `portfolio-value:${record.id}`,
      assetId: 'portfolio',
      amount: [...values.values()]
        .reduce((sum, value) => sum.plus(value), new Big(0))
        .toFixed(2),
    });
  }
  return output;
}
