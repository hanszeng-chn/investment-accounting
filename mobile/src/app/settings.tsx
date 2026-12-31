import { useRouter } from 'expo-router';
import { StyleSheet, Switch, View } from 'react-native';

import { useLedgerStore } from '@/state/use-ledger-store';
import { radius, spacing } from '@/ui/theme';
import { useTheme } from '@/ui/theme-provider';
import { AppText, Chip, NavBar, Screen } from '@/ui/components';

const THEME_OPTIONS = [
  { value: 'system', label: '跟随系统' },
  { value: 'light', label: '浅色' },
  { value: 'dark', label: '深色' },
] as const;

export default function SettingsScreen() {
  const router = useRouter();
  const { colors, mode, setMode } = useTheme();
  const hiddenAmounts = useLedgerStore((state) => state.hiddenAmounts);
  const setHiddenAmounts = useLedgerStore((state) => state.setHiddenAmounts);

  return (
    <Screen scroll>
      <NavBar title="设置" onBack={() => router.back()} />

      <View style={styles.section}>
        <AppText variant="footnote" color={colors.textDescription} weight="500">
          外观模式
        </AppText>
        <View style={styles.chipRow}>
          {THEME_OPTIONS.map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              selected={mode === option.value}
              onPress={() => setMode(option.value)}
            />
          ))}
        </View>
      </View>

      <View style={[styles.row, { borderColor: colors.separator }]}>
        <View style={styles.rowText}>
          <AppText variant="body" weight="500">
            隐藏金额
          </AppText>
          <AppText variant="caption" color={colors.textDescription}>
            首页和详情中的资产、收益显示为 ****
          </AppText>
        </View>
        <Switch
          value={hiddenAmounts}
          onValueChange={setHiddenAmounts}
          trackColor={{ false: colors.separator, true: colors.brand }}
        />
      </View>

      <View style={[styles.row, { borderColor: colors.separator }]}>
        <View style={styles.rowText}>
          <AppText variant="body" weight="500">
            备份与恢复
          </AppText>
          <AppText variant="caption" color={colors.textDescription}>
            导出完整账本，或从备份恢复
          </AppText>
        </View>
        <AppText variant="footnote" color={colors.brand} onPress={() => router.push('/backup')}>
          进入
        </AppText>
      </View>

      <View style={[styles.about, { backgroundColor: colors.cardMuted }]}>
        <AppText variant="body" weight="500">
          长钱账本
        </AppText>
        <AppText variant="caption" color={colors.textDescription} style={styles.aboutText}>
          账本保存在本机；行情更新时联网请求公开数据源。首版仅支持人民币。
        </AppText>
        <AppText variant="caption" color={colors.textDescription} style={styles.aboutText}>
          版本 0.1.0
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: spacing.md,
  },
  rowText: {
    flex: 1,
    gap: spacing.xxs,
  },
  about: {
    marginTop: spacing.xxl,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  aboutText: {
    marginTop: spacing.xxs,
  },
});
