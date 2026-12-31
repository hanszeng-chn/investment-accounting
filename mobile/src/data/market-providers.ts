import { z } from 'zod';
import Big from 'big.js';
import { actionSchema, instrumentSchema, quoteSchema, type CorporateAction, type Instrument, type Quote } from '../domain/holdings';

export async function download(url: string): Promise<string> {
  let last: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 18000);
    try {
      const response = await fetch(url, { signal: controller.signal, headers: { Accept: '*/*', 'User-Agent': 'Mozilla/5.0', Referer: url.includes('gtimg') ? 'https://gu.qq.com/' : url.includes('push2his') ? 'https://quote.eastmoney.com/' : 'https://fund.eastmoney.com/' } });
      if (!response.ok) throw new Error(`数据源返回 HTTP ${response.status}`);
      const text = await response.text();
      if (text.length > 8_000_000) throw new Error('数据响应过大');
      return text;
    } catch (e) { last = e; } finally { clearTimeout(timer); }
  }
  throw new Error(last instanceof Error ? last.message : '数据源暂不可用');
}
function assignment(text: string, name: string): unknown {
  const pattern = new RegExp(`(?:var\\s+)?${name}\\s*=\\s*(\\[[\\s\\S]*?\\]|"[^"\\r\\n]*")\\s*;`);
  const value = text.match(pattern)?.[1];
  if (!value) throw new Error(`数据源缺少 ${name}`);
  return JSON.parse(value);
}
const listedResponse = z.object({ data: z.object({ code: z.string(), name: z.string(), klines: z.array(z.string()) }) });
async function fetchEastmoney(code: string, from: string, to: string): Promise<{ instrument: Instrument; quotes: Quote[] }> {
  if (!/^\d{6}$/.test(code)) throw new Error('请输入六位证券代码');
  const market = /^[569]/.test(code) ? '1' : '0';
  const url = `https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=${market}.${code}&klt=101&fqt=0&beg=${from.replaceAll('-', '')}&end=${to.replaceAll('-', '')}&fields1=f1,f2,f3,f4,f5,f6&fields2=f51,f52,f53,f54,f55,f56`;
  const data = listedResponse.parse(JSON.parse(await download(url))).data;
  if (data.code !== code) throw new Error('行情代码不匹配');
  const instrument = instrumentSchema.parse({ id: `LISTED:${market}:${code}`, code, name: data.name, kind: 'LISTED', category: /^(15|16|50|51|52|56|58)/.test(code) ? 'FUND' : 'STOCK' });
  const fetchedAt = new Date().toISOString();
  const quotes = data.klines.map(row => { const cells = row.split(','); return quoteSchema.parse({ instrumentId: instrument.id, date: cells[0], value: cells[2], source: '东方财富·未复权收盘价', fetchedAt }); });
  if (!quotes.length) throw new Error('该区间没有行情，请检查上市日期或数据源');
  return { instrument, quotes };
}
export async function fetchListed(code: string, from: string, to: string): Promise<{ instrument: Instrument; quotes: Quote[] }> {
  if (!/^\d{6}$/.test(code)) throw new Error('请输入六位证券代码');
  const market = /^[569]/.test(code) ? '1' : '0', symbol = `${market === '1' ? 'sh' : 'sz'}${code}`;
  const quotes: Quote[] = []; let name = '';
  try {
    for (let year = Number(from.slice(0, 4)); year <= Number(to.slice(0, 4)); year++) {
      const start = from > `${year}-01-01` ? from : `${year}-01-01`, end = to < `${year}-12-31` ? to : `${year}-12-31`;
      const raw = JSON.parse(await download(`https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param=${symbol},day,${start},${end},320,`));
      const payload = z.object({ code: z.literal(0), data: z.record(z.string(), z.unknown()) }).parse(raw).data[symbol];
      const data = z.object({ day: z.array(z.array(z.string())).optional(), qt: z.record(z.string(), z.array(z.string())).optional() }).parse(payload);
      const qt = data.qt?.[symbol]; if (qt && qt[2] !== code) throw new Error('报价证券身份不匹配');
      name = qt?.[1] ?? name;
      for (const row of data.day ?? []) if (row[0] >= start && row[0] <= end) quotes.push(quoteSchema.parse({ instrumentId: `LISTED:${market}:${code}`, date: row[0], value: row[2], source: '腾讯证券·未复权收盘价', fetchedAt: new Date().toISOString() }));
    }
    if (!quotes.length || !name) throw new Error('腾讯来源无有效历史行情');
    return { instrument: instrumentSchema.parse({ id: `LISTED:${market}:${code}`, code, name, kind: 'LISTED', category: /^(15|16|50|51|52|56|58)/.test(code) ? 'FUND' : 'STOCK' }), quotes };
  } catch {
    return fetchEastmoney(code, from, to);
  }
}
export async function fetchFund(code: string, from: string, to: string): Promise<{ instrument: Instrument; quotes: Quote[] }> {
  if (!/^\d{6}$/.test(code)) throw new Error('请输入六位基金代码');
  const text = await download(`https://fund.eastmoney.com/pingzhongdata/${code}.js`);
  const actualCode = assignment(text, 'fS_code');
  if (actualCode !== code) throw new Error('基金代码不匹配');
  const name = z.string().parse(assignment(text, 'fS_name'));
  if (/货币|理财债/.test(name)) throw new Error('首版不支持货币基金收益结转');
  const instrument = instrumentSchema.parse({ id: `FUND:${code}`, code, name, kind: 'FUND', category: 'FUND' });
  const rows = z.array(z.object({ x: z.number(), y: z.number().positive() })).parse(assignment(text, 'Data_netWorthTrend'));
  const fetchedAt = new Date().toISOString();
  const quotes = rows.map(r => quoteSchema.parse({ instrumentId: instrument.id, date: new Date(r.x + 8 * 3600000).toISOString().slice(0, 10), value: String(r.y), source: '天天基金·单位净值', fetchedAt })).filter(q => q.date >= from && q.date <= to);
  if (!quotes.length) throw new Error('该区间暂无披露净值');
  return { instrument, quotes };
}
function cells(row: string): string[] { return [...row.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(m => m[1].replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').trim()); }
export function parseActions(html: string, instrumentId: string): CorporateAction[] {
  const actions: CorporateAction[] = [];
  const tables = [...html.matchAll(/<table\b[^>]*>[\s\S]*?<\/table>/gi)].map(m => m[0]);
  const divTable = tables.find(t => t.includes('权益登记日') && t.includes('分红发放日'));
  const splitTable = tables.find(t => t.includes('拆分折算日') && t.includes('拆分折算比例'));
  if (!divTable || !splitTable) throw new Error('权益页面结构变化，请稍后重试');
  for (const row of divTable.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)) {
    const c = cells(row[0]); if (c.length < 5 || !/^\d{4}-\d{2}-\d{2}$/.test(c[1])) continue;
    const amount = c[3].match(/每10份派现金\s*([\d.]+)元/);
    if (!amount) throw new Error('分红金额格式暂不支持');
    actions.push(actionSchema.parse({ id: `${instrumentId}:DIV:${c[1]}:${c[2]}`, instrumentId, kind: 'DIVIDEND', registrationDate: c[1], exDate: c[2], payDate: c[4], perShare: new Big(amount[1]).div(10).toFixed(), source: '天天基金·分红送配表' }));
  }
  for (const row of splitTable.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)) {
    const c = cells(row[0]); if (c.length < 4 || !/^\d{4}-\d{2}-\d{2}$/.test(c[1])) continue;
    const ratio = c[3].match(/([\d.]+)\s*:\s*([\d.]+)/);
    if (!ratio) throw new Error('份额折算比例暂不支持');
    actions.push(actionSchema.parse({ id: `${instrumentId}:SPLIT:${c[1]}`, instrumentId, kind: 'SPLIT', registrationDate: c[1], exDate: c[1], ratio: String(Number(ratio[2]) / Number(ratio[1])), source: '天天基金·份额折算表（需确认折算后份额）' }));
  }
  return actions;
}
export async function fetchActions(instrument: Instrument): Promise<CorporateAction[]> {
  if (instrument.category !== 'FUND') {
    const url = `https://datacenter-web.eastmoney.com/api/data/v1/get?reportName=RPT_SHAREBONUS_DET&columns=ALL&pageSize=500&pageNumber=1&sortColumns=REPORT_DATE&sortTypes=-1&source=WEB&client=WEB&filter=${encodeURIComponent(`(SECURITY_CODE="${instrument.code}")`)}`;
    const raw = z.object({ result: z.object({ pages: z.number(), data: z.array(z.object({ SECURITY_CODE: z.string(), EQUITY_RECORD_DATE: z.string().nullable(), EX_DIVIDEND_DATE: z.string().nullable(), PRETAX_BONUS_RMB: z.number().nullable(), BONUS_IT_RATIO: z.number().nullable(), ASSIGN_PROGRESS: z.string() })) }) }).parse(JSON.parse(await download(url)));
    if (raw.result.pages > 1) throw new Error('股票权益超过支持页数，请导入完整公告事件');
    return raw.result.data.flatMap(row => {
      if (row.SECURITY_CODE !== instrument.code) throw new Error('股票权益代码不匹配');
      if (!row.EQUITY_RECORD_DATE || !row.EX_DIVIDEND_DATE || row.ASSIGN_PROGRESS !== '实施分配') return [];
      const base = { instrumentId: instrument.id, registrationDate: row.EQUITY_RECORD_DATE.slice(0, 10), exDate: row.EX_DIVIDEND_DATE.slice(0, 10), source: '东方财富·股票分配实施表（税前，需确认净额和到账日期）' };
      const actions: CorporateAction[] = [];
      if (row.PRETAX_BONUS_RMB && row.PRETAX_BONUS_RMB > 0) actions.push(actionSchema.parse({ ...base, id: `${instrument.id}:DIV:${base.registrationDate}:${base.exDate}`, kind: 'DIVIDEND', perShare: new Big(row.PRETAX_BONUS_RMB).div(10).toFixed() }));
      if (row.BONUS_IT_RATIO && row.BONUS_IT_RATIO > 0) actions.push(actionSchema.parse({ ...base, id: `${instrument.id}:SPLIT:${base.exDate}`, kind: 'SPLIT', ratio: new Big(row.BONUS_IT_RATIO).div(10).plus(1).toFixed() }));
      return actions;
    });
  }
  return parseActions(await download(`https://fundf10.eastmoney.com/fhsp_${instrument.code}.html`), instrument.id);
}
export async function fetchQuotes(instrument: Pick<Instrument, 'kind' | 'code'>, from: string, to: string) {
  if (instrument.kind === 'LISTED' && /^(900|200|399|999)/.test(instrument.code)) throw new Error('首版仅支持人民币证券持仓，不支持B股或直接挂钩指数');
  return instrument.kind === 'FUND' ? fetchFund(instrument.code, from, to) : fetchListed(instrument.code, from, to);
}
export const benchmarkMappings = [
  { code: '000985', sourceCode: 'H00985' }, { code: '000300', sourceCode: 'H00300' }, { code: '000012', sourceCode: 'H11001' },
];
export async function fetchBenchmark(code: string, from: string, to: string): Promise<{ date: string; value: string }[]> {
  const map = benchmarkMappings.find(m => m.code === code);
  if (map) {
    const result: { date: string; value: string }[] = [];
    for (let year = Number(from.slice(0, 4)); year <= Number(to.slice(0, 4)); year++) {
      const start = from > `${year}-01-01` ? from : `${year}-01-01`, end = to < `${year}-12-31` ? to : `${year}-12-31`;
      const raw = JSON.parse(await download(`https://www.csindex.com.cn/csindex-home/perf/index-perf?indexCode=${map.sourceCode}&startDate=${start.replaceAll('-', '')}&endDate=${end.replaceAll('-', '')}`));
      const rows = z.object({ data: z.array(z.object({ tradeDate: z.string(), indexCode: z.string(), close: z.number().nullable() })) }).parse(raw).data;
      if (rows.some(r => r.indexCode !== map.sourceCode)) throw new Error('指数身份不匹配');
      result.push(...rows.filter(r => r.close !== null && r.close > 0).map(r => ({ date: `${r.tradeDate.slice(0, 4)}-${r.tradeDate.slice(4, 6)}-${r.tradeDate.slice(6, 8)}`, value: String(r.close) })));
    }
    return result;
  }
  if (code === '399006') {
    const result = await fetchListed('399606', from, to); // exact total return identity
    return result.quotes.map(q => ({ date: q.date, value: q.value }));
  }
  if (code === 'SP500') {
    const csv = await download(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=SP500&cosd=${from}&coed=${to}`);
    if (!csv.split('\n')[0].includes('SP500')) throw new Error('标普数据响应无效');
    return csv.trim().split(/\r?\n/).slice(1).flatMap(line => { const [date, value] = line.split(','); return Number(value) > 0 ? [{ date, value }] : []; });
  }
  throw new Error('未支持的基准');
}
