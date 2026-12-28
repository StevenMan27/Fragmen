import { describe, expect, it } from 'vitest';
import {
  HISTORY_MAX, SAVE_KEY, SAVE_VERSION, SIZE, TARGET, applyMove, canMove, continueAfterWin, countEmpty, emptyGrid,
  freshState, hasWon, isTileValue, loadGame, maxTile, newGame, parseSave, saveGame, slideRow, spawnRandom, undoMove,
} from '../../src/games/sliding-2048-plus/logic';
import type { GameState } from '../../src/games/sliding-2048-plus/logic';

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

// rng deterministik sederhana untuk menguji spawn dan arah tanpa keacakan.
function seq(values: readonly number[]): () => number {
  let i = 0;
  return () => {
    const value = values[i % values.length] ?? 0;
    i += 1;
    return value;
  };
}

function stateFromGrid(grid: number[][], extra: Partial<GameState> = {}): GameState {
  return {
    grid,
    score: 0,
    best: 0,
    moves: 0,
    won: false,
    keepPlaying: false,
    over: false,
    history: [],
    lastSpawn: null,
    lastMerged: [],
    nextId: 16,
    ...extra,
  };
}

describe('geser: 2048 4x4', () => {
  it('konstanta dan validasi nilai ubin', () => {
    expect([SIZE, TARGET, HISTORY_MAX]).toEqual([4, 2048, 50]);
    expect([isTileValue(2), isTileValue(1024), isTileValue(65536)]).toEqual([true, true, true]);
    expect([isTileValue(1), isTileValue(0), isTileValue(3), isTileValue(131072), isTileValue(2.5)]).toEqual([false, false, false, false, false]);
    expect(emptyGrid()).toEqual([[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    expect(emptyGrid()[0]).not.toBe(emptyGrid()[0]);
  });

  it('slideRow: kompresi, gabung sekali, dan arah kanan', () => {
    expect(slideRow([2, 2, 2, 2], -1)).toEqual({ row: [4, 4, 0, 0], gained: 8, merged: [0, 1] });
    expect(slideRow([2, 2, 4, 0], -1)).toEqual({ row: [4, 4, 0, 0], gained: 4, merged: [0] });
    expect(slideRow([4, 4, 8, 8], -1)).toEqual({ row: [8, 16, 0, 0], gained: 24, merged: [0, 1] });
    expect(slideRow([2, 0, 2, 4], -1)).toEqual({ row: [4, 4, 0, 0], gained: 4, merged: [0] });
    expect(slideRow([0, 0, 0, 0], 1)).toEqual({ row: [0, 0, 0, 0], gained: 0, merged: [] });
    expect(slideRow([2, 4, 8, 16], -1)).toEqual({ row: [2, 4, 8, 16], gained: 0, merged: [] });
    expect(slideRow([2, 2, 2, 2], 1)).toEqual({ row: [0, 0, 4, 4], gained: 8, merged: [2, 3] });
    expect(slideRow([2, 2, 4, 0], 1)).toEqual({ row: [0, 0, 4, 4], gained: 4, merged: [2] });
    expect(slideRow([4, 4, 8, 8], 1)).toEqual({ row: [0, 0, 8, 16], gained: 24, merged: [2, 3] });
  });

  it('spawnRandom menaruh 2 atau 4 di satu petak kosong dan null saat penuh', () => {
    const empty = emptyGrid();
    const first = spawnRandom(empty, seq([0, 0]));
    expect(first.spawn).toEqual({ r: 0, c: 0, value: 2 });
    expect(first.grid[0]?.[0]).toBe(2);
    expect(empty[0]?.[0]).toBe(0);
    const four = spawnRandom(empty, seq([0.99, 0.95]));
    expect(four.spawn).toEqual({ r: 3, c: 3, value: 4 });
    const full = [[2, 2, 2, 2], [2, 2, 2, 2], [2, 2, 2, 2], [2, 2, 2, 2]];
    expect(spawnRandom(full, seq([0, 0]))).toEqual({ grid: full, spawn: null });
    const weird = spawnRandom(empty, seq([-5, 0.5]));
    expect(weird.spawn?.r).toBe(0);
    expect(weird.spawn?.c).toBe(0);
    expect(weird.spawn?.value).toBe(2);
  });

  it('freshState dan newGame: dua ubin awal, papan kosong lain, rekor terbaik dipertahankan', () => {
    const fresh = freshState();
    expect([fresh.score, fresh.moves]).toEqual([0, 0]);
    expect(fresh.history).toEqual([]);
    expect(countEmpty(fresh.grid)).toBeLessThanOrEqual(14);
    const tiles = fresh.grid.flat().filter((v) => v > 0);
    expect(tiles.length).toBeGreaterThanOrEqual(1);
    expect(tiles.length).toBeLessThanOrEqual(2);
    const again = newGame(4321, seq([0, 0, 0.5, 0]));
    expect(again.best).toBe(4321);
    expect(again.score).toBe(0);
    expect(again.grid.flat().filter((v) => v > 0).length).toBe(2);
  });

  it('applyMove menggeser, menambah skor, spawn ubin baru, dan mencatat riwayat', () => {
    const start = stateFromGrid([[2, 2, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    const next = applyMove(start, 'left', seq([0, 0]));
    expect(next).not.toBe(start);
    expect(next.grid[0]?.[0]).toBe(4);
    expect(next.score).toBe(4);
    expect(next.best).toBe(4);
    expect(next.moves).toBe(1);
    expect(next.lastMerged).toEqual([0]);
    expect(next.lastSpawn).toEqual({ r: 0, c: 1, value: 2 });
    expect(next.grid.flat().filter((v) => v > 0).length).toBe(2);
    expect(next.history).toHaveLength(1);
    expect(next.history[0]?.grid).toEqual(start.grid);
    expect(next.history[0]?.score).toBe(0);
    expect(next.nextId).toBe(17);
    // Papan asli tidak berubah.
    expect(start.grid[0]).toEqual([2, 2, 0, 0]);
  });

  it('applyMove vertikal: ke bawah dan ke atas', () => {
    const col = stateFromGrid([[2, 0, 0, 0], [2, 0, 0, 0], [4, 0, 0, 0], [0, 0, 0, 0]]);
    const down = applyMove(col, 'down', seq([0, 0]));
    expect(down.grid[3]?.[0]).toBe(4);
    expect(down.grid[2]?.[0]).toBe(4);
    expect(down.grid[1]?.[0]).toBe(0);
    expect(down.score).toBe(4);
    expect(down.lastMerged).toEqual([8]);
    expect(down.lastSpawn).toEqual({ r: 0, c: 0, value: 2 });
    const up = applyMove(col, 'up', seq([0, 0]));
    expect(up.grid[0]?.[0]).toBe(4);
    expect(up.grid[1]?.[0]).toBe(4);
    expect(up.score).toBe(4);
    expect(up.lastMerged).toEqual([0]);
  });

  it('langkah tidak sah mengembalikan state yang sama persis', () => {
    const start = stateFromGrid([[2, 4, 8, 16], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    const blocked = applyMove(start, 'left');
    expect(blocked).toBe(start);
    expect(start.moves).toBe(1 - 1);
    const moved = applyMove(start, 'down', seq([0.99, 0.95]));
    expect(moved).not.toBe(start);
    expect(moved.lastSpawn).toEqual({ r: 2, c: 3, value: 4 });
    // Ubin baru di r2c3 tertahan di atas ubin 16 di r3c3; tidak ada kolom lain yang bisa turun.
    expect(applyMove(moved, 'down')).toBe(moved);
  });

  it('2048 memicu menang, memblokir langkah sampai lanjut bermain', () => {
    const start = stateFromGrid([[1024, 1024, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    expect(hasWon(start.grid)).toBe(false);
    const won = applyMove(start, 'left', seq([0, 0]));
    expect(won.grid[0]?.[0]).toBe(2048);
    expect(won.won).toBe(true);
    expect(won.keepPlaying).toBe(false);
    expect(hasWon(won.grid)).toBe(true);
    expect(won.over).toBe(false);
    expect(applyMove(won, 'right')).toBe(won);
    const cont = continueAfterWin(won);
    expect(cont.keepPlaying).toBe(true);
    expect(continueAfterWin(cont)).toBe(cont);
    expect(continueAfterWin(start)).toBe(start);
    const after = applyMove(cont, 'right', seq([0, 0]));
    expect(after.moves).toBe(2);
    expect(after.won).toBe(true);
  });

  it('papan penuh tanpa gabungan = kalah; canMove mengenali tetangga sama', () => {
    const dead = [[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]];
    expect(canMove(dead)).toBe(false);
    const start = stateFromGrid(dead, { over: true });
    expect(applyMove(start, 'left')).toBe(start);
    const aliveRow = [[2, 2, 4, 2], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]];
    expect(canMove(aliveRow)).toBe(true);
    const aliveCol = [[2, 4, 2, 4], [2, 2, 4, 2], [4, 4, 2, 4], [2, 2, 4, 2]];
    expect(canMove(aliveCol)).toBe(true);
    // Langkah terakhir yang memenuhi papan tanpa gabungan menandai over.
    const almost = stateFromGrid([[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 0, 4]]);
    const filled = applyMove(almost, 'left', seq([0.99, 0]));
    expect(filled.over).toBe(true);
    expect(filled.grid.flat().every((v) => v > 0)).toBe(true);
  });

  it('undoMove mengembalikan grid, skor, langkah, dan membuang riwayat terakhir', () => {
    const start = stateFromGrid([[2, 2, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    const one = applyMove(start, 'left', seq([0, 0]));
    expect(undoMove(start)).toBe(start);
    const back = undoMove(one);
    expect(back.grid).toEqual(start.grid);
    expect(back.score).toBe(0);
    expect(back.moves).toBe(0);
    expect(back.history).toEqual([]);
    expect(back.lastSpawn).toBeNull();
    expect(back.lastMerged).toEqual([]);
    expect(back.best).toBe(one.best);
    expect(back.over).toBe(false);
    const fullHistory = Array.from({ length: HISTORY_MAX }, (_value, i) => ({ grid: emptyGrid(), score: i, moves: i }));
    const capped = applyMove(stateFromGrid([[2, 2, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], { history: fullHistory }), 'left', seq([0, 0]));
    expect(capped.history.length).toBe(HISTORY_MAX);
    expect(capped.history[0]?.score).toBe(1);
    expect(capped.history[HISTORY_MAX - 1]?.score).toBe(0);
    expect(undoMove(capped).history.length).toBe(HISTORY_MAX - 1);
  });

  it('undo setelah menang membatalkan status menang', () => {
    const start = stateFromGrid([[1024, 1024, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    const won = applyMove(start, 'left', seq([0, 0]));
    const back = undoMove(won);
    expect(back.won).toBe(false);
    expect(back.keepPlaying).toBe(false);
    expect(applyMove(back, 'left', seq([0, 0])).won).toBe(true);
  });

  it('maxTile, countEmpty, hasWon, canMove', () => {
    const grid = [[2, 4, 8, 16], [32, 64, 128, 256], [512, 1024, 2048, 0], [0, 0, 0, 0]];
    expect(maxTile(grid)).toBe(2048);
    expect(maxTile(emptyGrid())).toBe(0);
    expect(countEmpty(grid)).toBe(5);
    expect(hasWon(grid)).toBe(true);
    expect(hasWon(emptyGrid())).toBe(false);
    expect(canMove(grid)).toBe(true);
  });

  it('parseSave menolak data rusak dan menerima state sah', () => {
    const fresh = freshState();
    expect(parseSave(JSON.parse(JSON.stringify(fresh)) as unknown)).toEqual(fresh);
    expect(parseSave(null)).toBeNull();
    expect(parseSave('x')).toBeNull();
    expect(parseSave({ ...fresh, grid: ['0', '0', '0', '0'] })).toBeNull();
    expect(parseSave({ ...fresh, grid: [['2', 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]] })).toBeNull();
    expect(parseSave({ ...fresh, grid: [[3, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]] })).toBeNull();
    expect(parseSave({ ...fresh, grid: [[2, 2, 2, 2], [2, 2, 2, 2], [2, 2, 2, 2]] })).toBeNull();
    expect(parseSave({ ...fresh, grid: [[131072, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]] })).toBeNull();
    expect(parseSave({ ...fresh, score: -1 })).toBeNull();
    expect(parseSave({ ...fresh, score: '5' })).toBeNull();
    expect(parseSave({ ...fresh, best: Number.NaN })).toBeNull();
    expect(parseSave({ ...fresh, moves: 2.5 })).toBeNull();
    expect(parseSave({ ...fresh, won: 'ya' })).toBeNull();
    expect(parseSave({ ...fresh, over: 0 })).toBeNull();
    expect(parseSave({ ...fresh, nextId: 0 })).toBeNull();
    expect(parseSave({ ...fresh, history: 'x' })).toBeNull();
    expect(parseSave({ ...fresh, history: [{ grid: fresh.grid, score: 0, moves: '1' }] })).toBeNull();
    expect(parseSave({ ...fresh, lastSpawn: { r: 4, c: 0, value: 2 } })).toBeNull();
    expect(parseSave({ ...fresh, lastSpawn: { r: 0, c: 0, value: 3 } })).toBeNull();
    expect(parseSave({ ...fresh, lastSpawn: 'x' })).toBeNull();
    const clamped = parseSave({
      ...fresh,
      score: 2_000_000_000,
      best: 1,
      moves: 1_000_000_000,
      over: false,
      lastSpawn: null,
      lastMerged: [0, 0, 99, 'x', 5],
    });
    expect(clamped?.score).toBe(1_000_000_000);
    expect(clamped?.best).toBe(1_000_000_000);
    expect(clamped?.moves).toBe(1_000_000_000);
    expect(clamped?.lastMerged).toEqual([0, 5]);
    // Papan penuh tanpa gabungan dipaksa over walau simpanan bilang false.
    const dead = [[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]];
    const parsedDead = parseSave({ ...fresh, grid: dead, over: false, history: [] });
    expect(parsedDead?.over).toBe(true);
    // Ubin 2048 di papan memaksa won.
    const big = [[2048, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
    const parsedBig = parseSave({ ...fresh, grid: big, won: false, keepPlaying: false, history: [], over: false });
    expect(parsedBig?.won).toBe(true);
    const parsedKeep = parseSave({ ...fresh, grid: big, won: false, keepPlaying: true, history: [], over: false });
    expect(parsedKeep?.won).toBe(false);
  });

  it('saveGame dan loadGame bolak-balik lewat localStorage, rusak kembali ke state segar', () => {
    const store = memoryStorage();
    const start = stateFromGrid([[2, 2, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    const moved = applyMove(start, 'left', seq([0, 0]));
    saveGame(moved);
    const raw = store.get(`fragmen.${SAVE_KEY}`);
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw ?? '{}')).toMatchObject({ v: SAVE_VERSION });
    const loaded = loadGame();
    expect(loaded.grid).toEqual(moved.grid);
    expect(loaded.score).toBe(4);
    expect(loaded.moves).toBe(1);
    expect(loaded.history).toHaveLength(1);
    store.set(`fragmen.${SAVE_KEY}`, 'rusak');
    const fromCorrupt = loadGame();
    expect(fromCorrupt.score).toBe(0);
    expect(fromCorrupt.moves).toBe(0);
    expect(fromCorrupt.grid.flat().filter((v) => v > 0).length).toBeLessThanOrEqual(2);
    store.set(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: SAVE_VERSION, checksum: 'salah', data: moved }));
    expect(loadGame().moves).toBe(0);
    store.set(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: 9, checksum: 'x', data: moved }));
    expect(loadGame().moves).toBe(0);
    store.delete(`fragmen.${SAVE_KEY}`);
    expect(loadGame().moves).toBe(0);
  });
});
