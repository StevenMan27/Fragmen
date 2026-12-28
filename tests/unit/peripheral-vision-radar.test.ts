import { describe, expect, it } from 'vitest';
import { packSave } from '../../src/engine/save';
import { writeStorageRaw } from '../../src/engine/storage';
import {
  HIT_FREQ, MAX_RADIUS, MIN_RADIUS, ROUNDS, SAFE_MARGIN, SAVE_KEY, SAVE_VERSION, freshState, hitTarget, loadGame,
  missTarget, parseSave, resetStats, restartGame, saveGame, startGame, targetPoint,
} from '../../src/games/peripheral-vision-radar/logic';
import type { GameState } from '../../src/games/peripheral-vision-radar/types';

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

function seq(values: readonly number[]): () => number {
  let i = 0;
  return () => {
    const value = values[i % values.length] ?? 0;
    i += 1;
    return value;
  };
}

const zero = () => 0;
const half = () => 0.5;

function playing(score: number, best = 0, rng: () => number = half): GameState {
  let state = startGame(freshState(), rng);
  for (let i = 0; i < score; i += 1) state = hitTarget(state, rng);
  return { ...state, best };
}

describe('pinggir: penglihatan tepi', () => {
  it('konstanta dan freshState bersih', () => {
    expect([SAVE_KEY, SAVE_VERSION, ROUNDS, HIT_FREQ, MIN_RADIUS, MAX_RADIUS, SAFE_MARGIN]).toEqual([
      'game.peripheral-vision-radar.v1', 1, 20, 760, 96, 1280, 56,
    ]);
    expect(freshState()).toEqual({ phase: 'idle', angle: 0, radius: 0, score: 0, round: 1, best: 0, record: false, reason: null });
  });

  it('startGame membuat titik di area aman dan menjepit rng liar', () => {
    const start = startGame(freshState(), seq([0.25, 0.5]));
    expect(start.phase).toBe('playing');
    expect(start.score).toBe(0);
    expect(start.round).toBe(1);
    expect(start.angle).toBe(90);
    expect(start.radius).toBeCloseTo(MIN_RADIUS + 0.5 * (MAX_RADIUS - MIN_RADIUS), 1);
    expect(startGame(start)).toBe(start);
    const wild = startGame(freshState(), seq([Number.NaN, 9]));
    expect(wild.angle).toBe(0);
    expect(wild.radius).toBe(MAX_RADIUS);
  });

  it('targetPoint berada di dalam bidang dan dijepit saat resize kecil', () => {
    const p = targetPoint({ ...freshState(), angle: 0, radius: 100 }, 800, 600);
    expect(p).toEqual({ x: 500, y: 300 });
    const top = targetPoint({ ...freshState(), angle: 270, radius: 200 }, 800, 600);
    expect(top).toEqual({ x: 400, y: 100 });
    const small = targetPoint({ ...freshState(), angle: 45, radius: 500 }, 200, 160);
    const cap = Math.min(100, 80) - SAFE_MARGIN;
    expect(cap).toBe(24);
    expect(small.x).toBeCloseTo(100 + Math.cos(Math.PI / 4) * 24, 1);
    expect(small.y).toBeCloseTo(80 + Math.sin(Math.PI / 4) * 24, 1);
    expect(targetPoint({ ...freshState(), angle: 90, radius: 300 }, 0, 0)).toEqual({ x: 0, y: 0 });
  });

  it('hit menaikkan skor dan ronde, lalu 20 ronde selesai dengan rekor', () => {
    let state = startGame(freshState(), zero);
    expect(state.angle).toBe(0);
    for (let i = 0; i < ROUNDS - 1; i += 1) {
      state = hitTarget(state, half);
      expect(state.phase).toBe('playing');
      expect(state.score).toBe(i + 1);
      expect(state.round).toBe(i + 2);
    }
    const done = hitTarget(state, half);
    expect(done.phase).toBe('done');
    expect(done.score).toBe(ROUNDS);
    expect(done.round).toBe(ROUNDS);
    expect(done.reason).toBe('complete');
    expect(done.best).toBe(ROUNDS);
    expect(done.record).toBe(true);
    expect(hitTarget(done)).toBe(done);
  });

  it('klik meleset mengakhiri ronde, rekor hanya naik bila lebih tinggi', () => {
    const mid = playing(7);
    const miss = missTarget(mid);
    expect(miss.phase).toBe('done');
    expect(miss.score).toBe(7);
    expect(miss.round).toBe(8);
    expect(miss.reason).toBe('miss');
    expect(miss.best).toBe(7);
    expect(miss.record).toBe(true);
    const lower = missTarget(playing(4, 9));
    expect(lower.best).toBe(9);
    expect(lower.record).toBe(false);
    const zeroMiss = missTarget(playing(0, 5));
    expect(zeroMiss.score).toBe(0);
    expect(zeroMiss.record).toBe(false);
    expect(missTarget(freshState()).phase).toBe('idle');
  });

  it('resetStats dan restartGame membawa rekor tanpa ronde lama', () => {
    const done = missTarget(playing(5));
    expect(resetStats()).toEqual(freshState());
    const again = restartGame(done, zero);
    expect(again.phase).toBe('playing');
    expect(again.best).toBe(5);
    expect(again.score).toBe(0);
    expect(again.round).toBe(1);
    expect(again.record).toBe(false);
    expect(again.reason).toBeNull();
  });

  it('parseSave menerima state sah dan menolak kombinasi salah', () => {
    const idle = freshState();
    expect(parseSave(idle)).toEqual(idle);
    const live = playing(3, 4);
    expect(parseSave(live)).toEqual(live);
    const done = missTarget(live);
    expect(parseSave(done)).toEqual(done);
    const complete = hitTarget(playing(19), half);
    expect(parseSave(complete)).toEqual(complete);
    expect(parseSave(null)).toBeNull();
    expect(parseSave([])).toBeNull();
    expect(parseSave({ ...idle, phase: 'paused' })).toBeNull();
    expect(parseSave({ ...idle, phase: 'playing' })).toBeNull();
    expect(parseSave({ ...idle, best: 3 })).toEqual({ ...idle, best: 3 });
    expect(parseSave({ ...idle, best: 3, record: true })).toBeNull();
    expect(parseSave({ ...idle, round: 0 })).toBeNull();
    expect(parseSave({ ...idle, angle: -1 })).toBeNull();
    expect(parseSave({ ...idle, angle: 361 })).toBeNull();
    expect(parseSave({ ...idle, radius: 10 })).toBeNull();
    expect(parseSave({ ...live, radius: 0 })).toBeNull();
    expect(parseSave({ ...live, round: 9 })).toBeNull();
    expect(parseSave({ ...live, score: 20 })).toBeNull();
    expect(parseSave({ ...live, score: 2.5 })).toBeNull();
    expect(parseSave({ ...live, record: true })).toBeNull();
    expect(parseSave({ ...live, reason: 'miss' })).toBeNull();
    expect(parseSave({ ...live, best: 2 })).toEqual({ ...live, best: 2 });
    expect(parseSave({ ...done, best: 1 })).toBeNull();
    expect(parseSave({ ...done, best: 3, score: 3, record: false })).toEqual({ ...done, best: 3 });
    expect(parseSave({ ...done, reason: null })).toBeNull();
    expect(parseSave({ ...done, reason: 'complete' })).toBeNull();
    expect(parseSave({ ...done, record: true, best: 10, score: 5 })).toBeNull();
    expect(parseSave({ ...done, record: true, score: 0, best: 0, round: 1 })).toBeNull();
    expect(parseSave({ ...complete, score: 19 })).toBeNull();
    expect(parseSave({ ...complete, round: 19 })).toBeNull();
    expect(parseSave({ ...complete, reason: 'miss' })).toBeNull();
  });

  it('saveGame dan loadGame menyimpan rekor, korup atau versi salah kembali freshState', () => {
    const store = memoryStorage();
    const done = missTarget(playing(6));
    expect(parseSave(parseSave(done))).toEqual(done);
    saveGame(done);
    expect(store.has(`fragmen.${SAVE_KEY}`)).toBe(true);
    const loaded = loadGame();
    expect(loaded).toEqual({ ...freshState(), best: 6 });
    const live = playing(2, 9);
    saveGame(live);
    expect(loadGame()).toEqual({ ...freshState(), best: 9 });

    store.set(`fragmen.${SAVE_KEY}`, '{bukan json');
    expect(loadGame()).toEqual(freshState());
    store.set(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: 99, checksum: 'x', data: done }));
    expect(loadGame()).toEqual(freshState());
    writeStorageRaw(SAVE_KEY, packSave({ ...done, score: 99 }, SAVE_VERSION));
    expect(loadGame()).toEqual(freshState());
    store.clear();
    expect(loadGame()).toEqual(freshState());
  });
});
