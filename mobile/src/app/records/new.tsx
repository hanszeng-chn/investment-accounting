import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { todayISO } from '@/domain/dates';
import { summarize } from '@/domain/ledger';
import {
  formatAmount,
  isValidRecordAmount,
  normalizeRecordAmount,
} from '@/domain/money';
import { useLedgerStore } from '@/state/use-ledger-store';
import { useTheme } from '@/ui/theme-provider';
import {
  AppText,
  Button,
  DashedButton,
  DateField,
  Field,
  IconButton,
  NavBar,
  Popover,
  RefIcon,
  Screen,
  SectionLabel,
  Sheet,
  ValuationInput,
  SelectionSheet,
} from '@/ui/components';

type Flow = {
  amount: string;
  date: string;
  direction: 'IN' | 'OUT';
  note: string;
  targetAssetId?: string;
};
export default function NewRecordScreen() {
  const params = useLocalSearchParams<{ assetId?: string; type?: string }>();
  return <NewRecordForm key={`${params.assetId}:${params.type}`} />;
}
function NewRecordForm() {
  const router = useRouter();
  const params = useLocalSearchParams<{ assetId?: string; type?: string }>();
  const assetId = String(params.assetId ?? '');
  const { colors } = useTheme();
  const { assets, archivedAssets, recordsByAsset } = useLedgerStore();
  const asset = [...assets, ...archivedAssets].find((a) => a.id === assetId);
  const summary = summarize(recordsByAsset[assetId] ?? []);
  const withFlow = params.type === 'TRANSFER';
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState('');
  const [flows, setFlows] = useState<Flow[]>([]);
  const [flowTypeOpen, setFlowTypeOpen] = useState(false);
  const [targetOpen, setTargetOpen] = useState(false);
  const [flowTypeTop, setFlowTypeTop] = useState(0);
  const [editingFlow, setEditingFlow] = useState<number | null>(null);
  const [open, setOpen] = useState(withFlow);
  const [draft, setDraft] = useState<Flow>({
    amount: '',
    date: todayISO(),
    direction: 'IN',
    note: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submit = () => {
    if (!asset) return;
    if (!isValidRecordAmount(amount) || Number(amount) < 0) {
      setError('请输入不小于 0 的有效资产金额');
      return;
    }
    if (flows.some((f) => f.date > date)) {
      setError('当前资产金额的日期不能早于资金进出日期');
      return;
    }
    setSubmitting(true);
    try {
      // Save the flow entries and closing valuation together to avoid partial updates.
      useLedgerStore.getState().addRecordBatch([
        ...flows.map((f) => ({
          assetId,
          type: 'TRANSFER' as const,
          amount: f.direction === 'OUT' ? `-${f.amount}` : f.amount,
          businessDate: f.date,
          note: f.note || null,
          transferTargetAssetId: f.targetAssetId,
        })),
        {
          assetId,
          type: 'TOTAL_ASSETS' as const,
          amount,
          businessDate: date,
          note: note || null,
        },
      ]);
      router.back();
    } catch (e) {
      setSubmitting(false);
      Alert.alert('保存失败', e instanceof Error ? e.message : '请稍后重试');
    }
  };
  return (
    <Screen
      scroll
      footer={
        <Button
          title="完成"
          onPress={submit}
          loading={submitting}
          disabled={!asset || !amount || (withFlow && flows.length === 0)}
        />
      }
    >
      <NavBar
        title={asset?.name ?? '资产不存在'}
        onBack={() => router.back()}
      />
      <View style={s.content}>
        {withFlow ? (
          <View style={{ marginBottom: 32 }}>
            <SectionLabel icon="flow" title="资金进出" />
            {flows.map((f, i) => (
              <Pressable
                onPress={() => {
                  setEditingFlow(i);
                  setDraft(f);
                  setOpen(true);
                }}
                key={i}
                style={[s.flow, { backgroundColor: colors.cardMuted }]}
              >
                <View>
                  <AppText>
                    {f.targetAssetId ? `转出到 ${assets.find(a => a.id === f.targetAssetId)?.name ?? '已有资产'}` : f.direction === 'IN' ? '投入' : '转出'}　
                    {formatAmount(f.amount)}
                  </AppText>
                  <AppText variant="caption" color={colors.textDescription}>
                    {f.date}
                  </AppText>
                </View>
                <Pressable
                  onPress={() => setFlows(flows.filter((_, j) => i !== j))}
                >
                  <AppText color={colors.textSub}>移除</AppText>
                </Pressable>
              </Pressable>
            ))}
            <DashedButton
              title="添加进出记录"
              onPress={() => {
                setEditingFlow(null);
                setDraft({ amount: '', date, direction: 'IN', note: '' });
                setOpen(true);
              }}
            />
          </View>
        ) : null}
        <SectionLabel icon="money" title="当前资产金额" />
        <ValuationInput
          amount={amount}
          onChange={(v) => {
            setAmount(normalizeRecordAmount(v).replace(/-/g, ''));
            setError('');
          }}
          date={date}
          onDateChange={setDate}
          previous={
            summary.currentValue
              ? formatAmount(summary.currentValue)
              : undefined
          }
        />
        <View style={{ marginTop: 16 }}>
          <Field
            value={note}
            onChangeText={setNote}
            placeholder="填写备注"
            multiline
            maxLength={200}
            accessibilityLabel="备注"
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
      </View>
      <Sheet
        visible={open}
        onClose={() => {
          setFlowTypeOpen(false);
          setOpen(false);
        }}
        header={
          <View style={{ flex: 1, alignItems: 'center' }}>
            <AppText variant="title">添加资金进出</AppText>
            <View style={{ position: 'absolute', right: 0, top: -5 }}>
              <IconButton
                name="closeCircle"
                label="关闭"
                onPress={() => setOpen(false)}
              />
            </View>
          </View>
        }
      >
        <View style={s.pair}>
          <View style={[s.box, { backgroundColor: colors.cardMuted }]}>
            <SectionLabel title="日期" icon="date" />
            <DateField
              plain
              value={draft.date}
              onChange={(v) => setDraft({ ...draft, date: v })}
            />
          </View>
          <View style={[s.box, { backgroundColor: colors.cardMuted }]}>
            <SectionLabel title="资金进出" icon="flow" />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="选择资金进出类型"
              onPress={(event) => {
                setFlowTypeTop(event.nativeEvent.pageY + 20);
                setFlowTypeOpen(true);
              }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                minHeight: 36,
              }}
            >
              <AppText variant="bodyLarge">
                {draft.targetAssetId ? '转出到已有资产' : draft.direction === 'IN' ? '投入' : '转出'}
              </AppText>
              <RefIcon name="enter" size={16} />
            </Pressable>
            <Popover
              menuWidth={160}
              visible={flowTypeOpen}
              top={flowTypeTop}
              align="right"
              onClose={() => setFlowTypeOpen(false)}
            >
              {(['IN', 'OUT'] as const).map((direction) => (
                <Pressable
                  key={direction}
                  onPress={() => {
                    setDraft({ ...draft, direction, targetAssetId: undefined });
                    setFlowTypeOpen(false);
                  }}
                  style={{ height: 52, justifyContent: 'center' }}
                >
                  <AppText
                    color={
                      draft.direction === direction ? colors.brand : colors.text
                    }
                  >
                    {direction === 'IN' ? '投入' : '转出'}
                  </AppText>
                </Pressable>
              ))}
              <Pressable onPress={() => { setFlowTypeOpen(false); setTargetOpen(true); }} style={{ height: 52, justifyContent: 'center' }}><AppText variant="footnote">转出到已有资产</AppText></Pressable>
            </Popover>
          </View>
        </View>
        {draft.targetAssetId ? <AppText variant="footnote" color={colors.brand} style={{ marginBottom: 16 }}>转入资产：{assets.find(a => a.id === draft.targetAssetId)?.name}</AppText> : null}
        <Field
          inlineLabel={draft.direction === 'IN' ? '投入金额' : '转出金额'}
          value={draft.amount}
          onChangeText={(v) =>
            setDraft({
              ...draft,
              amount: normalizeRecordAmount(v).replace(/-/g, ''),
            })
          }
          placeholder="点击输入金额"
          keyboardType="decimal-pad"
          inputMode="decimal"
        />
        <View style={{ marginVertical: 16 }}>
          <Field
            value={draft.note}
            onChangeText={(v) => setDraft({ ...draft, note: v })}
            placeholder="填写备注"
            maxLength={200}
            accessibilityLabel="资金进出备注"
            multiline
          />
        </View>
        <Button
          title="确定"
          disabled={
            !isValidRecordAmount(draft.amount) || Number(draft.amount) <= 0
          }
          onPress={() => {
            setFlows((current) =>
              editingFlow === null
                ? [...current, draft]
                : current.map((flow, index) =>
                    index === editingFlow ? draft : flow,
                  ),
            );
            setDraft({ ...draft, amount: '', note: '' });
            setOpen(false);
          }}
        />
      </Sheet>
      <SelectionSheet visible={targetOpen} title="选择转入资产" options={assets.filter(a => a.id !== assetId).map(a => ({ id: a.id, label: a.name }))} selected={draft.targetAssetId ? [draft.targetAssetId] : []} onClose={() => setTargetOpen(false)} onConfirm={ids => { if (ids[0]) setDraft({ ...draft, direction: 'OUT', targetAssetId: ids[0] }); }} />
    </Screen>
  );
}
const s = StyleSheet.create({
  content: { paddingTop: 28 },
  pair: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  box: { flex: 1, borderRadius: 12, padding: 10 },
  flow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
  },
});
