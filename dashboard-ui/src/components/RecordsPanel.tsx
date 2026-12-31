import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Search } from 'lucide-react';
import type { LedgerEventRow } from '../types';
import { EVENT_KIND_LABELS, fmtMoney, fmtShares, signClass, toNum } from '../utils';

interface Props {
  events: LedgerEventRow[];
  masked: boolean;
}

interface DisplayRow {
  id: string;
  month: string;
  dateLabel: string;
  title: string;
  account: string;
  kindLabel: string;
  note: string;
  amount: number | null;
  amountSigned: boolean;
  shares: number | null;
  children?: LedgerEventRow[];
}

const PAGE_SIZE = 25;
const TECH_KINDS = new Set(['VALUATION', 'CASH_BALANCE', 'POSITION_OPEN']);

function isDcaEvent(e: LedgerEventRow): boolean {
  return (e.note || '').includes('定投');
}

function dcaTargetName(e: LedgerEventRow): string {
  if (e.instrument) return e.instrument;
  const m = (e.note || '').match(/定投转入[：:]\s*([^\s]+)\s*/);
  return m ? m[1] : e.account;
}

export const RecordsPanel: React.FC<Props> = ({ events, masked }) => {
  const [query, setQuery] = useState('');
  const [accFilter, setAccFilter] = useState('ALL');
  const [kindFilter, setKindFilter] = useState('ALL');
  const [aggregateDca, setAggregateDca] = useState(true);
  const [showTech, setShowTech] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [page, setPage] = useState(0);

  const accounts = useMemo(
    () => Array.from(new Set(events.map((e) => e.account))),
    [events],
  );
  const kinds = useMemo(
    () => Array.from(new Set(events.map((e) => e.kind))),
    [events],
  );

  const displayRows = useMemo<DisplayRow[]>(() => {
    const q = query.trim().toLowerCase();
    const base = [...events].reverse().filter((e) => {
      if (!showTech && kindFilter === 'ALL' && TECH_KINDS.has(e.kind)) return false;
      if (accFilter !== 'ALL' && e.account !== accFilter) return false;
      if (kindFilter !== 'ALL' && e.kind !== kindFilter) return false;
      if (q) {
        const hay = `${e.date} ${e.account} ${e.instrument} ${e.note} ${EVENT_KIND_LABELS[e.kind] ?? e.kind}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!aggregateDca) {
      return base.map((e, i) => ({
        id: `raw-${e.date}-${e.account}-${e.kind}-${i}`,
        month: e.date.slice(0, 7),
        dateLabel: e.date.slice(5),
        title: e.instrument || e.account,
        account: e.account,
        kindLabel: EVENT_KIND_LABELS[e.kind] ?? e.kind,
        note: e.note,
        amount: e.amount !== null && e.amount !== undefined ? toNum(e.amount) : null,
        amountSigned: e.kind === 'CASH_FLOW',
        shares: e.shares !== null && e.shares !== undefined ? toNum(e.shares) : null,
      }));
    }

    // Aggregate DCA events by (month, account, targetName) while preserving chronological order
    const out: DisplayRow[] = [];
    const dcaBuckets = new Map<string, { row: DisplayRow; buys: LedgerEventRow[]; all: LedgerEventRow[] }>();

    for (let i = 0; i < base.length; i++) {
      const e = base[i];
      if (isDcaEvent(e) && (e.kind === 'BUY' || e.kind === 'CASH_FLOW')) {
        const month = e.date.slice(0, 7);
        const target = dcaTargetName(e);
        const key = `${month}|${e.account}|${target}`;
        let bucket = dcaBuckets.get(key);
        if (!bucket) {
          const row: DisplayRow = {
            id: `dca-${key}`,
            month,
            dateLabel: e.date.slice(5),
            title: target,
            account: e.account,
            kindLabel: '月度定投聚合',
            note: '',
            amount: 0,
            amountSigned: false,
            shares: 0,
            children: [],
          };
          bucket = { row, buys: [], all: [] };
          dcaBuckets.set(key, bucket);
          out.push(row);
        }
        bucket.all.push(e);
        if (e.kind === 'BUY') {
          bucket.buys.push(e);
          bucket.row.amount = (bucket.row.amount ?? 0) + toNum(e.amount);
          bucket.row.shares = (bucket.row.shares ?? 0) + toNum(e.shares);
        }
      } else {
        out.push({
          id: `ev-${e.date}-${e.account}-${e.kind}-${i}`,
          month: e.date.slice(0, 7),
          dateLabel: e.date.slice(5),
          title: e.instrument || e.account,
          account: e.account,
          kindLabel: EVENT_KIND_LABELS[e.kind] ?? e.kind,
          note: e.note,
          amount: e.amount !== null && e.amount !== undefined ? toNum(e.amount) : null,
          amountSigned: e.kind === 'CASH_FLOW',
          shares: e.shares !== null && e.shares !== undefined ? toNum(e.shares) : null,
        });
      }
    }

    for (const { row, buys, all } of dcaBuckets.values()) {
      const count = buys.length || all.length;
      const dates = all.map((x) => x.date.slice(5)).sort();
      const span = dates.length > 1 ? `${dates[0]} ~ ${dates[dates.length - 1]}` : dates[0] ?? '';
      if (buys.length === 0) {
        // Fallback when only CASH_FLOW matched (e.g. kindFilter === 'CASH_FLOW')
        row.amount = all.reduce((s, x) => s + toNum(x.amount), 0);
        row.shares = null;
        row.amountSigned = true;
      }
      row.dateLabel = dates[dates.length - 1] ?? row.dateLabel;
      row.note = `本月 ${count} 笔定投（${span}）· 点击展开逐笔明细`;
      row.children = all;
    }

    return out;
  }, [events, query, accFilter, kindFilter, aggregateDca, showTech]);

  const totalPages = Math.max(1, Math.ceil(displayRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageItems = displayRows.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const grouped = useMemo(() => {
    const map = new Map<string, DisplayRow[]>();
    for (const item of pageItems) {
      const list = map.get(item.month) ?? [];
      list.push(item);
      map.set(item.month, list);
    }
    return Array.from(map.entries());
  }, [pageItems]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <section className="panel" id="section-records">
      <div className="panel-head">
        <div>
          <h2 className="panel-title">账本流水</h2>
          <p className="panel-sub">
            当前展示 {displayRows.length} 条（原始有效记录 {events.length} 条 · 按月分组）
          </p>
        </div>
        <div className="controls">
          <div className="search-box">
            <Search size={14} />
            <input
              type="search"
              placeholder="搜标的、备注、日期…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
            />
          </div>
          <div className="select-wrap">
            <select
              aria-label="按分类筛选"
              value={accFilter}
              onChange={(e) => {
                setAccFilter(e.target.value);
                setPage(0);
              }}
            >
              <option value="ALL">全部分类</option>
              {accounts.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
            <ChevronDown size={14} className="chevron" />
          </div>
          <div className="select-wrap">
            <select
              aria-label="按类型筛选"
              value={kindFilter}
              onChange={(e) => {
                setKindFilter(e.target.value);
                setPage(0);
              }}
            >
              <option value="ALL">全部类型</option>
              {kinds.map((k) => (
                <option key={k} value={k}>{EVENT_KIND_LABELS[k] ?? k}</option>
              ))}
            </select>
            <ChevronDown size={14} className="chevron" />
          </div>
          <button
            type="button"
            className="pill-btn"
            style={{
              height: 34,
              background: aggregateDca ? '#e6eee4' : undefined,
              borderColor: aggregateDca ? '#c8d6c4' : undefined,
              color: aggregateDca ? '#445f48' : undefined,
            }}
            onClick={() => {
              setAggregateDca((v) => !v);
              setPage(0);
            }}
          >
            {aggregateDca ? '已聚合定投' : '聚合定投'}
          </button>
          <button
            type="button"
            className="pill-btn"
            style={{
              height: 34,
              background: showTech ? '#e6eee4' : undefined,
              borderColor: showTech ? '#c8d6c4' : undefined,
              color: showTech ? '#445f48' : undefined,
            }}
            onClick={() => {
              setShowTech((v) => !v);
              setPage(0);
            }}
          >
            {showTech ? '已含校准记录' : '含校准记录'}
          </button>
        </div>
      </div>

      <div className="rec-list">
        {grouped.length === 0 ? (
          <div style={{ padding: '32px 0', textAlign: 'center', color: 'var(--muted)' }}>
            没有匹配的流水记录
          </div>
        ) : (
          grouped.map(([month, rows]) => (
            <div key={month}>
              <div className="rec-month-head">
                <span className="num">{month}</span>
                <span>{rows.length} 条</span>
              </div>
              {rows.map((r) => {
                const expandable = Boolean(r.children && r.children.length > 0);
                const expanded = Boolean(expandedIds[r.id]);
                return (
                  <div key={r.id} style={{ borderBottom: '1px solid #f2f0e8' }}>
                    <div
                      className="rec-item"
                      style={{
                        borderBottom: 0,
                        cursor: expandable ? 'pointer' : 'default',
                      }}
                      onClick={expandable ? () => toggleExpand(r.id) : undefined}
                    >
                      <div className="rec-left">
                        <span className="rec-date num">{r.dateLabel}</span>
                        <div className="rec-main">
                          <div className="rec-title">
                            {expandable && (
                              <span style={{ display: 'inline-flex', color: '#6b7d6c' }}>
                                {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                              </span>
                            )}
                            <span>{r.title}</span>
                            <span className="rec-tag">{r.account}</span>
                            <span
                              className="rec-tag"
                              style={
                                expandable
                                  ? { background: '#e5eee3', color: '#45614a', fontWeight: 500 }
                                  : undefined
                              }
                            >
                              {r.kindLabel}
                            </span>
                          </div>
                          {r.note && <div className="rec-note">{r.note}</div>}
                        </div>
                      </div>
                      <div className="rec-right num">
                        {r.amount !== null && (
                          <div className={r.amountSigned ? signClass(r.amount) : ''}>
                            {fmtMoney(r.amount, masked, r.amountSigned)} 元
                          </div>
                        )}
                        {r.shares !== null && r.shares > 0 && (
                          <div className="sub-text">{fmtShares(r.shares, masked)} 份</div>
                        )}
                      </div>
                    </div>

                    {expandable && expanded && r.children && (
                      <div
                        style={{
                          margin: '0 0 10px 54px',
                          padding: '8px 12px',
                          borderRadius: 10,
                          background: '#f7f6f0',
                          border: '1px solid #eae7dc',
                        }}
                      >
                        {r.children.map((c, idx) => (
                          <div
                            key={`${c.date}-${c.kind}-${idx}`}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              gap: 10,
                              padding: '5px 0',
                              fontSize: 12,
                              borderBottom:
                                idx < r.children!.length - 1 ? '1px solid #ece9df' : 'none',
                            }}
                          >
                            <div style={{ minWidth: 0 }}>
                              <span className="num" style={{ color: 'var(--muted)', marginRight: 8 }}>
                                {c.date}
                              </span>
                              <span className="rec-tag" style={{ marginRight: 6 }}>
                                {EVENT_KIND_LABELS[c.kind] ?? c.kind}
                              </span>
                              <span style={{ color: '#5c6459' }}>{c.note}</span>
                            </div>
                            <div className="num" style={{ flexShrink: 0, textAlign: 'right' }}>
                              {c.amount !== null && c.amount !== undefined
                                ? `${fmtMoney(c.amount, masked, c.kind === 'CASH_FLOW')} 元`
                                : ''}
                              {c.shares !== null && c.shares !== undefined
                                ? ` · ${fmtShares(c.shares, masked)} 份`
                                : ''}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))
        )}
      </div>

      {totalPages > 1 && (
        <div className="pager">
          <span className="num">
            第 {safePage + 1} / {totalPages} 页
          </span>
          <div className="pager-btns">
            <button
              type="button"
              disabled={safePage === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              上一页
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            >
              下一页
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
