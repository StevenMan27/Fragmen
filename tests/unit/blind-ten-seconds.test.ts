import { describe, expect, it } from 'vitest';
import { isRecord, packSave } from '../../src/engine/save';
import {
  MAX_RESULT_SEC, SAVE_KEY, SAVE_VERSION, TARGET_SEC, abortCount, errorFor, finishCount, freshState, loadGame, parseSave,
  resetStats, round2, saveGame, startCount,
} from '../../src/games/blind-ten-seconds/logic';
import type { GameState } from '../../src/games/blind-ten-seconds/logic';

function memoryStorage(): Map<string, string> {
  const store = new Map<string, string>();
  const api = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, String(value)); },
    removeItem: (key: string) => { store.delete(key); },
    clear: () => store.clear(),
    key: (index: number) => [...store.keys()][index] ?? null,
    get length() { return store.size; },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: api, configurable: true });
  return store;
}

function raw(over: Record<string, unknown> = {}): Record<string, unknown> {
  return { ...freshState(), ...over };
}

function done(result: number, best: number, record = false): GameState {
  return { phase: 'done', started: true, startedAt: 1000, result, best, record };
}

describe('sepuluh detik: hitung tanpa melihat jam', () => {
  it('konstanta, state segar, dan helper pembulatan', () => {
    expect([SAVE_KEY, SAVE_VERSION, TARGET_SEC, MAX_RESULT_SEC]).toEqual(['game.blind-ten-seconds.v1', 1, 10, 3600]);
    expect(freshState()).toEqual({ phase: 'idle', started: false, startedAt: 0, result: null, best: null, record: false });
    expect([round2(1.234), round2(9.999), round2(0.005), round2(0)]).toEqual([1.23, 10, 0.01, 0]);
    expect([errorFor(10), errorFor(7.25), errorFor(13.5), errorFor(0.01)]).toEqual([0, 2.75, 3.5, 9.99]);
  });

  it('startCount dari idle dan done, tidak mengulang saat menghitung', () => {
    const begun = startCount(freshState(), 5000);
    expect(begun).toEqual({ phase: 'counting', started: true, startedAt: 5000, result: null, best: null, record: false });
    expect(startCount(begun, 9000)).toBe(begun);
    const again = startCount(done(9.5, 0.5, true), 8000);
    expect(again).toEqual({ phase: 'counting', started: true, startedAt: 8000, result: null, best: 0.5, record: false });
  });

  it('finishCount menghitung detik berlalu, selisih, dan rekor', () => {
    expect(finishCount(freshState(), 9000)).toEqual(freshState());
    const begun = startCount(freshState(), 1000);
    expect(finishCount(begun, 1000)).toMatchObject({ phase: 'done', result: 0, best: 10, record: false });
    const ten = finishCount(startCount(freshState(), 1000), 11000);
    expect(ten).toEqual({ phase: 'done', started: true, startedAt: 1000, result: 10, best: 0, record: false });
    expect(finishCount(startCount({ ...freshState(), best: 0.4 }, 2000), 13400)).toMatchObject({ result: 11.4, best: 0.4, record: false });
    const better = finishCount(startCount({ ...freshState(), best: 0.4 }, 2000), 10600);
    expect(better).toMatchObject({ result: 8.6, best: 0.4, record: false });
    const record = finishCount(startCount({ ...freshState(), best: 0.4 }, 2000), 11500);
    expect(record).toMatchObject({ result: 9.5, best: 0.4, record: false });
    const hit = finishCount(startCount({ ...freshState(), best: 0.4 }, 2000), 12000);
    expect(hit).toMatchObject({ result: 10, best: 0, record: true });
    const same = finishCount(startCount({ ...freshState(), best: 0 }, 2000), 12000);
    expect(same).toMatchObject({ best: 0, record: false });
    const late = finishCount(startCount(freshState(), 1), 4000);
    expect(late).toMatchObject({ result: 4, best: 6, record: false });
  });

  it('abortCount membatalkan hitungan, resetStats menghapus rekor', () => {
    const counting = startCount({ ...freshState(), best: 0.3 }, 100);
    expect(abortCount(counting)).toEqual({ ...freshState(), best: 0.3 });
    const settled = done(9.8, 0.2, true);
    expect(abortCount(settled)).toBe(settled);
    expect(resetStats({ ...settled, startedAt: 400 })).toEqual({ ...freshState(), best: 0.2 });
  });

  it('parseSave menerima state sah dan menolak tipe, rentang, serta kombinasi salah', () => {
    const cases: GameState[] = [
      freshState(),
      { ...freshState(), best: 0.25 },
      { phase: 'counting', started: true, startedAt: 1200, result: null, best: 0.25, record: false },
      done(10, 0),
      done(9.5, 0.5),
      done(10, 0, true),
      done(7, 3, true),
    ];
    for (const state of cases) expect(parseSave(state)).toEqual(state);
    expect(parseSave(null)).toBeNull();
    expect(parseSave([])).toBeNull();
    expect(parseSave('x')).toBeNull();
    expect(parseSave(raw({ phase: 'paused' }))).toBeNull();
    expect(parseSave(raw({ started: 'yes' }))).toBeNull();
    expect(parseSave(raw({ record: 1 }))).toBeNull();
    expect(parseSave(raw({ startedAt: -1 }))).toBeNull();
    expect(parseSave(raw({ startedAt: 1.5 }))).toBeNull();
    expect(parseSave(raw({ startedAt: '10' }))).toBeNull();
    expect(parseSave(raw({ best: -0.1 }))).toBeNull();
    expect(parseSave(raw({ best: 10.5 }))).toBeNull();
    expect(parseSave(raw({ best: Number.NaN }))).toBeNull();
    expect(parseSave(raw({ started: true }))).toBeNull();
    expect(parseSave(raw({ startedAt: 10 }))).toBeNull();
    expect(parseSave(raw({ result: 10 }))).toBeNull();
    expect(parseSave(raw({ best: 1, record: true }))).toBeNull();
    expect(parseSave(raw({ phase: 'counting', started: true, startedAt: 0 }))).toBeNull();
    expect(parseSave(raw({ phase: 'counting', started: true, startedAt: 10, result: 10 }))).toBeNull();
    expect(parseSave(raw({ phase: 'counting', started: true, startedAt: 10, record: true }))).toBeNull();
    expect(parseSave(raw({ phase: 'counting', startedAt: 10 }))).toBeNull();
    expect(parseSave(raw({ phase: 'done', started: true, startedAt: 10 }))).toBeNull();
    expect(parseSave(raw({ phase: 'done', started: true, startedAt: 10, result: 10 }))).toBeNull();
    expect(parseSave(raw({ phase: 'done', startedAt: 10, result: 10, best: 0 }))).toBeNull();
    expect(parseSave(raw({ phase: 'done', started: true, startedAt: 0, result: 10, best: 0 }))).toBeNull();
    expect(parseSave(raw({ phase: 'done', started: true, startedAt: 10, result: 0, best: 10 }))).toBeNull();
    expect(parseSave(raw({ phase: 'done', started: true, startedAt: 10, result: 5000, best: 10 }))).toBeNull();
    expect(parseSave(raw({ phase: 'done', started: true, startedAt: 10, result: 9.5, best: 0.4 }))).toBeNull();
    expect(parseSave(raw({ phase: 'done', started: true, startedAt: 10, result: 9.5, best: 0.4, record: true }))).toBeNull();
  });

  it('simpan dan muat roundtrip, korup atau asing jatuh ke freshState, hitungan berjalan dibatalkan', () => {
    const store = memoryStorage();
    expect(loadGame()).toEqual(freshState());
    const saved = done(9.7, 0.3, true);
    saveGame(saved);
    expect(store.get(`fragmen.${SAVE_KEY}`)).toBe(packSave(saved, SAVE_VERSION));
    expect(loadGame()).toEqual(saved);
    const counting = startCount({ ...freshState(), best: 0.3 }, 777);
    saveGame(counting);
    expect(loadGame()).toEqual({ ...freshState(), best: 0.3 });

    for (const junk of ['{', 'null', '[]', '{"v":1}', packSave({ ...saved, best: 5 }, SAVE_VERSION), packSave(saved, 2)]) {
      store.set(`fragmen.${SAVE_KEY}`, junk);
      expect(loadGame()).toEqual(freshState());
    }
    const tampered = JSON.parse(packSave(saved, SAVE_VERSION)) as { data: Record<string, unknown> };
    expect(isRecord(tampered.data)).toBe(true);
    tampered.data.result = -3;
    store.set(`fragmen.${SAVE_KEY}`, JSON.stringify(tampered));
    expect(loadGame()).toEqual(freshState());
  });
});
