import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { listSummaryGroups, setAssetSummaryGroups } from '@/data/summaries';
import { getAssetOptions, saveAssetOptions, validateAssetOptions } from '@/data/asset-options';
import { exportExcelFile } from '@/data/excel-service';
import { ASSET_TYPE_LABELS, PERSPECTIVE_LABELS } from '@/domain/types';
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
  SelectionSheet,
} from '@/ui/components';

export default function AssetSettingsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { assets, archivedAssets, updateAsset, archiveAsset, removeAsset } =
    useLedgerStore();
  const asset = [...assets, ...archivedAssets].find((a) => a.id === id);
  const groups = listSummaryGroups();
  const [selectedGroups, setSelectedGroups] = useState(() =>
    groups
      .filter((group) => group.assetIds.includes(String(id)))
      .map((group) => group.id),
  );
  const [editorOpen, setEditorOpen] = useState(false);
  const [options, setOptions] = useState(() => getAssetOptions(String(id)));
  const [name, setName] = useState(asset?.name ?? '');
  const [note, setNote] = useState(asset?.note ?? '');
  const [type, setType] = useState(asset?.type ?? 'LONGTERM');
  const [perspective, setPerspective] = useState(
    asset?.perspective ?? 'INVESTOR',
  );
  const [edit, setEdit] = useState<
    | 'name'
    | 'note'
    | 'type'
    | 'groups'
    | 'perspective'
    | 'archive'
    | 'delete'
    | 'horizon'
    | 'expectedReturn'
    | 'target'
    | 'export'
    | 'currency'
    | null
  >(null);
  const [error, setError] = useState('');
  if (!asset)
    return (
      <Screen>
        <NavBar title="资产设置" onBack={() => router.back()} />
        <AppText>资产不存在</AppText>
      </Screen>
    );
  const save = () => {
    if (!name.trim()) {
      setError('请填写资产名称');
      setEdit('name');
      return;
    }
    try {
      validateAssetOptions(options);
      updateAsset(asset.id, {
        name: name.trim(),
        note: note.trim() || null,
        type,
        perspective,
      });
      setAssetSummaryGroups(asset.id, selectedGroups);
      saveAssetOptions(asset.id, options);
      router.back();
    } catch (e) {
      Alert.alert('保存失败', e instanceof Error ? e.message : '请稍后重试');
    }
  };
  return (
    <Screen scroll>
      <NavBar
        onBack={() => router.back()}
        right={
          <Pressable onPress={save}>
            <AppText color={colors.brand}>保存</AppText>
          </Pressable>
        }
      />
      <View style={{ paddingTop: 20 }}>
        {(
          [
            { label: '名称', value: name, key: 'name' },
            { label: '备注', value: note || '添加备注', key: 'note' },
            { label: '类型', value: ASSET_TYPE_LABELS[type], key: 'type' },
            { label: '币种', value: '人民币', key: 'currency' },
            { label: '预期投资时间', value: `${options.horizon} 年${options.horizon >= 3 ? '以上' : ''}`, key: 'horizon' },
            { label: '预期年化收益率', value: `${options.expectedReturn}%`, key: 'expectedReturn' },
            {
              label: '所属汇总',
              value: `已选择 ${selectedGroups.length} 个`,
              key: 'groups',
            },
            {
              label: '观察视角',
              value: PERSPECTIVE_LABELS[perspective],
              key: 'perspective',
            },
            { label: '目标规划', value: options.target ? `目标 ${options.target} 元` : '创建规划', key: 'target' },
            { label: '导出记录', value: '', key: 'export' },
          ] as const
        ).map((row) => (
          <Pressable
            key={row.label}
            disabled={!row.key}
            onPress={() => {
              if (row.key === 'export') { void exportExcelFile(asset.id).catch(e => Alert.alert('导出失败', String(e))); return; }
              setEdit(row.key);
              setEditorOpen(true);
            }}
            style={s.row}
          >
            <AppText>{row.label}</AppText>
            <View style={s.value}>
              <AppText
                color={row.key === 'note' && !note ? colors.textSub : colors.text}
                numberOfLines={1}
                style={{ flexShrink: 1 }}
              >
                {row.value}
              </AppText>
              {row.key ? (
                <RefIcon
                  name={
                    row.key === 'name' || row.key === 'note' ? 'edit' : 'enter'
                  }
                  size={16}
                />
              ) : null}
            </View>
          </Pressable>
        ))}
      </View>
      <View style={s.actions}>
        <Pressable
          style={[s.action, { backgroundColor: colors.cardMuted }]}
          onPress={() => {
            setEdit('archive');
            setEditorOpen(true);
          }}
        >
          <AppText color={colors.brand}>
            {asset.archivedAt ? '取消归档' : '归档资产'}
          </AppText>
        </Pressable>
        <Pressable
          style={[s.action, { backgroundColor: colors.cardMuted }]}
          onPress={() => {
            setEdit('delete');
            setEditorOpen(true);
          }}
        >
          <AppText color={colors.danger}>删除</AppText>
        </Pressable>
      </View>
      <Sheet
        visible={editorOpen && edit !== 'groups' && edit !== 'currency'}
        onClose={() => setEditorOpen(false)}
        title={
          edit === 'archive'
            ? asset.archivedAt
              ? '取消归档'
              : '归档资产'
            : edit === 'delete'
              ? '删除资产'
              : edit === 'expectedReturn' ? '预期年化收益率' : edit === 'horizon' ? '预期投资时间' : edit === 'target' ? '目标规划' : edit === 'name' ? '名称' : edit === 'note' ? '备注' : edit === 'type' ? '资产类型' : '观察视角'
        }
      >
        {edit === 'expectedReturn' || edit === 'target' ? (
          <Field value={edit === 'target' ? options.target : options.expectedReturn} onChangeText={value => setOptions({ ...options, [edit]: value.replace(/[^0-9.]/g, '') })} keyboardType="decimal-pad" label={edit === 'target' ? '目标金额（元）' : '预期年化收益率（%）'} />
        ) : edit === 'horizon' ? (
          <View style={s.choices}>{[1, 3, 5, 10].map(year => <Chip key={year} label={`${year} 年`} selected={options.horizon === year} onPress={() => setOptions({ ...options, horizon: year })} />)}</View>
        ) : edit === 'name' ? (
          <Field
            value={name}
            onChangeText={setName}
            placeholder="资产名称"
            maxLength={30}
            error={error}
            autoFocus
          />
        ) : edit === 'note' ? (
          <Field
            value={note}
            onChangeText={setNote}
            placeholder="添加备注"
            multiline
            maxLength={200}
            autoFocus
          />
        ) : edit === 'groups' ? (
          groups.map((group) => (
            <Pressable
              key={group.id}
              onPress={() =>
                setSelectedGroups((current) =>
                  current.includes(group.id)
                    ? current.filter((item) => item !== group.id)
                    : [...current, group.id],
                )
              }
              accessibilityRole="checkbox"
              accessibilityState={{
                checked: selectedGroups.includes(group.id),
              }}
              style={{
                height: 56,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <AppText>{group.name}</AppText>
              {selectedGroups.includes(group.id) ? (
                <RefIcon name="checked" size={20} />
              ) : null}
            </Pressable>
          ))
        ) : edit === 'type' ? (
          <View style={s.choices}>
            {(
              Object.keys(
                ASSET_TYPE_LABELS,
              ) as (keyof typeof ASSET_TYPE_LABELS)[]
            ).map((t) => (
              <Chip
                key={t}
                label={ASSET_TYPE_LABELS[t]}
                selected={type === t}
                onPress={() => setType(t)}
              />
            ))}
          </View>
        ) : edit === 'perspective' ? (
          <View style={s.choices}>
            {(
              Object.keys(
                PERSPECTIVE_LABELS,
              ) as (keyof typeof PERSPECTIVE_LABELS)[]
            ).map((p) => (
              <Chip
                key={p}
                label={PERSPECTIVE_LABELS[p]}
                selected={perspective === p}
                onPress={() => setPerspective(p)}
              />
            ))}
          </View>
        ) : (
          <AppText color={colors.textDescription} style={{ marginBottom: 20 }}>
            {edit === 'archive'
              ? asset.archivedAt
                ? '取消归档后，资产将重新在首页列表中展示。'
                : '归档后不在资产列表中展示，但仍参与汇总计算。可在资产列表底部查看已归档资产。'
              : '资产项目与历史记录将同时删除，无法恢复，确认要删除吗？'}
          </AppText>
        )}
        <Button
          title={
            edit === 'archive'
              ? asset.archivedAt
                ? '取消归档'
                : '确认归档'
              : edit === 'delete'
                ? '确认删除'
                : '确定'
          }
          variant={edit === 'delete' ? 'danger' : 'primary'}
          style={{ marginTop: 24 }}
          onPress={() => {
            if (edit === 'archive' || edit === 'delete') {
              try {
                if (edit === 'archive')
                  archiveAsset(asset.id, !asset.archivedAt);
                else removeAsset(asset.id);
                setEditorOpen(false);
                router.dismissTo('/');
              } catch (e) {
                Alert.alert(
                  '操作失败',
                  e instanceof Error ? e.message : '请稍后重试',
                );
              }
            } else setEditorOpen(false);
          }}
        />
      </Sheet>
      <SelectionSheet visible={editorOpen && edit === 'groups'} title="所属汇总" multiple selected={selectedGroups}
        options={groups.map(group => ({ id: group.id, label: group.name }))} onClose={() => setEditorOpen(false)} onConfirm={setSelectedGroups} />
      <SelectionSheet visible={editorOpen && edit === 'currency'} title="币种" selected={['CNY']} options={[{ id: 'CNY', label: '人民币' }]} onClose={() => setEditorOpen(false)} onConfirm={() => {}} />
    </Screen>
  );
}
const s = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
    gap: 20,
  },
  value: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    maxWidth: '65%',
  },
  choices: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  actions: { marginTop: 42, marginHorizontal: 16, gap: 20, flexDirection: 'row', alignItems: 'center' },
  action: { flex: 1, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
