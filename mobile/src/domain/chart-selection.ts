import Big from 'big.js';

/** NavLineChart / AssetLineChart touch state machine (APK 3.2.1). */
export class ChartSelectionGesture {
  active = false;
  private previous = { x: 0, y: 0 };
  private timer: ReturnType<typeof setTimeout> | null = null;
  constructor(private select: (x: number | null) => void) {}
  setListener(select: (x: number | null) => void) { this.select = select; }
  private cancelTimer() { if (this.timer !== null) clearTimeout(this.timer); this.timer = null; }
  start(x: number, y: number) {
    this.end();
    this.previous = { x, y };
    this.timer = setTimeout(() => { this.timer = null; this.active = true; this.select(x); }, 200);
  }
  move(x: number, y: number) {
    this.cancelTimer();
    const vertical = Math.abs(y - this.previous.y) > Math.abs(x - this.previous.x);
    if (this.active || !vertical) { this.active = true; this.select(x); }
    else { this.active = false; this.select(null); }
    this.previous = { x, y };
  }
  end() { this.cancelTimer(); this.active = false; this.select(null); }
  dispose() { this.cancelTimer(); this.active = false; }
}

/** Actual chart has a shared date axis, unlike the original uniformly sampled server series. */
export function closestChartDate(dates: readonly string[], x: number, left = 34, right = 308): number | null {
  if (!dates.length || !Number.isFinite(x)) return null;
  if (dates.length === 1) return 0;
  const times = dates.map(date => Date.parse(date));
  const target = times[0] + Math.max(0, Math.min(1, (x - left) / (right - left))) * (times[times.length - 1] - times[0]);
  let lo = 0, hi = times.length - 1;
  while (lo < hi) { const mid = Math.floor((lo + hi) / 2); if (times[mid] < target) lo = mid + 1; else hi = mid; }
  if (lo === 0) return 0;
  return target - times[lo - 1] < times[lo] - target ? lo - 1 : lo;
}
export function viewBoxTouchX(x: number, width: number, height = 220): number {
  const scale = Math.min(width / 320, height / 170);
  return scale > 0 ? (x - (width - 320 * scale) / 2) / scale : 34;
}
export function selectedNumber(value: number | null, percent: boolean, signed = false): string {
  if (value === null || !Number.isFinite(value)) return '--';
  const decimal = new Big(value).times(percent ? 100 : 1);
  const rounded = decimal.round(2, Big.roundHalfUp);
  const text = rounded.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${signed && rounded.gt(0) ? '+' : ''}${text}${percent ? '%' : ''}`;
}
export function selectedColor(value: number | null): string {
  return value === null ? '#bfbfbf' : value > 0 ? '#e5605c' : value < 0 ? '#2eb88a' : '#262626';
}
