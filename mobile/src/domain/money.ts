import Big from 'big.js';

export const MAX_AMOUNT = new Big('1000000000');

const CREATE_AMOUNT_PATTERN = /^\d+(\.\d{0,2})?$/;
const RECORD_AMOUNT_PATTERN = /^-?\d+(\.\d+)?$/;

/**
 * Mirrors the original create-page filter: keep digits and dots, allow a
 * single decimal point, and truncate (not round) beyond two decimals.
 */
export function normalizeCreateAmount(input: string): string {
  const filtered = input.replace(/[^\d.]/g, '');
  if (filtered.length === 0) return '';
  if ((filtered.match(/\./g) ?? []).length > 1) {
    return filtered;
  }
  const firstDot = filtered.indexOf('.');
  if (firstDot === -1) {
    return stripLeadingZeros(filtered);
  }
  const integer = filtered.slice(0, firstDot);
  const rest = filtered.slice(firstDot + 1).replace(/\./g, '');
  const normalizedInteger = integer.length === 0 ? '0' : stripLeadingZeros(integer);
  const decimals = rest.slice(0, 2);
  return `${normalizedInteger}.${decimals}`;
}

/**
 * Record editing keeps the entered precision and only removes grouping commas,
 * matching the recovered record-edit path rather than the create-page filter.
 */
export function normalizeRecordAmount(input: string): string {
  return input.replace(/,/g, '').trim();
}

export function parseDecimal(input: string): Big | null {
  const value = input.trim();
  if (!CREATE_AMOUNT_PATTERN.test(value) && !RECORD_AMOUNT_PATTERN.test(value)) {
    return null;
  }
  try {
    return new Big(value);
  } catch {
    return null;
  }
}

export function isValidCreateAmount(input: string): boolean {
  const value = parseDecimal(normalizeCreateAmount(input));
  return value !== null && value.gt(0) && value.lte(MAX_AMOUNT);
}

export function isValidRecordAmount(input: string): boolean {
  const value = parseDecimal(normalizeRecordAmount(input));
  return value !== null && value.abs().lte(MAX_AMOUNT);
}

export function formatAmount(value: Big | string | number, decimalPlaces = 2): string {
  const big = value instanceof Big ? value : new Big(value || 0);
  const fixed = big.toFixed(decimalPlaces);
  const negative = fixed.startsWith('-');
  const unsigned = negative ? fixed.slice(1) : fixed;
  const [integer, decimals] = unsigned.split('.');
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${negative ? '-' : ''}${grouped}${decimals ? `.${decimals}` : ''}`;
}

export function formatSignedAmount(value: Big | string | number): string {
  const big = value instanceof Big ? value : new Big(value || 0);
  const formatted = formatAmount(big.abs());
  if (big.gt(0)) return `+${formatted}`;
  if (big.lt(0)) return `-${formatted}`;
  return formatted;
}

export function toAmountString(value: Big): string {
  const fixed = value.toFixed();
  if (!fixed.includes('.')) return fixed;
  return fixed.replace(/0+$/, '').replace(/\.$/, '') || '0';
}

function stripLeadingZeros(value: string): string {
  if (value.length === 0) return '0';
  const stripped = value.replace(/^0+(?=\d)/, '');
  return stripped.length === 0 ? '0' : stripped;
}
