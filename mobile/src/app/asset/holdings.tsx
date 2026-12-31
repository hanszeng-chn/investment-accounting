import Big from 'big.js';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { AppText, Button, Card, Chip, DateField, Field, NavBar, Screen, Sheet } from '@/ui/components';
import { useTheme } from '@/ui/theme-provider';
import { useLedgerStore } from '@/state/use-ledger-store';
import { fetchQuotes } from '@/data/market-providers';
import { cacheQuotes, cacheActions, importBenchmarks, errorMessage, getSyncStatus, newId, readBook, readQuotes, readSnapshots, replayBook, reviseBook, saveBook, subscribeSync, syncMarket } from '@/data/holdings-service';
import { marketToday, previousDate, type HoldingBook, type HoldingOperation, type Position, type Snapshot, actionSchema, quoteSchema } from '@/domain/holdings';
import { getAsset, getPreference, setPreference, listRecords } from '@/data/repositories';
import { summarize } from '@/domain/ledger';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';

function initialDay() { let day = previousDate(marketToday()); while ([0, 6].includes(new Date(day + 'T00:00:00Z').getUTCDay())) day = previousDate(day); return day; }
const labels = { INITIAL: '持仓初始化', BUY: '买入／申购', SELL: '卖出／赎回' };
export default function HoldingsScreen() {
  const { id, filter: initialFilter } = useLocalSearchParams<{ id: string; filter?: string }>(), assetId = String(id ?? ''), router = useRouter(), { colors } = useTheme();
  const [, redraw] = useState(0), refresh = () => { redraw(v => v + 1); useLedgerStore.getState().reloadAfterRestore(); };
  const book = readBook(assetId), asset = getAsset(assetId), replay = book ? replayBook(book, marketToday()) : null;
  const sync = useSyncExternalStore(subscribeSync, getSyncStatus, getSyncStatus);
  const [draft] = useState(() => { try { return JSON.parse(getPreference(`holdings:draft:${assetId}`) ?? 'null') as { cutover: string; positions: Position[]; initialShares: Record<string, string> } | null; } catch { return null; } });
  const [cutover, setCutover] = useState(draft?.cutover ?? initialDay());
  const [positions, setPositions] = useState<Position[]>(draft?.positions ?? []), [initialShares, setInitialShares] = useState<Record<string, string>>(draft?.initialShares ?? {});
  const [code, setCode] = useState(''), [kind, setKind] = useState<'LISTED' | 'FUND'>('LISTED'), [channel, setChannel] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [preview, setPreview] = useState<HoldingBook | null>(null);
  const [filter, setFilter] = useState(initialFilter ?? '全部'), [edit, setEdit] = useState<HoldingOperation | null>(null), [shares, setShares] = useState(''), [amount, setAmount] = useState(''), [fee, setFee] = useState(''), [note, setNote] = useState(''), [date, setDate] = useState(previousDate(marketToday())), [link, setLink] = useState('');
  const [eventId, setEventId] = useState<string | null>(null), [eventShares, setEventShares] = useState(''), [eventAmount, setEventAmount] = useState(''), [eventDate, setEventDate] = useState(previousDate(marketToday()));
  const [revisionsOpen, setRevisionsOpen] = useState(false);
  const [historyLimit, setHistoryLimit] = useState(30);
  const [detail, setDetail] = useState<Snapshot | null>(null), [policy, setPolicy] = useState<Position | null>(null), [policyDate, setPolicyDate] = useState(marketToday());
  const hidden = useLedgerStore(s => s.hiddenAmounts), display = (v: string | null) => hidden ? '****' : v === null ? '数据不足' : v;
  useEffect(() => { if (!book && asset) setPreference(`holdings:draft:${assetId}`, JSON.stringify({ cutover, positions, initialShares })); }, [assetId, asset, book, cutover, positions, initialShares]);
  async function addPosition() {
    setBusy(true); setError('');
    try {
      const start = book?.cutover ?? cutover;
      let result;
      try { result = await fetchQuotes({ code, kind }, start, previousDate(marketToday())); cacheQuotes(result.quotes); }
      catch (e) {
        if (!/^\d{6}$/.test(code)) throw e;
        const id = kind === 'FUND' ? `FUND:${code}` : `LISTED:${/^[569]/.test(code) ? '1' : '0'}:${code}`;
        const quotes = readQuotes().filter(q => q.instrumentId === id);
        if (!quotes.length) throw e;
        result = { quotes, instrument: { id, code, name: `${code}（本地导入）`, kind, category: kind === 'FUND' || /^(15|16|50|51|52|56|58)/.test(code) ? 'FUND' as const : 'STOCK' as const } };
      }
      const p: Position = { id: newId(), instrument: result.instrument, channel: channel.trim(), policies: [{ date: start, mode: 'CASH' }] };
      if (book) reviseBook(assetId, b => { b.positions.push(p); b.operations.push({ id: newId(), positionId: p.id, date: b.cutover, kind: 'INITIAL', shares: '0', amount: '0', note: '新增标的，切换日初始份额为0', order: b.operations.length }); });
      else { setPositions(v => [...v, p]); setInitialShares(v => ({ ...v, [p.id]: '' })); }
      setCode(''); setChannel(''); setPreview(null); refresh();
    } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }
  async function prepare() {
    setBusy(true); setError('');
    try {
      if (positions.some(p => !initialShares[p.id]?.trim())) throw new Error('请填写每笔初始份额，零持仓请明确输入0');
      for (const p of positions) {
        try { cacheQuotes((await fetchQuotes(p.instrument, cutover, previousDate(marketToday()))).quotes); }
        catch (e) { if (!readQuotes().some(q => q.instrumentId === p.instrument.id && q.date === cutover)) throw e; }
      }
      const original = listRecords(assetId);
      const candidate: HoldingBook = { baseline: original.length === 1 && original[0].businessDate >= cutover ? 'HOLDINGS' : 'EXISTING', version: 1, assetId, cutover, revision: 0, positions, overrides: {}, revisions: [], operations: positions.map((p, i) => ({ id: `initial:${p.id}`, positionId: p.id, date: cutover, kind: 'INITIAL', shares: initialShares[p.id] || '0', amount: '0', note: '', order: i })) };
      const result = replayBook(candidate); const initial = result.snapshots[0];
      if (!initial || initial.date !== cutover || initial.status !== 'COMPLETE') throw new Error('切换日不是所有持仓的共同报价日，请选择有完整报价的交易日');
      setPreview(candidate);
    } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }
  function openOperation(positionId: string, op?: HoldingOperation) {
    const o = op ?? { id: newId(), positionId, date: previousDate(marketToday()), kind: 'BUY' as const, shares: '', amount: '', note: '', order: Math.max(-1, ...(book?.operations.map(o => o.order) ?? [])) + 1 };
    setEdit(o); setShares(o.shares); setAmount(o.amount); setFee(o.fee ?? ''); setNote(o.note); setDate(o.date); setLink(o.linkedRecordId ?? ''); setError('');
  }
  function commitOperation(remove = false) {
    if (!edit) return; setError('');
    try {
      reviseBook(assetId, b => {
        b.operations = b.operations.filter(o => o.id !== edit.id);
        if (!remove) b.operations.push({ ...edit, date, shares, amount: edit.kind === 'INITIAL' ? '0' : amount, fee: fee || undefined, note, linkedRecordId: link || undefined });
      }); setEdit(null); refresh();
    } catch (e) { setError(errorMessage(e)); }
  }
  const event = replay?.entitlements.find(e => e.id === eventId);
  async function importData() {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/csv', 'text/comma-separated-values'], copyToCacheDirectory: true }); if (result.canceled) return;
      const text = await new File(result.assets[0].uri).text();
      if (text.trim().startsWith('{')) { const raw = JSON.parse(text); cacheQuotes((raw.quotes ?? []).map((q: unknown) => quoteSchema.parse(q))); cacheActions((raw.actions ?? []).map((a: unknown) => actionSchema.parse(a))); if (raw.benchmarks) importBenchmarks(raw.benchmarks); }
      else {
        const [header, ...lines] = text.trim().split(/\r?\n/); if (header.trim() !== 'instrumentId,date,value,source') throw new Error('CSV表头须为 instrumentId,date,value,source');
        cacheQuotes(lines.map(line => { const [instrumentId, date, value, source] = line.split(','); return quoteSchema.parse({ instrumentId, date, value, source, fetchedAt: new Date().toISOString() }); }));
      }
      if (book) saveBook(readBook(assetId)!, readBook(assetId)!.revision); refresh(); Alert.alert('导入完成', '已校验并重算本资产。');
    } catch (e) { setError(errorMessage(e)); }
  }
  return <Screen scroll grey><NavBar title={asset?.name ? `${asset.name} · 持仓` : '持仓自动估值'} onBack={() => router.back()} />
    <View style={{ gap: 16, paddingBottom: 30 }}>
      <Card><AppText variant="bodyLarge">{book ? (book.stoppedAt ? '已停用自动估值' : '持仓自动估值') : '开启持仓自动估值'}</AppText><AppText variant="caption">{book ? `切换日 ${book.cutover} · 记录操作后自动重算` : '选择切换日收盘后的实际持仓，此前手动记录保留。初始化差额会影响收益，不生成额外投入。'}</AppText>
        {!book && <><DateField value={cutover} onChange={v => { setCutover(v); setPreview(null); }} />{positions.map(p => <View key={p.id} style={{ gap: 8, marginVertical: 10 }}><AppText>{p.instrument.name} · {p.instrument.code}{p.channel ? ` · ${p.channel}` : ''}</AppText><Field label="切换日收盘后份额" value={initialShares[p.id]} keyboardType="decimal-pad" onChangeText={v => { setInitialShares(s => ({ ...s, [p.id]: v })); setPreview(null); }} />{p.instrument.kind === 'FUND' && <Button variant="ghost" title={p.policies[0].mode === 'CASH' ? '分红：现金（点击切换）' : '分红：红利再投（点击切换）'} onPress={() => { setPositions(ps => ps.map(x => x.id === p.id ? { ...x, policies: [{ date: cutover, mode: x.policies[0].mode === 'CASH' ? 'REINVEST' : 'CASH' }] } : x)); setPreview(null); }} />}<Button title="移除此持仓" variant="ghost" onPress={() => { setPositions(ps => ps.filter(x => x.id !== p.id)); setPreview(null); }} /></View>)}
          <Button title="预览切换日估值" loading={busy} disabled={!positions.length} onPress={() => void prepare()} />
          {preview && <View style={{ gap: 10, marginTop: 12 }}><AppText>初始估值 ¥{display(replayBook(preview).snapshots[0]?.value ?? null)}</AppText><AppText>与最近记录差额 ¥{display(new Big(replayBook(preview).snapshots[0]?.value ?? '0').minus(summarize(listRecords(assetId)).currentValue ?? '0').toFixed(2))}</AppText><AppText variant="caption">{preview.baseline === 'HOLDINGS' ? '以本次持仓估值建立初始本金，原创建金额保留为参考。' : '沿用已有本金和资金流，金额差额影响收益。'}</AppText>{listRecords(assetId).length === 1 && <Button variant="ghost" title="切换初始本金处理方式" onPress={() => setPreview(p => p ? { ...p, baseline: p.baseline === 'HOLDINGS' ? 'EXISTING' : 'HOLDINGS' } : null)} />}<Button title="确认差额并开启自动估值" onPress={() => { try { saveBook(preview, 0); setPreview(null); refresh(); void syncMarket().then(refresh); } catch (e) { setError(errorMessage(e)); } }} /></View>}</>}
        {book && <><AppText variant="caption">{sync.message}{sync.finishedAt ? ` · ${sync.finishedAt.slice(0, 16).replace('T', ' ')}` : ''}</AppText><Button title="立即更新" loading={sync.running} onPress={() => void syncMarket().then(refresh)} /><Button title="重查历史" variant="ghost" loading={sync.running} onPress={() => void syncMarket(true).then(refresh)} /></>}
        {sync.errors.map(e => <AppText key={e} variant="caption" color={colors.danger}>{e}</AppText>)}</Card>
      {(!book || !book.stoppedAt) && <Card><AppText variant="bodyLarge">添加真实标的</AppText><View style={{ flexDirection: 'row', gap: 8, marginVertical: 12 }}><Chip label="场内" selected={kind === 'LISTED'} onPress={() => setKind('LISTED')} /><Chip label="场外基金" selected={kind === 'FUND'} onPress={() => setKind('FUND')} /></View><Field label="证券／基金代码" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} /><Field label="渠道名称（选填）" value={channel} onChangeText={setChannel} /><Button title="查询并添加" loading={busy} onPress={() => void addPosition()} /><AppText variant="caption">新增标的以切换日0份加入，再记录买入。场外确认后录入；场内股票分红税及未验证权益需人工确认。</AppText></Card>}
      {book && replay && <><Card><AppText variant="bodyLarge">证券持仓</AppText>{book.positions.map(p => <View key={p.id} style={{ paddingVertical: 12, gap: 6 }}><AppText>{p.instrument.name}（{p.instrument.code}）</AppText><AppText variant="caption">{p.instrument.kind === 'FUND' ? '场外单位净值' : '场内收盘价'}{p.channel ? ` · ${p.channel}` : ''} · {hidden ? '****' : replay.shares[p.id]}份</AppText>{!book.stoppedAt && <Button title="记录操作" variant="secondary" onPress={() => openOperation(p.id)} />}{p.instrument.kind === 'FUND' && <Button title="设置分红方式及生效日期" variant="ghost" onPress={() => { setPolicy(p); setPolicyDate(marketToday()); }} />}</View>)}</Card>
        <Card><AppText variant="bodyLarge">现金分红（自切换日起）</AppText><AppText>累计已派 ¥{display(replay.entitlements.filter(e => e.kind === 'CASH' && e.status === 'DONE').reduce((v, e) => v.plus(e.amount), new Big(0)).toFixed(2))}</AppText><AppText>待到账／待再投 ¥{display(replay.entitlements.filter(e => e.kind !== 'SPLIT' && e.status === 'PENDING').reduce((v, e) => v.plus(e.amount), new Big(0)).toFixed(2))}</AppText><AppText variant="caption">已派现金计转出，不再计入当前持有金额。</AppText></Card>
        <Card><AppText variant="bodyLarge">更新记录</AppText><View style={{ flexDirection: 'row', gap: 8, marginVertical: 12 }}>{['全部', '持仓操作', '每日估值'].map(f => <Chip key={f} label={f} selected={filter === f} onPress={() => setFilter(f)} />)}</View>
          {filter !== '每日估值' && [...book.operations].sort((a, b) => b.date.localeCompare(a.date) || b.order - a.order).map(o => { const p = book.positions.find(p => p.id === o.positionId); return <Pressable key={o.id} onPress={() => openOperation(o.positionId, o)} style={{ paddingVertical: 12, borderBottomWidth: 1, borderColor: colors.separator }}><AppText>{o.date} · {labels[o.kind]}</AppText><AppText variant="caption">{p?.instrument.name} · {hidden ? '****' : o.shares}份{o.kind !== 'INITIAL' ? ` · ¥${display(o.amount)}` : ''}</AppText><AppText variant="caption" color={colors.brand}>点击修改，重算后续历史</AppText></Pressable>; })}
          {filter !== '每日估值' && replay.entitlements.map(e => <Pressable key={e.id} style={{ paddingVertical: 12 }} onPress={() => { setEventId(e.id); setEventShares(e.kind === 'SPLIT' ? e.after : e.shares === '0' ? '' : e.shares); setEventAmount(e.amount); setEventDate(e.date ?? previousDate(marketToday())); setError(''); }}><AppText>{e.exDate} · {e.kind === 'CASH' ? '现金分红' : e.kind === 'REINVEST' ? '红利再投' : '份额折算'} · {e.status === 'DONE' ? '已处理' : '待确认／待到账'}</AppText><AppText variant="caption">{e.name} · ¥{display(e.amount)} · {e.source}</AppText></Pressable>)}
          {filter !== '持仓操作' && [...readSnapshots(assetId)].reverse().slice(0, historyLimit).map(s => <Pressable key={s.date} style={{ paddingVertical: 12 }} onPress={() => setDetail(s)}><AppText>{s.date} · 每日估值 · ¥{display(s.value)}</AppText><AppText variant="caption">{s.status === 'COMPLETE' ? '数据完整' : s.status === 'PARTIAL' ? '部分待更新 · 暂估' : '数据不足'} · 点击查看构成</AppText></Pressable>)}
          {filter !== '持仓操作' && readSnapshots(assetId).length > historyLimit && <Button title="加载更多估值" variant="ghost" onPress={() => setHistoryLimit(v => v + 30)} />}
          <AppText variant="caption">历史修订 {book.revisions.length} 次；现金分红、再投和折算均归入持仓操作。</AppText><Button variant="ghost" title="查看修改历史" onPress={() => setRevisionsOpen(true)} /></Card></>}
      <Button title="导入行情／权益 JSON 或行情 CSV" variant="ghost" onPress={() => void importData()} />
      {book && !book.stoppedAt && <Button title="停用自动估值" variant="ghost" onPress={() => Alert.alert('停用自动估值', '保留已有历史，恢复手动更新；首版停用后不能再次启用。', [{ text: '取消', style: 'cancel' }, { text: '停用', onPress: () => { try { reviseBook(assetId, b => { b.stoppedAt = previousDate(marketToday()); }); refresh(); } catch (e) { setError(errorMessage(e)); } } }])} />}
      {error ? <AppText color={colors.danger}>{error}</AppText> : null}</View>
    <Sheet visible={!!edit} onClose={() => setEdit(null)} title="持仓操作"><View style={{ gap: 12 }}>{edit?.kind !== 'INITIAL' && <View style={{ flexDirection: 'row', gap: 8 }}>{(['BUY', 'SELL'] as const).map(k => <Chip key={k} label={labels[k]} selected={edit?.kind === k} onPress={() => setEdit(e => e ? { ...e, kind: k } : null)} />)}</View>}<DateField value={date} onChange={setDate} /><Field label={edit?.kind === 'INITIAL' ? '初始份额' : '本次成交／确认份额'} value={shares} onChangeText={setShares} keyboardType="decimal-pad" />{edit?.kind !== 'INITIAL' && <><Field label={edit?.kind === 'SELL' ? '实际到账净额（已扣费用）' : '实际支付总额（含费用）'} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" /><Field label="费用明细（选填，不再次扣除）" value={fee} onChangeText={setFee} keyboardType="decimal-pad" /><AppText variant="caption">资金记录</AppText><Chip label="自动记录本次投入／转出" selected={!link} onPress={() => setLink('')} />{listRecords(assetId).filter(r => r.type === 'TRANSFER' && !r.id.startsWith('flow:') && r.businessDate === date).map(r => <Chip key={r.id} label={`关联 ${r.businessDate} · ¥${display(r.amount)}${r.note ? ` · ${r.note}` : ''}`} selected={link === r.id} onPress={() => setLink(r.id)} />)}</>}<Field label="备注" value={note} onChangeText={setNote} />{error && <AppText color={colors.danger}>{error}</AppText>}<Button title="保存并重算" onPress={() => commitOperation()} />{edit && book?.operations.some(o => o.id === edit.id) && edit.kind !== 'INITIAL' && <Button title="删除并重算" variant="danger" onPress={() => commitOperation(true)} />}</View></Sheet>
    <Sheet visible={!!event} onClose={() => setEventId(null)} title="权益事件确认"><View style={{ gap: 12 }}><AppText>{event?.name} · {event?.source}</AppText><DateField value={eventDate} onChange={setEventDate} /><Field label="实际分红净额（元）" value={eventAmount} onChangeText={setEventAmount} keyboardType="decimal-pad" />{event?.kind !== 'CASH' && <Field label={event?.kind === 'SPLIT' ? '折算后总份额' : '确认新增份额'} value={eventShares} onChangeText={setEventShares} keyboardType="decimal-pad" />}{error && <AppText color={colors.danger}>{error}</AppText>}<Button title="确认并重算" onPress={() => { try { if (!eventId) return; reviseBook(assetId, b => { b.overrides[eventId] = { amount: eventAmount, date: eventDate, ...(event?.kind !== 'CASH' ? { shares: eventShares } : {}) }; }); setEventId(null); refresh(); } catch (e) { setError(errorMessage(e)); } }} /></View></Sheet>
    <Sheet visible={!!detail} onClose={() => setDetail(null)} title={`${detail?.date ?? ''} 估值构成`}><View style={{ gap: 12 }}>{detail?.lines.map(l => <View key={l.positionId}><AppText>{l.name}{l.channel ? ` · ${l.channel}` : ''}</AppText><AppText variant="caption">{hidden ? '****' : l.shares}份 × {l.price ?? '暂无价格'} = ¥{display(l.value)}</AppText><AppText variant="caption">价格日期 {l.priceDate ?? '未知'} · {l.source}</AppText></View>)}<AppText>应收分红 ¥{display(detail?.receivable ?? null)}</AppText></View></Sheet>
    <Sheet visible={revisionsOpen} onClose={() => setRevisionsOpen(false)} title="修改历史"><View style={{ gap: 16 }}>{book?.revisions.slice().reverse().map((r, i) => { const before = JSON.parse(r.before) as HoldingBook; return <View key={i}><AppText>{r.at.slice(0, 19).replace('T', ' ')} 修改前</AppText>{before.operations.map(o => <AppText key={o.id} variant="caption">{o.date} {labels[o.kind]} · {hidden ? '****' : o.shares}份 · ¥{display(o.amount)}</AppText>)}</View>; })}</View></Sheet>
    <Sheet visible={!!policy} onClose={() => setPolicy(null)} title="分红方式"><DateField value={policyDate} onChange={setPolicyDate} /><AppText variant="caption">按权益登记日有效设置处理；修改后重算相关分红。</AppText>{(['CASH', 'REINVEST'] as const).map(mode => <Button key={mode} title={mode === 'CASH' ? '现金分红' : '红利再投'} variant="secondary" onPress={() => { try { if (!policy) return; reviseBook(assetId, b => { const p = b.positions.find(p => p.id === policy.id)!; p.policies = p.policies.filter(v => v.date !== policyDate); p.policies.push({ date: policyDate, mode }); }); setPolicy(null); refresh(); } catch (e) { setError(errorMessage(e)); } }} />)}</Sheet>
  </Screen>;
}
