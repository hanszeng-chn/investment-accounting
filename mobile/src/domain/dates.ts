import type { ISODate } from './types';

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function todayISO(): ISODate {
  const now = new Date();
  return toISODate(now);
}

export function toISODate(date: Date): ISODate {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isValidISODate(value: string): boolean {
  if (!ISO_DATE_PATTERN.test(value)) return false;
  const timestamp = Date.parse(`${value}T00:00:00Z`);
  if (Number.isNaN(timestamp)) return false;
  return new Date(timestamp).toISOString().slice(0, 10) === value;
}

export function compareISO(a: ISODate, b: ISODate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function daysBetween(start: ISODate, end: ISODate): number {
  const startTime = Date.parse(`${start}T00:00:00Z`);
  const endTime = Date.parse(`${end}T00:00:00Z`);
  return Math.round((endTime - startTime) / MS_PER_DAY);
}

export function formatDisplayDate(
  value: ISODate | string | null | undefined,
): string {
  if (!value) return '—';
  const [year, month, day] = value.slice(0, 10).split('-');
  if (!year || !month || !day) return value;
  return `${year}/${month}/${day}`;
}

export function formatShortDate(
  value: ISODate | string | null | undefined,
): string {
  if (!value) return '—';
  const [, month, day] = value.slice(0, 10).split('-');
  if (!month || !day) return value;
  return `${Number(month)}月${Number(day)}日`;
}

export function nowISO(): string {
  return new Date().toISOString();
}

export function formatUpdateDate(value: ISODate | null): string {
  if (!value) return '尚未更新';
  const days = daysBetween(value, todayISO());
  if (days === 0) return '今天更新';
  if (days === 1) return '昨天更新';
  if (days > 1 && days <= 30) return `${days}天前更新`;
  return `${formatDisplayDate(value)}更新`;
}
