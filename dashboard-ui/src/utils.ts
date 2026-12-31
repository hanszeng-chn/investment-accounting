export const PALETTE = [
  '#556e5b',
  '#7d9478',
  '#b48a5a',
  '#5d7e96',
  '#9a6b8c',
  '#7a8584',
  '#c47c62',
  '#6c8c7e',
  '#a59568',
  '#8c7265',
];

export const EVENT_KIND_LABELS: Record<string, string> = {
  OPENING: '期初建账',
  CASH_FLOW: '资金转入/出',
  VALUATION: '手工估值',
  POSITION_OPEN: '期初持仓',
  BUY: '买入',
  SELL: '卖出',
  CASH_BALANCE: '现金校准',
  DIVIDEND_CASH: '现金分红',
  DIVIDEND_REINVEST: '红利再投',
  SPLIT: '份额分拆',
  FEE: '费用',
  BASIS_CHECKPOINT: '本金校准',
};

export function toNum(v: string | number | null | undefined): number {
  if (v === null || v === undefined || v === '') return 0;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}

export function fmtMoney(v: string | number | null | undefined, masked = false, signed = false): string {
  if (masked) return '••••••';
  if (v === null || v === undefined || v === '') return '—';
  const n = toNum(v);
  const abs = Math.abs(n).toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (n < 0) return `-${abs}`;
  if (signed && n > 0) return `+${abs}`;
  return abs;
}

export function fmtPct(v: number | string | null | undefined, signed = true): string {
  if (v === null || v === undefined || v === '') return '—';
  const n = (typeof v === 'number' ? v : Number(v)) * 100;
  if (!Number.isFinite(n)) return '—';
  const s = Math.abs(n).toFixed(2) + '%';
  if (n < 0) return `-${s}`;
  if (signed && n > 0) return `+${s}`;
  return s;
}

export function fmtShares(v: string | number | null | undefined, masked = false): string {
  if (masked) return '••••';
  if (v === null || v === undefined || v === '') return '—';
  const n = toNum(v);
  if (Math.abs(n - Math.round(n)) < 1e-6) {
    return Math.round(n).toLocaleString('zh-CN');
  }
  return n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function signClass(v: string | number | null | undefined): string {
  const n = toNum(v);
  if (n > 0) return 'is-pos';
  if (n < 0) return 'is-neg';
  return '';
}

export function addDays(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}
