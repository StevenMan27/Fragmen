// Ekonomi Cetak Uang: aset, simulasi inflasi, beli, format angka, dan simpanan.
import { clampFinite, isNumberArray, isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';
import { formatDecimal, formatNumber } from '../../engine/format';
import type { AssetCounts, AssetDef, AssetId, BuyResult, Effects, GameState } from './types';

export const SAVE_KEY = 'game.printing-money.v1';
export const SAVE_VERSION = 1;
export const HISTORY_MAX = 240;

export const CFG = {
  BASELINE: 2,
  SECONDS_PER_YEAR: 25,
  PRINT: 60_000,
  PRINT_EXP: 0.6,
  INCOME_EXP: 0.85,
  GROWTH: 0.05,
  KICK: 0.6,
  KICK_BASE: 200_000,
  KICK_MAX: 2.2,
  DECAY_MIN: 0.1,
  DECAY_TRUST: 0.05,
  STAB_CAP_MIN: 4,
  STAB_CAP_TRUST: 8,
  STAB_GAIN: 5,
  STAB_DECAY: 5,
  STAB_K: 0.5,
  STAB_SCALE: 3,
  MAX_PRICE: 1e30,
  MAX_MONEY: 9.9e41,
  MAX_INFLATION: 1e9,
  HYPER: 10_000,
  COLLAPSE_SECONDS: 25,
  TRUST_START: 60,
} as const;

export const ASSET_IDS: readonly AssetId[] = [
  'koperasi',
  'lumbung',
  'pasar',
  'dewan',
  'bank',
  'emas',
  'pabrik',
  'pelabuhan',
];

export const ASSETS: readonly AssetDef[] = [
  { id: 'koperasi', name: 'Koperasi', desc: 'Memberi penghasilan kecil dan stabil.', base: 100_000, growth: 1.55, income: 2_500, trust: 0, stab: 0 },
  { id: 'lumbung', name: 'Lumbung', desc: 'Cadangan pangan meredam gejolak harga.', base: 300_000, growth: 1.6, income: 0, trust: 0, stab: 0.5 },
  { id: 'pasar', name: 'Pasar', desc: 'Transaksi ramai menambah penghasilan.', base: 750_000, growth: 1.56, income: 14_000, trust: 0, stab: 0 },
  { id: 'dewan', name: 'Dewan Warga', desc: 'Menjaga kepercayaan dan ketertiban.', base: 2_000_000, growth: 1.62, income: 0, trust: 0.35, stab: 0.2 },
  { id: 'bank', name: 'Bank', desc: 'Penghasilan besar dari simpanan warga.', base: 4_500_000, growth: 1.56, income: 60_000, trust: 0, stab: 0 },
  { id: 'emas', name: 'Cadangan Emas', desc: 'Jangkar kepercayaan saat harga naik.', base: 10_000_000, growth: 1.65, income: 0, trust: 0.7, stab: 0.6 },
  { id: 'pabrik', name: 'Pabrik', desc: 'Produksi barang menopang penghasilan.', base: 25_000_000, growth: 1.57, income: 260_000, trust: 0, stab: 0 },
  { id: 'pelabuhan', name: 'Pelabuhan', desc: 'Dagang lintas pulau, untung paling besar.', base: 70_000_000, growth: 1.58, income: 600_000, trust: 0.15, stab: 0 },
];

export function assetById(id: AssetId): AssetDef {
  const found = ASSETS.find((item) => item.id === id);
  return found ?? ASSETS[0] ?? { id: 'koperasi', name: 'Koperasi', desc: '', base: 100_000, growth: 1.55, income: 2_500, trust: 0, stab: 0 };
}

export function emptyAssets(): AssetCounts {
  return { koperasi: 0, lumbung: 0, pasar: 0, dewan: 0, bank: 0, emas: 0, pabrik: 0, pelabuhan: 0 };
}

export function freshGame(): GameState {
  return {
    money: 0,
    printed: 0,
    inflation: CFG.BASELINE,
    priceLevel: 1,
    trust: CFG.TRUST_START,
    stability: 0,
    assets: emptyAssets(),
    history: [1],
    hyperTime: 0,
    time: 0,
  };
}

export function effectsOf(assets: AssetCounts): Effects {
  let income = 0;
  let trust = 0;
  let stab = 0;
  for (const def of ASSETS) {
    const count = assets[def.id];
    income += def.income * count;
    trust += def.trust * count;
    stab += def.stab * count;
  }
  return { income, trust, stab };
}

export function costOf(def: AssetDef, count: number, priceLevel: number): number {
  return def.base * Math.pow(def.growth, count) * priceLevel;
}

export function kickerOf(printed: number): number {
  return Math.min(CFG.KICK_MAX, 1 + CFG.KICK * Math.log10(1 + Math.max(0, printed) / CFG.KICK_BASE));
}

export function printRate(priceLevel: number): number {
  return CFG.PRINT * Math.pow(Math.max(1, priceLevel), CFG.PRINT_EXP);
}

export function incomeRate(income: number, priceLevel: number): number {
  return income * Math.pow(Math.max(1, priceLevel), CFG.INCOME_EXP);
}

export function stepEconomy(state: GameState, dt: number, printing: boolean): GameState {
  const effects = effectsOf(state.assets);
  const drain = 0.02 + (0.45 * Math.max(0, state.inflation - CFG.BASELINE)) / (state.inflation + 40) + (printing ? 0.04 : 0);
  const trust = Math.min(100, Math.max(0, state.trust + (effects.trust - drain) * dt));
  const cap = CFG.STAB_CAP_MIN + (CFG.STAB_CAP_TRUST * trust) / 100;
  const target = Math.min(effects.stab, cap);
  const rate = target >= state.stability ? CFG.STAB_GAIN : -CFG.STAB_DECAY;
  const gap = target - state.stability;
  const stability = Math.abs(gap) <= rate * dt ? target : state.stability + Math.sign(gap) * rate * dt;
  const protect = 1 / (1 + Math.pow(Math.max(0, state.inflation - 20) / 40, 2));
  const stabFactor = 1 / (1 + CFG.STAB_K * (1 - Math.exp(-stability / CFG.STAB_SCALE)) * protect);
  const trustFactor = 1 + 0.8 * (1 - trust / 100);
  const growth = printing ? CFG.GROWTH * kickerOf(state.printed) * trustFactor * stabFactor : 0;
  const decay = CFG.DECAY_MIN + CFG.DECAY_TRUST * (trust / 100);
  const rawInflation = state.inflation + ((state.inflation + 1.5) * growth - (state.inflation - CFG.BASELINE) * decay) * dt;
  const inflation = Math.min(CFG.MAX_INFLATION, Math.max(1, rawInflation));
  const priceLevel = Math.min(CFG.MAX_PRICE, state.priceLevel * Math.exp((inflation / 100 / CFG.SECONDS_PER_YEAR) * dt));
  const printedRate = printing ? printRate(priceLevel) : 0;
  const money = Math.min(CFG.MAX_MONEY, state.money + (printedRate + incomeRate(effects.income, priceLevel)) * dt);
  const printed = Math.min(CFG.MAX_MONEY, state.printed + printedRate * dt);
  return {
    ...state,
    money,
    printed,
    inflation,
    priceLevel,
    trust,
    stability,
    hyperTime: inflation > CFG.HYPER ? state.hyperTime + dt : 0,
    time: state.time + dt,
  };
}

export function buyAsset(state: GameState, id: AssetId): BuyResult {
  const def = assetById(id);
  const count = state.assets[id];
  const cost = costOf(def, count, state.priceLevel);
  if (state.money < cost) return { state, bought: false, asset: def };
  return {
    state: { ...state, money: state.money - cost, assets: { ...state.assets, [id]: count + 1 } },
    bought: true,
    asset: def,
  };
}

export function isHyperinflation(state: GameState): boolean {
  return state.inflation > CFG.HYPER;
}

export function isCollapsed(state: GameState): boolean {
  return state.hyperTime >= CFG.COLLAPSE_SECONDS;
}

export function collapseRatio(state: GameState): number {
  return Math.min(1, state.hyperTime / CFG.COLLAPSE_SECONDS);
}

export function realValue(state: GameState): number {
  return state.money / Math.max(1, state.priceLevel);
}

/* ---------- Format angka Indonesia ---------- */

const UNITS: readonly string[] = [
  '',
  'ribu',
  'juta',
  'miliar',
  'triliun',
  'kuadriliun',
  'kuintiliun',
  'sekstiliun',
  'septiliun',
  'oktiliun',
  'noniliun',
  'desiliun',
  'undesiliun',
  'duodesiliun',
  'tredesiliun',
];

export function formatCompactId(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const abs = Math.abs(value);
  if (abs < 1_000_000) return formatNumber(Math.round(value));
  const rawTier = Math.floor(Math.log10(abs) / 3);
  let tier = Math.min(UNITS.length - 1, Math.max(0, rawTier));
  let scaled = value / Math.pow(10, tier * 3);
  if (Math.abs(scaled) >= 999.95 && tier < UNITS.length - 1) {
    tier += 1;
    scaled = value / Math.pow(10, tier * 3);
  }
  const unit = UNITS[tier] ?? '';
  if (!unit) return formatNumber(Math.round(value));
  return `${formatDecimal(scaled, 1)} ${unit}`;
}

export function formatRupiah(value: number): string {
  // Harga di bawah Rp 100 bergerak halus; bulatkan ke rupiah utuh di atasnya.
  if (Number.isFinite(value) && value > 0 && value < 100) return `Rp ${formatDecimal(value, 2)}`;
  return `Rp ${formatCompactId(value)}`;
}

export function formatInflation(value: number): string {
  if (!Number.isFinite(value)) return '0%';
  if (value >= 1_000_000) return `${formatCompactId(value)}%`;
  if (value >= 100) return `${formatNumber(Math.round(value))}%`;
  return `${formatDecimal(value, 1)}%`;
}

/* ---------- Simpanan ---------- */

const NUM_KEYS = ['money', 'printed', 'inflation', 'priceLevel', 'trust', 'stability', 'hyperTime', 'time'] as const;

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1_000_000 && Number.isInteger(value);
}

function isAssetCounts(value: unknown): value is AssetCounts {
  if (!isRecord(value)) return false;
  return ASSET_IDS.every((id) => isCount(value[id]));
}

function isGameState(value: unknown): value is GameState {
  if (!isRecord(value)) return false;
  if (!NUM_KEYS.every((key) => typeof value[key] === 'number' && Number.isFinite(value[key]))) return false;
  if (!isAssetCounts(value.assets)) return false;
  return isNumberArray(value.history, HISTORY_MAX) && value.history.length > 0 && value.history.every((item) => item > 0);
}

export function loadGame(): GameState {
  const data = unpackSave<GameState>(readStorageRaw(SAVE_KEY), SAVE_VERSION, isGameState);
  if (!data) return freshGame();
  const assets = emptyAssets();
  for (const id of ASSET_IDS) assets[id] = Math.round(data.assets[id]);
  const history = data.history.map((item) => clampFinite(item, 0.01, CFG.MAX_PRICE, 1));
  return {
    money: clampFinite(data.money, 0, CFG.MAX_MONEY, 0),
    printed: clampFinite(data.printed, 0, CFG.MAX_MONEY, 0),
    inflation: clampFinite(data.inflation, 1, CFG.MAX_INFLATION, CFG.BASELINE),
    priceLevel: clampFinite(data.priceLevel, 1, CFG.MAX_PRICE, 1),
    trust: clampFinite(data.trust, 0, 100, CFG.TRUST_START),
    stability: clampFinite(data.stability, 0, 100, 0),
    assets,
    history,
    hyperTime: clampFinite(data.hyperTime, 0, CFG.COLLAPSE_SECONDS, 0),
    time: clampFinite(data.time, 0, 1e9, 0),
  };
}

export function saveGame(state: GameState): void {
  writeStorageRaw(SAVE_KEY, packSave(state, SAVE_VERSION));
}
