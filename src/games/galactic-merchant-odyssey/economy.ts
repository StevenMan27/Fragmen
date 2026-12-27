// Mesin ekonomi Kapal Dagang: harga, dagang, rute, perompak, peningkatan. Semua murni.
import { formatNumber } from '../../engine/format';
import { hashString, seededRandom } from '../../engine/random';
import { COMMODITIES, FUEL_PRICE, HOME, LOG_MAX, MIN_CREDITS, SYSTEMS, TANK_CAPACITY, TANK_COST, TIER_CAPACITY, TIER_COST, WIN_CREDITS } from './types';
import type { ActionResult, CommodityDef, Cue, GameEvent, PriceRow, State, SystemDef, Tone, TravelQuote } from './types';

export { continueAfterWin, loadSave, restartGame, writeSave } from './types';

const COMMODITY_IDS = COMMODITIES.map((def) => def.id);

export function systemById(id: string): SystemDef {
  return SYSTEMS.find((item) => item.id === id) ?? HOME;
}

export function commodityById(id: string): CommodityDef | undefined {
  return COMMODITIES.find((item) => item.id === id);
}

export function dangerLabel(danger: number): string {
  return danger <= 0 ? 'Aman' : danger === 1 ? 'Waspada' : danger === 2 ? 'Rawan' : 'Bahaya';
}

export function profileText(system: { tech: number; industry: number }): string {
  const tech = system.tech / 8;
  const industry = system.industry / 8;
  if (tech >= 0.7) return 'Teknologi tinggi';
  if (industry >= 0.7) return 'Industri berat';
  if (tech >= industry + 0.15) return 'Riset dan klinik';
  if (industry >= tech + 0.15) return 'Tambang dan pabrik';
  return 'Dagang seimbang';
}

// Harga = harga dasar x profil sistem x derau tetap x drift hari. Tanpa Math.random.
function priceOf(systemId: string, commodityId: string, day: number): number {
  const system = systemById(systemId);
  const def = commodityById(commodityId);
  if (!def) return 0;
  const wanted = def.kind === 'tech' ? 1.25 - (system.tech / 8) * 0.5 : 1.25 - (system.industry / 8) * 0.5;
  const noise = seededRandom(hashString(`dagang:${systemId}:${commodityId}`))();
  const drift = 0.9 + seededRandom(hashString(`dagang:${systemId}:${day}:${def.kind}`))() * 0.2;
  return Math.max(1, Math.round(def.base * (wanted + (noise - 0.5) * 0.36) * drift));
}

export function priceRows(state: State): PriceRow[] {
  return COMMODITIES.map((def) => {
    const buy = priceOf(state.system, def.id, state.day);
    return { def, buy, sell: Math.round(buy * 0.88), owned: state.cargoItems[def.id] ?? 0 };
  });
}

export function tierCapacity(tier: number): number {
  return TIER_CAPACITY[tier] ?? 20;
}

export function tankCapacity(tank: number): number {
  return TANK_CAPACITY[tank] ?? 100;
}

export function cargoUsed(state: State): number {
  return COMMODITY_IDS.reduce((sum, id) => sum + (state.cargoItems[id] ?? 0), 0);
}

export function cargoValue(state: State): number {
  return priceRows(state).reduce((sum, row) => sum + row.sell * row.owned, 0);
}

export function totalAssets(state: State): number {
  return state.credits + cargoValue(state);
}

export function nextTierCost(state: State): number | null {
  return state.ship.tier + 1 < TIER_CAPACITY.length ? (TIER_COST[state.ship.tier + 1] ?? null) : null;
}

export function nextTankCost(state: State): number | null {
  return state.ship.tank + 1 < TANK_CAPACITY.length ? (TANK_COST[state.ship.tank + 1] ?? null) : null;
}

export function describe(credits: number, used: number, capacity: number): string {
  return `Kredit ${formatNumber(credits)}, kargo ${formatNumber(used)}/${formatNumber(capacity)}`;
}

export function hasProgress(state: State): boolean {
  return state.day > 1 || state.credits !== 1000 || state.best > 1000 || cargoUsed(state) > 0
    || state.ship.tier > 0 || state.ship.tank > 0 || state.system !== HOME.id;
}

function withEvent(state: State, text: string, tone: Tone): State {
  const event: GameEvent = { id: state.nextId, day: state.day, text, tone };
  return { ...state, events: [event, ...state.events].slice(0, LOG_MAX), nextId: state.nextId + 1 };
}

function blocked(state: State, message: string): ActionResult {
  return { state, ok: false, message, tone: 'blocked', cue: 'deny' };
}

function settled(state: State): State {
  const best = Math.max(state.best, state.credits);
  const won = state.won || state.credits >= WIN_CREDITS;
  let status = state.status;
  if (status === 'playing' && !state.won && state.credits >= WIN_CREDITS) status = 'won';
  const broke = state.credits < MIN_CREDITS && (cargoUsed(state) === 0 || totalAssets(state) < MIN_CREDITS);
  if (status === 'playing' && broke) status = 'bankrupt';
  return { ...state, best, won, status };
}

function apply(state: State, message: string, tone: Tone, cue: Cue): ActionResult {
  const next = settled(withEvent(state, message, tone));
  if (next.status === 'won' && state.status !== 'won') {
    return { state: next, ok: true, message: `${message} Satu juta kredit. Kamu raja rute.`, tone, cue };
  }
  if (next.status === 'bankrupt' && state.status !== 'bankrupt') {
    return { state: next, ok: true, message: `${message} Perusahaan bangkrut.`, tone, cue };
  }
  return { state: next, ok: true, message, tone, cue };
}

function stopReason(state: State): string | null {
  if (state.status === 'bankrupt') return 'Perusahaan sudah bangkrut. Mulai ulang permainan.';
  if (state.status === 'won' && state.credits < WIN_CREDITS) return 'Kamu sudah menang. Lanjutkan atau mulai ulang.';
  return null;
}

export function buy(state: State, id: string, qty: number): ActionResult {
  const stop = stopReason(state);
  if (stop) return blocked(state, stop);
  const def = commodityById(id);
  const row = priceRows(state).find((item) => item.def.id === id);
  if (!def || !row || !Number.isInteger(qty) || qty <= 0) return blocked(state, 'Komoditas tidak dikenal.');
  const name = def.name.toLowerCase();
  const cost = row.buy * qty;
  if (state.credits < cost) {
    return blocked(state, `Kredit tidak cukup. Butuh ${formatNumber(cost)} kredit untuk ${formatNumber(qty)} ${name}.`);
  }
  const used = cargoUsed(state);
  const capacity = tierCapacity(state.ship.tier);
  if (used + qty > capacity) {
    return blocked(state, `Ruang kargo tidak cukup. Sisa ${formatNumber(Math.max(0, capacity - used))} dari ${formatNumber(capacity)} slot.`);
  }
  const next: State = { ...state, credits: state.credits - cost, cargoItems: { ...state.cargoItems, [id]: row.owned + qty } };
  return apply(next, `Beli ${formatNumber(qty)} ${name} seharga ${formatNumber(cost)} kredit.`, 'trade', 'buy');
}

export function sell(state: State, id: string, qty: number): ActionResult {
  const stop = stopReason(state);
  if (stop) return blocked(state, stop);
  const def = commodityById(id);
  const row = priceRows(state).find((item) => item.def.id === id);
  if (!def || !row || !Number.isInteger(qty) || qty <= 0) return blocked(state, 'Komoditas tidak dikenal.');
  const name = def.name.toLowerCase();
  if (row.owned < qty) {
    return blocked(state, `Kargo ${name} hanya ${formatNumber(row.owned)}. Tidak bisa menjual ${formatNumber(qty)}.`);
  }
  const cargoItems = { ...state.cargoItems };
  const left = row.owned - qty;
  if (left <= 0) delete cargoItems[id];
  else cargoItems[id] = left;
  const revenue = row.sell * qty;
  const next: State = { ...state, credits: state.credits + revenue, cargoItems };
  return apply(next, `Jual ${formatNumber(qty)} ${name}, terima ${formatNumber(revenue)} kredit.`, 'trade', 'sell');
}

export function travelQuote(state: State, destId: string): TravelQuote {
  const from = systemById(state.system);
  const dest = systemById(destId);
  const distance = Math.hypot(dest.x - from.x, dest.y - from.y);
  const fuel = Math.max(4, Math.round(distance * 0.9));
  const days = 1 + Math.floor(distance / 30);
  const risk = Math.min(0.85, dest.danger * 0.08 + Math.min(0.32, cargoValue(state) / 250_000));
  if (state.status === 'bankrupt') return { distance, fuel, days, risk, ok: false, reason: 'Perusahaan sudah bangkrut.' };
  if (dest.id === from.id) return { distance, fuel, days, risk, ok: false, reason: `Kamu sudah berada di ${dest.name}.` };
  if (state.ship.fuel < fuel) {
    const short = formatNumber(fuel - state.ship.fuel);
    return { distance, fuel, days, risk, ok: false, reason: `Bahan bakar kurang ${short} unit untuk ke ${dest.name}. Isi dulu.` };
  }
  return { distance, fuel, days, risk, ok: true, reason: '' };
}

function marketHint(systemId: string, day: number): string {
  let cheap: { name: string; ratio: number } | null = null;
  let pricey: { name: string; ratio: number } | null = null;
  for (const def of COMMODITIES) {
    const ratio = priceOf(systemId, def.id, day) / def.base;
    if (!cheap || ratio < cheap.ratio) cheap = { name: def.name, ratio };
    if (!pricey || ratio > pricey.ratio) pricey = { name: def.name, ratio };
  }
  if (cheap && cheap.ratio < 0.86) return `Harga ${cheap.name.toLowerCase()} murah.`;
  if (pricey && pricey.ratio > 1.2) return `Harga ${pricey.name.toLowerCase()} mahal.`;
  return 'Harga pasar stabil.';
}

function raid(state: State, danger: number, rng: () => number): { state: State; text: string } {
  const fraction = 0.25 + rng() * 0.3;
  const cargoItems = { ...state.cargoItems };
  const parts: string[] = [];
  let stolen = 0;
  for (const def of COMMODITIES) {
    const owned = cargoItems[def.id] ?? 0;
    if (owned <= 0) continue;
    let take = Math.floor(owned * fraction);
    if (take === 0 && owned >= 2 && rng() < 0.4) take = 1;
    if (take <= 0) continue;
    const left = owned - take;
    if (left <= 0) delete cargoItems[def.id];
    else cargoItems[def.id] = left;
    stolen += take;
    parts.push(`${formatNumber(take)} ${def.name.toLowerCase()}`);
  }
  if (stolen === 0) {
    const stocked = COMMODITIES.find((def) => (cargoItems[def.id] ?? 0) > 0);
    if (stocked) {
      const owned = cargoItems[stocked.id] ?? 0;
      if (owned <= 1) delete cargoItems[stocked.id];
      else cargoItems[stocked.id] = owned - 1;
      stolen = 1;
      parts.push(`1 ${stocked.name.toLowerCase()}`);
    }
  }
  const fee = Math.min(state.credits, Math.round(80 + cargoValue(state) * 0.05 + danger * 70));
  const credits = Math.max(0, state.credits - fee);
  const next = { ...state, cargoItems, credits };
  const text = stolen > 0
    ? `Perompak menyerang! ${parts.join(', ')} dirampas. Denda ${formatNumber(fee)} kredit.`
    : `Perompak menyerang! Kargo kosong, denda ${formatNumber(fee)} kredit.`;
  return { state: next, text };
}

export function travel(state: State, destId: string): ActionResult {
  const stop = stopReason(state);
  if (stop) return blocked(state, stop);
  const dest = systemById(destId);
  const quote = travelQuote(state, destId);
  if (!quote.ok) return blocked(state, quote.reason);
  const arrived = state.day + quote.days;
  const fuel = Math.max(0, state.ship.fuel - quote.fuel);
  let next: State = { ...state, system: dest.id, day: arrived, ship: { ...state.ship, fuel } };
  let message = `Tiba di ${dest.name}. ${marketHint(dest.id, arrived)}`;
  let tone: Tone = 'travel';
  let cue: Cue = 'travel';
  const rng = seededRandom(hashString(`voyage:${state.system}:${dest.id}:${state.day}`));
  if (rng() < quote.risk) {
    const hit = raid(next, dest.danger, rng);
    next = hit.state;
    message = `Tiba di ${dest.name}. ${hit.text}`;
    tone = 'danger';
    cue = 'danger';
  }
  return apply(next, message, tone, cue);
}

export function refuel(state: State, units: number | 'full'): ActionResult {
  const stop = stopReason(state);
  if (stop) return blocked(state, stop);
  const missing = Math.max(0, tankCapacity(state.ship.tank) - state.ship.fuel);
  if (missing === 0) return blocked(state, 'Tangki bahan bakar sudah penuh.');
  const affordable = Math.floor(state.credits / FUEL_PRICE);
  if (affordable <= 0) return blocked(state, `Kredit tidak cukup untuk bahan bakar (${formatNumber(FUEL_PRICE)} kredit per unit).`);
  const wanted = units === 'full' ? missing : Math.min(missing, Math.max(0, Math.floor(units)));
  const amount = Math.min(wanted, affordable);
  if (amount <= 0) return blocked(state, 'Tidak ada bahan bakar yang bisa dibeli.');
  const cost = amount * FUEL_PRICE;
  const next: State = { ...state, credits: state.credits - cost, ship: { ...state.ship, fuel: state.ship.fuel + amount } };
  const note = amount < wanted
    ? `Kredit pas-pasan, hanya ${formatNumber(amount)} unit terisi.`
    : `Isi ${formatNumber(amount)} unit bahan bakar seharga ${formatNumber(cost)} kredit.`;
  return apply(next, note, 'info', 'ok');
}

export function upgradeCargo(state: State): ActionResult {
  const stop = stopReason(state);
  if (stop) return blocked(state, stop);
  const cost = nextTierCost(state);
  if (cost === null) return blocked(state, 'Kargo sudah tingkat tertinggi, 80 slot.');
  if (state.credits < cost) return blocked(state, `Kredit kurang ${formatNumber(cost - state.credits)} untuk tingkat kargo berikutnya (${formatNumber(cost)} kredit).`);
  const tier = state.ship.tier + 1;
  const next: State = { ...state, credits: state.credits - cost, ship: { ...state.ship, tier } };
  return apply(next, `Kargo ditingkatkan ke tingkat ${tier + 1}. Kapasitas ${formatNumber(tierCapacity(tier))} slot.`, 'trade', 'ok');
}

export function upgradeTank(state: State): ActionResult {
  const stop = stopReason(state);
  if (stop) return blocked(state, stop);
  const cost = nextTankCost(state);
  if (cost === null) return blocked(state, 'Tangki sudah berukuran terbesar, 240 unit.');
  if (state.credits < cost) return blocked(state, `Kredit kurang ${formatNumber(cost - state.credits)} untuk tangki berikutnya (${formatNumber(cost)} kredit).`);
  const tank = state.ship.tank + 1;
  const next: State = { ...state, credits: state.credits - cost, ship: { ...state.ship, tank } };
  return apply(next, `Tangki diperbesar. Kapasitas bahan bakar kini ${formatNumber(tankCapacity(tank))} unit.`, 'trade', 'ok');
}
