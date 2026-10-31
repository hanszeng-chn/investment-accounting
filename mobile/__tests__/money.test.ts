/// <reference types="jest" />
import { formatAmount, isValidCreateAmount, normalizeCreateAmount, normalizeRecordAmount } from '../src/domain/money';

describe('money', () => {
  it('truncates create-page amounts to two decimals without rounding', () => {
    expect(normalizeCreateAmount('123.456')).toBe('123.45');
    expect(normalizeCreateAmount('0.999')).toBe('0.99');
    expect(normalizeCreateAmount('abc12.3元')).toBe('12.3');
  });

  it('rejects invalid and out-of-range create amounts', () => {
    expect(isValidCreateAmount('0')).toBe(false);
    expect(isValidCreateAmount('1000000001')).toBe(false);
    expect(isValidCreateAmount('12.345.6')).toBe(false);
    expect(isValidCreateAmount('12.34')).toBe(true);
  });

  it('keeps record precision and only removes grouping commas', () => {
    expect(normalizeRecordAmount('1,234.5678')).toBe('1234.5678');
  });

  it('formats with grouping and two decimals', () => {
    expect(formatAmount('1234567.8')).toBe('1,234,567.80');
    expect(formatAmount('-12.345')).toBe('-12.35');
  });
});
