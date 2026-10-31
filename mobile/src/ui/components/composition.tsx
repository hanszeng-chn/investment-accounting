import Big from 'big.js';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { summarize } from '@/domain/ledger';
import type { LedgerRecord } from '@/domain/types';
import { formatAmount } from '@/domain/money';
import { amountColor } from '../reporting';
import { useTheme } from '../theme-provider';
import { AppText, AmountText } from './text';

export function Composition({ records, hidden }: { records: LedgerRecord[]; hidden: boolean }) {
  const { colors } = useTheme();
  const summary = summarize(records);
  const incoming = records.filter(r => r.type === 'TRANSFER' && new Big(r.amount).gt(0)).reduce((s, r) => s.plus(r.amount), new Big(0));
  const outgoing = records.filter(r => r.type === 'TRANSFER' && new Big(r.amount).lt(0)).reduce((s, r) => s.plus(r.amount), new Big(0)).abs();
  const node = (label: string, value: string | null, signed = false) => <View style={{ flex: 1, borderRadius: 8, backgroundColor: colors.cardMuted, paddingVertical: 16, alignItems: 'center', gap: 8 }}>
    <AppText variant="caption" color={colors.textDescription}>{label}</AppText>
    <AmountText size={13} color={signed ? amountColor(value, colors) : colors.text} value={hidden ? '****' : value === null ? '暂无' : `${signed && new Big(value).gt(0) ? '+' : ''}${formatAmount(value)}`} />
  </View>;
  return <View style={{ marginTop: 24 }}>
    <View style={{ flexDirection: 'row', gap: 8, marginHorizontal: 52 }}>{node('投入', incoming.toFixed(2), true)}{node('转出', outgoing.toFixed(2))}</View>
    <Svg width="100%" height={36} viewBox="0 0 320 36"><Path d="M110 0 Q110 18 160 36 M210 0 Q210 18 160 36" fill="none" stroke={colors.chip} strokeWidth={2} /></Svg>
    <View style={{ flexDirection: 'row', gap: 8 }}>{node('期初金额', summary.initialPrincipal)}{node('净投入', summary.netInvested, true)}{node('收益', summary.profit, true)}</View>
    <Svg width="100%" height={40} viewBox="0 0 320 40"><Path d="M50 0 Q50 20 160 40 M160 0 L160 40 M270 0 Q270 20 160 40" fill="none" stroke={colors.chip} strokeWidth={2} /></Svg>
    <View style={{ marginHorizontal: 104 }}>{node('期末金额', summary.currentValue)}</View>
  </View>;
}
