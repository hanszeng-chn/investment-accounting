import Big from 'big.js';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, Share, StyleSheet, View } from 'react-native';
import Svg, { Line, Polyline, Text as SvgText } from 'react-native-svg';
import { getAssetOptions, saveAssetOptions, benchmarks } from '@/data/asset-options';
import { RecordTimeline } from '@/ui/components/record-timeline';
import { AnnualReturns, BenchmarkPicker } from '@/ui/components/annual-returns';
import { getSummaryGroup } from '@/data/summaries';
import { getDb } from '@/data/db';
import { portfolioRecords } from '@/domain/portfolio';
import { formatUpdateDate, todayISO } from '@/domain/dates';
import { sortRecords, summarize, valuationSeries } from '@/domain/ledger';
import { formatAmount } from '@/domain/money';
import { ASSET_TYPE_LABELS } from '@/domain/types';
import { useLedgerStore } from '@/state/use-ledger-store';
import { amountColor, assetReturn, percent } from '@/ui/reporting';
import { useTheme } from '@/ui/theme-provider';
import { withAlpha } from '@/ui/color';
import {
  AmountText,
  AppText,
  Button,
  Card,
  IconButton,
  Metric,
  NavBar,
  RefIcon,
  Screen,
  UpdateSheet,
  Composition,
  Sheet,
  DateField,
} from '@/ui/components';

export default function AssetDetailScreen({
  summaryId,
}: { summaryId?: string } = {}) {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const assetId = String(id ?? '');
  const { colors } = useTheme();
  const {
    assets,
    archivedAssets,
    recordsByAsset,
    hiddenAmounts,
    setHiddenAmounts,
    loadRecords,
    refreshAssets,
  } = useLedgerStore();
  const group = summaryId ? getSummaryGroup(summaryId) : undefined;
  const asset = summaryId
    ? group
      ? {
          id: group.id,
          name: group.name,
          type: 'LONGTERM' as const,
          perspective: group.settings.perspective,
          note: null,
        }
      : undefined
    : [...assets, ...archivedAssets].find((a) => a.id === assetId);
  const records = group
    ? portfolioRecords(group.assetIds.map((id) => recordsByAsset[id] ?? []))
    : sortRecords(recordsByAsset[assetId] ?? []);
  const [options, setOptions] = useState(() => getAssetOptions(summaryId ?? assetId));
  const [benchmarkOpen, setBenchmarkOpen] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [customStart, setCustomStart] = useState('2020-01-01');
  const [customEnd, setCustomEnd] = useState(todayISO());
  const [update, setUpdate] = useState(false);
  const [tab, setTab] = useState('收益率曲线');
  const [range, setRange] = useState('记账以来');
  useFocusEffect(
    useCallback(() => {
      refreshAssets();
      const groupSettings = summaryId ? getSummaryGroup(summaryId)?.settings : undefined;
      setOptions({ ...getAssetOptions(summaryId ?? assetId), ...(groupSettings ? { expectedReturn: groupSettings.expectedReturn, horizon: groupSettings.futureYears } : {}) });
      if (summaryId) getSummaryGroup(summaryId)?.assetIds.forEach(loadRecords);
      else loadRecords(assetId);
    }, [refreshAssets, loadRecords, assetId, summaryId]),
  );
  const summary = summarize(records);
  const returns = assetReturn(records, asset?.perspective ?? 'INVESTOR');
  const display = (v: string | null) =>
    hiddenAmounts ? '****' : v === null ? '—' : formatAmount(v);
  const rateLabel =
    asset?.perspective === 'MANAGER' ? '时间加权收益率' : '资金加权收益率';
  const end = summary.asOf ?? todayISO();
  const start =
    range === '今年'
      ? `${end.slice(0, 4)}-01-01`
      : range === '近1年'
        ? `${Number(end.slice(0, 4)) - 1}${end.slice(4)}`
        : range === '自定义' ? customStart : '';
  const series = [
    ...new Map(valuationSeries(records).map((p) => [p.date, p])).values(),
  ].filter((p) => p.date >= start && (range !== '自定义' || p.date <= customEnd));
  const chartValues = series.map((p) =>
    tab === '累计收益曲线'
      ? Number(p.profit ?? 0)
      : (assetReturn(
          records.filter((r) => r.businessDate <= p.date),
          asset?.perspective ?? 'INVESTOR',
        ).value ?? 0) * 100,
  );
  const chartUnavailable =
    tab === '收益率曲线' &&
    asset?.perspective === 'MANAGER' &&
    returns.value === null;
  const benchmarkPoints = getDb().getAllSync<{ date: string; value: string }>('SELECT date,value FROM benchmark_points WHERE code=? AND date>=? AND date<=? ORDER BY date', options.benchmark, series[0]?.date ?? '', series[series.length - 1]?.date ?? '');
  const benchmarkValues = series.map(p => {
    const last = benchmarkPoints.filter(b => b.date <= p.date).at(-1);
    return last && benchmarkPoints.length > 1 && Number(benchmarkPoints[0].value) > 0 ? (Number(last.value) / Number(benchmarkPoints[0].value) - 1) * 100 : null;
  });
  const expectedValues = series.map(p => (Math.pow(1 + Number(options.expectedReturn) / 100, Math.max(0, (Date.parse(p.date) - Date.parse(series[0]?.date ?? p.date)) / 86400000) / 365) - 1) * 100);
  const comparable = tab === '收益率曲线';
  const min = Math.min(0, ...chartValues, ...(comparable ? benchmarkValues.filter((v): v is number => v !== null) : []), ...(comparable ? expectedValues : []));
  const max = Math.max(0, ...chartValues, ...(comparable ? benchmarkValues.filter((v): v is number => v !== null) : []), ...(comparable ? expectedValues : []));
  const chartPoints = (values: (number | null)[]) => values.map((n, i) => n === null ? null : `${34 + (i / Math.max(1, values.length - 1)) * 274},${145 - ((n - min) / (max - min || 1)) * 120}`).filter(Boolean).join(' ');
  const points = chartPoints(chartValues);
  return (
    <Screen
      scroll
      grey
      footer={
        asset && !summaryId ? (
          <Button title="更新收益" onPress={() => setUpdate(true)} />
        ) : undefined
      }
    >
      <NavBar
        onBack={() => router.back()}
        right={
          asset ? (
            <View style={{ flexDirection: 'row', gap: 8 }}><IconButton
              name="setting"
              label={summaryId ? '汇总设置' : '资产设置'}
              onPress={() =>
                router.push({
                  pathname: summaryId ? '/group/settings' : '/asset/settings',
                  params: { id: summaryId ?? assetId },
                })
              }
            /><IconButton name="share" label="分享" onPress={() => { void Share.share({ message: `${asset.name}\n资产 ${display(summary.currentValue)} 元\n累计收益 ${display(summary.profit)} 元` }); }} /></View>
          ) : undefined
        }
      />
      {!asset ? (
        <AppText color={colors.textDescription}>
          未找到该资产，可能已被归档或删除。
        </AppText>
      ) : (
        <>
          <View style={s.name}>
            <AppText style={{ fontSize: 23, lineHeight: 34 }}>
              {summaryId ? `汇总 / ${asset.name}` : asset.name}
            </AppText>
            {!summaryId ? (
              <View style={[s.tag, { backgroundColor: withAlpha(asset.type === 'LONGTERM' ? '#6D82ED' : asset.type === 'STEADY' ? '#73BF8C' : '#F09560', 0.1) }]}>
                <AppText variant="caption" style={{ fontSize: 10, lineHeight: 14 }} color={asset.type === 'LONGTERM' ? '#6D82ED' : asset.type === 'STEADY' ? '#73BF8C' : '#F09560'}>
                  {ASSET_TYPE_LABELS[asset.type]}
                </AppText>
              </View>
            ) : null}
          </View>
          <Card style={s.hero}>
            <View style={s.between}>
              <View style={s.row}>
                <AppText variant="footnote" color={colors.textDescription}>
                  {summaryId ? '总资产（元）' : '资产（元）'}
                </AppText>
                <IconButton
                  name={hiddenAmounts ? 'eyeOff' : 'eye'}
                  label={hiddenAmounts ? '显示金额' : '隐藏金额'}
                  onPress={() => setHiddenAmounts(!hiddenAmounts)}
                />
              </View>
              <AppText variant="caption" color={colors.textSub}>
                {formatUpdateDate(summary.asOf)}
              </AppText>
            </View>
            <AmountText value={display(summary.currentValue)} size={28} style={{ marginTop: 8 }} />
            <View style={[s.row, { marginTop: 24 }]}>
              <Metric
                label="累计收益(元)"
                value={display(summary.profit)}
                color={amountColor(summary.profit, colors)}
              />
              <Metric
                label={rateLabel}
                onHelp={() => Alert.alert(rateLabel, asset.perspective === 'INVESTOR' ? '资金加权收益率考虑资金进出的金额和时间，反映个人投资体验。' : '时间加权收益率按资金进出划分区间，评估投资管理表现。')}
                align="center"
                value={hiddenAmounts ? '****' : percent(returns.value)}
              />
              <Metric
                label="年化收益率"
                onHelp={() => Alert.alert('年化收益率', '将已有记录区间的收益率按 365 天换算成年化。记录不足时显示暂无。')}
                align="right"
                value={hiddenAmounts ? '****' : percent(returns.annualized)}
                color={
                  returns.annualized === null ? colors.textSub : amountColor(String(returns.annualized), colors)
                }
              />
            </View>
            <View style={[s.tabs, { backgroundColor: colors.chip }]}>
              {['收益率曲线', '累计收益曲线'].map((t) => (
                <Pressable
                  key={t}
                  onPress={() => setTab(t)}
                  style={[
                    s.tab,
                    {
                      backgroundColor: tab === t ? colors.card : 'transparent',
                    },
                  ]}
                >
                  <AppText
                    variant="footnote"
                    color={tab === t ? colors.text : colors.textDescription}
                  >
                    {t}
                  </AppText>
                </Pressable>
              ))}
            </View>
            <View style={[s.row, { marginTop: 18, justifyContent: 'center', flexWrap: 'wrap' }]}>
              <View style={[s.dot, { backgroundColor: colors.brand }]} />
              <AppText variant="caption" color={colors.textDescription}>
                {tab === '收益率曲线' ? rateLabel : '累计收益'}
              </AppText>
              <Pressable onPress={() => setBenchmarkOpen(true)} style={s.row}><View style={[s.dot, { backgroundColor: '#865596' }]} /><AppText variant="caption" color={colors.textDescription}>{benchmarks.find(b => b[0] === options.benchmark)?.[1]}{benchmarkPoints.length < 2 ? ' · 暂无数据' : ''}</AppText><RefIcon name="down" size={12} /></Pressable>
              <View style={{ width: '100%', alignItems: 'center', marginTop: 6 }}><AppText variant="caption" color={colors.textSub}>··· 预期收益率</AppText></View>
            </View>
            {range === '未来' ? <View style={s.chartEmpty}><AppText variant="caption" color={colors.textDescription}>按预期年化 {options.expectedReturn}% 估算 · {options.horizon} 年后</AppText><AmountText size={24} value={hiddenAmounts ? '****' : formatAmount(new Big(summary.currentValue ?? 0).times(Math.pow(1 + Number(options.expectedReturn) / 100, options.horizon)).toFixed(2))} /><AppText variant="caption" color={colors.textSub}>预期估算，不代表实际收益</AppText></View> : chartUnavailable || series.length < 2 ? (
              <View style={s.chartEmpty}>
                <AppText variant="footnote" color={colors.textSub}>
                  {chartUnavailable
                    ? '缺少资金流日期的估值'
                    : '下周记账后开始展示'}
                </AppText>
              </View>
            ) : hiddenAmounts ? (
              <View style={s.chartEmpty}>
                <AppText color={colors.textSub}>金额已隐藏</AppText>
              </View>
            ) : (
              <View style={{ marginTop: 12 }}>
                <Svg width="100%" height={220} viewBox="0 0 320 170">
                  {[0, 1, 2].map(i => { const value = min + (max - min) * i / 2; const y = 145 - i * 60; return <Svg key={i}><Line x1="34" x2="308" y1={y} y2={y} stroke={colors.separator} strokeWidth={0.4} strokeDasharray="2 3" /><SvgText x="30" y={y + 3} fontSize="8" fill={colors.textSub} textAnchor="end">{value.toFixed(1)}{comparable ? '%' : ''}</SvgText></Svg>; })}
                  {comparable && benchmarkPoints.length > 1 ? <Polyline points={chartPoints(benchmarkValues)} fill="none" stroke="#865596" strokeWidth={1.5} /> : null}
                  {comparable ? <Polyline points={chartPoints(expectedValues)} fill="none" stroke={colors.textSub} strokeWidth={1} strokeDasharray="2 3" /> : null}
                  <Line
                    x1="12"
                    x2="308"
                    y1="145"
                    y2="145"
                    stroke={colors.separator}
                    strokeWidth="0.5"
                  />
                  <Polyline
                    points={points}
                    fill="none"
                    stroke={colors.brand}
                    strokeWidth="2"
                  />
                </Svg>
                <View style={s.between}>
                  <AppText variant="caption" color={colors.textSub}>
                    {series[0].date.slice(5)}
                  </AppText>
                  <AppText variant="caption" color={colors.textSub}>
                    {series[series.length - 1].date.slice(5)}
                  </AppText>
                </View>
              </View>
            )}
            <View style={[s.ranges, { borderColor: colors.separator }]}>
              {['今年', '近1年', '记账以来', '未来', '自定义'].map((r) => (
                <Pressable
                  key={r}
                  onPress={() => { if (r === '自定义') setCustomOpen(true); else setRange(r); }}
                  style={[
                    s.range,
                    {
                      borderRightColor: colors.separator,
                    },
                  ]}
                >
                  <AppText
                    variant="caption"
                    color={range === r ? colors.brand : colors.textDescription}
                  >
                    {r}
                  </AppText>
                </Pressable>
              ))}
            </View>
          </Card>
          <Card style={s.card}>
            <Pressable style={s.between} onPress={() => router.push({ pathname: '/annual', params: { id: assetId, ...(summaryId ? { summaryId } : {}) } })}><AppText variant="bodyLarge">年度收益对比</AppText><RefIcon name="enter" size={16} /></Pressable>
            <AnnualReturns records={records} perspective={asset.perspective} benchmark={options.benchmark} hidden={hiddenAmounts} onBenchmark={code => { const value = { ...options, benchmark: code }; setOptions(value); saveAssetOptions(summaryId ?? assetId, value); }} />
          </Card>
          <Card style={s.card}>
            <View style={s.between}><AppText variant="bodyLarge">资产构成</AppText><Pressable onPress={() => Alert.alert('资产构成', '期末金额 = 期初金额 + 期间净投入 + 收益。投入和转出按已保存的资金进出记录汇总。')}><AppText variant="caption" color={colors.textSub}>记账以来⌄</AppText></Pressable></View>
            <Composition records={records} hidden={hiddenAmounts} />
          </Card>
          <BenchmarkPicker visible={benchmarkOpen} selected={options.benchmark} onClose={() => setBenchmarkOpen(false)} onSelect={code => { const value = { ...options, benchmark: code }; setOptions(value); saveAssetOptions(summaryId ?? assetId, value); }} />
          <Sheet visible={customOpen} onClose={() => setCustomOpen(false)} title="自定义时间范围"><AppText>开始日期</AppText><DateField value={customStart} onChange={setCustomStart} /><AppText>结束日期</AppText><DateField value={customEnd} onChange={setCustomEnd} /><Button title="确定" disabled={customStart > customEnd} onPress={() => { setRange('自定义'); setCustomOpen(false); }} /></Sheet>
          {group ? (
            <Card style={s.card}>
              <AppText variant="bodyLarge">包含资产</AppText>
              {[...assets, ...archivedAssets]
                .filter((item) => group.assetIds.includes(item.id))
                .map((item) => (
                  <Pressable
                    key={item.id}
                    onPress={() => router.push(`/asset/${item.id}`)}
                    style={[s.between, { paddingVertical: 18 }]}
                  >
                    <AppText>
                      {item.name}
                      {item.archivedAt ? '（已归档）' : ''}
                    </AppText>
                    <RefIcon name="enter" size={16} />
                  </Pressable>
                ))}
            </Card>
          ) : (
            <>
              <Card style={s.card}>
                <AppText variant="bodyLarge">更新记录</AppText>
                <RecordTimeline records={records} hidden={hiddenAmounts} onEdit={recordId => router.push({ pathname: '/records/[id]', params: { id: recordId } })} />
              </Card>
            </>
          )}
          <UpdateSheet
            assetId={assetId}
            visible={update}
            onClose={() => setUpdate(false)}
            onSelect={(type) =>
              router.push({
                pathname: '/records/new',
                params: { assetId, type },
              })
            }
          />
        </>
      )}
    </Screen>
  );
}
const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  between: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  name: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 20,
    marginTop: 8,
  },
  tag: { borderRadius: 5, paddingHorizontal: 5, paddingVertical: 1 },
  hero: { padding: 16, borderRadius: 16 },
  tabs: { flexDirection: 'row', marginTop: 28, borderRadius: 24, padding: 2 },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: 34,
    borderRadius: 22,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  chartEmpty: { height: 240, alignItems: 'center', justifyContent: 'center' },
  ranges: {
    flexDirection: 'row',
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 12,
  },
  range: {
    flex: 1,
    alignItems: 'center',
    borderRightWidth: StyleSheet.hairlineWidth,
    paddingVertical: 7,
  },
  card: { marginTop: 16 },
  record: { paddingTop: 22, paddingLeft: 16, marginLeft: 4, borderLeftWidth: 1 },
  timelineDot: { position: 'absolute', top: 26, left: -4, width: 7, height: 7, borderRadius: 4, borderWidth: 1 },
});
