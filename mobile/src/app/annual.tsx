import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Share } from 'react-native';
import { useLedgerStore } from '@/state/use-ledger-store';
import { getAssetOptions, saveAssetOptions } from '@/data/asset-options';
import { getSummaryGroup } from '@/data/summaries';
import { portfolioRecords } from '@/domain/portfolio';
import { sortRecords } from '@/domain/ledger';
import { IconButton, NavBar, Screen } from '@/ui/components';
import { AnnualReturns } from '@/ui/components/annual-returns';

export default function AnnualScreen() {
  const router = useRouter();
  const { id, summaryId } = useLocalSearchParams<{ id: string; summaryId?: string }>();
  const store = useLedgerStore();
  const group = summaryId ? getSummaryGroup(summaryId) : undefined;
  const loadRecords = store.loadRecords;
  useFocusEffect(useCallback(() => { if (summaryId) getSummaryGroup(summaryId)?.assetIds.forEach(loadRecords); else if (id) loadRecords(id); }, [id, summaryId, loadRecords]));
  const asset = [...store.assets, ...store.archivedAssets].find(a => a.id === id);
  const records = sortRecords(group ? portfolioRecords(group.assetIds.map(a => store.recordsByAsset[a] ?? [])) : store.recordsByAsset[String(id)] ?? []);
  const key = String(summaryId ?? id);
  const [options, setOptions] = useState(() => getAssetOptions(key));
  return <Screen scroll><NavBar title="年度收益对比" onBack={() => router.back()} right={<IconButton name="share" label="分享年度收益" onPress={() => { void Share.share({ message: `${asset?.name ?? group?.name ?? '长钱账本'} · 年度收益对比` }); }} />} /><AnnualReturns records={records} perspective={group?.settings.perspective ?? asset?.perspective ?? 'INVESTOR'} benchmark={options.benchmark} hidden={store.hiddenAmounts} onBenchmark={code => { const value = { ...options, benchmark: code }; setOptions(value); saveAssetOptions(key, value); }} /></Screen>;
}
