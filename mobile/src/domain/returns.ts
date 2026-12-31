import Big from 'big.js';

import { daysBetween } from './dates';
import type { DecimalString, ISODate } from './types';

export interface CashFlow {
  date: ISODate;
  amount: DecimalString;
}

export interface Valuation {
  date: ISODate;
  value: DecimalString;
}

export type ReturnMethod = 'MWR' | 'TWR';

export interface ReturnResult {
  value: number | null;
  annualized: number | null;
  method: ReturnMethod;
  reason?: string;
}

/**
 * Modified Dietz. Cash flows are weighted by the fraction of the period that
 * remains after their business date; a flow on the start date has full weight,
 * a flow on the end date has zero weight.
 */
export function modifiedDietz(
  startValue: DecimalString,
  endValue: DecimalString,
  flows: readonly CashFlow[],
  startDate: ISODate,
  endDate: ISODate,
): number | null {
  const totalDays = daysBetween(startDate, endDate);
  if (totalDays <= 0) return null;

  const start = new Big(startValue);
  const end = new Big(endValue);
  if (start.lte(0) || end.lt(0)) return null;

  let netFlow = new Big(0);
  let weightedFlow = new Big(0);
  for (const flow of flows) {
    if (flow.date < startDate || flow.date > endDate) continue;
    const amount = new Big(flow.amount);
    netFlow = netFlow.plus(amount);
    const elapsed = daysBetween(startDate, flow.date);
    const weight = new Big(totalDays - elapsed).div(totalDays);
    weightedFlow = weightedFlow.plus(amount.times(weight));
  }

  const denominator = start.plus(weightedFlow);
  if (denominator.lte(0)) return null;

  const result = end.minus(start).minus(netFlow).div(denominator);
  return Number.isFinite(result.toNumber()) ? result.toNumber() : null;
}

/**
 * Time-weighted return with daily boundaries. A valuation is required on every
 * cash-flow date and on the period end; otherwise the result is unavailable.
 */
export function timeWeightedReturn(
  valuations: readonly Valuation[],
  flows: readonly CashFlow[],
  startDate: ISODate,
  endDate: ISODate,
): number | null {
  const valuationByDate = new Map<string, string>();
  for (const item of valuations) {
    valuationByDate.set(item.date, item.value);
  }
  const startValue = valuationByDate.get(startDate);
  if (!startValue) return null;

  const boundaryDates = Array.from(new Set([
    ...valuations.filter(v => v.date > startDate && v.date <= endDate).map(v => v.date),
    ...flows.filter(f => f.date > startDate && f.date <= endDate).map(f => f.date), endDate,
  ])).sort();
  let previousValue = new Big(startValue);
  let linked = new Big(1);
  for (const date of boundaryDates) {
    const endValue = valuationByDate.get(date);
    if (endValue === undefined) return null;
    const dayFlow = flows.filter(f => f.date === date).reduce((v,f) => v.plus(f.amount),new Big(0));
    const current = new Big(endValue), beforeFlow = current.minus(dayFlow);
    if (current.lt(0) || beforeFlow.lt(0)) return null;
    if (previousValue.eq(0)) {
      if (!beforeFlow.eq(0) || current.lt(0)) return null;
    } else {
      linked = linked.times(beforeFlow.div(previousValue));
    }
    previousValue = current;
  }

  const result = linked.minus(1);
  return Number.isFinite(result.toNumber()) ? result.toNumber() : null;
}

export function annualize(periodReturn: number, days: number): number | null {
  if (!Number.isFinite(periodReturn) || days <= 0) return null;
  if (periodReturn <= -1) return null;
  const value = Math.pow(1 + periodReturn, 365 / days) - 1;
  return Number.isFinite(value) ? value : null;
}

export function calculateReturn(options: {
  method: ReturnMethod;
  startDate: ISODate;
  endDate: ISODate;
  startValue: DecimalString;
  endValue: DecimalString;
  flows: readonly CashFlow[];
  valuations: readonly Valuation[];
}): ReturnResult {
  const { method, startDate, endDate, startValue, endValue, flows, valuations } = options;
  const days = daysBetween(startDate, endDate);
  const value =
    method === 'MWR'
      ? modifiedDietz(startValue, endValue, flows, startDate, endDate)
      : timeWeightedReturn(valuations, flows, startDate, endDate);

  if (value === null) {
    return {
      value: null,
      annualized: null,
      method,
      reason: method === 'TWR' ? '缺少资金流日期的估值' : '期间数据不足',
    };
  }

  return {
    value,
    annualized: annualize(value, days),
    method,
  };
}
