import { getAsset, getPreference, setPreference } from './repositories';

export interface AssetOptions {
  expectedReturn: string;
  horizon: number;
  benchmark: string;
  target: string;
}
export const benchmarks = [
  ['000985', '中证全指全收益', 'A股整体的代表性指数'],
  ['000300', '沪深300全收益', 'A股大盘的代表性指数'],
  ['399006', '创业板全收益', 'A股成长的代表性指数'],
  ['000012', '中证全债全收益', '人民币债券市场的代表性指数'],
  ['SP500', '标普500', '美股的代表性指数'],
] as const;
export function getAssetOptions(id: string): AssetOptions {
  const note = getAsset(id)?.note ?? '';
  const importedRate = note.match(/预期年化(?:收益率)?[：:]\s*([\d.]+)%/);
  const importedHorizon = note.match(/预计投资时间[：:]\s*(\d+)/);
  try { return { expectedReturn: importedRate?.[1] ?? '10', horizon: Number(importedHorizon?.[1] ?? 3), benchmark: '000985', target: '', ...JSON.parse(getPreference(`asset-options:${id}`) ?? '{}') }; }
  catch { return { expectedReturn: '10', horizon: 3, benchmark: '000985', target: '' }; }
}
export function validateAssetOptions(value: AssetOptions) {
  if (!Number.isFinite(Number(value.expectedReturn)) || Number(value.expectedReturn) < 0 || Number(value.expectedReturn) > 100) throw new Error('预期年化收益率需在 0% 至 100% 之间');
  if (value.target && (!Number.isFinite(Number(value.target)) || Number(value.target) <= 0)) throw new Error('目标金额需大于 0');
}
export function saveAssetOptions(id: string, value: AssetOptions) {
  validateAssetOptions(value);
  setPreference(`asset-options:${id}`, JSON.stringify(value));
}
