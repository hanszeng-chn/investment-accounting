import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { saveSummaryGroup, type SummarySettings } from '@/data/summaries';
import { useLedgerStore } from '@/state/use-ledger-store';
import { useTheme } from '@/ui/theme-provider';
import {
  AppText,
  Button,
  Chip,
  Field,
  IconButton,
  RefIcon,
  Screen,
  SectionLabel,
  Sheet,
} from '@/ui/components';

export default function NewGroupScreen() {
  const router = useRouter();
  const { colors, scheme } = useTheme();
  const { assets: activeAssets, archivedAssets } = useLedgerStore();
  const assets = [...activeAssets, ...archivedAssets];
  const [name, setName] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [more, setMore] = useState(false);
  const [settings, setSettings] = useState<SummarySettings>({
    expectedReturn: '10',
    futureYears: 3,
    perspective: 'INVESTOR',
  });
  const [saving, setSaving] = useState(false);
  const save = () => {
    if (!name.trim() || selected.length === 0 || saving) return;
    setSaving(true);
    try {
      saveSummaryGroup(undefined, name, selected, settings);
      router.back();
    } catch (error) {
      setSaving(false);
      Alert.alert(
        '保存失败',
        error instanceof Error ? error.message : '请稍后重试',
      );
    }
  };
  return (
    <Screen
      scroll
      padded={false}
      footer={
        <Button
          title="确定"
          disabled={!name.trim() || selected.length === 0}
          loading={saving}
          onPress={save}
        />
      }
    >
      <View
        style={[
          s.intro,
          { backgroundColor: scheme === 'dark' ? '#20213A' : '#F0F1FF' },
        ]}
      >
        <View style={s.close}>
          <IconButton name="closeCircle" label="关闭" onPress={() => router.back()} />
        </View>
        <AppText weight="500" style={s.title}>
          添加汇总
        </AppText>
        <AppText
          color={colors.textSub}
          variant="footnote"
          style={{ marginTop: 20, marginBottom: 12 }}
        >
          参考示例
        </AppText>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
          style={{ marginHorizontal: -16, flexGrow: 0 }}
        >
          <View style={{ paddingHorizontal: 16, gap: 8 }}>
            {[
              ['我的钱', '帮父母管钱', '给孩子存的钱', '心愿清单'],
              ['长期投资', '稳健投资', '活钱投资', '海外资产'],
            ].map((row, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
                {row.map((example) => (
                  <Pressable
                    key={example}
                    onPress={() => setName(example)}
                    style={[s.example, { backgroundColor: colors.card }]}
                  >
                    <AppText color={colors.textSub}>{example}</AppText>
                    <AppText variant="caption" color={colors.textSub}>
                      金额 ****
                    </AppText>
                  </Pressable>
                ))}
              </View>
            ))}
          </View>
        </ScrollView>
      </View>
      <View style={[s.form, { backgroundColor: colors.pageBg }]}>
        <SectionLabel title="汇总名称" icon="pen" />
        <Field
          value={name}
          onChangeText={setName}
          placeholder="取个名字吧"
          maxLength={30}
          accessibilityLabel="汇总名称"
        />
        <View style={{ marginTop: 32 }}>
          <SectionLabel title="包含资产" icon="card" />
        </View>
        {assets.map((asset) => {
          const checked = selected.includes(asset.id);
          return (
            <Pressable
              key={asset.id}
              accessibilityRole="checkbox"
              accessibilityLabel={asset.name}
              accessibilityState={{ checked }}
              onPress={() =>
                setSelected((current) =>
                  checked
                    ? current.filter((id) => id !== asset.id)
                    : [...current, asset.id],
                )
              }
              style={[s.asset, { backgroundColor: colors.cardMuted }]}
            >
              <AppText style={{ flex: 1 }} numberOfLines={1}>
                {asset.name}
                {asset.archivedAt ? '（已归档）' : ''}
              </AppText>
              {checked ? (
                <RefIcon name="checked" size={20} />
              ) : (
                <View style={[s.circle, { borderColor: colors.textSub }]} />
              )}
            </Pressable>
          );
        })}
        <Pressable style={s.more} onPress={() => setMore(true)}>
          <AppText color={colors.textDescription}>更多设置</AppText>
          <RefIcon name="enter" size={16} />
        </Pressable>
      </View>
      <Sheet visible={more} onClose={() => setMore(false)} title="更多设置">
        <Field
          label="预期年化收益率 (%)"
          value={settings.expectedReturn}
          onChangeText={(value) =>
            setSettings({
              ...settings,
              expectedReturn: value.replace(/[^0-9.]/g, ''),
            })
          }
          keyboardType="decimal-pad"
        />
        <View style={{ marginTop: 24 }}>
          <SectionLabel title="未来展示时间" />
          <View style={s.choices}>
            {[1, 3, 5, 10].map((year) => (
              <Chip
                key={year}
                label={`${year} 年`}
                selected={settings.futureYears === year}
                onPress={() => setSettings({ ...settings, futureYears: year })}
              />
            ))}
          </View>
        </View>
        <View style={{ marginVertical: 24 }}>
          <SectionLabel title="观察视角" />
          <View style={s.choices}>
            <Chip
              label="个人投资者"
              selected={settings.perspective === 'INVESTOR'}
              onPress={() =>
                setSettings({ ...settings, perspective: 'INVESTOR' })
              }
            />
            <Chip
              label="基金经理"
              selected={settings.perspective === 'MANAGER'}
              onPress={() =>
                setSettings({ ...settings, perspective: 'MANAGER' })
              }
            />
          </View>
        </View>
        <Button title="保存" onPress={() => setMore(false)} />
      </Sheet>
    </Screen>
  );
}
const s = StyleSheet.create({
  intro: { paddingHorizontal: 16, paddingBottom: 32 },
  close: { height: 48, alignItems: 'flex-end', justifyContent: 'center' },
  title: { fontSize: 26, lineHeight: 40, marginTop: 12 },
  example: {
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 20,
    minWidth: 110,
  },
  form: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 16,
    paddingTop: 24,
    marginTop: -8,
  },
  asset: {
    minHeight: 64,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    marginBottom: 10,
  },
  circle: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5 },
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 16,
    paddingVertical: 12,
  },
  choices: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
});
