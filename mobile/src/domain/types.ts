export type AssetType = 'SPARE' | 'STEADY' | 'LONGTERM';
export type Perspective = 'INVESTOR' | 'MANAGER';
export type RecordType = 'TOTAL_ASSETS' | 'TRANSFER';

export type ISODate = string;
export type ISODateTime = string;
export type DecimalString = string;

export interface Asset {
  id: string;
  name: string;
  type: AssetType;
  perspective: Perspective;
  note: string | null;
  sortOrder: number;
  archivedAt: ISODateTime | null;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface LedgerRecord {
  id: string;
  assetId: string;
  businessDate: ISODate;
  type: RecordType;
  amount: DecimalString;
  note: string | null;
  composition: string | null;
  channel: string | null;
  linkId: string | null;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface TransferLink {
  id: string;
  fromRecordId: string;
  toRecordId: string;
  createdAt: ISODateTime;
}

export interface AssetGroup {
  id: string;
  name: string;
  colorIndex: number;
  createdAt: ISODateTime;
}

export interface GroupMember {
  groupId: string;
  assetId: string;
}

export interface LedgerSummary {
  currentValue: DecimalString | null;
  initialPrincipal: DecimalString | null;
  netInvested: DecimalString | null;
  profit: DecimalString | null;
  profitRate: number | null;
  asOf: ISODate | null;
}

export interface ValuationPoint {
  date: ISODate;
  value: DecimalString;
  profit: DecimalString | null;
}

export const ASSET_TYPE_LABELS: Record<AssetType, string> = {
  SPARE: '活钱',
  STEADY: '稳健',
  LONGTERM: '长期',
};

export const PERSPECTIVE_LABELS: Record<Perspective, string> = {
  INVESTOR: '个人投资者',
  MANAGER: '基金经理',
};
