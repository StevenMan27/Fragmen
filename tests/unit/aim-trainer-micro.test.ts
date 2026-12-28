import { describe, expect, it } from 'vitest';
import {
  GRID_COLS, GRID_ROWS, MODES, MODE_LABEL, SAVE_KEY, SAVE_VERSION, SESSION_MS, accuracyPercent, endRound, formatRemaining,
  formatScore, freshState, hitTarget, initialTarget, loadGame, missTarget, parseSave, resetStats, resizeTargets, saveGame,
  selectMode, startRound, targetSizeFor, trackAt,
} from '../../src/games/aim-trainer-micro/logic';
import type { GameState, Point } from '../../src/games/aim-trainer-micro/logic';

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

const zero = () => 0;
const half = () => 0.5;
const W = 500;
const H = 400;

function raw(over: Record<string, unknown> = {}): Record<string, unknown> {
  return { ...freshState(), ...over };
}

function inBounds(p: Point, w: number, h: number, size: number): boolean {
  return p.x >= 0 && p.y >= 0 && p.x + size <= w && p.y + size <= h;
}

describe('bidik: latihan bidik 30 detik', () => {
  it('konstanta, mode, dan label', () => {
    expect([SAVE_KEY, SAVE_VERSION, SESSION_MS, GRID_COLS, GRID_ROWS]).toEqual(['game.aim-trainer-micro.v1', 1, 30_000, 5, 4]);
    expect(MODES).toEqual(['grid', 'flick', 'tracking']);
    expect(MODE_LABEL).toEqual({ grid: 'Grid', flick: 'Flick', tracking: 'Tracking' });
    expect(freshState()).toEqual({ mode: 'grid', targets: [], score: 0, hits: 0, misses: 0, timeMs: 30_000, record: false, best: { grid: 0, flick: 0, tracking: 0 } });
  });

  it('targetSizeFor mengecil dari 64 ke 28 dan menjepit masukan aneh', () => {
    expect(targetSizeFor(0)).toBe(64);
    expect(targetSizeFor(3800)).toBe(28);
    expect(targetSizeFor(99_999)).toBe(28);
    expect(targetSizeFor(-5)).toBe(64);
    expect(targetSizeFor(Number.NaN)).toBe(64);
    expect(targetSizeFor(100)).toBe(63);
    expect(targetSizeFor(1900)).toBe(46);
  });

  it('initialTarget: grid di dalam bidang, flick deterministik, tracking di kurva, lebar nol aman', () => {
    for (let s = 0; s < 20; s += 1) {
      const slot = initialTarget('grid', W, H, 0, () => s / 20);
      expect(inBounds(slot, W, H, 64)).toBe(true);
    }
    const flickA = initialTarget('flick', W, H, 0, zero);
    const flickB = initialTarget('flick', W, H, 0, zero);
    expect(flickA).toEqual(flickB);
    expect(flickA).toEqual({ x: 0, y: 0 });
    const flickMax = initialTarget('flick', W, H, 0, half);
    expect(inBounds(flickMax, W, H, 64)).toBe(true);
    const track = initialTarget('tracking', W, H, 0, zero);
    expect(track).toEqual(trackAt(0, W, H, 64, 0));
    expect(inBounds(track, W, H, 64)).toBe(true);
    expect(initialTarget('grid', 0, 0, 0, zero)).toEqual({ x: 0, y: 0 });
  });

  it('trackAt selalu di dalam bidang dan berubah seiring waktu', () => {
    for (const ms of [0, 500, 1000, 5000, 20_000, 60_000]) {
      const p = trackAt(ms, W, H, 64, 0);
      expect(inBounds(p, W, H, 64)).toBe(true);
      expect(Number.isInteger(p.x) && Number.isInteger(p.y)).toBe(true);
    }
    expect(trackAt(1000, W, H, 64, 0)).not.toEqual(trackAt(0, W, H, 64, 0));
    expect(trackAt(Number.NaN, W, H, 64, 0)).toEqual(trackAt(0, W, H, 64, 0));
    expect(inBounds(trackAt(500, 200, 120, 64, 3000), 200, 120, 64)).toBe(true);
    expect(trackAt(0, 60, 60, 64, 0)).toEqual({ x: 0, y: 0 });
  });

  it('startRound dan selectMode mengatur ulang skor, membawa best, dan memilih mode', () => {
    const base: GameState = { ...freshState(), mode: 'grid', score: 500, hits: 3, misses: 2, record: true, best: { grid: 900, flick: 300, tracking: 100 } };
    const same = startRound(base, 'grid', W, H, zero);
    expect([same.mode, same.score, same.hits, same.misses, same.timeMs, same.record, same.best.grid]).toEqual(['grid', 0, 0, 0, 30_000, false, 900]);
    expect(same.targets).toHaveLength(1);
    expect(selectMode(base, 'grid', W, H, zero)).toBe(base);
    const flick = selectMode(base, 'flick', W, H, zero);
    expect([flick.mode, flick.score, flick.targets.length, flick.best.flick]).toEqual(['flick', 0, 1, 300]);
    expect(inBounds(flick.targets[0] as Point, W, H, 64)).toBe(true);
    const reset = resetStats(base, W, H);
    expect([reset.mode, reset.score, reset.hits, reset.record, reset.best.grid]).toEqual(['grid', 0, 0, false, 0]);
    expect(reset.targets).toHaveLength(1);
  });

  it('hitTarget grid: Skor 100, hits naik, target pindah sel di dalam bidang', () => {
    const state: GameState = { ...freshState(), targets: [initialTarget('grid', W, H, 0, zero)] };
    const result = hitTarget(state, W, H, 0, zero);
    expect(result.points).toBe(100);
    expect([result.state.score, result.state.hits, result.state.misses]).toEqual([100, 1, 0]);
    expect(result.state.targets).toHaveLength(1);
    expect(inBounds(result.state.targets[0] as Point, W, H, 63)).toBe(true);
    expect(result.state.targets[0]).not.toEqual(state.targets[0]);
    const again = hitTarget(result.state, W, H, 0, zero);
    expect(again.state.score).toBeGreaterThan(100);
    expect(again.points).toBeGreaterThanOrEqual(100);
    expect(again.state.hits).toBe(2);
  });

  it('hitTarget flick memilih titik baru, tracking mengikuti kurva saat ini', () => {
    const flick: GameState = { ...freshState(), mode: 'flick', targets: [{ x: 200, y: 200 }] };
    let i = 0;
    const seq = () => [0.25, 0.75, 0.9, 0.1, 0.6, 0.4, 0.1, 0.1, 0.8, 0.8, 0.3, 0.7][i++ % 12] ?? 0;
    const flickHit = hitTarget(flick, W, H, 0, seq);
    expect(flickHit.state.mode).toBe('flick');
    expect(flickHit.state.targets).toHaveLength(1);
    expect(inBounds(flickHit.state.targets[0] as Point, W, H, 63)).toBe(true);
    expect(flickHit.state.targets[0]).not.toEqual({ x: 200, y: 200 });
    const track: GameState = { ...freshState(), mode: 'tracking', targets: [{ x: 10, y: 10 }] };
    const trackHit = hitTarget(track, W, H, 2000, zero);
    expect(trackHit.state.targets[0]).toEqual(trackAt(2000, W, H, 63, 100));
    const empty: GameState = freshState();
    const firstHit = hitTarget(empty, W, H, 0, zero);
    expect(firstHit.state.targets).toHaveLength(1);
    expect(inBounds(firstHit.state.targets[0] as Point, W, H, 63)).toBe(true);
    expect(firstHit.state.score).toBe(100);
  });

  it('missTarget menambah meleset tanpa mengubah skor', () => {
    const state: GameState = { ...freshState(), score: 250, hits: 2 };
    const missed = missTarget(state);
    expect([missed.score, missed.hits, missed.misses]).toEqual([250, 2, 1]);
    expect(missTarget(missed).misses).toBe(2);
  });

  it('endRound: rekor naik hanya bila skor lebih tinggi, target dikosongkan, timeMs nol', () => {
    const base: GameState = { ...freshState(), mode: 'flick', score: 400, hits: 4, best: { grid: 0, flick: 300, tracking: 0 } };
    const record = endRound(base);
    expect([record.record, record.best.flick, record.best.grid, record.targets, record.timeMs, record.score]).toEqual([true, 400, 0, [], 0, 400]);
    const tie = endRound({ ...base, best: { grid: 0, flick: 400, tracking: 0 } });
    expect([tie.record, tie.best.flick]).toEqual([false, 400]);
    const lower = endRound({ ...base, score: 100 });
    expect([lower.record, lower.best.flick]).toEqual([false, 300]);
    const nil = endRound({ ...base, score: 0, best: { grid: 0, flick: 0, tracking: 0 } });
    expect([nil.record, nil.best.flick]).toEqual([false, 0]);
  });

  it('resizeTargets menjepit target ke bidang baru dan menghitung ulang tracking', () => {
    const grid: GameState = { ...freshState(), targets: [{ x: 400, y: 350 }] };
    const resized = resizeTargets(grid, 300, 200, 0);
    expect(resized.targets).toHaveLength(1);
    expect(inBounds(resized.targets[0] as Point, 300, 200, 64)).toBe(true);
    const track: GameState = { ...freshState(), mode: 'tracking', targets: [{ x: 0, y: 0 }] };
    expect(resizeTargets(track, 300, 200, 1000).targets[0]).toEqual(trackAt(1000, 300, 200, 64, 0));
    const flick: GameState = { ...freshState(), mode: 'flick', targets: [{ x: 450, y: 350 }] };
    expect(inBounds(resizeTargets(flick, 300, 200, 0).targets[0] as Point, 300, 200, 64)).toBe(true);
    expect(resizeTargets(freshState(), 300, 200, 0)).toEqual(freshState());
    expect(resizeTargets(grid, 0, 0, 0)).toBe(grid);
    const settled: GameState = { ...freshState(), targets: [initialTarget('grid', W, H, 0, zero)] };
    expect(resizeTargets(settled, W, H, 0)).toBe(settled);
  });

  it('akurasi dan format teks', () => {
    expect([accuracyPercent(0, 0), accuracyPercent(1, 0), accuracyPercent(1, 1), accuracyPercent(2, 1), accuracyPercent(0, 3)]).toEqual([0, 100, 50, 67, 0]);
    expect([formatRemaining(30_000), formatRemaining(29_800), formatRemaining(900), formatRemaining(0), formatRemaining(Number.NaN), formatRemaining(-50)]).toEqual(['30,0 dtk', '29,8 dtk', '0,9 dtk', '0,0 dtk', '0,0 dtk', '0,0 dtk']);
    expect([formatScore(0), formatScore(1200), formatScore(-3), formatScore(Number.NaN)]).toEqual(['0', '1.200', '0', '0']);
  });

  it('parseSave menerima state sah dan menolak tipe, angka, serta bentuk tidak sah', () => {
    const valid = raw({ record: true, score: 100, hits: 1 });
    expect(parseSave(valid)).toMatchObject({ mode: 'grid', score: 100, hits: 1, record: true });
    expect(parseSave({ ...valid, targets: [{ x: 0, y: 0 }, { x: 10_000, y: 10_000 }] })?.targets).toHaveLength(2);
    expect(parseSave(null)).toBeNull();
    expect(parseSave('x')).toBeNull();
    expect(parseSave([])).toBeNull();
    expect(parseSave({ ...valid, mode: 'zoom' })).toBeNull();
    expect(parseSave({ ...valid, mode: 1 })).toBeNull();
    expect(parseSave({ ...valid, targets: 'x' })).toBeNull();
    expect(parseSave({ ...valid, targets: Array.from({ length: 21 }, () => ({ x: 0, y: 0 })) })).toBeNull();
    expect(parseSave({ ...valid, targets: [{ x: -1, y: 0 }] })).toBeNull();
    expect(parseSave({ ...valid, targets: [{ x: 10_001, y: 0 }] })).toBeNull();
    expect(parseSave({ ...valid, targets: [{ x: 1.5, y: 0 }] })).toBeNull();
    expect(parseSave({ ...valid, targets: [{ x: '1', y: 0 }] })).toBeNull();
    expect(parseSave({ ...valid, targets: [{ y: 0 }] })).toBeNull();
    expect(parseSave({ ...valid, targets: [null] })).toBeNull();
    expect(parseSave({ ...valid, score: -1 })).toBeNull();
    expect(parseSave({ ...valid, score: 1.5 })).toBeNull();
    expect(parseSave({ ...valid, score: '100' })).toBeNull();
    expect(parseSave({ ...valid, score: 100_000_001 })).toBeNull();
    expect(parseSave({ ...valid, hits: -1 })).toBeNull();
    expect(parseSave({ ...valid, hits: 1.2 })).toBeNull();
    expect(parseSave({ ...valid, misses: '0' })).toBeNull();
    expect(parseSave({ ...valid, misses: 1_000_000_001 })).toBeNull();
    expect(parseSave({ ...valid, timeMs: -1 })).toBeNull();
    expect(parseSave({ ...valid, timeMs: 30_001 })).toBeNull();
    expect(parseSave({ ...valid, timeMs: 12.5 })).toBeNull();
    expect(parseSave({ ...valid, record: 'ya' })).toBeNull();
    expect(parseSave({ ...valid, record: true, score: 0 })).toBeNull();
    expect(parseSave({ ...valid, best: null })).toBeNull();
    expect(parseSave({ ...valid, best: { grid: 0, flick: 0 } })).toBeNull();
    expect(parseSave({ ...valid, best: { grid: -1, flick: 0, tracking: 0 } })).toBeNull();
    expect(parseSave({ ...valid, best: { grid: 0, flick: 2.5, tracking: 0 } })).toBeNull();
    expect(parseSave({ ...valid, best: { grid: 0, flick: 0, tracking: '9' } })).toBeNull();
    expect(parseSave({ ...valid, best: { grid: 0, flick: 0, tracking: 100_000_001 } })).toBeNull();
    expect(parseSave(raw({ score: 0, record: false }))).toMatchObject({ score: 0, record: false });
  });

  it('saveGame dan loadGame bolak-balik lewat localStorage, rusak atau versi salah kembali segar', () => {
    const store = memoryStorage();
    const played: GameState = {
      mode: 'tracking', targets: [{ x: 100, y: 80 }], score: 1200, hits: 9, misses: 2, timeMs: 1200, record: true,
      best: { grid: 1500, flick: 800, tracking: 1200 },
    };
    saveGame(played);
    const stored = store.get(`fragmen.${SAVE_KEY}`);
    expect(stored).toBeTruthy();
    expect(JSON.parse(stored ?? '{}')).toMatchObject({ v: SAVE_VERSION });
    expect(loadGame()).toEqual(played);
    const fresh = freshState();
    store.set(`fragmen.${SAVE_KEY}`, 'rusak');
    expect(loadGame()).toEqual(fresh);
    store.set(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: SAVE_VERSION, checksum: 'salah', data: played }));
    expect(loadGame()).toEqual(fresh);
    store.set(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: 9, checksum: 'x', data: played }));
    expect(loadGame()).toEqual(fresh);
    store.set(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: SAVE_VERSION, checksum: 'x', data: { ...played, score: -1 } }));
    expect(loadGame()).toEqual(fresh);
    store.delete(`fragmen.${SAVE_KEY}`);
    expect(loadGame()).toEqual(fresh);
  });
});
