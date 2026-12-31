export interface AccountRow {
  account_id?: string;
  name: string;
  currency: string;
  value: string;
  basis: string;
  profit: string;
  profit_rate: string | null;
  as_of: string;
  mode: string;
  securities: string;
  cash: string | null;
  issues: string[];
  price_dates: string[];
  unvalued_flow: string;
  archived?: boolean;
  archived_at?: string | null;
}

export interface PositionRow {
  account: string;
  currency: string;
  code: string;
  name: string;
  shares: string;
  shares_date: string;
  price: string | null;
  price_date: string | null;
  value: string | null;
  provider: string | null;
}

export interface CurvePoint {
  date: string;
  profit: string;
  mwr: number | null;
  actual: boolean;
}

export interface PerformancePeriodRow {
  id: string;
  label: string;
  start: string | null;
  end: string | null;
  days: number;
  profit: string | null;
  mwr: number | null;
  annualized: number | null;
  twr: number | null;
  twr_annualized: number | null;
  reason: string;
  twr_reason: string;
  notes: string[];
  curve?: CurvePoint[];
}

export interface PerformanceScope {
  id: string;
  name: string;
  currency: string;
  rows: PerformancePeriodRow[];
  archived?: boolean;
  cumulative_profit: string | null;
}

export interface BenchmarkSeries {
  id: string;
  name: string;
  short_name: string;
  color: string;
  description: string;
  points: [string, number][];
}

export interface LedgerEventRow {
  account: string;
  currency: string;
  date: string;
  kind: string;
  instrument: string;
  amount: string | null;
  shares: string | null;
  note: string;
}

export interface DashboardPayload {
  as_of: string;
  revision: number;
  event_count: number;
  pending_count: number;
  disclosure?: string;
  totals: Record<string, { value: string; basis: string; profit: string; profit_rate?: string | null }>;
  accounts: AccountRow[];
  positions: PositionRow[];
  events: LedgerEventRow[];
  pending: { reason: string }[];
  performance?: PerformanceScope[];
  benchmarks?: BenchmarkSeries[];
}
