import Big from 'big.js';
import { Pressable, View } from 'react-native';
import { sortRecords } from '@/domain/ledger';
import type { LedgerRecord } from '@/domain/types';
import { formatAmount } from '@/domain/money';
import { useTheme } from '../theme-provider';
import { AppText, AmountText } from './text';

export function RecordTimeline({ records, hidden, onEdit }: { records: LedgerRecord[]; hidden: boolean; onEdit: (id: string) => void }) {
  const { colors } = useTheme();
  const groups = new Map<string, LedgerRecord[]>();
  [...sortRecords(records)].reverse().forEach(record => groups.set(record.businessDate, [...(groups.get(record.businessDate) ?? []), record]));
  return <View style={{ marginTop: 24 }}>{[...groups].map(([date, items]) => <View key={date} style={{ marginLeft: 4, paddingLeft: 16, paddingBottom: 24, borderLeftWidth: 1, borderColor: colors.chip }}>
    <View style={{ position: 'absolute', left: -4, top: 4, width: 7, height: 7, borderRadius: 4, borderWidth: 1, borderColor: colors.separator, backgroundColor: colors.card }} />
    <AppText variant="caption" color={colors.textSub}>{date.replace('-', '年').replace('-', '月')}日</AppText>
    {items.map(record => <Pressable key={record.id} onPress={() => onEdit(record.id)} accessibilityLabel={`编辑${date}记录`} style={{ marginTop: 12, padding: 14, borderRadius: 8, backgroundColor: colors.cardMuted }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}><AppText variant="footnote">{record.type === 'TOTAL_ASSETS' ? '当天资产金额' : new Big(record.amount).gte(0) ? '投入' : '转出'}</AppText><AmountText size={14} value={hidden ? '****' : formatAmount(record.amount)} /></View>
      {record.note ? <AppText variant="caption" color={colors.textDescription} style={{ marginTop: 12 }}>{record.note}</AppText> : null}
    </Pressable>)}
  </View>)}</View>;
}
