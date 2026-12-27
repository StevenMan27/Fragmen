import { describe, expect, it } from 'vitest';
import {
  buy,
  cargoUsed,
  continueAfterWin,
  loadSave,
  priceRows,
  refuel,
  restartGame,
  sell,
  systemById,
  tierCapacity,
  travel,
  travelQuote,
  upgradeCargo,
  upgradeTank,
  writeSave,
} from '../../src/games/galactic-merchant-odyssey/economy';
import { COMMODITIES, MIN_CREDITS, SAVE_KEY, START_CREDITS, SYSTEMS, WIN_CREDITS, freshState } from '../../src/games/galactic-merchant-odyssey/types';
import type { State } from '../../src/games/galactic-merchant-odyssey/types';

// localStorage sederhana untuk lingkungan node; dibersihkan tiap tes di bawah.
const store = new Map<string, string>();
const memoryStorage = {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => {
    store.set(key, value);
  },
  removeItem: (key: string) => {
    store.delete(key);
  },
  clear: () => store.clear(),
  key: (index: number) => [...store.keys()][index] ?? null,
  get length() {
    return store.size;
  },
};
Object.defineProperty(globalThis, 'localStorage', { value: memoryStorage, configurable: true });

function rowPrice(state: State, id: string): { buy: number; sell: number } {
  const row = priceRows(state).find((item) => item.def.id === id);
  if (!row) throw new Error(`komoditas ${id} hilang`);
  return { buy: row.buy, sell: row.sell };
}

describe('kapal dagang: ekonomi', () => {
  it('data dasar: 20 sistem, 10 komoditas, modal awal utuh', () => {
    expect(SYSTEMS).toHaveLength(20);
    expect(COMMODITIES).toHaveLength(10);
    const state = freshState();
    expect(state.credits).toBe(START_CREDITS);
    expect(state.day).toBe(1);
    expect(state.ship.fuel).toBe(100);
    expect(cargoUsed(state)).toBe(0);
    expect(state.status).toBe('playing');
  });

  it('harga deterministik untuk sistem dan hari yang sama', () => {
    const state = freshState();
    const first = priceRows(state).map((row) => row.buy);
    const second = priceRows(state).map((row) => row.buy);
    expect(second).toEqual(first);
    const later = priceRows({ ...state, day: 7 }).map((row) => row.buy);
    expect(later.some((price, index) => price !== first[index])).toBe(true);
  });

  it('beli lalu jual: kredit berkurang saat beli, kargo naik, jual lebih murah dari beli', () => {
    const state = freshState();
    const air = rowPrice(state, 'air');
    expect(air.sell).toBeLessThan(air.buy);
    const bought = buy(state, 'air', 5);
    expect(bought.ok).toBe(true);
    expect(bought.state.credits).toBe(state.credits - air.buy * 5);
    expect(cargoUsed(bought.state)).toBe(5);
    expect(state.credits).toBe(START_CREDITS);
    const sold = sell(bought.state, 'air', 5);
    expect(sold.ok).toBe(true);
    expect(sold.state.credits).toBe(bought.state.credits + air.sell * 5);
    expect(cargoUsed(sold.state)).toBe(0);
    expect(sold.message).toContain('Jual 5 air');
  });

  it('menolak beli tanpa kredit, kargo penuh, dan jual melebihi isi', () => {
    const state = freshState();
    expect(buy(state, 'mesin', 10).ok).toBe(false);
    const full = buy(buy(state, 'air', 10).state, 'air', 10).state;
    expect(cargoUsed(full)).toBe(20);
    const over = buy(full, 'es', 1);
    expect(over.ok).toBe(false);
    expect(over.message).toContain('kargo tidak cukup');
    const tooMany = sell(full, 'air', 10);
    const emptied = sell(tooMany.state, 'air', 10).state;
    expect(sell(emptied, 'air', 1).ok).toBe(false);
  });

  it('berlayar menggerakkan kapal, memajukan hari, dan mengurangi bahan bakar', () => {
    const state = freshState();
    const quote = travelQuote(state, 'kartika');
    expect(quote.ok).toBe(true);
    expect(quote.days).toBeGreaterThanOrEqual(1);
    const result = travel(state, 'kartika');
    expect(result.ok).toBe(true);
    expect(result.state.system).toBe('kartika');
    expect(result.state.day).toBe(state.day + quote.days);
    expect(result.state.ship.fuel).toBe(state.ship.fuel - quote.fuel);
    expect(result.message).toContain('Tiba di Kartika');
    expect(travelQuote(result.state, 'kartika').ok).toBe(false);
  });

  it('menolak berlayar saat bahan bakar kurang', () => {
    const state: State = { ...freshState(), ship: { fuel: 3, tier: 0, tank: 0 } };
    const quote = travelQuote(state, 'tanduk');
    expect(quote.ok).toBe(false);
    expect(quote.reason).toContain('Bahan bakar kurang');
    const blocked = travel(state, 'tanduk');
    expect(blocked.ok).toBe(false);
    expect(blocked.state).toBe(state);
  });

  it('isi bahan bakar penuh mengisi tangki dan memotong kredit', () => {
    const state: State = { ...freshState(), ship: { fuel: 40, tier: 0, tank: 0 } };
    const result = refuel(state, 'full');
    expect(result.ok).toBe(true);
    expect(result.state.ship.fuel).toBe(100);
    expect(result.state.credits).toBe(state.credits - 60 * 6);
    expect(refuel(result.state, 'full').ok).toBe(false);
  });

  it('perompak merampas kargo dan memotong denda pada rute rawan', () => {
    const tandem = systemById('tanduk');
    expect(tandem.danger).toBe(3);
    let hit: State | null = null;
    for (let day = 1; day <= 200 && !hit; day += 1) {
      const base: State = { ...freshState(), day, ship: { fuel: 100, tier: 0, tank: 0 } };
      const stocked = buy(base, 'air', 10).state;
      const result = travel(stocked, 'tanduk');
      if (result.tone === 'danger') hit = result.state;
    }
    expect(hit).not.toBeNull();
    if (hit) {
      expect(cargoUsed(hit)).toBeLessThan(10);
      expect(hit.credits).toBeLessThan(START_CREDITS - 10 * rowPrice(freshState(), 'air').buy);
    }
  });

  it('peningkatan kargo dan tangki menagih kredit dan menaikkan kapasitas', () => {
    const rich: State = { ...freshState(), credits: 20_000 };
    const cargo = upgradeCargo(rich);
    expect(cargo.ok).toBe(true);
    expect(cargo.state.ship.tier).toBe(1);
    expect(tierCapacity(cargo.state.ship.tier)).toBe(35);
    expect(cargo.state.credits).toBe(rich.credits - 2500);
    const tank = upgradeTank(rich);
    expect(tank.ok).toBe(true);
    expect(tank.state.ship.tank).toBe(1);
    expect(refuel(tank.state, 'full').state.ship.fuel).toBe(160);
    const poor = upgradeCargo(freshState());
    expect(poor.ok).toBe(false);
    expect(poor.message).toContain('Kredit kurang');
  });

  it('menang di satu juta kredit, lalu bisa lanjut berlayar', () => {
    const near: State = { ...freshState(), credits: WIN_CREDITS - 100, cargoItems: { mesin: 1 } };
    const result = sell(near, 'mesin', 1);
    expect(result.ok).toBe(true);
    expect(result.state.status).toBe('won');
    expect(result.state.won).toBe(true);
    expect(result.message).toContain('Satu juta kredit');
    const next = continueAfterWin(result.state);
    expect(next.status).toBe('playing');
    expect(next.won).toBe(true);
    expect(buy(next, 'air', 1).ok).toBe(true);
    // Setelah lanjut, menang tidak terpicu ulang walau kredit tetap di atas target.
    expect(buy(next, 'air', 1).state.status).toBe('playing');
  });

  it('bangkrut saat kredit di bawah batas dan kargo kosong', () => {
    const broke: State = { ...freshState(), credits: MIN_CREDITS - 10, ship: { fuel: 40, tier: 0, tank: 0 } };
    const result = refuel(broke, 1);
    expect(result.ok).toBe(true);
    expect(result.state.status).toBe('bankrupt');
    expect(result.message).toContain('bangkrut');
    expect(travel(result.state, 'kartika').ok).toBe(false);
  });

  it('mulai ulang mengembalikan modal awal dan menyimpan rekor terbaik', () => {
    const rich: State = { ...freshState(), credits: 5000, day: 9, system: 'tanduk' };
    const next = restartGame(rich);
    expect(next.credits).toBe(START_CREDITS);
    expect(next.day).toBe(1);
    expect(next.system).toBe('bumi');
    expect(next.best).toBe(5000);
  });

  it('simpan dan muat ulang identik, simpanan rusak kembali ke state baru', () => {
    store.clear();
    const state: State = { ...freshState(), credits: 1234, day: 5, system: 'kartika', cargoItems: { air: 3 } };
    writeSave(state);
    expect(store.has(`fragmen.${SAVE_KEY}`)).toBe(true);
    const loaded = loadSave();
    expect(loaded.credits).toBe(1234);
    expect(loaded.day).toBe(5);
    expect(loaded.system).toBe('kartika');
    expect(loaded.cargoItems).toEqual({ air: 3 });
    store.set(`fragmen.${SAVE_KEY}`, '{"v":1,"checksum":"salah","data":{"credits":999999}}');
    const corrupt = loadSave();
    expect(corrupt.credits).toBe(START_CREDITS);
    expect(corrupt.system).toBe('bumi');
  });

  it('bidikan pasar: pesan beli/jual selalu menyebut komoditas', () => {
    const state = freshState();
    const bought = buy(state, 'kopi', 1);
    expect(bought.message).toMatch(/^Beli 1 kopi seharga [\d.]+ kredit\.$/);
    const sold = sell(bought.state, 'kopi', 1);
    expect(sold.message).toMatch(/^Jual 1 kopi, terima [\d.]+ kredit\.$/);
  });
});
