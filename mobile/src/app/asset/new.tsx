import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { listSummaryGroups } from '@/data/summaries';
import { normalizeCreateAmount } from '@/domain/money';
import type { AssetType, Perspective } from '@/domain/types';
import { assetFormSchema } from '@/domain/validation';
import { useLedgerStore } from '@/state/use-ledger-store';
import { useTheme } from '@/ui/theme-provider';
import { withAlpha } from '@/ui/color';
import {
  AppText,
  Button,
  Chip,
  Field,
  IconButton,
  RefIcon,
  Screen,
  SectionLabel,
  NavBar,
  SelectionSheet,
  Sheet,
} from '@/ui/components';

export default function NewAssetScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const createAsset = useLedgerStore((s) => s.createAsset);
  const groups = listSummaryGroups();
  const [selectedGroups, setSelectedGroups] = useState(() =>
    groups.some((group) => group.id === 'default') ? ['default'] : [],
  );
  const [selectGroups, setSelectGroups] = useState(false);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<AssetType | null>(null);
  const [perspective, setPerspective] = useState<Perspective>('INVESTOR');
  const [note, setNote] = useState('');
  const [moreEdit, setMoreEdit] = useState<'perspective' | 'note' | 'currency' | null>(null);
  const [more, setMore] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const submit = () => {
    const parsed = assetFormSchema.safeParse({
      name,
      amount,
      type,
      perspective,
      note,
    });
    if (!parsed.success) {
      setErrors(
        Object.fromEntries(
          parsed.error.issues.map((i) => [String(i.path[0]), i.message]),
        ),
      );
      return;
    }
    setSubmitting(true);
    try {
      createAsset({
        ...parsed.data,
        groupIds: selectedGroups,
        note: note || null,
      });
      router.back();
    } catch (e) {
      setSubmitting(false);
      Alert.alert('保存失败', e instanceof Error ? e.message : '请稍后重试');
    }
  };
  return (
    <Screen
      scroll
      modal
      footer={
        <Button
          title="确定"
          onPress={submit}
          disabled={!name.trim() || !amount || !type}
          loading={submitting}
        />
      }
    >
      <View style={[s.intro, { backgroundColor: withAlpha(colors.brand, 0.08) }]}>
      <View style={s.close}>
        <IconButton name="closeCircle" label="取消" onPress={() => router.back()} />
      </View>
      <AppText weight="500" style={s.title}>
        添加投资资产
      </AppText>
      <AppText variant="caption" color={colors.textSub} style={s.exampleLabel}>
        参考示例
      </AppText>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
        style={{ flexGrow: 0, marginHorizontal: -16 }}
      >
        <View style={{ paddingHorizontal: 16, gap: 8 }}>
          {[
            ['长钱账户', '余额宝', '固收+组合', '雪球基金'],
            ['招商银行理财', '券商账户', '海外资产', '天天基金'],
          ].map((row, i) => (
            <View key={i} style={s.examples}>
              {row.map((example) => (
                <Pressable
                  key={example}
                  onPress={() => setName(example)}
                  style={[s.example, { backgroundColor: colors.card }]}
                >
                  <AppText variant="caption" color={colors.textDescription}>
                    {example}
                  </AppText>
                  <AppText
                    variant="caption"
                    color={colors.textSub}
                    style={{ marginTop: 0 }}
                  >
                    金额 ****
                  </AppText>
                </Pressable>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
      </View>
      <View style={[s.form, { backgroundColor: colors.card }]}>
        <View>
          <SectionLabel title="资产名称" icon="pen" />
          <Field
            value={name}
            onChangeText={setName}
            placeholder="取个名字吧"
            maxLength={30}
            error={errors.name}
            accessibilityLabel="资产名称"
          />
        </View>
        <View>
          <SectionLabel title="当前资产金额" icon="card" />
          <Field
            value={amount}
            onChangeText={(v) => setAmount(normalizeCreateAmount(v))}
            placeholder="输入金额"
            keyboardType="decimal-pad"
            inputMode="decimal"
            error={errors.amount}
            accessibilityLabel="当前资产金额"
          />
        </View>
        <View>
          <SectionLabel title="资产类型" icon="type" />
          <View style={s.choices}>
            {(
              [
                { value: 'SPARE', label: '活钱' },
                { value: 'STEADY', label: '稳健' },
                { value: 'LONGTERM', label: '长期' },
              ] as const
            ).map((o) => (
              <View key={o.value} style={{ flex: 1 }}>
                <Chip
                  label={o.label}
                  selected={type === o.value}
                  onPress={() => setType(o.value)}
                />
              </View>
            ))}
          </View>
          {errors.type ? (
            <AppText color={colors.danger} variant="caption">
              请选择资产类型
            </AppText>
          ) : null}
        </View>
        <Pressable style={s.more} onPress={() => setMore(true)}>
          <AppText variant="footnote" color={colors.textDescription}>
            币种等更多设置
          </AppText>
          <RefIcon name="enter" size={16} />
        </Pressable>
      </View>
      <Modal visible={more} animationType="slide" onRequestClose={() => setMore(false)}>
      <Screen scroll><NavBar onBack={() => setMore(false)} right={<Pressable onPress={() => setMore(false)}><AppText color={colors.brand}>保存</AppText></Pressable>} />
      <View style={{ paddingTop: 24 }}>
        {[
          { label: '币种', value: '人民币', action: () => setMoreEdit('currency') },
          { label: '观察视角', value: perspective === 'INVESTOR' ? '个人投资者' : '基金经理', action: () => setMoreEdit('perspective') },
          { label: '所属汇总', value: `已选择 ${selectedGroups.length} 个`, action: () => setSelectGroups(true) },
          { label: '备注', value: note || '添加备注', action: () => setMoreEdit('note') },
        ].map(row => <Pressable key={row.label} onPress={row.action} style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 24 }}><AppText>{row.label}</AppText><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '65%' }}><AppText numberOfLines={1} color={row.label === '备注' && !note ? colors.textSub : colors.text}>{row.value}</AppText><RefIcon name={row.label === '备注' ? 'edit' : 'enter'} size={16} /></View></Pressable>)}
      </View></Screen>
      <SelectionSheet visible={selectGroups} title="所属汇总" multiple selected={selectedGroups}
        options={groups.map(group => ({ id: group.id, label: group.name }))}
        onClose={() => setSelectGroups(false)} onConfirm={setSelectedGroups} />
      <SelectionSheet visible={moreEdit === 'perspective'} title="观察视角" selected={[perspective]} options={[{ id: 'INVESTOR', label: '个人投资者' }, { id: 'MANAGER', label: '基金经理' }]} onClose={() => setMoreEdit(null)} onConfirm={ids => setPerspective(ids[0] as Perspective)} />
      <SelectionSheet visible={moreEdit === 'currency'} title="币种" selected={['CNY']} options={[{ id: 'CNY', label: '人民币' }]} onClose={() => setMoreEdit(null)} onConfirm={() => {}} />
      <Sheet visible={moreEdit === 'note'} onClose={() => setMoreEdit(null)} title="备注"><Field value={note} onChangeText={setNote} placeholder="添加备注" multiline maxLength={200} /><Button title="确定" onPress={() => setMoreEdit(null)} style={{ marginTop: 24 }} /></Sheet>
      </Modal>
    </Screen>
  );
}
const s = StyleSheet.create({
  intro: { marginHorizontal: -16, paddingHorizontal: 16, paddingBottom: 42, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  close: { alignItems: 'flex-end', height: 48, justifyContent: 'center', transform: [{ translateY: 14 }] },
  title: { fontSize: 26, lineHeight: 40, marginTop: 12 },
  exampleLabel: { marginTop: 8, marginBottom: 8 },
  examples: { flexDirection: 'row', gap: 8 },
  example: { paddingVertical: 8, paddingHorizontal: 20, borderRadius: 10 },
  form: { gap: 28, paddingTop: 24, paddingBottom: 40, marginTop: -24, marginHorizontal: -16, paddingHorizontal: 16, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  choices: { flexDirection: 'row', gap: 12 },
  more: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    alignItems: 'center',
    gap: 4,
    paddingTop: 4,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 32,
    paddingTop: 8,
  },
});
