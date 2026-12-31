import Big from 'big.js';
import { z } from 'zod';
import { isValidISODate } from './dates';

const decimal = z.string().regex(/^\d+(\.\d+)?$/).refine(v => new Big(v).lte('1000000000000'));
const date = z.string().refine(isValidISODate, '日期无效');
export const instrumentSchema = z.object({
  id: z.string(), code: z.string().regex(/^\d{6}$/), name: z.string(),
  kind: z.enum(['LISTED', 'FUND']), category: z.enum(['FUND', 'STOCK']),
});
export const positionSchema = z.object({
  id: z.string(), instrument: instrumentSchema, channel: z.string(),
  policies: z.array(z.object({ date, mode: z.enum(['CASH', 'REINVEST']) })).min(1),
});
export const operationSchema = z.object({
  id: z.string(), positionId: z.string(), date, kind: z.enum(['INITIAL', 'BUY', 'SELL']),
  shares: decimal, amount: decimal, fee: decimal.optional(), note: z.string(), order: z.number().int(), linkedRecordId: z.string().optional(),
});
export const actionSchema = z.object({
  id: z.string(), instrumentId: z.string(), kind: z.enum(['DIVIDEND', 'SPLIT']),
  registrationDate: date, exDate: date, payDate: date.optional(), perShare: decimal.optional(), ratio: decimal.optional(), source: z.string(),
}).refine(a => a.exDate >= a.registrationDate && (!a.payDate || a.payDate >= a.exDate), '权益事件日期顺序无效');
export const quoteSchema = z.object({ instrumentId: z.string(), date, value: decimal.refine(v => new Big(v).gt(0)), source: z.string(), fetchedAt: z.string() });
export const overrideSchema = z.object({
  shares: decimal.optional(), amount: decimal.optional(), date: date.optional(), ignored: z.boolean().optional(),
});
export const bookSchema = z.object({
  baseline: z.enum(['EXISTING', 'HOLDINGS']).optional(),
  version: z.literal(1), assetId: z.string(), cutover: date, stoppedAt: date.optional(), revision: z.number().int(),
  positions: z.array(positionSchema), operations: z.array(operationSchema),
  overrides: z.record(z.string(), overrideSchema), revisions: z.array(z.object({ at: z.string(), before: z.string() })),
});
export type Instrument = z.infer<typeof instrumentSchema>;
export type Position = z.infer<typeof positionSchema>;
export type HoldingOperation = z.infer<typeof operationSchema>;
export type CorporateAction = z.infer<typeof actionSchema>;
export type Quote = z.infer<typeof quoteSchema>;
export type HoldingBook = z.infer<typeof bookSchema>;
export interface ValuationLine { positionId: string; name: string; code: string; channel: string; shares: string; price: string | null; priceDate: string | null; source: string | null; value: string | null }
export interface Entitlement { id: string; positionId: string; name: string; kind: 'CASH' | 'REINVEST' | 'SPLIT'; exDate: string; date: string | null; amount: string; shares: string; before: string; after: string; status: 'PENDING' | 'DONE'; source: string }
export interface Snapshot { date: string; status: 'COMPLETE' | 'PARTIAL' | 'INSUFFICIENT'; value: string | null; receivable: string; lines: ValuationLine[] }
export interface HoldingFlow { id: string; date: string; amount: string; operationId: string; linkedRecordId?: string }
export interface Replay { snapshots: Snapshot[]; entitlements: Entitlement[]; flows: HoldingFlow[]; shares: Record<string, string> }

export function marketToday(now = new Date()): string {
  return new Date(now.getTime() + 8 * 3600000).toISOString().slice(0, 10);
}
export function previousDate(value: string): string { return new Date(Date.parse(value + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10); }
export function validBook(input: HoldingBook): HoldingBook {
  const book = bookSchema.parse(input);
  if (book.stoppedAt && (book.stoppedAt < book.cutover || book.stoppedAt > marketToday())) throw new Error('停用日期无效');
  if (book.cutover > previousDate(marketToday())) throw new Error('切换日请选择已收盘的日期（最晚昨天）');
  if (!book.positions.length) throw new Error('请添加至少一笔持仓');
  const linked = book.operations.flatMap(o => o.linkedRecordId ? [o.linkedRecordId] : []);
  if (new Set(linked).size !== linked.length) throw new Error('同一资金记录不能关联多笔操作');
  const ids = new Set(book.positions.map(p => p.id));
  if (ids.size !== book.positions.length || new Set(book.operations.map(o => o.id)).size !== book.operations.length) throw new Error('持仓或操作编号重复');
  for (const override of Object.values(book.overrides)) if (override.date && (override.date < book.cutover || override.date > marketToday())) throw new Error('权益确认日期须在切换日和今天之间');
  for (const p of book.positions) {
    if (p.policies.some(v => v.date < book.cutover || v.date > marketToday())) throw new Error('分红方式生效日期无效');
    if (p.policies.some(v => v.mode === 'REINVEST') && p.instrument.kind !== 'FUND') throw new Error('场内持仓不支持选择红利再投');
  }
  for (const o of book.operations) {
    if (!ids.has(o.positionId)) throw new Error('操作缺少对应持仓');
    if (o.date < book.cutover || (o.kind === 'INITIAL' ? o.date !== book.cutover : o.date <= book.cutover)) throw new Error('初始化须为切换日，交易须晚于切换日');
    if (o.date > marketToday()) throw new Error('不能录入未来操作');
    if (book.stoppedAt && o.date > book.stoppedAt) throw new Error('存在停用日期之后的操作，请先更正日期');
    if (o.kind !== 'INITIAL' && (new Big(o.shares).lte(0) || new Big(o.amount).lte(0))) throw new Error('交易份额和实际金额须大于零');
  }
  for (const p of book.positions) if (book.operations.filter(o => o.positionId === p.id && o.kind === 'INITIAL').length !== 1) throw new Error('每笔持仓需要初始份额（新标的可填0）');
  return book;
}

/** Pure replay: no network, DB, clock or implicit cash balancing. */
export function replayHoldings(book: HoldingBook, quotes: readonly Quote[], actions: readonly CorporateAction[], until: string): Replay {
  const end = book.stoppedAt && book.stoppedAt < until ? book.stoppedAt : until;
  const holdings: Record<string, Big> = Object.fromEntries(book.positions.map(p => [p.id, new Big(0)]));
  const events: Entitlement[] = [], flows: HoldingFlow[] = [], snapshots: Snapshot[] = [];
  const eligible = new Map<string, Big>();
  const quoteLists = new Map<string, Quote[]>();
  for (const quote of quotes) { const list = quoteLists.get(quote.instrumentId) ?? []; list.push(quote); quoteLists.set(quote.instrumentId, list); }
  for (const list of quoteLists.values()) list.sort((a, b) => a.date.localeCompare(b.date));
  const cursors = new Map<string, number>(), latest = new Map<string, Quote>();
  const relevant = actions.filter(a => a.registrationDate > book.cutover && a.registrationDate <= end && book.positions.some(p => p.instrument.id === a.instrumentId));
  const dates = new Set([book.cutover, ...quotes.filter(q => book.positions.some(p => p.instrument.id === q.instrumentId)).map(q => q.date), ...book.operations.map(o => o.date)]);
  for (const a of relevant) { dates.add(a.registrationDate); dates.add(a.exDate); if (a.payDate) dates.add(a.payDate); }
  for (const o of Object.values(book.overrides)) if (o.date) dates.add(o.date);
  const ordered = book.operations.slice().sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order || a.id.localeCompare(b.id));
  for (const day of [...dates].filter(d => d >= book.cutover && d <= end).sort()) {
    for (const [id, list] of quoteLists) {
      let cursor = cursors.get(id) ?? 0;
      while (cursor < list.length && list[cursor].date <= day) { latest.set(id, list[cursor]); cursor++; }
      cursors.set(id, cursor);
    }
    for (const o of ordered.filter(o => o.date === day)) {
      holdings[o.positionId] = o.kind === 'INITIAL' ? new Big(o.shares) : holdings[o.positionId].plus(new Big(o.shares).times(o.kind === 'SELL' ? -1 : 1));
      if (holdings[o.positionId].lt(0)) throw new Error(`${day} 的操作使持仓份额为负，请检查该日及之前的买卖记录`);
      if (o.kind !== 'INITIAL') flows.push({ id: o.id, operationId: o.id, date: day, amount: new Big(o.amount).times(o.kind === 'SELL' ? -1 : 1).toFixed(), linkedRecordId: o.linkedRecordId });
    }
    for (const a of relevant.filter(a => a.registrationDate === day)) for (const p of book.positions.filter(p => p.instrument.id === a.instrumentId)) eligible.set(`${p.id}:${a.id}`, holdings[p.id]);
    for (const a of relevant.filter(a => a.exDate === day)) for (const p of book.positions.filter(p => p.instrument.id === a.instrumentId)) {
      const id = `${p.id}:${a.id}`, registered = eligible.get(id) ?? new Big(0), override = book.overrides[id];
      if (registered.lte(0) || override?.ignored) continue;
      if (override?.date && override.date < a.exDate) throw new Error('权益确认日期不能早于除息／折算日');
      const before = holdings[p.id].toFixed();
      if (a.kind === 'SPLIT') {
        // Public ratio is informative; exact confirmed shares must account for product rounding.
        const added = override?.shares;
        events.push({ id, positionId: p.id, name: p.instrument.name, kind: 'SPLIT', exDate: day, date: override?.date ?? day, amount: '0', shares: added ?? '0', before, after: before, status: 'PENDING', source: `${a.source} · 折算比例 ${a.ratio ?? '待确认'}` });
      } else if (a.perShare) {
        const mode = p.policies.filter(v => v.date <= a.registrationDate).sort((x, y) => x.date.localeCompare(y.date)).at(-1)?.mode ?? 'CASH';
        const amount = override?.amount ?? registered.times(a.perShare).toFixed(2);
        // Fund distributions use announced amounts. Stocks require personal tax confirmation.
        const payDate = override?.date ?? (p.instrument.category === 'FUND' ? a.payDate : undefined);
        events.push({ id, positionId: p.id, name: p.instrument.name, kind: mode, exDate: day, date: payDate ?? null, amount, shares: override?.shares ?? '0', before, after: before, status: 'PENDING', source: a.source });
      }
    }
    for (const e of events.filter(e => e.status === 'PENDING' && e.date && e.date <= day)) {
      const override = book.overrides[e.id];
      if (e.kind !== 'CASH' && override?.shares === undefined) continue;
      const before = holdings[e.positionId];
      if (e.kind === 'CASH') flows.push({ id: e.id, operationId: e.id, date: day, amount: new Big(e.amount).neg().toFixed() });
      else holdings[e.positionId] = e.kind === 'SPLIT' ? new Big(e.shares) : before.plus(e.shares);
      e.before = before.toFixed(); e.after = holdings[e.positionId].toFixed(); e.status = 'DONE';
    }
    let total = new Big(0), status: Snapshot['status'] = 'COMPLETE';
    const lines: ValuationLine[] = book.positions.map(p => {
      const shares = holdings[p.id];
      const q = latest.get(p.instrument.id);
      if (shares.gt(0) && !q) status = 'INSUFFICIENT';
      else if (shares.gt(0) && q?.date !== day && status !== 'INSUFFICIENT') status = 'PARTIAL';
      const value = shares.eq(0) ? '0.00' : q ? shares.times(q.value).toFixed(2) : null;
      if (q) total = total.plus(shares.times(q.value));
      return { positionId: p.id, code: p.instrument.code, name: p.instrument.name, channel: p.channel, shares: shares.toFixed(), price: q?.value ?? null, priceDate: q?.date ?? null, source: q?.source ?? null, value };
    });
    const receivable = events.filter(e => e.status === 'PENDING' && e.kind !== 'SPLIT').reduce((s, e) => s.plus(e.amount), new Big(0));
    status = lines.some(l => l.value === null) ? 'INSUFFICIENT' : lines.some(l => new Big(l.shares).gt(0) && l.priceDate !== day) || events.some(e => e.status === 'PENDING' && e.kind === 'SPLIT') ? 'PARTIAL' : 'COMPLETE';
    snapshots.push({ date: day, status, value: lines.some(l => l.value === null) ? null : total.plus(receivable).toFixed(2), receivable: receivable.toFixed(2), lines });
  }
  return { snapshots, entitlements: events, flows, shares: Object.fromEntries(Object.entries(holdings).map(([k, v]) => [k, v.toFixed()])) };
}

export const snapshotSchema = z.object({
  date, status: z.enum(['COMPLETE', 'PARTIAL', 'INSUFFICIENT']), value: decimal.nullable(), receivable: decimal,
  lines: z.array(z.object({ positionId: z.string(), name: z.string(), code: z.string(), channel: z.string(), shares: decimal, price: decimal.nullable(), priceDate: date.nullable(), source: z.string().nullable(), value: decimal.nullable() })),
});
export const marketBackupSchema = z.object({
  books: z.array(bookSchema), quotes: z.array(quoteSchema), actions: z.array(actionSchema),
  snapshots: z.array(z.object({ assetId: z.string(), date, data: z.string().refine(v => { try { return snapshotSchema.safeParse(JSON.parse(v)).success; } catch { return false; } }, '快照格式无效') })),
  links: z.array(z.object({ recordId: z.string(), assetId: z.string(), kind: z.enum(['VALUATION', 'OPERATION']), sourceId: z.string() })),
  sync: z.array(z.object({ key: z.string(), data: z.string() })),
});
export type MarketBackup = z.infer<typeof marketBackupSchema>;
