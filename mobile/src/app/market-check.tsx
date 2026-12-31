import { useEffect, useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppText, Button, Card, NavBar, Screen } from '@/ui/components';
import { fetchActions, fetchBenchmark, fetchFund, fetchListed } from '@/data/market-providers';
import { errorMessage } from '@/data/holdings-service';

/** Read-only diagnostics: requests real provider data without importing holdings. */
export default function MarketCheck() {
  const router = useRouter(), { run } = useLocalSearchParams<{ run?: string }>(), started = useRef(false);
  const [rows, setRows] = useState<string[]>([]), [busy, setBusy] = useState(false);
  async function check() {
    setBusy(true); setRows([]);
    const add = (s: string) => { setRows(v => [...v, s]); console.info('[MarketCheck]', s); };
    for (const code of ['161125', '161130', '513650', '513870', '159547', '563360', '159915']) {
      try {        
const r = await fetchListed(code, '2025-10-20', '2025-10-24'); add(`${code} ${r.instrument.name}：${r.quotes.length}个收盘价`);
        if (code === '159547' || code === '159915') { const events = await fetchActions(r.instrument); add(`${code} 权益：${events.length}个事件`); }
      } catch (e) { add(`${code} 失败：${errorMessage(e)}`); }
    }
    try { const r = await fetchFund('007751', '2019-01-01', '2026-10-30'); add(`007751：${r.quotes.length}个单位净值`); add(`007751 权益：${(await fetchActions(r.instrument)).length}个事件`); } catch (e) { add(`007751 失败：${errorMessage(e)}`); }
    for (const code of ['000985', '000300', '000012', '399006', 'SP500']) try { const points = await fetchBenchmark(code, '2025-10-20', '2025-10-24'); add(`基准${code}：${points.length}个点`); } catch (e) { add(`基准${code} 失败：${errorMessage(e)}`); }
    add('检查结束；未写入持仓或行情缓存。'); setBusy(false);
  }
  useEffect(() => { if (run === '1' && !started.current) { started.current = true; void check(); } }, [run]);
  return <Screen scroll><NavBar title="免费数据源检查" onBack={() => router.back()} /><Card><AppText>在当前手机网络下验证八个样本及五个基准，不写入你的账本。</AppText><Button title="开始检查" loading={busy} onPress={() => void check()} />{rows.map((row, i) => <AppText key={i} variant="caption">{row}</AppText>)}</Card></Screen>;
}
