import Big from 'big.js';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { isValidISODate } from '@/domain/dates';
import { isValidRecordAmount, normalizeRecordAmount } from '@/domain/money';
import type { LedgerRecord } from '@/domain/types';
import { getRecord } from '@/data/repositories';
import { useLedgerStore } from '@/state/use-ledger-store';
import { spacing } from '@/ui/theme';
import { useTheme } from '@/ui/theme-provider';
import {
  AppText,
  Button,
  Chip,
  Field,
  NavBar,
  RefIcon,
  Screen,
  SectionLabel,
  Sheet,
  ValuationInput,
} from '@/ui/components';

type Direction = 'IN' | 'OUT';

export default function EditRecordScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const recordId = String(id ?? '');
  const { colors } = useTheme();
  const record = useMemo(() => getRecord(recordId), [recordId]);

  if (!record) {
    return (
      <Screen>
        <NavBar title="编辑记录" onBack={() => router.back()} />
        <AppText variant="body" color={colors.textDescription}>
          记录不存在，可能已被删除。
        </AppText>
      </Screen>
    );
  }

  return <EditRecordForm key={recordId} record={record} />;
}

function EditRecordForm({ record }: { record: LedgerRecord }) {
  const router = useRouter();
  const { colors } = useTheme();
  const updateRecord = useLedgerStore((state) => state.updateRecord);
  const removeRecord = useLedgerStore((state) => state.removeRecord);

  const initial = new Big(record.amount);
  const [amount, setAmount] = useState(initial.abs().toFixed());
  const [businessDate, setBusinessDate] = useState(record.businessDate);
  const [direction, setDirection] = useState<Direction>(
    initial.lt(0) ? 'OUT' : 'IN',
  );
  const [note, setNote] = useState(record.note ?? '');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const submit = () => {
    if (!isValidRecordAmount(amount) || (record.type === 'TRANSFER' ? Number(amount) <= 0 : Number(amount) < 0)) {
      setError(record.type === 'TRANSFER' ? '请输入大于 0 的有效金额' : '请输入不小于 0 的有效资产金额');
      return;
    }
    if (!isValidISODate(businessDate)) {
      setError('请输入 YYYY-MM-DD 格式的有效日期');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const signed =
        record.type === 'TRANSFER' && direction === 'OUT'
          ? `-${amount}`
          : amount;
      updateRecord(record.id, {
        amount: signed,
        businessDate,
        note: note || null,
      });
      router.back();
    } catch (submitError) {
      setSubmitting(false);
      Alert.alert(
        '保存失败',
        submitError instanceof Error ? submitError.message : '请稍后重试',
      );
    }
  };

  return (
    <Screen scroll modal>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <AppText color={colors.textDescription}>取消</AppText>
        </Pressable>
        <Pressable onPress={submit} disabled={submitting}>
          <AppText color={colors.brand}>
            {submitting ? '保存中…' : '保存'}
          </AppText>
        </Pressable>
      </View>
      <View style={{ paddingTop: 16 }}>
        <SectionLabel
          icon="money"
          title={record.type === 'TOTAL_ASSETS' ? '更新资产' : '资金进出'}
        />
        {record.type === 'TRANSFER' ? (
          <View style={styles.chipRow}>
            <Chip
              label="投入"
              selected={direction === 'IN'}
              onPress={() => setDirection('IN')}
            />
            <Chip
              label="转出"
              selected={direction === 'OUT'}
              onPress={() => setDirection('OUT')}
            />
          </View>
        ) : null}
        <ValuationInput
          compact
          label={
            record.type === 'TRANSFER'
              ? direction === 'IN'
                ? '投入金额'
                : '转出金额'
              : '资产金额'
          }
          amount={amount}
          onChange={(v) => {
            setAmount(normalizeRecordAmount(v).replace(/-/g, ''));
            setError('');
          }}
          date={businessDate}
          onDateChange={setBusinessDate}
        />
        <View style={{ marginTop: 32 }}>
          <SectionLabel title="备注" icon="pen" />
          <Field
            value={note}
            onChangeText={setNote}
            placeholder="填写备注"
            multiline
            maxLength={200}
          />
        </View>
        {error ? (
          <AppText
            variant="caption"
            color={colors.danger}
            style={{ marginTop: 12 }}
          >
            {error}
          </AppText>
        ) : null}
        <Pressable
          accessibilityLabel="删除记录"
          onPress={() => setDeleting(true)}
          style={[styles.deleteRound, { backgroundColor: colors.cardMuted }]}
        >
          <RefIcon name="delete" size={24} />
        </Pressable>
      </View>
      <Sheet
        visible={deleting}
        onClose={() => setDeleting(false)}
        title="删除记录"
      >
        <AppText color={colors.textDescription} style={{ marginBottom: 24 }}>
          删除后无法恢复，确认要删除这条记录吗？
        </AppText>
        <Button
          title="确认删除"
          variant="danger"
          onPress={() => {
            try {
              removeRecord(record.id);
              setDeleting(false);
              router.back();
            } catch (e) {
              Alert.alert(
                '删除失败',
                e instanceof Error ? e.message : '请稍后重试',
              );
            }
          }}
        />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: 64,
  },
  chipRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: 16 },
  deleteRound: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 36,
  },
});
