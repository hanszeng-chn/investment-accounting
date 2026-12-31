import React, { useState } from 'react';
import type { AccountRow } from '../types';
import { fmtMoney, PALETTE, toNum } from '../utils';

interface Props {
  accounts: AccountRow[];
  masked: boolean;
}

const EQUITY_ACCOUNTS = new Set(['A股资产', 'A 股资产', '港股', '美股', '英国', '日本']);

export const AllocationDonut: React.FC<Props> = ({ accounts, masked }) => {
  const [hovered, setHovered] = useState<string | null>(null);

  const active = accounts
    .filter((a) => !a.archived && toNum(a.value) > 0)
    .sort((a, b) => toNum(b.value) - toNum(a.value));

  const total = active.reduce((acc, a) => acc + toNum(a.value), 0);
  const equityVal = active
    .filter((a) => EQUITY_ACCOUNTS.has(a.name))
    .reduce((acc, a) => acc + toNum(a.value), 0);
  const equityPct = total > 0 ? (equityVal / total) * 100 : 0;
  const defensePct = total > 0 ? Math.max(0, 100 - equityPct) : 0;

  const size = 180;
  const center = size / 2;
  const radius = 69;
  const circ = 2 * Math.PI * radius;

  let offset = 0;
  const slices = active.map((a, idx) => {
    const val = toNum(a.value);
    const pct = total > 0 ? val / total : 0;
    const len = pct * circ;
    const dashOffset = -offset;
    offset += len;
    return {
      name: a.name,
      val,
      pct,
      pct100: pct * 100,
      len,
      dashOffset,
      isEquity: EQUITY_ACCOUNTS.has(a.name),
      color: PALETTE[idx % PALETTE.length],
    };
  });

  const activeSlice = hovered ? slices.find((s) => s.name === hovered) ?? null : null;
  const centerLabel = activeSlice ? activeSlice.name : '权益占比';
  const centerNum = activeSlice
    ? activeSlice.pct100.toFixed(1)
    : total > 0
      ? equityPct.toFixed(1)
      : '—';
  const centerSub = activeSlice
    ? masked
      ? '••••••'
      : `¥${fmtMoney(activeSlice.val, false)}`
    : total > 0
      ? `防御 ${defensePct.toFixed(1)}%`
      : '暂无持仓';

  return (
    <section className="panel" id="section-allocation">
      <div className="panel-head">
        <div>
          <h2 className="panel-title">资产分布</h2>
          <p className="panel-sub">未归档的正余额资产 · 按市值降序</p>
        </div>
      </div>
      <div className="donut-body">
        <div
          className="donut-wrap"
          onMouseLeave={() => setHovered(null)}
        >
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            role="img"
            aria-label={`权益占比 ${equityPct.toFixed(1)}%`}
          >
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke="#efede4"
              strokeWidth="17"
            />
            {slices.map((s) => {
              const isFocus = hovered === s.name;
              const isDim = hovered !== null && !isFocus;
              const gap = slices.length > 1 ? Math.min(2, s.len * 0.25) : 0;
              return (
                <circle
                  key={s.name}
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={isFocus ? 21 : 17}
                  strokeOpacity={isDim ? 0.34 : 1}
                  strokeDasharray={`${Math.max(0.8, s.len - gap)} ${circ}`}
                  strokeDashoffset={s.dashOffset}
                  transform={`rotate(-90 ${center} ${center})`}
                  className="donut-slice"
                  onMouseEnter={() => setHovered(s.name)}
                />
              );
            })}
          </svg>
          <div className="donut-center">
            <span className="donut-center-label">{centerLabel}</span>
            <strong className="donut-center-val num">
              {centerNum}
              {centerNum !== '—' && <small>%</small>}
            </strong>
            <span className="donut-center-sub num">{centerSub}</span>
          </div>
        </div>

        {total > 0 && (
          <div className="eq-split-box" aria-label="权益与防御占比">
            <div className="eq-split-labels">
              <span className="eq-split-tag">
                <i style={{ background: '#556e5b' }} />
                权益 <strong className="num">{equityPct.toFixed(1)}%</strong>
              </span>
              <span className="eq-split-tag">
                <i style={{ background: '#c49a6c' }} />
                防御 <strong className="num">{defensePct.toFixed(1)}%</strong>
              </span>
            </div>
            <div className="eq-split-bar">
              <div
                className="eq-split-fill-eq"
                style={{ width: `${Math.min(100, Math.max(0, equityPct))}%` }}
              />
            </div>
          </div>
        )}

        <div className="alloc-list" onMouseLeave={() => setHovered(null)}>
          {slices.map((s) => {
            const isFocus = hovered === s.name;
            const isDim = hovered !== null && !isFocus;
            return (
              <div
                className={`alloc-row${isFocus ? ' is-focus' : ''}${isDim ? ' is-dim' : ''}`}
                key={s.name}
                onMouseEnter={() => setHovered(s.name)}
                onClick={() => setHovered((prev) => (prev === s.name ? null : s.name))}
              >
                <div className="alloc-row-top">
                  <span className="alloc-dot" style={{ background: s.color }} />
                  <span className="alloc-name">{s.name}</span>
                  <span className={`alloc-kind-tag${s.isEquity ? ' is-eq' : ''}`}>
                    {s.isEquity ? '权益' : '防御'}
                  </span>
                  <span className="alloc-val num">{fmtMoney(s.val, masked)}</span>
                  <strong className="alloc-pct num">{s.pct100.toFixed(1)}%</strong>
                </div>
                <div className="alloc-bar-track">
                  <div
                    className="alloc-bar-fill"
                    style={{
                      width: `${Math.max(1.2, s.pct100)}%`,
                      background: s.color,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <p className="alloc-footnote">
          权益含 A 股、港股、美股、英国、日本；债券、现金、REITs 与黄金归入防御。
        </p>
      </div>
    </section>
  );
};
