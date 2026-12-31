import { View } from 'react-native';
import { selectedColor, selectedNumber } from '@/domain/chart-selection';
import { AppText } from './text';
interface Props {
  date: string;
  label: string;
  percent: boolean;
  rateName: string;
  rate: number | null;
  expected: number | null;
  benchmarkName: string;
  benchmark: number | null;
  assets: number | null;
  invested: number | null;
  profit: number | null;
  flow: number;
  daily: boolean;
}
export function ChartSelectionReadout(p: Props) {
  const text = { fontSize: 10, lineHeight: 14 };
  const value = (label: string, n: number | null, percent = false, signed = false) => <AppText allowFontScaling={false} style={text} weight="500" color="#5c5c5c">{label}<AppText allowFontScaling={false} style={text} color={selectedColor(n)}>{selectedNumber(n, percent, signed)}</AppText></AppText>;
  return <View testID="chart-selection-readout" accessibilityLiveRegion="polite" style={{ height: 66, marginVertical: 4, marginHorizontal: 0, paddingHorizontal: 12, borderRadius: 2, backgroundColor: '#5895d61a', justifyContent: 'center', gap: 4 }}>
    <AppText allowFontScaling={false} weight="500" style={text} color="#5c5c5c">{p.date.split('-').map(Number).map((v,i)=>`${v}${['年','月','日'][i]}`).join('')}（{p.label}）</AppText>
    {p.percent ? p.rate === null && p.expected !== null ? value('预期收益率：', p.expected, true, true) : <>
      {value(`${p.rateName}：`, p.rate, true, true)}
      {value(`${p.benchmarkName}：`, p.benchmark, true, true)}
    </> : <>
      <View style={{ flexDirection: 'row' }}><View style={{ width: '50%' }}><AppText allowFontScaling={false} style={text} color="#5c5c5c">{p.daily ? '本日' : '本周'}操作：<AppText allowFontScaling={false} style={text} color={selectedColor(p.flow)}>{p.flow === 0 ? '无' : `${p.flow > 0 ? '投入' : '转出'}${selectedNumber(Math.abs(p.flow), false)}`}</AppText></AppText></View><View style={{ width: '50%' }}>{value('资产：', p.assets)}</View></View>
      <View style={{ flexDirection: 'row' }}><View style={{ width: '50%' }}>{value('净投入：', p.invested)}</View><View style={{ width: '50%' }}>{value('累计收益：', p.profit, false, true)}</View></View>
    </>}
  </View>;
}
