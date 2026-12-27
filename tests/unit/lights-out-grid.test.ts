import { describe, expect, it } from 'vitest';
import {
  CELL_COUNT, MIN_PRESSES, PUZZLE_COUNT, PUZZLES, SAVE_KEY, SIZE,
  applyPress, applyPresses, cellKey, cellText, cloneGrid, countLit, emptyGrid, freshGame,
  isRoundSolved, isSolved, loadGame, moveCursor, mulberry32, nextPuzzle, parseRows, parseSave,
  pressAt, puzzleById, puzzleGrid, puzzleIndex, randomPuzzle, rowsOf, saveGame, setCursor,
  solveFrom, startPuzzle, toggleAt,
} from '../../src/games/lights-out-grid/logic';
import type { Grid } from '../../src/games/lights-out-grid/logic';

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

describe('padam: lights out 5 x 5', () => {
  it('konstanta dan bank 30 teka-teki unik yang semuanya bisa diselesaikan', () => {
    expect([SIZE, CELL_COUNT, MIN_PRESSES, PUZZLE_COUNT]).toEqual([5, 25, 3, 30]);
    expect(PUZZLES).toHaveLength(30);
    expect(new Set(PUZZLES.map((p) => p.id)).size).toBe(30);
    expect(new Set(PUZZLES.map((p) => p.rows.join(''))).size).toBe(30);
    for (const puzzle of PUZZLES) {
      const grid = puzzleGrid(puzzle);
      const list = solveFrom(grid);
      expect(list, puzzle.id).not.toBeNull();
      expect(list?.length ?? 0, puzzle.id).toBeGreaterThanOrEqual(MIN_PRESSES);
      expect(isSolved(applyPresses(grid, list ?? []))).toBe(true);
      expect(countLit(grid)).toBeGreaterThan(0);
      expect(puzzle.rows).toHaveLength(5);
      expect(puzzle.rows.every((row) => row.length === 5)).toBe(true);
    }
  });

  it('tekanan membalik kotak itu dan tetangga ortogonal: tengah 5, sudut 3, tepi 4', () => {
    const dark = emptyGrid();
    expect(countLit(applyPress(dark, 2, 2))).toBe(5);
    expect(countLit(applyPress(dark, 0, 0))).toBe(3);
    expect(countLit(applyPress(dark, 0, 2))).toBe(4);
    expect(countLit(applyPress(dark, 4, 4))).toBe(3);
    expect(applyPress(dark, -1, 0)).toBe(dark);
    expect(applyPress(dark, 5, 0)).toBe(dark);
    expect(applyPress(dark, 1.5, 0)).toBe(dark);
    expect(toggleAt(dark, 2, 2).flat().filter(Boolean)).toHaveLength(1);
    expect(toggleAt(dark, 9, 9)).toBe(dark);
    expect(countLit(cloneGrid(dark))).toBe(0);
  });

  it('urutan tekanan tidak penting dan tekan dua kali membatalkan', () => {
    const a = applyPresses(emptyGrid(), [0, 7, 12]);
    const b = applyPresses(emptyGrid(), [12, 0, 7]);
    expect(rowsOf(a)).toEqual(rowsOf(b));
    const twice = applyPress(applyPress(emptyGrid(), 3, 3), 3, 3);
    expect(isSolved(twice)).toBe(true);
  });

  it('solveFrom: papan gelap butuh nol tekanan, hasil selalu memadamkan papan', () => {
    expect(solveFrom(emptyGrid())).toEqual([]);
    for (const puzzle of PUZZLES.slice(0, 10)) {
      const grid = puzzleGrid(puzzle);
      const list = solveFrom(grid) ?? [];
      expect(list.length).toBeLessThanOrEqual(15);
      expect(isSolved(applyPresses(grid, list))).toBe(true);
      for (const index of list) {
        expect(Number.isInteger(index)).toBe(true);
        expect(index).toBeGreaterThanOrEqual(0);
        expect(index).toBeLessThan(CELL_COUNT);
      }
    }
  });

  it('solveFrom: sebagian susunan 5 x 5 memang tidak punya solusi (null)', () => {
    const rng = mulberry32(7);
    let unsolvable = 0;
    for (let i = 0; i < 400; i += 1) {
      const grid: Grid = emptyGrid();
      const flat = grid.flat();
      for (let k = 0; k < flat.length; k += 1) flat[k] = rng() < 0.4;
      const reshaped = Array.from({ length: SIZE }, (_, r) => flat.slice(r * SIZE, r * SIZE + SIZE));
      const list = solveFrom(reshaped);
      if (list === null) unsolvable += 1;
      else expect(isSolved(applyPresses(reshaped, list))).toBe(true);
    }
    expect(unsolvable).toBeGreaterThan(0);
  });

  it('parseRows dan rowsOf bolak-balik; baris tidak sah ditolak', () => {
    const rows = ['.#.#.', '.###.', '.###.', '.###.', '.#.#.'];
    const grid = parseRows(rows);
    expect(grid).not.toBeNull();
    expect(rowsOf(grid ?? emptyGrid())).toEqual(rows);
    expect(parseRows(rows.slice(0, 4))).toBeNull();
    expect(parseRows(['..###.', ...rows.slice(1)])).toBeNull();
    expect(parseRows(['..x..', ...rows.slice(1)])).toBeNull();
  });

  it('randomPuzzle: deterministik dengan rng yang sama dan selalu bisa diselesaikan', () => {
    const first = randomPuzzle(mulberry32(99), 4);
    const second = randomPuzzle(mulberry32(99), 4);
    expect(rowsOf(first)).toEqual(rowsOf(second));
    expect(isSolved(first)).toBe(false);
    expect(solveFrom(first)?.length ?? 0).toBeGreaterThanOrEqual(4);
    expect(puzzleIndex('tidak-ada')).toBe(0);
    expect(puzzleById(PUZZLES[0]?.id ?? '')).toBeDefined();
  });

  it('pressAt: langkah naik, kursor pindah, selesai sekali saja', () => {
    const puzzle = PUZZLES[0];
    expect(puzzle).toBeDefined();
    const start = freshGame(puzzle ?? { id: 'x', name: 'X', rows: [] });
    const list = solveFrom(start.grid) ?? [];
    let state = start;
    for (const index of list) {
      state = pressAt(state, Math.floor(index / SIZE), index % SIZE);
    }
    expect(state.moves).toBe(list.length);
    expect(isSolved(state.grid)).toBe(true);
    expect(isRoundSolved(state)).toBe(true);
    expect(state.solvedIds).toEqual([start.puzzleId]);
    expect(state.cursor).toEqual({ r: Math.floor((list[list.length - 1] ?? 0) / SIZE), c: (list[list.length - 1] ?? 0) % SIZE });
    const again = pressAt(state, 0, 0);
    expect(again).toBe(state);
    expect(pressAt(start, -1, 0)).toBe(start);
  });

  it('kursor, pindah teka-teki, dan pemilihan', () => {
    const start = freshGame(PUZZLES[0] ?? { id: 'x', name: 'X', rows: [] });
    expect(start.cursor).toEqual({ r: 2, c: 2 });
    expect(moveCursor(start, 10, 10).cursor).toEqual({ r: 4, c: 4 });
    expect(moveCursor(start, -10, -10).cursor).toEqual({ r: 0, c: 0 });
    expect(moveCursor(start, 0, 0)).toBe(start);
    const movedCursor = setCursor(start, 1, 3);
    expect(movedCursor.cursor).toEqual({ r: 1, c: 3 });
    expect(setCursor(movedCursor, 1, 3)).toBe(movedCursor);
    expect(setCursor(start, 9, 9)).toBe(start);
    expect(cellText(1, 3)).toBe('Baris 2, kolom 4');
    expect(cellKey(1, 3)).toBe('1-3');
    const next = nextPuzzle(start);
    expect(next.puzzleId).toBe(PUZZLES[1]?.id);
    expect(next.moves).toBe(0);
    const done = { ...next, solvedIds: [PUZZLES[1]?.id ?? ''] };
    expect(nextPuzzle(done).puzzleId).toBe(PUZZLES[2]?.id);
    const allDone = { ...start, solvedIds: PUZZLES.map((p) => p.id) };
    expect(nextPuzzle(allDone).puzzleId).toBe(PUZZLES[1]?.id);
    expect(startPuzzle(start, PUZZLES[3]?.id ?? '').puzzleId).toBe(PUZZLES[3]?.id);
    expect(startPuzzle(start, start.puzzleId)).toBe(start);
    expect(startPuzzle(start, 'tidak-ada')).toBe(start);
  });

  it('parseSave menolak bentuk rusak dan konsisten dengan status selesai', () => {
    const puzzle = PUZZLES[0] ?? { id: 'x', name: 'X', rows: [] };
    let state = freshGame(puzzle);
    state = pressAt(state, 2, 2);
    const parsed = parseSave(JSON.parse(JSON.stringify(state)));
    expect(parsed).toEqual(state);
    expect(parseSave(null)).toBeNull();
    expect(parseSave({ ...state, puzzleId: 'tidak-ada' })).toBeNull();
    expect(parseSave({ ...state, grid: [[true]] })).toBeNull();
    expect(parseSave({ ...state, grid: state.grid.map((row) => row.map((cell) => (cell ? 1 : 0))) })).toBeNull();
    expect(parseSave({ ...state, moves: -1 })?.moves).toBe(0);
    expect(Number.isInteger(parseSave({ ...state, moves: 1.5 })?.moves)).toBe(true);
    expect(parseSave({ ...state, moves: 'tiga' })).toBeNull();
    expect(parseSave({ ...state, cursor: { r: 9, c: 0 } })?.cursor).toEqual({ r: 4, c: 0 });
    expect(parseSave({ ...state, cursor: { r: 'x', c: 0 } })).toBeNull();
    expect(parseSave({ ...state, cursor: null })).toBeNull();
    const weird = parseSave({ ...state, solvedIds: ['salah', 3, state.puzzleId] });
    expect(weird?.solvedIds).toEqual([state.puzzleId]);
    const solvedGrid = solveFrom(state.grid) ?? [];
    let done = state;
    for (const index of solvedGrid) done = pressAt(done, Math.floor(index / SIZE), index % SIZE);
    const repaired = parseSave({ ...JSON.parse(JSON.stringify(done)), solvedIds: [] });
    expect(repaired?.solvedIds).toContain(state.puzzleId);
  });

  it('simpan dan muat: pulih dari localStorage, rusak kembali ke teka-teki segar', () => {
    memoryStorage();
    const start = loadGame();
    expect(start.puzzleId).toBe(PUZZLES[0]?.id);
    expect(start.moves).toBe(0);
    const moved = pressAt(pressAt(start, 0, 0), 4, 4);
    saveGame(moved);
    expect(localStorage.getItem(`fragmen.${SAVE_KEY}`)).toBeTruthy();
    const loaded = loadGame();
    expect(loaded.grid).toEqual(moved.grid);
    expect(loaded.moves).toBe(2);
    expect(loaded.cursor).toEqual({ r: 4, c: 4 });
    localStorage.setItem(`fragmen.${SAVE_KEY}`, 'rusak');
    expect(loadGame().moves).toBe(0);
    localStorage.setItem(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: 1, checksum: 'salah', data: moved }));
    expect(loadGame().moves).toBe(0);
  });
});
