import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { listAssets } from '@/data/repositories';
import { useLedgerStore } from '@/state/use-ledger-store';
import { useTheme } from '@/ui/theme-provider';
import { AppText, NavBar, RefIcon, Screen } from '@/ui/components';
export default function ArchivedScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const archiveAsset = useLedgerStore((s) => s.archiveAsset);
  const [assets, setAssets] = useState(() =>
    listAssets(true).filter((a) => a.archivedAt),
  );
  useFocusEffect(
    useCallback(() => {
      setAssets(listAssets(true).filter((a) => a.archivedAt));
    }, []),
  );
  return (
    <Screen scroll>
      <NavBar title="已归档资产" onBack={() => router.back()} />
      {assets.length === 0 ? (
        <View style={{ alignItems: 'center', paddingTop: 180, gap: 24 }}>
          <RefIcon name="archive" size={48} />
          <AppText color={colors.textDescription}>暂无已归档资产</AppText>
        </View>
      ) : (
        assets.map((asset) => (
          <View
            key={asset.id}
            style={{
              padding: 20,
              marginTop: 16,
              borderRadius: 16,
              backgroundColor: colors.cardMuted,
              flexDirection: 'row',
              justifyContent: 'space-between',
            }}
          >
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(`/asset/${asset.id}`)}
              style={{ flex: 1, gap: 6 }}
            >
              <AppText>{asset.name}</AppText>
              <View
                style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
              >
                <AppText variant="caption" color={colors.textDescription}>
                  查看详情
                </AppText>
                <RefIcon name="enter" size={12} />
              </View>
            </Pressable>
            <Pressable
              onPress={() => {
                archiveAsset(asset.id, false);
                setAssets(listAssets(true).filter((a) => a.archivedAt));
              }}
            >
              <AppText color={colors.brand}>取消归档</AppText>
            </Pressable>
          </View>
        ))
      )}
    </Screen>
  );
}
