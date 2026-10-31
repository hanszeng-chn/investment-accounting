/// <reference types="jest" />
import { annualize, modifiedDietz, timeWeightedReturn } from '../src/domain/returns';

describe('returns', () => {
  it('weights a start-of-period flow fully in Modified Dietz', () => {
    const value = modifiedDietz(
      '10000',
      '12100',
      [{ date: '2026-01-01', amount: '2000' }],
      '2026-01-01',
      '2026-01-31',
    );
    expect(value).toBeCloseTo(100 / 12000, 10);
  });

  it('weights an end-of-period flow at zero', () => {
    const value = modifiedDietz(
      '10000',
      '12100',
      [{ date: '2026-01-31', amount: '2000' }],
      '2026-01-01',
      '2026-01-31',
    );
    expect(value).toBeCloseTo(0.01, 10);
  });

  it('chains sub-period returns for TWR', () => {
    const value = timeWeightedReturn(
      [
        { date: '2026-01-01', value: '10000' },
        { date: '2026-01-03', value: '12100' },
      ],
      [{ date: '2026-01-03', amount: '2000' }],
      '2026-01-01',
      '2026-01-03',
    );
    expect(value).toBeCloseTo(0.01, 10);
  });

  it('returns null when a TWR boundary valuation is missing', () => {
    expect(
      timeWeightedReturn(
        [{ date: '2026-01-01', value: '10000' }],
        [{ date: '2026-01-02', amount: '100' }],
        '2026-01-01',
        '2026-01-02',
      ),
    ).toBeNull();
  });

  it('annualizes using 365 days and guards invalid returns', () => {
    expect(annualize(0.01, 365)).toBeCloseTo(0.01, 10);
    expect(annualize(-1, 30)).toBeNull();
    expect(annualize(0.01, 0)).toBeNull();
  });
});
