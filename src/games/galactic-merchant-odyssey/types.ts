// Tipe, data tetap, dan penyimpanan Kapal Dagang.
import { isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';

export type Tone = 'trade' | 'travel' | 'danger' | 'info' | 'blocked';
export type Cue = 'buy' | 'sell' | 'travel' | 'danger' | 'ok' | 'deny';
export type Status = 'playing' | 'won' | 'bankrupt';
export type Kind = 'tech' | 'industry';

export interface SystemDef {
  id: string; name: string; x: number; y: number;
  tech: number; industry: number; danger: number; blurb: string;
}

export interface CommodityDef {
  id: string; name: string; base: number; kind: Kind;
}

export interface PriceRow {
  def: CommodityDef; buy: number; sell: number; owned: number;
}

export interface Ship {
  fuel: number; tier: number; tank: number;
}

export interface GameEvent {
  id: number; day: number; text: string; tone: Tone;
}

export interface State {
  credits: number;
  ship: Ship;
  system: string;
  cargoItems: Record<string, number>;
  day: number;
  status: Status;
  won: boolean;
  best: number;
  events: GameEvent[];
  nextId: number;
}

export interface TravelQuote {
  distance: number; fuel: number; days: number; risk: number; ok: boolean; reason: string;
}

export interface ActionResult {
  state: State; ok: boolean; message: string; tone: Tone; cue: Cue;
}

export const HOME: SystemDef = {
  id: 'bumi', name: 'Bumi', x: 24, y: 66, tech: 6, industry: 5, danger: 0,
  blurb: 'Pelabuhan asal. Harga tenang, perompak jarang lewat.',
};

export const SYSTEMS: readonly SystemDef[] = [
  HOME,
  { id: 'kartika', name: 'Kartika', x: 38, y: 52, tech: 5, industry: 6, danger: 1, blurb: 'Gudang rempah tua. Teh dan kopi selalu menumpuk.' },
  { id: 'selaka', name: 'Selaka', x: 55, y: 38, tech: 3, industry: 7, danger: 1, blurb: 'Tambang perak dan besi. Mesin di sini murah.' },
  { id: 'merapi', name: 'Merapi', x: 68, y: 58, tech: 4, industry: 4, danger: 2, blurb: 'Dapur lava. Kristal tumbuh cepat, kapal sering hilang.' },
  { id: 'aruna', name: 'Aruna', x: 80, y: 30, tech: 7, industry: 3, danger: 1, blurb: 'Klinik orbit. Obat laris, garam ikut naik.' },
  { id: 'samudra', name: 'Samudra', x: 30, y: 84, tech: 2, industry: 5, danger: 0, blurb: 'Laut es luas. Air dan es berlimpah, mesin langka.' },
  { id: 'nusa', name: 'Nusa', x: 50, y: 72, tech: 4, industry: 4, danger: 1, blurb: 'Kepulauan dagang. Pasar ramai, harga naik turun.' },
  { id: 'cempaka', name: 'Cempaka', x: 72, y: 76, tech: 6, industry: 2, danger: 0, blurb: 'Kota taman. Penduduk membayar mahal untuk teh.' },
  { id: 'kelana', name: 'Kelana', x: 88, y: 62, tech: 5, industry: 5, danger: 2, blurb: 'Pelabuhan bebas. Semua barang lewat, termasuk selundupan.' },
  { id: 'bayu', name: 'Bayu', x: 14, y: 34, tech: 3, industry: 6, danger: 1, blurb: 'Pabrik garam besar. Kristal jarang mampir.' },
  { id: 'biru', name: 'Biru', x: 8, y: 56, tech: 1, industry: 3, danger: 2, blurb: 'Ujung terjauh. Sedikit pembeli, harga kopi melonjak.' },
  { id: 'ranu', name: 'Ranu', x: 44, y: 20, tech: 4, industry: 7, danger: 1, blurb: 'Bengkel tua. Mesin dan besi murah, air mahal.' },
  { id: 'tanduk', name: 'Tanduk', x: 60, y: 10, tech: 2, industry: 4, danger: 3, blurb: 'Markas perompak. Untung besar, risiko besar.' },
  { id: 'gayatri', name: 'Gayatri', x: 20, y: 12, tech: 6, industry: 2, danger: 0, blurb: 'Observatorium. Ilmuwan butuh kristal dan kopi.' },
  { id: 'sena', name: 'Sena', x: 84, y: 12, tech: 5, industry: 3, danger: 2, blurb: 'Garnisun. Obat dicari, rempah sering dijarah.' },
  { id: 'parahita', name: 'Parahita', x: 92, y: 84, tech: 7, industry: 6, danger: 1, blurb: 'Ibukota luar. Semua laku, semua harga tinggi.' },
  { id: 'kenari', name: 'Kenari', x: 12, y: 78, tech: 2, industry: 2, danger: 1, blurb: 'Kebun kering. Rempah murah, obat tak ada.' },
  { id: 'aditya', name: 'Aditya', x: 56, y: 90, tech: 6, industry: 5, danger: 1, blurb: 'Pusat tenaga surya. Mesin laku keras.' },
  { id: 'niskala', name: 'Niskala', x: 70, y: 46, tech: 8, industry: 2, danger: 0, blurb: 'Laboratorium senyap. Obat mahal, teh hampir gratis.' },
  { id: 'swarga', name: 'Swarga', x: 36, y: 6, tech: 3, industry: 8, danger: 2, blurb: 'Pabrik baja raksasa. Besi murah, air kering.' },
];

export const COMMODITIES: readonly CommodityDef[] = [
  { id: 'air', name: 'Air', base: 12, kind: 'industry' },
  { id: 'es', name: 'Es', base: 24, kind: 'tech' },
  { id: 'besi', name: 'Bijih Besi', base: 48, kind: 'industry' },
  { id: 'garam', name: 'Garam', base: 70, kind: 'industry' },
  { id: 'teh', name: 'Teh', base: 110, kind: 'tech' },
  { id: 'kopi', name: 'Kopi', base: 160, kind: 'tech' },
  { id: 'rempah', name: 'Rempah', base: 240, kind: 'tech' },
  { id: 'obat', name: 'Obat', base: 360, kind: 'industry' },
  { id: 'kristal', name: 'Kristal', base: 620, kind: 'tech' },
  { id: 'mesin', name: 'Mesin', base: 900, kind: 'industry' },
];

export const TIER_CAPACITY: readonly number[] = [20, 35, 55, 80];
export const TIER_COST: readonly number[] = [0, 2500, 8000, 22000];
export const TANK_CAPACITY: readonly number[] = [100, 160, 240];
export const TANK_COST: readonly number[] = [0, 3000, 9000];
export const START_CREDITS = 1000;
export const START_FUEL = 100;
export const FUEL_PRICE = 6;
export const MIN_CREDITS = 50;
export const WIN_CREDITS = 1_000_000;
export const LOG_MAX = 8;
export const QTY_STEPS: readonly number[] = [1, 5, 10];
export const SAVE_KEY = 'game.galactic-merchant-odyssey.v1';
const SAVE_VERSION = 1;
const STATUSES: readonly Status[] = ['playing', 'won', 'bankrupt'];
const TONES: readonly Tone[] = ['trade', 'travel', 'danger', 'info', 'blocked'];
const COMMODITY_IDS = COMMODITIES.map((def) => def.id);

export function freshState(): State {
  return {
    credits: START_CREDITS,
    ship: { fuel: START_FUEL, tier: 0, tank: 0 },
    system: HOME.id,
    cargoItems: {},
    day: 1,
    status: 'playing',
    won: false,
    best: 0,
    events: [{ id: 1, day: 1, text: 'Mulai di Bumi dengan 1.000 kredit. Beli murah, jual mahal.', tone: 'info' }],
    nextId: 2,
  };
}

export function restartGame(state: State): State {
  return { ...freshState(), best: Math.max(state.best, state.credits) };
}

export function continueAfterWin(state: State): State {
  return state.status === 'won' ? { ...state, status: 'playing', won: true } : state;
}

function intInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

function isEvent(value: unknown): value is GameEvent {
  if (!isRecord(value)) return false;
  return intInRange(value.id, 0, Number.MAX_SAFE_INTEGER)
    && intInRange(value.day, 1, 1_000_000)
    && typeof value.text === 'string' && value.text.length <= 240
    && typeof value.tone === 'string' && TONES.includes(value.tone as Tone);
}

function isState(value: unknown): value is State {
  if (!isRecord(value)) return false;
  const { credits, ship, cargoItems, system, day, status, won, best, events, nextId } = value;
  const finite = (n: unknown): boolean => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1e12;
  if (!finite(credits) || !finite(best) || typeof won !== 'boolean') return false;
  if (!intInRange(day, 1, 1_000_000) || !intInRange(nextId, 1, Number.MAX_SAFE_INTEGER)) return false;
  if (typeof system !== 'string' || !SYSTEMS.some((item) => item.id === system)) return false;
  if (typeof status !== 'string' || !STATUSES.includes(status as Status)) return false;
  if (!isRecord(ship) || !isRecord(cargoItems)) return false;
  if (!intInRange(ship.fuel, 0, 240) || !intInRange(ship.tier, 0, TIER_CAPACITY.length - 1)) return false;
  if (!intInRange(ship.tank, 0, TANK_CAPACITY.length - 1)) return false;
  for (const [id, qty] of Object.entries(cargoItems)) {
    if (!COMMODITY_IDS.includes(id) || !intInRange(qty, 0, 80)) return false;
  }
  if (!Array.isArray(events) || events.length > LOG_MAX || !events.every(isEvent)) return false;
  return true;
}

export function loadSave(): State {
  const saved = unpackSave<State>(readStorageRaw(SAVE_KEY), SAVE_VERSION, isState);
  if (!saved) return freshState();
  const cargoItems: Record<string, number> = {};
  for (const [id, qty] of Object.entries(saved.cargoItems)) {
    if (qty > 0) cargoItems[id] = qty;
  }
  const fuel = Math.min(saved.ship.fuel, TANK_CAPACITY[saved.ship.tank] ?? 100);
  const status = saved.status === 'bankrupt' && totalCargo(cargoItems) > 0 ? 'playing' : saved.status;
  return { ...saved, cargoItems, ship: { ...saved.ship, fuel }, best: Math.max(saved.best, saved.credits), status };
}

export function writeSave(state: State): void {
  writeStorageRaw(SAVE_KEY, packSave(state, SAVE_VERSION));
}

function totalCargo(items: Record<string, number>): number {
  return COMMODITY_IDS.reduce((sum, id) => sum + (items[id] ?? 0), 0);
}
