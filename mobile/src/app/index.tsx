import Big from 'big.js';
import { Reminder } from '@/ui/components/reminder';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { listSummaryGroups, type SummaryGroup } from '@/data/summaries';
import { withAlpha } from '@/ui/color';
import { formatUpdateDate } from '@/domain/dates';
import { portfolioRecords } from '@/domain/portfolio';
import { summarize } from '@/domain/ledger';
import { formatAmount } from '@/domain/money';
import { useLedgerStore } from '@/state/use-ledger-store';
import { amountColor, assetReturn, percent } from '@/ui/reporting';
import { useTheme } from '@/ui/theme-provider';
import {
  AmountText,
  AppText,
  Button,
  DashedButton,
  IconButton,
  Metric,
  NavBar,
  RefIcon,
  Screen,
  Sheet,
  Popover,
  UpdateSheet,
} from '@/ui/components';

export default function HomeScreen() {
  const router = useRouter();
  const { colors, scheme } = useTheme();
  const {
    assets,
    archivedAssets,
    recordsByAsset,
    hiddenAmounts,
    refreshAssets,
    loadRecords,
    setHiddenAmounts,
    filter,
    setFilter,
    archiveAsset,
  } = useLedgerStore();
  const [groups, setGroups] = useState<SummaryGroup[]>(() =>
    listSummaryGroups(),
  );
  const [reminderOpen, setReminderOpen] = useState(false);
  const [menu, setMenu] = useState<'more' | 'filter'>('filter');
  const [menuVisible, setMenuVisible] = useState(false);
  const [menuTop, setMenuTop] = useState(0);
  const [archiveId, setArchiveId] = useState<string>();
  const [archiveOpen, setArchiveOpen] = useState(false);
  const archivePrompt = (id: string) => {
    setArchiveId(id);
    setArchiveOpen(true);
  };
  const [updateOpen, setUpdateOpen] = useState(false);
  const [updateId, setUpdateId] = useState<string>();
  useFocusEffect(
    useCallback(() => {
      refreshAssets();
      setGroups(listSummaryGroups());
    }, [refreshAssets]),
  );
  useEffect(() => {
    [...assets, ...archivedAssets].forEach((a) => loadRecords(a.id));
  }, [assets, archivedAssets, loadRecords]);
  const rows = useMemo(
    () =>
      [...assets, ...archivedAssets].map((asset) => ({
        asset,
        groupIds: groups
          .filter((group) => group.assetIds?.includes(asset.id))
          .map((group) => group.id),
        summary: summarize(recordsByAsset[asset.id] ?? []),
        returns: assetReturn(recordsByAsset[asset.id] ?? [], asset.perspective),
      })),
    [assets, archivedAssets, recordsByAsset, groups],
  );
  const summaries = groups.map((group) => {
    const members = rows.filter((row) =>
      group.assetIds?.includes(row.asset.id),
    );
    return {
      ...group,
      annualized: assetReturn(
        portfolioRecords(
          members.map((row) => recordsByAsset[row.asset.id] ?? []),
        ),
        group.settings.perspective,
      ).annualized,
      value: members.reduce(
        (sum, row) => sum.plus(row.summary.currentValue ?? 0),
        new Big(0),
      ),
      profit: members.reduce(
        (sum, row) => sum.plus(row.summary.profit ?? 0),
        new Big(0),
      ),
    };
  });
  const display = (v: string | null) =>
    hiddenAmounts ? '****' : v === null ? '—' : formatAmount(v);
  const visible = rows.filter(
    (row) =>
      !row.asset.archivedAt && (filter === 'ALL' || row.groupIds.length > 0),
  );
  return (
    <Screen scroll padded={false}>
      <View style={{ paddingHorizontal: 16 }}>
        <NavBar
          title="投资记账"
          right={
            <Pressable accessibilityLabel="记账提醒" onPress={() => setReminderOpen(true)} style={{ backgroundColor: colors.cardMuted, borderRadius: 24, paddingHorizontal: 12, paddingVertical: 6, width: 90, flexDirection: 'row', alignItems: 'center', gap: 3 }}><RefIcon name="reminder" size={16} color={colors.textDescription} /><AppText variant="caption" color={colors.textDescription}>记账提醒</AppText></Pressable>
          }
        />
      </View>
      {assets.length === 0 && archivedAssets.length === 0 ? (
        <View style={s.empty}>
          <AppText weight="700" style={s.emptyTitle}>
            {'投资记账\n计算真实的资产收益率'}
          </AppText>
          <AppText color={colors.textDescription} style={s.emptyDescription}>
            采用科学的收益计算方式，计算出真实的资产收益率，帮助你更好地了解自己的投资。
          </AppText>
          <Image
            source={require('../../assets/reference/img_invest_page_guide.webp')}
            resizeMode="contain"
            style={s.art}
          />
          <Button
            title="添加第一笔投资资产"
            onPress={() => router.push('/asset/new')}
            style={s.emptyButton}
          />
        </View>
      ) : (
        <View style={{ paddingTop: 16 }}>
          <AppText variant="title" style={s.sectionTitle}>
            分组汇总
          </AppText>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.summaryTrack}
          >
            {summaries.map((group) => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${group.name}汇总详情`}
                onPress={() =>
                  router.push({
                    pathname: '/group/[id]',
                    params: { id: group.id },
                  })
                }
                key={group.id}
                style={[
                  s.summary,
                  {
                    backgroundColor: withAlpha(
                      ['#21A3FF', '#6D82ED', '#F09560', '#73BF8C', '#ED6F53'][
                        group.colorIndex % 5
                      ],
                      scheme === 'dark' ? 0.22 : 0.15,
                    ),
                  },
                ]}
              >
                <View style={[s.row, { height: 24 }]}>
                  <AppText
                    color={colors.textDescription}
                    variant="bodyLarge"
                    numberOfLines={1}
                    style={{ flexShrink: 1 }}
                  >
                    {group.name} (元)
                  </AppText>
                  <IconButton
                    name={hiddenAmounts ? 'eyeOff' : 'eye'}
                    label={hiddenAmounts ? '显示金额' : '隐藏金额'}
                    onPress={() => setHiddenAmounts(!hiddenAmounts)}
                  />
                </View>
                <AmountText value={display(group.value.toFixed(2))} size={26} style={{ marginTop: 8 }} />
                <View style={[s.row, { marginTop: 18 }]}>
                  <Metric
                    label="累计收益 (元)"
                    value={display(group.profit.toFixed(2))}
                    color={amountColor(group.profit.toFixed(2), colors)}
                  />
                  <Metric
                    label="年化收益率"
                    value={hiddenAmounts ? '****' : percent(group.annualized)}
                    color={
                      group.annualized === null
                        ? colors.textSub
                        : amountColor(String(group.annualized), colors)
                    }
                  />
                </View>
              </Pressable>
            ))}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="添加汇总"
              onPress={() => router.push('/group/new')}
              style={[
                s.ghost,
                {
                  borderColor: colors.separator,
                  backgroundColor: colors.cardMuted,
                },
              ]}
            >
              <AppText
                style={{ fontSize: 30, lineHeight: 36 }}
                color={colors.textSub}
              >
                ＋
              </AppText>
              <AppText variant="body" color={colors.textDescription}>
                添加汇总
              </AppText>
            </Pressable>
          </ScrollView>
          <View style={s.body}>
            <View style={[s.listHeader, { marginTop: 32 }]}>
              <Pressable
                onPress={(event) => {
                  setMenuTop(event.nativeEvent.pageY + 20);
                  setMenu('filter');
                  setMenuVisible(true);
                }}
                style={s.row}
              >
                <AppText variant="title">
                  {filter === 'ALL' ? '全部资产' : '汇总包含资产'}
                </AppText>
                <RefIcon name="expand" size={16} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="资产管理"
                onPress={(event) => {
                  setMenuTop(event.nativeEvent.pageY + 20);
                  setMenu('more');
                  setMenuVisible(true);
                }}
              >
                <RefIcon name="more" />
              </Pressable>
            </View>
            {visible.map(({ asset, summary, returns, groupIds }) => (
              <View
                key={asset.id}
                style={[s.asset, { backgroundColor: colors.cardMuted }]}
              >
                <View style={[s.listHeader, { marginBottom: 0 }]}>
                  <Pressable
                    onPress={() => router.push(`/asset/${asset.id}`)}
                    onLongPress={() => archivePrompt(asset.id)}
                    style={{ flex: 1 }}
                  >
                    <AppText variant="body" style={{ lineHeight: 18 }}>
                      {asset.name}
                    </AppText>
                    <AppText
                      variant="caption"
                      color={colors.textSub}
                      style={{ marginTop: 3, lineHeight: 17 }}
                    >
                      {groupIds.length === 0 ? '未汇总 · ' : ''}
                      {formatUpdateDate(summary.asOf)}
                    </AppText>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setUpdateId(asset.id);
                      setUpdateOpen(true);
                    }}
                    style={[s.update, { borderColor: colors.separator }]}
                  >
                    <AppText variant="footnote" color={colors.textDescription}>
                      更新收益
                    </AppText>
                  </Pressable>
                </View>
                <Pressable
                  onPress={() => router.push(`/asset/${asset.id}`)}
                  onLongPress={() => archivePrompt(asset.id)}
                  style={[s.row, { marginTop: 14 }]}
                >
                  <Metric
                    size={15}
                    label="资产 (元)"
                    value={display(summary.currentValue)}
                  />
                  <Metric
                    size={15}
                    label="累计收益 (元)"
                    align="center"
                    color={amountColor(summary.profit, colors)}
                    value={display(summary.profit)}
                  />
                  <Metric
                    size={15}
                    label="年化收益率"
                    align="right"
                    value={hiddenAmounts ? '****' : percent(returns.annualized)}
                    color={
                      returns.annualized === null ? colors.textSub : amountColor(String(returns.annualized), colors)
                    }
                  />
                </Pressable>
              </View>
            ))}
            {visible.length === 0 ? (
              <AppText color={colors.textSub} style={{ paddingVertical: 24 }}>
                暂无符合条件的资产
              </AppText>
            ) : null}
            <DashedButton
              title="添加投资资产"
              onPress={() => router.push('/asset/new')}
            />
            {archivedAssets.length > 0 ? (
              <Pressable
                onPress={() => router.push('/archived')}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                  marginTop: 24,
                }}
              >
                <AppText variant="footnote" color={colors.textDescription}>
                  {archivedAssets.length} 个已归档资产
                </AppText>
                <RefIcon name="enter" size={12} />
              </Pressable>
            ) : null}
          </View>
        </View>
      )}
      <Popover
        visible={menuVisible}
        top={menuTop}
        align={menu === 'filter' ? 'left' : 'right'}
        menuWidth={menu === 'more' ? 224 : 250}
        onClose={() => setMenuVisible(false)}
      >
        {menu === 'filter' ? (
          (
            [
              ['ALL', '展示全部资产'],
              ['GROUPED', '仅展示汇总包含资产'],
            ] as const
          ).map(([value, title]) => (
            <Pressable
              key={value}
              style={s.menuRow}
              onPress={() => {
                setFilter(value);
                setMenuVisible(false);
              }}
            >
              <AppText>{title}</AppText>
              {filter === value ? <RefIcon name="checked" size={16} /> : null}
            </Pressable>
          ))
        ) : (
          <>
            {[
              {
                title: '资产排序',
                path: '/sort' as const,
                icon: 'reorder' as const,
              },
              {
                title: '查看已归档资产',
                path: '/archived' as const,
                icon: 'archive' as const,
              },
            ].map((item) => (
              <Pressable
                key={item.path}
                style={s.menuRow}
                onPress={() => {
                  setMenuVisible(false);
                  router.push(item.path);
                }}
              >
                <View style={s.row}>
                  <RefIcon name={item.icon} />
                  <AppText>{item.title}</AppText>
                </View>
              </Pressable>
            ))}
          </>
        )}
      </Popover>
      <View style={{ alignItems: 'center', paddingVertical: 20 }}><Pressable onPress={() => router.push('/settings')}><AppText variant="caption" color={colors.textDescription}>设置与数据管理</AppText></Pressable></View>
      <Reminder visible={reminderOpen} onClose={() => setReminderOpen(false)} />
      <Sheet
        visible={archiveOpen}
        onClose={() => setArchiveOpen(false)}
        title="资产将被归档"
      >
        <AppText color={colors.textDescription}>
          归档后不在列表中展示，但仍参与汇总计算。可在资产列表底部查看已归档资产。
        </AppText>
        <Button
          title="确认归档"
          style={{ marginTop: 24 }}
          onPress={() => {
            if (archiveId) archiveAsset(archiveId, true);
            setArchiveOpen(false);
          }}
        />
      </Sheet>
      <UpdateSheet
        assetId={updateId}
        visible={updateOpen}
        onClose={() => setUpdateOpen(false)}
        onSelect={(type) =>
          router.push({
            pathname: '/records/new',
            params: { assetId: updateId, type },
          })
        }
      />
    </Screen>
  );
}
const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { marginHorizontal: 16, marginBottom: 12 },
  summaryTrack: { paddingHorizontal: 16, gap: 12 },
  summary: {
    width: 320,
    height: 166,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 20,
  },
  ghost: {
    width: 180,
    borderRadius: 20,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  body: { paddingHorizontal: 16 },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  asset: {
    height: 137,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 20,
    marginBottom: 12,
  },
  update: {
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 7,
  },
  menuRow: {
    paddingVertical: 18,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  empty: { flex: 1, paddingTop: 50, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 26, lineHeight: 40 },
  emptyDescription: { fontSize: 14, lineHeight: 24, marginTop: 20 },
  art: { width: '100%', height: 280, marginTop: 28 },
  emptyButton: { marginHorizontal: 16, marginTop: 32 },
});
