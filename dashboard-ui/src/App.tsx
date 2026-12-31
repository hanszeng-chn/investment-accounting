import React, { useMemo, useState } from 'react';
import {
  Eye,
  EyeOff,
  TrendingUp,
  PieChart,
  Layers,
  Briefcase,
  List,
  Calendar,
} from 'lucide-react';
import type { DashboardPayload } from './types';
import { fmtMoney, fmtPct, fmtShares, PALETTE, signClass, toNum } from './utils';
import { ReturnChart } from './components/ReturnChart';
import { AllocationDonut } from './components/AllocationDonut';
import { RecordsPanel } from './components/RecordsPanel';

interface Props {
  data: DashboardPayload | null;
}

export default function App({ data }: Props) {
  const [masked, setMasked] = useState(false);

  if (!data) {
    return (
      <div style={{ padding: 48, textAlign: 'center', color: '#7e8478' }}>
        <h2>未检测到账本数据</h2>
        <p>请通过 ledger.py dashboard 生成静态页，或在开发模式下确认本地账本存在。</p>
      </div>
    );
  }

  const cny = data.totals.CNY ?? Object.values(data.totals)[0] ?? {
    value: '0',
    basis: '0',
    profit: '0',
  };
  const totalValue = toNum(cny.value);
  const totalBasis = toNum(cny.basis);
  const totalProfit = toNum(cny.profit);
  const totalSimpleRate = totalBasis > 0 ? totalProfit / totalBasis : null;

  const sinceMwrMap = useMemo(() => {
    const byKey = new Map<string, { mwr: number | null; annualized: number | null }>();
    for (const s of data.performance ?? []) {
      const row = s.rows.find((r) => r.id === 'since');
      if (!row) continue;
      const entry = { mwr: row.mwr, annualized: row.annualized };
      byKey.set(s.id, entry);
      byKey.set(s.name, entry);
    }
    return byKey;
  }, [data.performance]);

  const portfolioSince = sinceMwrMap.get('portfolio:CNY') ?? sinceMwrMap.get('全部资产');
  const totalMwr = portfolioSince?.mwr ?? totalSimpleRate;
  const totalAnnualized = portfolioSince?.annualized ?? null;

  const activeAccounts = useMemo(
    () =>
      data.accounts
        .filter((a) => !a.archived)
        .sort((a, b) => toNum(b.value) - toNum(a.value)),
    [data.accounts],
  );
  const archivedAccounts = useMemo(
    () => data.accounts.filter((a) => a.archived),
    [data.accounts],
  );
  const sortedPositions = useMemo(
    () => [...data.positions].sort((a, b) => toNum(b.value) - toNum(a.value)),
    [data.positions],
  );

  return (
    <>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">长</div>
          <div>
            <div className="brand-title">长钱</div>
            <div className="brand-sub">PERSONAL LEDGER</div>
          </div>
        </div>

        <div className="nav-label">导航</div>
        <a className="nav-item is-active" href="#section-overview">
          <TrendingUp size={15} />
          <span>总览与收益</span>
        </a>
        <a className="nav-item" href="#section-allocation">
          <PieChart size={15} />
          <span>资产分布</span>
        </a>
        <a className="nav-item" href="#section-accounts">
          <Layers size={15} />
          <span>分类账户</span>
          <span className="nav-badge">{activeAccounts.length}</span>
        </a>
        <a className="nav-item" href="#section-positions">
          <Briefcase size={15} />
          <span>持仓明细</span>
          <span className="nav-badge">{sortedPositions.length}</span>
        </a>
        <a className="nav-item" href="#section-records">
          <List size={15} />
          <span>账本流水</span>
          <span className="nav-badge">{data.event_count}</span>
        </a>

        <div className="sidebar-footer num">
          <div>版本 rev.{data.revision}</div>
          <div>截至 {data.as_of}</div>
          <div>Vite · React · 单文件离线</div>
        </div>
      </aside>

      <div className="main-shell">
        <header className="topbar">
          <div className="topbar-status">
            <span className="status-dot" />
            <span>长钱 · 我的投资账本</span>
          </div>
          <div className="num">
            rev.{data.revision} · {data.as_of}
          </div>
        </header>

        <main id="section-overview">
          <div className="page-header">
            <div>
              <div className="eyebrow">PORTFOLIO OVERVIEW</div>
              <h1>资产总览</h1>
              <p>全资产统一记账 · 真实日度持仓自动估值</p>
            </div>
            <div className="header-actions">
              <span className="pill-btn num" style={{ cursor: 'default' }}>
                <Calendar size={13} />
                <span>{data.as_of}</span>
              </span>
              <button
                type="button"
                className="pill-btn"
                onClick={() => setMasked((m) => !m)}
              >
                {masked ? <Eye size={14} /> : <EyeOff size={14} />}
                <span>{masked ? '显示金额' : '隐私模式'}</span>
              </button>
            </div>
          </div>

          <div className="metrics">
            <div className="metric">
              <div className="metric-label">总资产（CNY）</div>
              <div className="metric-value num">
                <span className="metric-currency">¥</span>
                {fmtMoney(totalValue, masked)}
              </div>
              <div className="metric-note">
                覆盖 {activeAccounts.length} 个在持分类 · {sortedPositions.length} 只标的
              </div>
            </div>

            <div className="metric">
              <div className="metric-label">累计总收益</div>
              <div className={`metric-value num ${signClass(totalProfit)}`}>
                {fmtMoney(totalProfit, masked, true)}
              </div>
              <div className="metric-note">含已归档账户历史实现盈利</div>
            </div>

            <div className="metric">
              <div className="metric-label">资金加权收益率</div>
              <div className={`metric-value num ${signClass(totalMwr)}`}>
                {fmtPct(totalMwr, true)}
              </div>
              <div className="metric-note num">
                {totalAnnualized !== null ? `折算年化 ${fmtPct(totalAnnualized, true)} · ` : ''}
                简单收益率 {fmtPct(totalSimpleRate, true)}
              </div>
            </div>
          </div>

          {data.pending && data.pending.length > 0 && (
            <details className="notice-box">
              <summary>
                待核对事项（{data.pending.length} 条 · 不影响当前总资产自动估值）
              </summary>
              <ul>
                {data.pending.map((p, idx) => (
                  <li key={idx}>{p.reason}</li>
                ))}
              </ul>
            </details>
          )}

          <div className="analysis-grid">
            <ReturnChart
              scopes={data.performance ?? []}
              benchmarks={data.benchmarks ?? []}
              masked={masked}
            />
            <AllocationDonut accounts={data.accounts} masked={masked} />
          </div>

          <section className="panel" id="section-accounts">
            <div className="panel-head">
              <div>
                <h2 className="panel-title">分类账户</h2>
                <p className="panel-sub">按资产大类拆分，独立现金账户统一归集闲置资金</p>
              </div>
            </div>
            <div className="table-scroll">
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th>分类</th>
                    <th className="r">当前市值</th>
                    <th className="r">占比</th>
                    <th className="r">净投入</th>
                    <th className="r">累计收益</th>
                    <th className="r">资金加权收益率</th>
                    <th>估值方式</th>
                  </tr>
                </thead>
                <tbody>
                  {activeAccounts.map((a, idx) => {
                    const val = toNum(a.value);
                    const pct = totalValue > 0 ? val / totalValue : 0;
                    const accPerf =
                      (a.account_id ? sinceMwrMap.get(a.account_id) : undefined) ??
                      sinceMwrMap.get(a.name);
                    const accRate = accPerf?.mwr ?? a.profit_rate;
                    return (
                      <tr key={a.name}>
                        <td>
                          <span className="acc-label">
                            <span
                              className="alloc-dot"
                              style={{ background: PALETTE[idx % PALETTE.length] }}
                            />
                            <span>{a.name}</span>
                          </span>
                          {a.issues.length > 0 && (
                            <span className="sub-text" style={{ color: '#a27b4d' }}>
                              {a.issues.join(' · ')}
                            </span>
                          )}
                        </td>
                        <td className="r num">{fmtMoney(a.value, masked)}</td>
                        <td className="r num">{(pct * 100).toFixed(1)}%</td>
                        <td className="r num">{fmtMoney(a.basis, masked)}</td>
                        <td className={`r num ${signClass(a.profit)}`}>
                          {fmtMoney(a.profit, masked, true)}
                        </td>
                        <td className={`r num ${signClass(accRate)}`}>
                          {fmtPct(accRate, true)}
                        </td>
                        <td>
                          <span>{a.mode}</span>
                          <span className="sub-text num">{a.as_of}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {archivedAccounts.length > 0 && (
            <details className="archive-box">
              <summary>
                已归档分类（{archivedAccounts.length} 个 · 历史盈利已计入总收益）
              </summary>
              <div className="table-scroll" style={{ marginTop: 12 }}>
                <table className="ledger-table">
                  <thead>
                    <tr>
                      <th>分类</th>
                      <th className="r">当前市值</th>
                      <th className="r">历史净投入</th>
                      <th className="r">实现盈利</th>
                      <th>归档时间</th>
                    </tr>
                  </thead>
                  <tbody>
                    {archivedAccounts.map((a) => (
                      <tr key={a.name}>
                        <td>{a.name}</td>
                        <td className="r num">{fmtMoney(a.value, masked)}</td>
                        <td className="r num">{fmtMoney(a.basis, masked)}</td>
                        <td className={`r num ${signClass(a.profit)}`}>
                          {fmtMoney(a.profit, masked, true)}
                        </td>
                        <td className="num">{a.archived_at ?? a.as_of}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}

          <section className="panel" id="section-positions">
            <div className="panel-head">
              <div>
                <h2 className="panel-title">当前持仓明细</h2>
                <p className="panel-sub">共 {sortedPositions.length} 只在持标的，按市值降序</p>
              </div>
            </div>
            <div className="table-scroll">
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th>标的</th>
                    <th>分类</th>
                    <th className="r">持有份额</th>
                    <th className="r">最新价/净值</th>
                    <th className="r">最新市值</th>
                    <th className="r">占总资产</th>
                    <th>报价来源</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedPositions.map((p) => {
                    const val = toNum(p.value);
                    const pct = totalValue > 0 ? val / totalValue : 0;
                    return (
                      <tr key={`${p.account}-${p.code}`}>
                        <td>
                          <strong>{p.name}</strong>
                          <span className="sub-text num">{p.code}</span>
                        </td>
                        <td>{p.account}</td>
                        <td className="r num">{fmtShares(p.shares, masked)}</td>
                        <td className="r num">
                          {p.price ?? '—'}
                          <span className="sub-text num">{p.price_date ?? ''}</span>
                        </td>
                        <td className="r num">
                          <strong>{fmtMoney(p.value, masked)}</strong>
                        </td>
                        <td className="r num">{(pct * 100).toFixed(1)}%</td>
                        <td>
                          <span className="sub-text" style={{ marginTop: 0 }}>
                            {p.provider ?? '—'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <RecordsPanel events={data.events} masked={masked} />

          <footer className="num">
            <span>长钱 · 我的投资账本（Vite + React + TypeScript）</span>
            <span>
              revision {data.revision} · 截至 {data.as_of}
            </span>
          </footer>
        </main>
      </div>
    </>
  );
}
