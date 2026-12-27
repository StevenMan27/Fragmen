// Tipe bersama Cetak Uang.

export type AssetId =
  | 'koperasi'
  | 'lumbung'
  | 'pasar'
  | 'dewan'
  | 'bank'
  | 'emas'
  | 'pabrik'
  | 'pelabuhan';

export interface AssetDef {
  id: AssetId;
  name: string;
  desc: string;
  base: number;
  growth: number;
  income: number;
  trust: number;
  stab: number;
}

export type AssetCounts = Record<AssetId, number>;

export interface GameState {
  money: number;
  printed: number;
  inflation: number;
  priceLevel: number;
  trust: number;
  stability: number;
  assets: AssetCounts;
  history: number[];
  hyperTime: number;
  time: number;
}

export interface Effects {
  income: number;
  trust: number;
  stab: number;
}

export interface BuyResult {
  state: GameState;
  bought: boolean;
  asset: AssetDef | null;
}

export interface ChartPoint {
  t: number;
  price: number;
}
