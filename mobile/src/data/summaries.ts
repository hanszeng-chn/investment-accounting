import * as Crypto from 'expo-crypto';
import type { AssetGroup, Perspective } from '@/domain/types';
import { nowISO } from '@/domain/dates';
import { getDb } from './db';
import {
  getPreference,
  listAssets,
  listGroups,
  setPreference,
} from './repositories';

export interface SummarySettings {
  expectedReturn: string;
  futureYears: number;
  perspective: Perspective;
}
export interface SummaryGroup extends AssetGroup {
  assetIds: string[];
  settings: SummarySettings;
}
const defaults: SummarySettings = {
  expectedReturn: '10',
  futureYears: 3,
  perspective: 'INVESTOR',
};
function preference(id: string): {
  name?: string;
  assetIds?: string[];
  settings?: SummarySettings;
  deleted?: boolean;
} {
  try {
    const value = JSON.parse(getPreference(`summary:${id}`) ?? '{}');
    return value && typeof value === 'object' && !Array.isArray(value)
      ? value
      : {};
  } catch {
    return {};
  }
}
export function listSummaryGroups(): SummaryGroup[] {
  const defaultPrefs = preference('default');
  const allAssetIds = listAssets(true).map((asset) => asset.id);
  const groups: SummaryGroup[] = defaultPrefs.deleted
    ? []
    : [
        {
          id: 'default',
          name: defaultPrefs.name || '默认汇总',
          colorIndex: 0,
          createdAt: '',
          assetIds: (defaultPrefs.assetIds ?? allAssetIds).filter((id) =>
            allAssetIds.includes(id),
          ),
          settings: { ...defaults, ...defaultPrefs.settings },
        },
      ];
  return [
    ...groups,
    ...listGroups().map((group) => ({
      ...group,
      assetIds: getDb()
        .getAllSync<{ asset_id: string }>(
          'SELECT asset_id FROM group_members WHERE group_id = ?',
          group.id,
        )
        .map((row) => row.asset_id),
      settings: { ...defaults, ...preference(group.id).settings },
    })),
  ];
}
export function getSummaryGroup(id: string) {
  return listSummaryGroups().find((group) => group.id === id);
}
export function saveSummaryGroup(
  id: string | undefined,
  name: string,
  assetIds: readonly string[],
  settings: SummarySettings,
): string {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 30)
    throw new Error('汇总名称需为 1 至 30 个字');
  if (
    !Number.isFinite(Number(settings.expectedReturn)) ||
    Number(settings.expectedReturn) < 0 ||
    Number(settings.expectedReturn) > 100
  )
    throw new Error('预期年化收益率需在 0% 至 100% 之间');
  const existingIds = new Set(listAssets(true).map((asset) => asset.id));
  const members = [...new Set(assetIds)].filter((assetId) =>
    existingIds.has(assetId),
  );
  const groupId = id ?? Crypto.randomUUID();
  const db = getDb();
  db.withTransactionSync(() => {
    if (groupId !== 'default') {
      if (id)
        db.runSync('UPDATE groups SET name = ? WHERE id = ?', trimmed, groupId);
      else
        db.runSync(
          'INSERT INTO groups(id, name, color_index, created_at) VALUES (?, ?, ?, ?)',
          groupId,
          trimmed,
          listGroups().length + 1,
          nowISO(),
        );
      db.runSync('DELETE FROM group_members WHERE group_id = ?', groupId);
      members.forEach((assetId) =>
        db.runSync(
          'INSERT INTO group_members(group_id, asset_id) VALUES (?, ?)',
          groupId,
          assetId,
        ),
      );
    }
    setPreference(
      `summary:${groupId}`,
      JSON.stringify({ name: trimmed, assetIds: members, settings }),
    );
  });
  return groupId;
}
export function deleteSummaryGroup(id: string) {
  if (id === 'default') {
    setPreference('summary:default', JSON.stringify({ deleted: true }));
    return;
  }
  getDb().withTransactionSync(() => {
    getDb().runSync('DELETE FROM groups WHERE id = ?', id);
    getDb().runSync('DELETE FROM preferences WHERE key = ?', `summary:${id}`);
  });
}

export function setAssetSummaryGroups(
  assetId: string,
  summaryIds: readonly string[],
) {
  const groups = listSummaryGroups();
  const selected = new Set(summaryIds);
  const db = getDb();
  db.withTransactionSync(() => {
    groups.forEach((group) => {
      if (group.id === 'default') {
        const assetIds = group.assetIds.filter((id) => id !== assetId);
        if (selected.has(group.id)) assetIds.push(assetId);
        setPreference(
          'summary:default',
          JSON.stringify({
            name: group.name,
            assetIds,
            settings: group.settings,
          }),
        );
      } else if (selected.has(group.id)) {
        db.runSync(
          'INSERT INTO group_members(group_id, asset_id) VALUES (?, ?) ON CONFLICT DO NOTHING',
          group.id,
          assetId,
        );
      } else {
        db.runSync(
          'DELETE FROM group_members WHERE group_id = ? AND asset_id = ?',
          group.id,
          assetId,
        );
      }
    });
  });
}
