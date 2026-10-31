import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import {
  deleteSummaryGroup,
  getSummaryGroup,
  saveSummaryGroup,
  type SummarySettings,
} from '@/data/summaries';
import { useLedgerStore } from '@/state/use-ledger-store';
import { useTheme } from '@/ui/theme-provider';
import {
  AppText,
  Button,
  Chip,
  Field,
  NavBar,
  RefIcon,
  Screen,
  Sheet,
} from '@/ui/components';

export default function SummarySettingsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const group = getSummaryGroup(String(id));
  const { assets, archivedAssets } = useLedgerStore();
  const [name, setName] = useState(group?.name ?? '');
  const [members, setMembers] = useState(group?.assetIds ?? []);
  const [settings, setSettings] = useState<SummarySettings>(
    group?.settings ?? {
      expectedReturn: '10',
      futureYears: 3,
      perspective: 'INVESTOR',
    },
  );
  const [edit, setEdit] = useState<
    'name' | 'members' | 'expected' | 'future' | 'perspective' | 'delete'
  >('name');
  const [open, setOpen] = useState(false);
  if (!group)
    return (
      <Screen>
        <NavBar title="汇总设置" onBack={() => router.back()} />
        <AppText>汇总不存在</AppText>
      </Screen>
    );
  const show = (field: typeof edit) => {
    setEdit(field);
    setOpen(true);
  };
  const save = () => {
    try {
      saveSummaryGroup(group.id, name, members, settings);
      router.back();
    } catch (e) {
      Alert.alert('保存失败', e instanceof Error ? e.message : '请稍后重试');
    }
  };
  return (
    <Screen scroll>
      <NavBar
        title="汇总设置"
        onBack={() => router.back()}
        right={
          <Pressable onPress={save}>
            <AppText color={colors.brand}>保存</AppText>
          </Pressable>
        }
      />
      <View style={{ paddingTop: 8 }}>
        {(
          [
            { title: '汇总名称', value: name, field: 'name' },
            {
              title: '包含资产',
              value: `已选择 ${members.length} 个`,
              field: 'members',
            },
            {
              title: '预期年化收益率',
              value: `${settings.expectedReturn}%`,
              field: 'expected',
            },
            {
              title: '未来展示时间',
              value: `${settings.futureYears} 年`,
              field: 'future',
            },
            {
              title: '观察视角',
              value:
                settings.perspective === 'INVESTOR' ? '个人投资者' : '基金经理',
              field: 'perspective',
            },
          ] as const
        ).map((row) => (
          <Pressable
            key={row.field}
            onPress={() => show(row.field)}
            style={{
              height: 56,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 20,
            }}
          >
            <AppText color={colors.textDescription}>{row.title}</AppText>
            <View
              style={{
                flexDirection: 'row',
                gap: 8,
                alignItems: 'center',
                flexShrink: 1,
              }}
            >
              <AppText numberOfLines={1} style={{ flexShrink: 1 }}>
                {row.value}
              </AppText>
              <RefIcon
                name={row.field === 'name' ? 'pen' : 'enter'}
                size={16}
              />
            </View>
          </Pressable>
        ))}
      </View>
      <Button
        title="删除汇总"
        variant="secondary"
        style={{ marginHorizontal: 40, marginTop: 64 }}
        onPress={() => show('delete')}
      />
      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        title={edit === 'delete' ? '删除汇总' : '汇总设置'}
      >
        {edit === 'name' ? (
          <Field
            value={name}
            onChangeText={setName}
            placeholder="汇总名称"
            maxLength={30}
          />
        ) : edit === 'members' ? (
          [...assets, ...archivedAssets].map((asset) => {
            const checked = members.includes(asset.id);
            return (
              <Pressable
                key={asset.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked }}
                onPress={() =>
                  setMembers((current) =>
                    checked
                      ? current.filter((member) => member !== asset.id)
                      : [...current, asset.id],
                  )
                }
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  minHeight: 60,
                }}
              >
                <AppText style={{ flex: 1 }}>
                  {asset.name}
                  {asset.archivedAt ? '（已归档）' : ''}
                </AppText>
                {checked ? (
                  <RefIcon name="checked" size={20} />
                ) : (
                  <View
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: colors.separator,
                    }}
                  />
                )}
              </Pressable>
            );
          })
        ) : edit === 'expected' ? (
          <Field
            label="预期年化收益率 (%)"
            keyboardType="decimal-pad"
            value={settings.expectedReturn}
            onChangeText={(value) =>
              setSettings({
                ...settings,
                expectedReturn: value.replace(/[^0-9.]/g, ''),
              })
            }
          />
        ) : edit === 'future' ? (
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {[1, 3, 5, 10].map((year) => (
              <Chip
                key={year}
                label={`${year} 年`}
                selected={settings.futureYears === year}
                onPress={() => setSettings({ ...settings, futureYears: year })}
              />
            ))}
          </View>
        ) : edit === 'perspective' ? (
          <View style={{ flexDirection: 'row', gap: 8 }}>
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
        ) : (
          <AppText color={colors.textDescription}>
            仅删除汇总分组，资产和历史记录会保留。
          </AppText>
        )}
        <Button
          title={edit === 'delete' ? '确认删除' : '确定'}
          variant={edit === 'delete' ? 'danger' : 'primary'}
          style={{ marginTop: 24 }}
          onPress={() => {
            if (edit === 'delete') {
              deleteSummaryGroup(group.id);
              setOpen(false);
              router.dismissTo('/');
            } else setOpen(false);
          }}
        />
      </Sheet>
    </Screen>
  );
}
