import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { getDb } from '@/data/db';
import type { Asset } from '@/domain/types';
import { useLedgerStore } from '@/state/use-ledger-store';
import { useTheme } from '@/ui/theme-provider';
import { AppText, NavBar, RefIcon, Screen } from '@/ui/components';

const ROW_HEIGHT = 72;
export default function SortScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { assets, updateAsset, refreshAssets } = useLedgerStore();
  const [ordered, setOrdered] = useState(assets);
  const [dragging, setDragging] = useState<string>();
  const origin = useRef(0);
  const moveTo = (id: string, target: number) => {
    setOrdered((current) => {
      const from = current.findIndex((a) => a.id === id);
      const to = Math.max(0, Math.min(current.length - 1, target));
      if (from === to) return current;
      const next = [...current];
      const [asset] = next.splice(from, 1);
      next.splice(to, 0, asset);
      return next;
    });
  };
  return (
    <Screen scroll scrollEnabled={!dragging}>
      <NavBar
        title="自定义排序"
        onBack={() => router.back()}
        right={
          <Pressable
            onPress={() => {
              try {
                getDb().withTransactionSync(() =>
                  ordered.forEach((asset, index) =>
                    updateAsset(asset.id, { sortOrder: index }),
                  ),
                );
                refreshAssets();
                router.back();
              } catch (e) {
                refreshAssets();
                Alert.alert(
                  '排序失败',
                  e instanceof Error ? e.message : '请稍后重试',
                );
              }
            }}
          >
            <AppText color={colors.brand}>完成</AppText>
          </Pressable>
        }
      />
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          paddingVertical: 24,
        }}
      >
        <AppText variant="caption" color={colors.textDescription}>
          我的资产
        </AppText>
        <AppText variant="caption" color={colors.textSub}>
          长按拖动排序
        </AppText>
      </View>
      {ordered.map((asset, index) => (
        <SortRow
          key={asset.id}
          asset={asset}
          active={dragging === asset.id}
          onStart={() => {
            origin.current = index;
            setDragging(asset.id);
          }}
          onMove={(dy) =>
            moveTo(asset.id, origin.current + Math.round(dy / ROW_HEIGHT))
          }
          onEnd={() => setDragging(undefined)}
          move={(offset) => moveTo(asset.id, index + offset)}
        />
      ))}
    </Screen>
  );
}
function SortRow({
  asset,
  active,
  onStart,
  onMove,
  onEnd,
  move,
}: {
  asset: Asset;
  active: boolean;
  onStart: () => void;
  onMove: (dy: number) => void;
  onEnd: () => void;
  move: (offset: number) => void;
}) {
  const { colors } = useTheme();
  const gesture = Gesture.Pan()
    .activateAfterLongPress(300)
    .runOnJS(true)
    .onStart(onStart)
    .onUpdate((event) => onMove(event.translationY))
    .onFinalize(onEnd);
  return (
    <GestureDetector gesture={gesture}>
      <View
        accessible
        accessibilityLabel={asset.name}
        accessibilityActions={[
          { name: 'increment', label: '下移' },
          { name: 'decrement', label: '上移' },
        ]}
        onAccessibilityAction={(event) =>
          move(event.nativeEvent.actionName === 'increment' ? 1 : -1)
        }
        style={{
          height: ROW_HEIGHT,
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 12,
          borderRadius: 8,
          backgroundColor: active ? colors.chip : colors.pageBg,
        }}
      >
        <AppText style={{ flex: 1 }}>{asset.name}</AppText>
        <RefIcon name="reorder" />
      </View>
    </GestureDetector>
  );
}
