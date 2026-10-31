import { create } from 'zustand';

import {
  addRecord as addRecordRepo,
  addRecordBatch as addRecordBatchRepo,
  createAsset as createAssetRepo,
  deleteAsset as deleteAssetRepo,
  deleteRecord as deleteRecordRepo,
  getAsset,
  getPreference,
  listAssets,
  listRecords,
  setAssetArchived,
  setPreference,
  updateAsset as updateAssetRepo,
  updateRecord as updateRecordRepo,
  type AddRecordInput,
  type CreateAssetInput,
  type UpdateAssetInput,
  type UpdateRecordInput,
} from '../data/repositories';
import type { Asset, LedgerRecord } from '../domain/types';

export type AssetFilter = 'ALL' | 'GROUPED';

interface LedgerState {
  hydrated: boolean;
  assets: Asset[];
  archivedAssets: Asset[];
  recordsByAsset: Record<string, LedgerRecord[]>;
  hiddenAmounts: boolean;
  filter: AssetFilter;
  hydrate: () => void;
  refreshAssets: () => void;
  loadRecords: (assetId: string) => LedgerRecord[];
  createAsset: (input: CreateAssetInput) => Asset;
  updateAsset: (id: string, input: UpdateAssetInput) => Asset;
  archiveAsset: (id: string, archived: boolean) => void;
  removeAsset: (id: string) => void;
  addRecord: (input: AddRecordInput) => LedgerRecord;
  addRecordBatch: (inputs: readonly AddRecordInput[]) => LedgerRecord[];
  updateRecord: (id: string, input: UpdateRecordInput) => LedgerRecord;
  removeRecord: (id: string) => void;
  setHiddenAmounts: (hidden: boolean) => void;
  setFilter: (filter: AssetFilter) => void;
  reloadAfterRestore: () => void;
}

function assetLists() {
  const all = listAssets(true);
  return {
    assets: all.filter((asset) => !asset.archivedAt),
    archivedAssets: all.filter((asset) => !!asset.archivedAt),
  };
}

export const useLedgerStore = create<LedgerState>((set, get) => ({
  hydrated: false,
  assets: [],
  archivedAssets: [],
  recordsByAsset: {},
  hiddenAmounts: false,
  filter: 'ALL',

  hydrate: () => {
    const hiddenAmounts = getPreference('hide_amounts') === '1';
    const storedFilter = getPreference('asset_filter');
    const filter: AssetFilter = storedFilter === 'GROUPED' ? 'GROUPED' : 'ALL';
    set({ hiddenAmounts, filter, ...assetLists(), hydrated: true });
  },

  refreshAssets: () => {
    set({ ...assetLists() });
  },

  loadRecords: (assetId) => {
    const existing = get().recordsByAsset[assetId];
    if (existing) return existing;
    const records = listRecords(assetId);
    set((state) => ({
      recordsByAsset: { ...state.recordsByAsset, [assetId]: records },
    }));
    return records;
  },

  createAsset: (input) => {
    const asset = createAssetRepo(input);
    set((state) => ({
      ...assetLists(),
      recordsByAsset: { ...state.recordsByAsset },
    }));
    return getAsset(asset.id) ?? asset;
  },

  updateAsset: (id, input) => {
    const asset = updateAssetRepo(id, input);
    set((state) => ({
      assets: state.assets.map((item) => (item.id === id ? asset : item)),
      archivedAssets: state.archivedAssets.map((item) =>
        item.id === id ? asset : item,
      ),
    }));
    return asset;
  },

  archiveAsset: (id, archived) => {
    setAssetArchived(id, archived);
    set({ ...assetLists() });
  },

  removeAsset: (id) => {
    deleteAssetRepo(id);
    set((state) => {
      const recordsByAsset = { ...state.recordsByAsset };
      delete recordsByAsset[id];
      return { ...assetLists(), recordsByAsset };
    });
  },

  addRecord: (input) => {
    const record = addRecordRepo(input);
    set((state) => ({
      recordsByAsset: {
        ...state.recordsByAsset,
        [input.assetId]: listRecords(input.assetId),
      },
      assets: state.assets.map((asset) =>
        asset.id === input.assetId
          ? { ...asset, updatedAt: record.updatedAt }
          : asset,
      ),
    }));
    return record;
  },

  addRecordBatch: (inputs) => {
    const records = addRecordBatchRepo(inputs);
    const affectedIds = new Set(records.map((record) => record.assetId));
    set((state) => ({
      ...assetLists(),
      recordsByAsset: {
        ...state.recordsByAsset,
        ...Object.fromEntries(
          [...affectedIds].map((id) => [id, listRecords(id)]),
        ),
      },
    }));
    return records;
  },

  updateRecord: (id, input) => {
    const record = updateRecordRepo(id, input);
    set((state) => ({
      recordsByAsset: {
        ...state.recordsByAsset,
        ...Object.fromEntries((record.linkId ? [...state.assets, ...state.archivedAssets].map(a => a.id) : [record.assetId]).map(assetId => [assetId, listRecords(assetId)])),
      },
    }));
    return record;
  },

  removeRecord: (id) => {
    const record = Object.values(get().recordsByAsset)
      .flat()
      .find((item) => item.id === id);
    deleteRecordRepo(id);
    if (record) {
      set((state) => ({
        recordsByAsset: {
          ...state.recordsByAsset,
          [record.assetId]: listRecords(record.assetId),
        },
      }));
    }
  },

  setHiddenAmounts: (hidden) => {
    set({ hiddenAmounts: hidden });
    setPreference('hide_amounts', hidden ? '1' : '0');
  },

  setFilter: (filter) => {
    set({ filter });
    setPreference('asset_filter', filter);
  },

  reloadAfterRestore: () => {
    set({
      ...assetLists(),
      recordsByAsset: {},
      hiddenAmounts: getPreference('hide_amounts') === '1',
      filter: getPreference('asset_filter') === 'GROUPED' ? 'GROUPED' : 'ALL',
    });
  },
}));
