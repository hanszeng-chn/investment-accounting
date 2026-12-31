#!/usr/bin/env python3
"""Fetch and compute CNY total-return benchmark series for the investment dashboard.

Python standard library only (Pyodide-compatible).
"""
import argparse
import datetime as dt
import json
from pathlib import Path
import re
import time
from urllib.parse import urlencode
from urllib.request import Request, urlopen

BENCHMARK_SOURCES = {
    '110020': {'kind': 'TTJJ', 'code': '110020', 'name': '易方达沪深300ETF联接A'},
    '050025': {'kind': 'TTJJ', 'code': '050025', 'name': '博时标普500ETF联接A'},
    '005561': {'kind': 'TTJJ', 'code': '005561', 'name': '创金合信中证红利低波动指数A'},
    '110026': {'kind': 'TTJJ', 'code': '110026', 'name': '易方达创业板ETF联接A'},
    '539003': {'kind': 'TTJJ', 'code': '539003', 'name': '建信富时100指数(QDII)A'},
    '161119': {'kind': 'TTJJ', 'code': '161119', 'name': '易方达中债新综合债券指数(LOF)A'},
    'sh513800': {'kind': 'QQ', 'symbol': 'sh513800', 'name': '南方顶峰TOPIX ETF'},
}

BENCHMARK_DEFS = [
    {
        'id': 'cn_hs300',
        'name': '纯A股（沪深300）',
        'short_name': '纯A股',
        'color': '#c27d52',
        'description': '110020 易方达沪深300ETF联接A（含息）',
        'weights': {'110020': 1.0},
    },
    {
        'id': 'us_sp500',
        'name': '纯美股（标普500）',
        'short_name': '纯美股',
        'color': '#5c7fa3',
        'description': '050025 博时标普500ETF联接A（人民币口径）',
        'weights': {'050025': 1.0},
    },
    {
        'id': 'global_7030',
        'name': '70/30 全球标准',
        'short_name': '70/30标准',
        'color': '#9a6b9e',
        'description': '40美股+12红利+3创业板+10日本+5英国+30中债（半年再平衡）',
        'weights': {
            '050025': 0.40,
            '005561': 0.12,
            '110026': 0.03,
            'sh513800': 0.10,
            '539003': 0.05,
            '161119': 0.30,
        },
        'rebalance': 'semiannual',
    },
    {
        'id': 'cn_dividend',
        'name': 'A股红利低波',
        'short_name': '红利低波',
        'color': '#b89242',
        'description': '005561 创金合信中证红利低波动指数A（含息）',
        'weights': {'005561': 1.0},
    },
    {
        'id': 'cn_bond',
        'name': '纯债（中债综合）',
        'short_name': '纯债',
        'color': '#7d8a8e',
        'description': '161119 易方达中债新综合债券指数(LOF)A（含息）',
        'weights': {'161119': 1.0},
    },
]


def download(url):
    last = None
    for attempt in range(2):
        try:
            req = Request(
                url,
                headers={
                    'User-Agent': 'Mozilla/5.0',
                    'Referer': 'https://fund.eastmoney.com/' if 'eastmoney' in url else 'https://gu.qq.com/',
                },
            )
            with urlopen(req, timeout=15) as r:
                raw = r.read(8_000_001)
            if len(raw) > 8_000_000:
                raise ValueError('Response too large')
            return raw
        except (OSError, ValueError) as e:
            last = e
            if attempt == 0:
                time.sleep(0.25)
    raise ValueError(str(last))


def source_url(src, start_date, as_of):
    if src['kind'] == 'TTJJ':
        return f"https://fund.eastmoney.com/pingzhongdata/{src['code']}.js"
    if src['kind'] == 'QQ':
        # Request slightly before start_date so first date has a valid anchor.
        s = (dt.date.fromisoformat(start_date) - dt.timedelta(days=15)).isoformat()
        days = max(60, (dt.date.fromisoformat(as_of) - dt.date.fromisoformat(s)).days + 30)
        count = min(2000, max(120, days))
        return 'https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?' + urlencode(
            {'param': f"{src['symbol']},day,{s},{as_of},{count},qfq"}
        )
    raise ValueError(f"Unsupported benchmark source kind: {src['kind']}")


def _parse_dividend(unit_money):
    if not unit_money or not isinstance(unit_money, str):
        return 0.0
    m = re.search(r'(\d+(?:\.\d+)?)', unit_money)
    return float(m.group(1)) if m else 0.0


def parse_series(src, raw, start_date, as_of):
    """Return sorted list of (date, total_return_nav) pairs."""
    pad_start = (dt.date.fromisoformat(start_date) - dt.timedelta(days=15)).isoformat()
    if src['kind'] == 'TTJJ':
        text = raw.decode('utf-8-sig')
        m = re.search(r'\bData_netWorthTrend\s*=\s*(\[[\s\S]*?\])\s*;', text)
        if not m:
            raise ValueError(f"Missing Data_netWorthTrend for {src['code']}")
        trend = json.loads(m.group(1))
        rows = []
        for p in trend:
            day = dt.datetime.fromtimestamp(
                p['x'] / 1000, dt.timezone(dt.timedelta(hours=8))
            ).date().isoformat()
            nav = float(p['y'])
            if nav > 0 and pad_start <= day <= as_of:
                rows.append((day, nav, _parse_dividend(p.get('unitMoney'))))
        rows.sort(key=lambda x: x[0])
        if not rows:
            raise ValueError(f"No NAV points in range for {src['code']}")
        # Reconstruct total-return NAV via dividend reinvestment: TR_t = TR_{t-1} * (NAV_t + DIV_t) / NAV_{t-1}
        out = []
        tr = 1.0
        prev_nav = rows[0][1]
        out.append((rows[0][0], tr))
        for day, nav, div in rows[1:]:
            if prev_nav > 0:
                tr = tr * (nav + div) / prev_nav
            prev_nav = nav
            out.append((day, tr))
        return out
    if src['kind'] == 'QQ':
        obj = json.loads(raw.decode('utf-8'))
        if obj.get('code') != 0:
            raise ValueError(f"QQ rejected request for {src['symbol']}")
        payload = obj['data'][src['symbol']]
        kline = payload.get('qfqday') or payload.get('day') or []
        rows = []
        for item in kline:
            day = item[0]
            close = float(item[2])
            if close > 0 and pad_start <= day <= as_of:
                rows.append((day, close))
        rows.sort(key=lambda x: x[0])
        if not rows:
            raise ValueError(f"No kline points in range for {src['symbol']}")
        base = rows[0][1]
        return [(day, round(close / base, 8)) for day, close in rows]
    raise ValueError(f"Unsupported benchmark source kind: {src['kind']}")


def _build_composite(weights, series_map, rebalance=None):
    """Build weighted total-return index with optional semiannual (Jun/Dec) rebalancing."""
    maps = {k: dict(series_map[k]) for k in weights}
    all_dates = sorted({d for m in maps.values() for d in m})
    if not all_dates:
        return []
    # Find first date where every constituent has at least one quote on or before it.
    latest = {}
    start_idx = None
    for idx, day in enumerate(all_dates):
        for k, m in maps.items():
            if day in m:
                latest[k] = m[day]
        if len(latest) == len(weights):
            start_idx = idx
            break
    if start_idx is None:
        return []

    # Initialize holdings so portfolio value = 1.0 at start_idx.
    units = {k: weights[k] / latest[k] for k in weights}
    out = [(all_dates[start_idx], 1.0)]
    prev_half = (all_dates[start_idx][:4], 0 if int(all_dates[start_idx][5:7]) <= 6 else 1)

    for day in all_dates[start_idx + 1 :]:
        for k, m in maps.items():
            if day in m:
                latest[k] = m[day]
        total = sum(units[k] * latest[k] for k in weights)
        out.append((day, round(total, 6)))
        if rebalance == 'semiannual':
            cur_half = (day[:4], 0 if int(day[5:7]) <= 6 else 1)
            if cur_half != prev_half:
                units = {k: total * weights[k] / latest[k] for k in weights}
                prev_half = cur_half
    return out


def compute_all(series_map):
    """Compute all benchmark definitions whose constituents are available."""
    items = []
    for spec in BENCHMARK_DEFS:
        weights = spec['weights']
        if not all(k in series_map and series_map[k] for k in weights):
            continue
        if len(weights) == 1:
            key = next(iter(weights))
            raw_pts = series_map[key]
            base = raw_pts[0][1]
            pts = [[d, round(v / base, 6)] for d, v in raw_pts]
        else:
            comp = _build_composite(weights, series_map, spec.get('rebalance'))
            pts = [[d, round(v, 6)] for d, v in comp]
        if not pts:
            continue
        items.append({
            'id': spec['id'],
            'name': spec['name'],
            'short_name': spec['short_name'],
            'color': spec['color'],
            'description': spec['description'],
            'points': pts,
        })
    return items


def update(root, as_of, start_date='2025-04-01'):
    """Fetch benchmark constituents and save cached benchmarks.json under root."""
    import ledger

    root = Path(root)
    cache_path = root / 'benchmarks.json'
    prior = {}
    if cache_path.exists():
        try:
            prior_doc = json.loads(cache_path.read_text())
            prior = {b['id']: b for b in prior_doc.get('items', [])}
        except (OSError, json.JSONDecodeError):
            prior = {}

    series_map = {}
    errors = []
    for key, src in BENCHMARK_SOURCES.items():
        try:
            url = source_url(src, start_date, as_of)
            raw = download(url)
            series_map[key] = parse_series(src, raw, start_date, as_of)
        except (ValueError, KeyError, TypeError, OSError, json.JSONDecodeError) as e:
            errors.append({'key': key, 'name': src['name'], 'error': str(e)})

    computed = {b['id']: b for b in compute_all(series_map)}
    merged = []
    for spec in BENCHMARK_DEFS:
        bid = spec['id']
        if bid in computed:
            merged.append(computed[bid])
        elif bid in prior:
            merged.append(prior[bid])

    doc = {
        'as_of': as_of,
        'updated_at': ledger.now(),
        'items': merged,
        'errors': errors,
    }
    ledger.atomic_json(cache_path, doc)
    return doc


def load_for_dashboard(root, start_date=None, as_of=None):
    """Load cached benchmarks trimmed to [start_date - 15d, as_of] for dashboard payload."""
    cache_path = Path(root) / 'benchmarks.json'
    if not cache_path.exists():
        return []
    try:
        doc = json.loads(cache_path.read_text())
    except (OSError, json.JSONDecodeError):
        return []
    pad_start = None
    if start_date:
        pad_start = (dt.date.fromisoformat(start_date) - dt.timedelta(days=15)).isoformat()
    out = []
    for item in doc.get('items', []):
        pts = item.get('points', [])
        if pad_start:
            pts = [p for p in pts if p[0] >= pad_start]
        if as_of:
            pts = [p for p in pts if p[0] <= as_of]
        if len(pts) < 2:
            continue
        out.append({
            'id': item['id'],
            'name': item['name'],
            'short_name': item.get('short_name', item['name']),
            'color': item.get('color', '#7d8a8e'),
            'description': item.get('description', ''),
            'points': pts,
        })
    return out


if __name__ == '__main__':
    import ledger

    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--root', required=True)
    p.add_argument('--as-of', default=ledger.today())
    p.add_argument('--start-date', default='2025-04-01')
    a = p.parse_args()
    doc = update(a.root, a.as_of, a.start_date)
    summary = {
        'as_of': doc['as_of'],
        'count': len(doc['items']),
        'benchmarks': [
            {'id': b['id'], 'name': b['name'], 'points': len(b['points']), 'range': [b['points'][0][0], b['points'][-1][0]]}
            for b in doc['items']
        ],
        'errors': doc['errors'],
    }
    print(json.dumps(summary, ensure_ascii=False, indent=2))
