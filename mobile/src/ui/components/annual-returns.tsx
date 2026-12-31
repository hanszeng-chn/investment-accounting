import { Pressable, View } from 'react-native';
import { useState } from 'react';
import type { LedgerRecord, Perspective } from '@/domain/types';
import { benchmarks } from '@/data/asset-options';
import { assetReturn, percent } from '../reporting';
import { useTheme } from '../theme-provider';
import { AppText, AmountText } from './text';
import { RefIcon, Sheet } from './reference';
import { getDb } from '@/data/db';
import { comparisonWindow } from '@/data/benchmark-series';

export function BenchmarkPicker({ visible, selected, onClose, onSelect }: { visible: boolean; selected: string; onClose: () => void; onSelect: (code: string) => void }) {
  const { colors } = useTheme();
  return <Sheet visible={visible} onClose={onClose} header={<View style={{ flex: 1, alignItems: 'center' }}><AppText>选择对比指数</AppText></View>}>
    {benchmarks.map(([code, name, description]) => <Pressable key={code} onPress={() => { onSelect(code); onClose(); }} style={{ minHeight: 72, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <View><AppText>{name}</AppText><AppText variant="caption" color={colors.textSub}>{description}</AppText></View>{selected === code ? <RefIcon name="checked" size={16} /> : null}
    </Pressable>)}
  </Sheet>;
}
export function benchmarkReturn(code: string, start: string, end: string) {
  const points = getDb().getAllSync<{ value: string }>("SELECT value FROM benchmark_points WHERE code=? AND date>=? AND date<=? AND source<>'LEGACY_UNVERIFIED' ORDER BY date", code, start, end);
  if (points.length < 2 || Number(points[0].value) <= 0) return null;
  return Number(points[points.length - 1].value) / Number(points[0].value) - 1;
}
export function AnnualReturns({ records, perspective, benchmark, onBenchmark, hidden }: { records: LedgerRecord[]; perspective: Perspective; benchmark: string; onBenchmark: (code: string) => void; hidden: boolean }) {
  const { colors } = useTheme();
  const [picker, setPicker] = useState(false);
  const [method, setMethod] = useState(perspective);
  const [methodPicker, setMethodPicker] = useState(false);
  const years = [...new Set(records.map(r => r.businessDate.slice(0, 4)))].sort().reverse();
  const label = method === 'INVESTOR' ? '资金加权收益率' : '时间加权收益率';
  const rawRows = [...years.map(year => ({ label: `${year}年`, records: records.filter(r => r.businessDate.startsWith(year)) })), { label: '记账以来', records }];
  const rows=rawRows.map(row=>({...row,comparison:comparisonWindow(benchmark,row.records)}));
  return <>
    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 20, gap: 8 }}>
      <AppText variant="caption" color={colors.textDescription} style={{ flex: 1 }}>时间</AppText>
      <Pressable onPress={() => setMethodPicker(true)} style={{ flex: 1.3, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' }}><AppText variant="caption" color={colors.textDescription}>{label}</AppText><RefIcon name="down" size={12} /></Pressable>
      <Pressable onPress={() => setPicker(true)} style={{ flex: 1.3, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' }}><AppText variant="caption" color={colors.textDescription} numberOfLines={1}>{benchmarks.find(b => b[0] === benchmark)?.[1]}</AppText><RefIcon name="down" size={12} /></Pressable>
    </View>
    {rows.map(row => <View key={row.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 24 }}>
      <View style={{ flex: 1 }}><AppText>{row.label}</AppText><AppText variant="caption" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 10, lineHeight: 14 }} color={colors.textSub}>{row.comparison ? `${row.comparison.start.slice(5)} 至 ${row.comparison.end.slice(5)}` : '暂无共同对比区间'}</AppText></View>
      <AmountText size={16} style={{ flex: 1.3, textAlign: 'right' }} value={hidden ? '****' : percent(row.comparison ? assetReturn(row.comparison.records, method).value : assetReturn(row.records, method).value)} />
      <AmountText size={16} style={{ flex: 1.3, textAlign: 'right' }} value={hidden ? '****' : percent(row.comparison?.value ?? null)} />
    </View>)}
    <BenchmarkPicker visible={picker} selected={benchmark} onClose={() => setPicker(false)} onSelect={onBenchmark} />
    <Sheet visible={methodPicker} onClose={() => setMethodPicker(false)} title="收益率计算方式">
      {(['INVESTOR', 'MANAGER'] as const).map(value => <Pressable key={value} onPress={() => { setMethod(value); setMethodPicker(false); }} style={{ paddingVertical: 20 }}><AppText>{value === 'INVESTOR' ? '资金加权收益率' : '时间加权收益率'}</AppText></Pressable>)}
    </Sheet>
  </>;
}
