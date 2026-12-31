import React, { useMemo, useState, useRef, useEffect } from 'react';
import { ChevronDown, X } from 'lucide-react';
import type { BenchmarkSeries, CurvePoint, PerformanceScope } from '../types';
import { addDays, fmtMoney, fmtPct, signClass, toNum } from '../utils';

interface Props {
  scopes: PerformanceScope[];
  benchmarks: BenchmarkSeries[];
  masked: boolean;
}

type MetricMode = 'profit' | 'mwr';
type RangeKey = '1m' | '3m' | '6m' | '1y' | 'all';

const RANGE_OPTIONS: { key: RangeKey; label: string; days: number | null }[] = [
  { key: '1m', label: '1月', days: 30 },
  { key: '3m', label: '3月', days: 90 },
  { key: '6m', label: '6月', days: 180 },
  { key: '1y', label: '1年', days: 365 },
  { key: 'all', label: '全部', days: null },
];

function computeBenchmarkSeries(
  bench: BenchmarkSeries,
  dates: string[],
): (number | null)[] {
  if (!dates.length || !bench.points.length) return dates.map(() => null);
  const pts = bench.points;
  // Find base value on or before dates[0]
  let idx = 0;
  let lastVal: number | null = null;
  while (idx < pts.length && pts[idx][0] <= dates[0]) {
    lastVal = pts[idx][1];
    idx++;
  }
  const base = lastVal ?? (pts[0] ? pts[0][1] : null);
  if (!base || base <= 0) return dates.map(() => null);

  const out: (number | null)[] = [];
  let p = 0;
  let cur: number | null = null;
  for (const d of dates) {
    while (p < pts.length && pts[p][0] <= d) {
      cur = pts[p][1];
      p++;
    }
    out.push(cur !== null ? cur / base - 1 : null);
  }
  return out;
}

export const ReturnChart: React.FC<Props> = ({ scopes, benchmarks, masked }) => {
  const defaultScope = scopes.find((s) => s.id.startsWith('portfolio:'))?.id ?? scopes[0]?.id ?? '';
  const [scopeId, setScopeId] = useState(defaultScope);
  const [periodId, setPeriodId] = useState('since');
  const [metric, setMetric] = useState<MetricMode>('mwr');
  const [selectedBenchIds, setSelectedBenchIds] = useState<string[]>(() =>
    benchmarks.some((b) => b.id === 'global_7030') ? ['global_7030'] : [],
  );
  const [benchOpen, setBenchOpen] = useState(false);
  const [rangeKey, setRangeKey] = useState<RangeKey>('all');
  const [windowRange, setWindowRange] = useState<[number, number]>([0, 1]);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const benchRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const brushRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (benchRef.current && !benchRef.current.contains(e.target as Node)) {
        setBenchOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const activeScope = useMemo(
    () => scopes.find((s) => s.id === scopeId) ?? scopes[0],
    [scopes, scopeId],
  );

  const activeRow = useMemo(() => {
    if (!activeScope) return undefined;
    return (
      activeScope.rows.find((r) => r.id === periodId) ??
      activeScope.rows.find((r) => r.id === 'since') ??
      activeScope.rows[0]
    );
  }, [activeScope, periodId]);

  const fullCurve: CurvePoint[] = useMemo(() => activeRow?.curve ?? [], [activeRow]);

  // Reset zoom when scope or period changes
  useEffect(() => {
    setRangeKey('all');
    setWindowRange([0, 1]);
    setHoverIdx(null);
  }, [scopeId, periodId]);

  const applyRangeKey = (key: RangeKey) => {
    setRangeKey(key);
    setHoverIdx(null);
    if (!fullCurve.length || key === 'all') {
      setWindowRange([0, 1]);
      return;
    }
    const opt = RANGE_OPTIONS.find((o) => o.key === key);
    if (!opt?.days) {
      setWindowRange([0, 1]);
      return;
    }
    const endDate = fullCurve[fullCurve.length - 1].date;
    const cutoff = addDays(endDate, -opt.days);
    const startIdx = fullCurve.findIndex((p) => p.date >= cutoff);
    const frac = startIdx <= 0 ? 0 : startIdx / Math.max(1, fullCurve.length - 1);
    setWindowRange([Math.min(0.95, frac), 1]);
  };

  const visibleCurve = useMemo(() => {
    if (fullCurve.length <= 1) return fullCurve;
    const n = fullCurve.length - 1;
    const i0 = Math.max(0, Math.floor(windowRange[0] * n));
    const i1 = Math.min(n, Math.max(i0 + 1, Math.ceil(windowRange[1] * n)));
    return fullCurve.slice(i0, i1 + 1);
  }, [fullCurve, windowRange]);

  const activeBenchmarks = useMemo(
    () => (metric === 'mwr' ? benchmarks.filter((b) => selectedBenchIds.includes(b.id)) : []),
    [benchmarks, selectedBenchIds, metric],
  );

  const benchMap = useMemo(() => {
    const dates = visibleCurve.map((p) => p.date);
    const map: Record<string, (number | null)[]> = {};
    for (const b of activeBenchmarks) {
      map[b.id] = computeBenchmarkSeries(b, dates);
    }
    return map;
  }, [activeBenchmarks, visibleCurve]);

  const primaryValues = useMemo(
    () =>
      visibleCurve.map((p) =>
        metric === 'profit' ? toNum(p.profit) : p.mwr !== null ? p.mwr : null,
      ),
    [visibleCurve, metric],
  );

  // SVG dimensions
  const W = 760;
  const H = 240;
  const PAD = { top: 14, right: 14, bottom: 26, left: 56 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const { minY, maxY, ticksY } = useMemo(() => {
    const vals: number[] = [];
    for (const v of primaryValues) if (v !== null) vals.push(v);
    for (const arr of Object.values(benchMap)) {
      for (const v of arr) if (v !== null) vals.push(v);
    }
    if (!vals.length) return { minY: 0, maxY: 1, ticksY: [0, 0.5, 1] };
    let lo = Math.min(...vals);
    let hi = Math.max(...vals);
    if (lo === hi) {
      lo -= 0.05;
      hi += 0.05;
    } else {
      const pad = (hi - lo) * 0.09;
      lo -= pad;
      hi += pad;
    }
    const ticks: number[] = [];
    for (let i = 0; i <= 4; i++) {
      ticks.push(lo + ((hi - lo) * i) / 4);
    }
    return { minY: lo, maxY: hi, ticksY: ticks };
  }, [primaryValues, benchMap]);

  const xOf = (i: number) =>
    visibleCurve.length <= 1 ? PAD.left + plotW / 2 : PAD.left + (i / (visibleCurve.length - 1)) * plotW;
  const yOf = (v: number) => PAD.top + (1 - (v - minY) / (maxY - minY || 1)) * plotH;

  const mainPath = useMemo(() => {
    let d = '';
    let started = false;
    primaryValues.forEach((v, i) => {
      if (v === null) {
        started = false;
        return;
      }
      const x = xOf(i).toFixed(1);
      const y = yOf(v).toFixed(1);
      d += started ? `L${x},${y}` : `M${x},${y}`;
      started = true;
    });
    return d;
  }, [primaryValues, minY, maxY, visibleCurve.length]);

  const areaPath = useMemo(() => {
    const valid = primaryValues
      .map((v, i) => (v !== null ? [xOf(i), yOf(v)] : null))
      .filter((x): x is [number, number] => x !== null);
    if (valid.length < 2) return '';
    const baseY = yOf(Math.min(maxY, Math.max(minY, 0)));
    return (
      `M${valid[0][0].toFixed(1)},${baseY.toFixed(1)}` +
      valid.map(([x, y]) => `L${x.toFixed(1)},${y.toFixed(1)}`).join('') +
      `L${valid[valid.length - 1][0].toFixed(1)},${baseY.toFixed(1)}Z`
    );
  }, [primaryValues, minY, maxY, visibleCurve.length]);

  const activeIdx = hoverIdx !== null && hoverIdx < visibleCurve.length ? hoverIdx : visibleCurve.length - 1;
  const activePoint = visibleCurve[activeIdx];
  const activeVal = primaryValues[activeIdx];

  const handlePointer = (clientX: number) => {
    if (!svgRef.current || !visibleCurve.length) return;
    const rect = svgRef.current.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * W;
    const frac = Math.max(0, Math.min(1, (relX - PAD.left) / plotW));
    const idx = Math.round(frac * (visibleCurve.length - 1));
    setHoverIdx(idx);
  };

  // Brush drag handler
  const startBrushDrag = (mode: 'left' | 'right' | 'move', e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const track = brushRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const startX = e.clientX;
    const [initL, initR] = windowRange;

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / rect.width;
      const minSpan = 0.04;
      if (mode === 'left') {
        setWindowRange([Math.max(0, Math.min(initR - minSpan, initL + dx)), initR]);
      } else if (mode === 'right') {
        setWindowRange([initL, Math.min(1, Math.max(initL + minSpan, initR + dx))]);
      } else {
        const span = initR - initL;
        const nextL = Math.max(0, Math.min(1 - span, initL + dx));
        setWindowRange([nextL, nextL + span]);
      }
      setRangeKey('all');
      setHoverIdx(null);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const toggleBench = (id: string) => {
    setSelectedBenchIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  // X axis labels (4-5 evenly spaced dates)
  const xTicks = useMemo(() => {
    if (visibleCurve.length < 2) return [];
    const count = 4;
    const out: { idx: number; label: string }[] = [];
    for (let i = 0; i <= count; i++) {
      const idx = Math.round((i / count) * (visibleCurve.length - 1));
      out.push({ idx, label: visibleCurve[idx].date.slice(0, 7).replace('-', '/') });
    }
    return out;
  }, [visibleCurve]);

  const formatYAxis = (v: number) => {
    if (metric === 'mwr') return `${(v * 100).toFixed(1)}%`;
    if (masked) return '••';
    if (Math.abs(v) >= 10000) return `${(v / 10000).toFixed(1)}万`;
    return `${Math.round(v)}`;
  };

  return (
    <section className="panel" id="section-performance">
      <div className="panel-head">
        <div>
          <h2 className="panel-title">投资收益</h2>
          <p className="panel-sub">收益来自积累，而非资金转入</p>
        </div>
        <div className="controls">
          <div className="select-wrap">
            <select
              aria-label="选择资产范围"
              value={scopeId}
              onChange={(e) => setScopeId(e.target.value)}
            >
              {scopes.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.archived ? '（已归档）' : ''}
                </option>
              ))}
            </select>
            <ChevronDown size={14} className="chevron" />
          </div>

          <div className="select-wrap">
            <select
              aria-label="选择统计周期"
              value={periodId}
              onChange={(e) => setPeriodId(e.target.value)}
            >
              {(activeScope?.rows ?? []).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
            <ChevronDown size={14} className="chevron" />
          </div>

          {benchmarks.length > 0 && metric === 'mwr' && (
            <div className="bench-wrap" ref={benchRef}>
              <button
                type="button"
                className={`bench-trigger ${selectedBenchIds.length ? 'has-active' : ''}`}
                onClick={() => setBenchOpen((o) => !o)}
              >
                <span>
                  {selectedBenchIds.length === 1
                    ? benchmarks.find((b) => b.id === selectedBenchIds[0])?.short_name ?? '基准对比'
                    : '基准对比'}
                </span>
                {selectedBenchIds.length > 0 && (
                  <span className="bench-count">{selectedBenchIds.length}</span>
                )}
                <ChevronDown size={13} />
              </button>
              {benchOpen && (
                <div className="bench-menu">
                  {benchmarks.map((b) => {
                    const checked = selectedBenchIds.includes(b.id);
                    return (
                      <button
                        key={b.id}
                        type="button"
                        className="bench-option"
                        onClick={() => toggleBench(b.id)}
                      >
                        <span
                          className="bench-dot"
                          style={{
                            background: checked ? b.color : 'transparent',
                            border: `2px solid ${b.color}`,
                          }}
                        />
                        <span>
                          <strong>{b.name}</strong>
                          <span className="bench-desc">{b.description}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="chart-meta-bar">
        <span className="num">
          {activeRow?.start && activeRow?.end
            ? `${activeRow.start} 至 ${activeRow.end} · ${activeRow.days} 天`
            : activeRow?.reason || '暂无区间数据'}
        </span>
        <div className="seg-toggle">
          <button
            type="button"
            className={metric === 'profit' ? 'is-active' : ''}
            onClick={() => setMetric('profit')}
          >
            收益金额
          </button>
          <button
            type="button"
            className={metric === 'mwr' ? 'is-active' : ''}
            onClick={() => setMetric('mwr')}
          >
            资金加权
          </button>
        </div>
      </div>

      {activePoint ? (
        <>
          <div className="chart-readout">
            <div>
              <div className="readout-date num">
                <span>{activePoint.date}</span>
                {hoverIdx !== null && <span className="tag-soft">已选记录点</span>}
              </div>
              <div className={`readout-big num ${signClass(activeVal)}`}>
                {metric === 'profit'
                  ? `${fmtMoney(activePoint.profit, masked, true)} 元`
                  : fmtPct(activePoint.mwr, true)}
              </div>
            </div>
            <div className="readout-right num">
              <span>{activePoint.actual ? '当日实盘行情估值' : '最近已知估值 · 非交易日'}</span>
              <span>
                {metric === 'mwr'
                  ? `区间收益 ${fmtMoney(activePoint.profit, masked, true)} 元`
                  : `资金加权 ${fmtPct(activePoint.mwr, true)}`}
              </span>
              {activeRow?.annualized != null && hoverIdx === null && (
                <span>折算年化 {fmtPct(activeRow.annualized, true)}</span>
              )}
              {hoverIdx !== null && (
                <button
                  type="button"
                  style={{ color: '#556e5b', fontSize: 12 }}
                  onClick={() => setHoverIdx(null)}
                >
                  清除选点
                </button>
              )}
            </div>
          </div>

          {activeBenchmarks.length > 0 && (
            <div className="bench-chips">
              {activeBenchmarks.map((b) => {
                const bv = benchMap[b.id]?.[activeIdx] ?? null;
                const diff =
                  bv !== null && activePoint.mwr !== null ? activePoint.mwr - bv : null;
                return (
                  <span key={b.id} className="bench-chip num">
                    <span
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        background: b.color,
                        display: 'inline-block',
                      }}
                    />
                    <span>{b.short_name}</span>
                    <strong>{fmtPct(bv, true)}</strong>
                    {diff !== null && (
                      <span className={diff >= 0 ? 'is-pos' : 'is-neg'}>
                        {diff >= 0 ? '跑赢' : '跑输'} {fmtPct(Math.abs(diff), false)}
                      </span>
                    )}
                    <button
                      type="button"
                      aria-label={`移除 ${b.short_name}`}
                      onClick={() => toggleBench(b.id)}
                      style={{ display: 'inline-flex', color: '#8a9184' }}
                    >
                      <X size={12} />
                    </button>
                  </span>
                );
              })}
            </div>
          )}

          <div className="range-bar">
            <div className="range-pills">
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  className={`range-pill ${rangeKey === opt.key && (opt.key !== 'all' || (windowRange[0] === 0 && windowRange[1] === 1)) ? 'is-active' : ''}`}
                  onClick={() => applyRangeKey(opt.key)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {(windowRange[0] > 0.001 || windowRange[1] < 0.999) && (
              <button
                type="button"
                className="pill-btn"
                style={{ padding: '3px 9px', fontSize: 11 }}
                onClick={() => applyRangeKey('all')}
              >
                重置缩放
              </button>
            )}
          </div>

          <div className="svg-chart-box">
            <svg
              ref={svgRef}
              className="svg-chart"
              viewBox={`0 0 ${W} ${H}`}
              preserveAspectRatio="none"
              onPointerDown={(e) => handlePointer(e.clientX)}
              onPointerMove={(e) => {
                if (e.pointerType === 'mouse' || e.buttons > 0) handlePointer(e.clientX);
              }}
              onPointerLeave={() => setHoverIdx(null)}
            >
              <defs>
                <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#556e5b" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#556e5b" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {ticksY.map((tv, i) => {
                const y = yOf(tv);
                return (
                  <g key={i}>
                    <line
                      x1={PAD.left}
                      x2={W - PAD.right}
                      y1={y}
                      y2={y}
                      stroke="#eceae0"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={PAD.left - 8}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="11"
                      fill="#8b9284"
                    >
                      {formatYAxis(tv)}
                    </text>
                  </g>
                );
              })}

              {minY < 0 && maxY > 0 && (
                <line
                  x1={PAD.left}
                  x2={W - PAD.right}
                  y1={yOf(0)}
                  y2={yOf(0)}
                  stroke="#cfd4c7"
                  strokeWidth="1"
                />
              )}

              {areaPath && <path d={areaPath} fill="url(#areaGrad)" />}

              {activeBenchmarks.map((b) => {
                const arr = benchMap[b.id] ?? [];
                let d = '';
                let started = false;
                arr.forEach((v, i) => {
                  if (v === null) {
                    started = false;
                    return;
                  }
                  const x = xOf(i).toFixed(1);
                  const y = yOf(v).toFixed(1);
                  d += started ? `L${x},${y}` : `M${x},${y}`;
                  started = true;
                });
                return d ? (
                  <path
                    key={b.id}
                    d={d}
                    fill="none"
                    stroke={b.color}
                    strokeWidth="1.6"
                    strokeDasharray="4 3"
                    opacity="0.88"
                  />
                ) : null;
              })}

              {mainPath && (
                <path
                  d={mainPath}
                  fill="none"
                  stroke="#556e5b"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}

              {/* Crosshair */}
              {activeVal !== null && (
                <g>
                  <line
                    x1={xOf(activeIdx)}
                    x2={xOf(activeIdx)}
                    y1={PAD.top}
                    y2={H - PAD.bottom}
                    stroke="#7f9482"
                    strokeDasharray="3 3"
                  />
                  <circle
                    cx={xOf(activeIdx)}
                    cy={yOf(activeVal)}
                    r="4.5"
                    fill="#556e5b"
                    stroke="#fffefa"
                    strokeWidth="2"
                  />
                </g>
              )}

              {xTicks.map((t, i) => (
                <text
                  key={i}
                  x={xOf(t.idx)}
                  y={H - 6}
                  textAnchor={i === 0 ? 'start' : i === xTicks.length - 1 ? 'end' : 'middle'}
                  fontSize="11"
                  fill="#8b9284"
                >
                  {t.label}
                </text>
              ))}
            </svg>
          </div>

          {fullCurve.length > 10 && (
            <div className="brush-box">
              <div className="brush-track" ref={brushRef}>
                <div
                  className="brush-mask"
                  style={{ left: 0, width: `${windowRange[0] * 100}%` }}
                />
                <div
                  className="brush-mask"
                  style={{
                    left: `${windowRange[1] * 100}%`,
                    width: `${(1 - windowRange[1]) * 100}%`,
                  }}
                />
                <div
                  className="brush-win"
                  style={{
                    left: `${windowRange[0] * 100}%`,
                    width: `${(windowRange[1] - windowRange[0]) * 100}%`,
                  }}
                  onPointerDown={(e) => startBrushDrag('move', e)}
                >
                  <div
                    className="brush-handle left"
                    onPointerDown={(e) => startBrushDrag('left', e)}
                  >
                    <span />
                  </div>
                  <div
                    className="brush-handle right"
                    onPointerDown={(e) => startBrushDrag('right', e)}
                  >
                    <span />
                  </div>
                </div>
              </div>
              <div className="brush-dates num">
                <span>{visibleCurve[0]?.date}</span>
                <span>共 {visibleCurve.length} 个数据点</span>
                <span>{visibleCurve[visibleCurve.length - 1]?.date}</span>
              </div>
            </div>
          )}
        </>
      ) : (
        <div style={{ padding: '44px 24px', textAlign: 'center', color: 'var(--muted)' }}>
          {activeRow?.reason || '此区间暂无可视化数据'}
        </div>
      )}

      <div className="chart-foot">
        <span>按每日真实持仓与净值推演；悬停或滑动查看任意日期收益。</span>
        {activeRow?.notes?.length ? <span>{activeRow.notes.join(' · ')}</span> : null}
      </div>
    </section>
  );
};
