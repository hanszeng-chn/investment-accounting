import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { backupCounts } from '@/domain/backup';
import { exportExcelFile, importExcelAccounts, pickExcelAccounts } from '@/data/excel-service';
import {
  exportBackupFile,
  pickBackupFile,
  readAndValidateBackup,
  restoreBackup,
} from '@/data/backup-service';
import { useLedgerStore } from '@/state/use-ledger-store';
import { radius, spacing } from '@/ui/theme';
import { useTheme } from '@/ui/theme-provider';
import { AppText, Button, Card, NavBar, Screen } from '@/ui/components';

export default function BackupScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const reloadAfterRestore = useLedgerStore((state) => state.reloadAfterRestore);
  const [busy, setBusy] = useState<'export' | 'import' | 'excel-import' | 'excel-export' | null>(null);
  const [message, setMessage] = useState('');

  const importExcel = async () => {
    setBusy('excel-import');
    setMessage('');
    try {
      const accounts = await pickExcelAccounts();
      if (!accounts) { setBusy(null); return; }
      Alert.alert('导入 Excel', `将导入 ${accounts.length} 个账户、${accounts.reduce((n, a) => n + a.records.length, 0)} 条记录。同名账户合并，重复记录跳过，保留现有数据。`, [
        { text: '取消', style: 'cancel', onPress: () => setBusy(null) },
        { text: '导入', onPress: () => {
          try {
            const result = importExcelAccounts(accounts);
            reloadAfterRestore();
            setMessage(`已导入 ${result.added} 条记录，跳过 ${result.skipped} 条重复记录。`);
          } catch (error) { setMessage(error instanceof Error ? error.message : '导入失败'); }
          finally { setBusy(null); }
        } },
      ], { cancelable: false });
    } catch (error) { setMessage(error instanceof Error ? error.message : '导入失败'); setBusy(null); }
  };

  const exportSpreadsheet = async () => {
    setBusy('excel-export');
    setMessage('');
    try { setMessage(`Excel 已生成：${await exportExcelFile()}`); }
    catch (error) { setMessage(error instanceof Error ? error.message : '导出失败'); }
    finally { setBusy(null); }
  };

  const exportBackup = async () => {
    setBusy('export');
    setMessage('');
    try {
      const uri = await exportBackupFile();
      setMessage(`备份已生成：${uri}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '导出失败');
    } finally {
      setBusy(null);
    }
  };

  const importBackup = async () => {
    setBusy('import');
    setMessage('');
    try {
      const uri = await pickBackupFile();
      if (!uri) return;
      const payload = await readAndValidateBackup(uri);
      const warnings = payload.records.length === 0 ? '\n\n注意：备份中没有任何记录。' : '';
      Alert.alert(
        '恢复备份',
        `将用备份覆盖当前账本：${backupCounts(payload)}。\n\n当前账本会被替换，此操作不可撤销。${warnings}`,
        [
          { text: '取消', style: 'cancel' },
          {
            text: '覆盖恢复',
            style: 'destructive',
            onPress: () => {
              try {
                const summary = restoreBackup(payload);
                reloadAfterRestore();
                setMessage(
                  `已恢复 ${summary.assets} 个资产、${summary.records} 条记录。${
                    summary.warnings.length > 0 ? `\n${summary.warnings.join('\n')}` : ''
                  }`,
                );
              } catch (error) {
                setMessage(error instanceof Error ? error.message : '恢复失败');
              }
            },
          },
        ],
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '导入失败');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen scroll>
      <NavBar title="备份与恢复" onBack={() => router.back()} />

      <Card style={styles.card}>
        <AppText variant="title">Excel 导入与导出</AppText>
        <AppText variant="footnote" color={colors.textDescription} style={styles.description}>
          支持有知有行导出的人民币账户 .xlsx，可多选。导入前预览数量，同名账户合并并跳过重复记录。
          导出时每个资产一个工作表，包含估值、资金进出和日志；完整恢复请使用下方 JSON 备份。
        </AppText>
        <Button title="导入 Excel" onPress={importExcel} loading={busy === 'excel-import'} disabled={busy !== null} style={styles.action} />
        <Button title="导出 Excel" variant="secondary" onPress={exportSpreadsheet} loading={busy === 'excel-export'} disabled={busy !== null} style={styles.action} />
      </Card>

      <Card style={styles.card}>
        <AppText variant="title">导出完整账本</AppText>
        <AppText variant="footnote" color={colors.textDescription} style={styles.description}>
          包含资产、记录、转账关联、分组、偏好和基准数据。备份为版本化 JSON，首版不加密。
        </AppText>
        <Button
          title="导出备份"
          icon="download-outline"
          onPress={exportBackup}
          loading={busy === 'export'}
          disabled={busy !== null}
          style={styles.action}
        />
      </Card>

      <Card style={styles.card}>
        <AppText variant="title">从备份恢复</AppText>
        <AppText variant="footnote" color={colors.textDescription} style={styles.description}>
          选择之前导出的 JSON 备份。首版采用整账本覆盖恢复，不做合并；校验失败不会改动当前账本。
        </AppText>
        <Button
          title="选择备份文件"
          variant="secondary"
          icon="cloud-upload-outline"
          onPress={importBackup}
          loading={busy === 'import'}
          disabled={busy !== null}
          style={styles.action}
        />
      </Card>

      {message ? (
        <View style={[styles.message, { backgroundColor: colors.cardMuted }]}>
          <AppText variant="caption" color={colors.textDescription}>
            {message}
          </AppText>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: spacing.lg,
    borderRadius: radius.lg,
  },
  description: {
    marginTop: spacing.sm,
  },
  action: {
    marginTop: spacing.xl,
  },
  message: {
    marginTop: spacing.lg,
    borderRadius: radius.md,
    padding: spacing.md,
  },
});
