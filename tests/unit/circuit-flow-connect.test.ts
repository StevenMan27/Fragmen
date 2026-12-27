import { describe, expect, it } from 'vitest';
import {
  LEVELS, LEVEL_COUNT, SAVE_KEY, SAVE_VERSION, firstRotatable, isSolved, levelAt, loadGame, moveCursor,
  openings, parseSave, poweredCells, resetLevel, rotAt, rotateTile, rotatableCount, saveGame, startLevel,
  tileAt, tileCount, nextLevel, freshState,
} from '../../src/games/circuit-flow-connect/logic';
import type { GameState, Level } from '../../src/games/circuit-flow-connect/logic';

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

// Pencari solusi kecil untuk pengujian bank level: tetapkan putaran per pipa sesuai urutan indeks,
// lalu periksa ujung ke tetangga yang sudah ditetapkan lebih dulu atau tetangga tetap.
function solve(level: Level): number[] | null {
  const { cols, rows, tiles } = level;
  const typeOf = (letter: string): 'straight' | 'corner' | 'tee' | 'end' | 'empty' | 'source' =>
    letter === 'S' ? 'source' : letter === 'I' ? 'straight' : letter === 'L' ? 'corner' : letter === 'T' ? 'tee' : letter === 'E' ? 'end' : 'empty';
  const fixed = tiles.map((letter) => letter === '.' || letter === 'S');
  const rots = tiles.map(() => 0);
  const maskOf = (index: number): number => {
    const mask = openings({ type: typeOf(tiles[index] ?? '.'), rot: rots[index] ?? 0, fixed: false })
      .reduce((m, d) => m | (d === 'N' ? 1 : d === 'E' ? 2 : d === 'S' ? 4 : 8), 0);
    return mask;
  };
  const check = (index: number): boolean => {
    const r = Math.floor(index / cols);
    const c = index % cols;
    const mask = maskOf(index);
    // Batas papan dan tetangga tetap (atas dan kiri) sudah final saat ubin ini ditetapkan.
    for (const [d, dr, dc] of [[0, -1, 0], [3, 0, -1]] as const) {
      const open = ((mask >> d) & 1) === 1;
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nc < 0) {
        if (open) return false;
        continue;
      }
      const nb = nr * cols + nc;
      if (tiles[nb] === '.') {
        if (open) return false;
        continue;
      }
      const nbOpen = ((maskOf(nb) >> ((d + 2) % 4)) & 1) === 1;
      if (open !== nbOpen) return false;
    }
    // Bila ubin di tepi kanan atau bawah papan terbuka ke luar, gagal lebih awal.
    if (c === cols - 1 && ((mask >> 1) & 1) === 1) return false;
    if (r === rows - 1 && ((mask >> 2) & 1) === 1) return false;
    return true;
  };
  const step = (index: number): boolean => {
    if (index === tiles.length) return isSolved(level, rots);
    if (fixed[index]) return check(index) && step(index + 1);
    for (let rot = 0; rot < 4; rot += 1) {
      rots[index] = rot;
      if (check(index) && step(index + 1)) return true;
    }
    rots[index] = 0;
    return false;
  };
  return step(0) ? rots.slice() : null;
}

describe('sirkuit: sambung pipa 20 level', () => {
  it('bank 20 level dengan ukuran papan dan satu sumber daya', () => {
    expect(LEVEL_COUNT).toBe(20);
    expect(new Set(LEVELS.map((l) => l.id)).size).toBe(20);
    expect(levelAt(0).name).toBe('Sambungan Pertama');
    expect(levelAt(0).cols).toBe(3);
    expect(levelAt(19).cols).toBe(7);
    expect(levelAt(99).id).toBe(LEVELS[19]?.id);
    for (const level of LEVELS) {
      expect(tileCount(level), level.id).toBe(level.cols * level.rows);
      expect(level.tiles.filter((l) => l === 'S').length, level.id).toBe(1);
      expect(isSolved(level, freshState().rots) && level.id === levelAt(0).id, level.id).toBe(false);
    }
  });

  it('semua level bisa diselesaikan dan tidak selesai pada putaran awal', () => {
    for (let index = 0; index < LEVEL_COUNT; index += 1) {
      const level = LEVELS[index];
      if (!level) continue;
      const start = startLevel({ ...freshState(), levelIndex: index } as GameState, index);
      expect(level.id).toBeTruthy();
      expect(isSolved(level, start.rots), level.id).toBe(false);
      const solution = solve(level);
      expect(solution, level.id).not.toBeNull();
      expect(isSolved(level, solution ?? []), level.id).toBe(true);
      const powered = poweredCells(level, solution ?? []);
      expect(powered.every((on, i) => level.tiles[i] === '.' || on), level.id).toBe(true);
    }
  });

  it('bukaaan tiap jenis pipa sesuai putaran 0..3', () => {
    expect(openings({ type: 'straight', rot: 0, fixed: false })).toEqual(['N', 'S']);
    expect(openings({ type: 'straight', rot: 1, fixed: false })).toEqual(['E', 'W']);
    expect(openings({ type: 'corner', rot: 0, fixed: false })).toEqual(['N', 'E']);
    expect(openings({ type: 'corner', rot: 1, fixed: false })).toEqual(['E', 'S']);
    expect(openings({ type: 'corner', rot: 2, fixed: false })).toEqual(['S', 'W']);
    expect(openings({ type: 'corner', rot: 3, fixed: false })).toEqual(['W', 'N']);
    expect(openings({ type: 'tee', rot: 0, fixed: false })).toEqual(['N', 'E', 'S']);
    expect(openings({ type: 'tee', rot: 2, fixed: false })).toEqual(['S', 'W', 'N']);
    expect(openings({ type: 'end', rot: 1, fixed: false })).toEqual(['E']);
    expect(openings({ type: 'empty', rot: 3, fixed: false })).toEqual([]);
    expect(openings({ type: 'source', rot: 2, fixed: true })).toEqual(['N', 'E', 'S', 'W']);
  });

  it('level 1 Sambungan Pertama: 6 putaran menyambungkan semua ujung ke sumber', () => {
    const level = levelAt(0);
    let state = freshState();
    expect(rotatableCount(level)).toBe(4);
    expect(firstRotatable(level)).toBe(1);
    const turns = [1, 3, 7, 1, 3, 7];
    for (const index of turns) state = rotateTile(state, level, index).state;
    expect(state.moves).toBe(6);
    expect(isSolved(level, state.rots)).toBe(true);
    expect(poweredCells(level, state.rots).every((on, i) => level.tiles[i] === '.' || on)).toBe(true);
    expect(state.solvedIds).toEqual(['sambungan-pertama']);
    const again = rotateTile(state, level, 1);
    expect(again.state).toBe(state);
  });

  it('pipa sumber dan kosong tidak bisa diputar dan mendengungkan status tetap', () => {
    const level = levelAt(0);
    const state = freshState();
    expect(tileAt(level, 4, 2)).toEqual({ type: 'source', rot: 0, fixed: true });
    expect(rotateTile(state, level, 4).state).toBe(state);
    expect(rotateTile(state, level, 0).state).toBe(state);
    expect(rotateTile(state, level, 99).state).toBe(state);
    expect(rotateTile(state, level, 1.5).state).toBe(state);
    expect(rotAt(state, 0)).toBe(0);
    expect(rotAt(state, 99)).toBe(0);
  });

  it('putar 4 kali kembali ke putaran awal, satu tambah tiap putaran', () => {
    const level = levelAt(0);
    let state = freshState();
    const start = state.rots.slice();
    for (let i = 0; i < 4; i += 1) state = rotateTile(state, level, 1).state;
    expect(state.rots).toEqual(start);
    expect(state.moves).toBe(4);
    expect(state.solvedIds).toEqual([]);
  });

  it('moveCursor melompati sel tetap dan berhenti di tepi papan', () => {
    const level = levelAt(0);
    expect(moveCursor(level, 1, 0, 1)).toBe(1);
    expect(moveCursor(level, 1, 1, 0)).toBe(7);
    expect(moveCursor(level, 7, -1, 0)).toBe(1);
    expect(moveCursor(level, 1, -1, 0)).toBe(1);
    expect(moveCursor(level, 3, 0, 1)).toBe(5);
    expect(moveCursor(level, 5, 0, 1)).toBe(5);
  });

  it('resetLevel, startLevel, dan nextLevel mempertahankan daftar selesai', () => {
    const level = levelAt(0);
    let state = freshState();
    for (const index of [1, 3, 7, 1, 3, 7]) state = rotateTile(state, level, index).state;
    expect(state.solvedIds).toEqual(['sambungan-pertama']);
    const reset = resetLevel(state, level);
    expect(reset.moves).toBe(0);
    expect(reset.rots).toEqual(freshState().rots);
    expect(reset.solvedIds).toEqual(['sambungan-pertama']);
    const picked = startLevel(reset, 4);
    expect(picked.levelIndex).toBe(4);
    expect(picked.moves).toBe(0);
    expect(picked.solvedIds).toEqual(['sambungan-pertama']);
    const wrapped = nextLevel({ ...picked, levelIndex: 19 });
    expect(wrapped.levelIndex).toBe(0);
    expect(picked.rots).toEqual(startLevel(picked, 4).rots);
  });

  it('parseSave menolak data rusak dan menerima state sah', () => {
    const start = freshState();
    expect(parseSave(JSON.parse(JSON.stringify(start)) as unknown)).toEqual(start);
    expect(parseSave(null)).toBeNull();
    expect(parseSave('x')).toBeNull();
    expect(parseSave({ ...start, levelIndex: -1 })).toBeNull();
    expect(parseSave({ ...start, levelIndex: 20 })).toBeNull();
    expect(parseSave({ ...start, levelIndex: 1.5 })).toBeNull();
    expect(parseSave({ ...start, rots: start.rots.slice(0, 2) })).toBeNull();
    expect(parseSave({ ...start, rots: start.rots.map(() => 4) })).toBeNull();
    expect(parseSave({ ...start, rots: start.rots.map(() => -1) })).toBeNull();
    expect(parseSave({ ...start, rots: start.rots.map(() => '1') })).toBeNull();
    expect(parseSave({ ...start, moves: -1 })).toBeNull();
    expect(parseSave({ ...start, moves: '3' })).toBeNull();
    expect(parseSave({ ...start, moves: Number.NaN })).toBeNull();
    expect(parseSave({ ...start, moves: 5_000_000 })?.moves).toBe(1_000_000);
    const junk = { ...start, solvedIds: ['hantu', 'sambungan-pertama', 'sambungan-pertama', 7] };
    expect(parseSave(junk)?.solvedIds).toEqual(['sambungan-pertama']);
    const withFixedRot = { ...start, rots: start.rots.map((rot, i) => (i === 4 || i === 0 ? 2 : rot)) };
    const parsed = parseSave(withFixedRot);
    expect(parsed?.rots[4]).toBe(0);
    expect(parsed?.rots[0]).toBe(0);
    const solvedRots = [0, 2, 0, 1, 0, 3, 0, 0, 0];
    const marked = parseSave({ ...start, rots: solvedRots, moves: 6, solvedIds: [] });
    expect(marked?.solvedIds).toEqual(['sambungan-pertama']);
  });

  it('saveGame dan loadGame bolak-balik lewat localStorage, rusak kembali ke state segar', () => {
    const store = memoryStorage();
    const level = levelAt(0);
    const moved = rotateTile(freshState(), level, 1).state;
    saveGame(moved);
    const raw = store.get(`fragmen.${SAVE_KEY}`);
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw ?? '{}')).toMatchObject({ v: SAVE_VERSION });
    const loaded = loadGame();
    expect(loaded.levelIndex).toBe(0);
    expect(loaded.rots).toEqual(moved.rots);
    expect(loaded.moves).toBe(1);
    store.set(`fragmen.${SAVE_KEY}`, 'rusak');
    expect(loadGame()).toEqual(freshState());
    store.set(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: SAVE_VERSION, checksum: 'salah', data: moved }));
    expect(loadGame()).toEqual(freshState());
    store.delete(`fragmen.${SAVE_KEY}`);
    expect(loadGame()).toEqual(freshState());
  });
});
