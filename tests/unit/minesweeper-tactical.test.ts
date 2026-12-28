import { describe, expect, it } from 'vitest';
import {
  DIFFICULTIES, MAX_SECONDS, SAVE_KEY, SAVE_VERSION, changeDifficulty, chordCell, computeAdjacency, countFlags,
  countMines, countOpened, formatTime, freshState, isDifficulty, loadGame, parseSave, placeMines, resetSame,
  revealCell, saveGame, specOf, tickSecond, toggleFlag,
} from '../../src/games/minesweeper-tactical/logic';
import type { Cell, GameState } from '../../src/games/minesweeper-tactical/logic';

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

type Pos = readonly [number, number];
// Sepuluh ranjau tetap di papan 9x9.
const MINES: readonly Pos[] = [[0, 0], [0, 1], [0, 2], [3, 0], [3, 1], [3, 2], [3, 3], [3, 4], [3, 5], [3, 6]];
const BOMBS: readonly Pos[] = [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [1, 3]];
const has = (list: readonly Pos[], r: number, c: number) => list.some(([lr, lc]) => lr === r && lc === c);

function craftGrid(revealed: readonly Pos[], flags: readonly Pos[] = [], mines: readonly Pos[] = MINES, size = 9): Cell[][] {
  const adjacent = (r: number, c: number) => {
    let n = 0;
    for (let dr = -1; dr <= 1; dr += 1) for (let dc = -1; dc <= 1; dc += 1) {
      if ((dr !== 0 || dc !== 0) && has(mines, r + dr, c + dc)) n += 1;
    }
    return n;
  };
  return Array.from({ length: size }, (_v, r) => Array.from({ length: size }, (_w, c) => ({
    mine: has(mines, r, c), revealed: has(revealed, r, c), flagged: has(flags, r, c), adjacent: adjacent(r, c),
  })));
}

function rawState(revealed: readonly Pos[], flags: readonly Pos[] = [], extra: Record<string, unknown> = {}): Record<string, unknown> {
  const grid = craftGrid(revealed, flags);
  return {
    ...freshState('pemula'), grid, status: 'playing', firstClick: false, flags: countFlags(grid), opened: countOpened(grid), ...extra,
  };
}

function craft(revealed: readonly Pos[], flags: readonly Pos[] = [], extra: Record<string, unknown> = {}): GameState {
  const parsed = parseSave(rawState(revealed, flags, extra));
  if (!parsed) throw new Error('craft tidak sah');
  return parsed;
}

function safeCells(extraExcluded: readonly Pos[] = []): Pos[] {
  const out: Pos[] = [];
  for (let r = 0; r < 9; r += 1) for (let c = 0; c < 9; c += 1) {
    if (has(MINES, r, c) || has(extraExcluded, r, c)) continue;
    out.push([r, c]);
  }
  return out;
}

describe('ranah: ladang ranjau', () => {
  it('spesifikasi tingkat dan format waktu', () => {
    expect(DIFFICULTIES.map((s) => `${s.id}:${s.size}:${s.mines}`)).toEqual(['pemula:9:10', 'tangguh:12:24', 'ahli:16:45']);
    expect(specOf('tangguh')).toMatchObject({ label: 'Tangguh', size: 12, mines: 24 });
    expect([isDifficulty('ahli'), isDifficulty('sulit'), isDifficulty(9)]).toEqual([true, false, false]);
    expect([formatTime(0), formatTime(59), formatTime(60), formatTime(5999), formatTime(-5), formatTime(Number.NaN)]).toEqual(['0:00', '0:59', '1:00', '99:59', '0:00', '0:00']);
  });

  it('freshState per tingkat: papan kosong, siap, rekor null atau dibawa', () => {
    const start = freshState();
    expect([start.difficulty, start.size, start.mines, start.status, start.firstClick, start.opened, start.flags, start.seconds]).toEqual(['pemula', 9, 10, 'ready', true, 0, 0, 0]);
    expect([start.grid.length, start.grid[0]?.length, countMines(start.grid)]).toEqual([9, 9, 0]);
    expect(start.best).toEqual({ pemula: null, tangguh: null, ahli: null });
    const expert = freshState('ahli');
    expect([expert.size, expert.mines, expert.grid.length, expert.grid[0]?.length]).toEqual([16, 45, 16, 16]);
    expect(freshState('tangguh', { pemula: 12, tangguh: 30, ahli: null }).best).toEqual({ pemula: 12, tangguh: 30, ahli: null });
  });

  it('placeMines: area 3x3 aman, jumlah tepat, deterministik, rng liar tetap aman', () => {
    const grid = placeMines(9, 10, 4, 4, seq([0.1, 0.9, 0.35, 0.7, 0.2, 0.55]));
    const bombs = grid.flat().filter((b) => b).length;
    expect([grid.length, bombs]).toEqual([9, 10]);
    for (let r = 3; r <= 5; r += 1) for (let c = 3; c <= 5; c += 1) expect(grid[r]?.[c], `${r},${c}`).toBe(false);
    expect(placeMines(9, 10, 4, 4, seq([0.1, 0.9, 0.35, 0.7, 0.2, 0.55]))).toEqual(grid);
    expect(placeMines(9, 0, 4, 4).flat().filter((b) => b)).toHaveLength(0);
    const weird = placeMines(9, 10, 0, 0, seq([2, -3, Number.NaN, 0.5]));
    expect(weird.flat().filter((b) => b)).toHaveLength(10);
    expect([weird[0]?.[0], weird[0]?.[1], weird[1]?.[0]]).toEqual([false, false, false]);
    const dense = placeMines(3, 8, 1, 1, seq([0.4, 0.6]));
    expect([dense.flat().filter((b) => b).length, dense[1]?.[1]]).toEqual([8, false]);
  });

  it('computeAdjacency menghitung delapan tetangga', () => {
    const mines = [
      [true, false, false],
      [false, false, true],
      [false, false, false],
    ];
    expect(computeAdjacency(mines)).toEqual([
      [0, 2, 1],
      [1, 2, 0],
      [0, 1, 1],
    ]);
  });

  it('klik pertama: ranjau disebar setelah klik tanpa ranjau di area 3x3, area kosong terbuka', () => {
    const start = freshState('pemula');
    const next = revealCell(start, 4, 4, seq([0.05, 0.8, 0.3, 0.6, 0.15, 0.45, 0.95, 0.25]));
    expect([next.status, next.firstClick, start.status, countMines(next.grid)]).toEqual(['playing', false, 'ready', 10]);
    for (let r = 3; r <= 5; r += 1) {
      for (let c = 3; c <= 5; c += 1) expect([next.grid[r]?.[c]?.mine, next.grid[r]?.[c]?.revealed]).toEqual([false, true]);
    }
    expect([next.grid[4]?.[4]?.adjacent, next.opened, countOpened(next.grid)]).toEqual([0, next.opened, next.opened]);
    expect(next.opened).toBeGreaterThanOrEqual(9);
  });

  it('revealCell menolak koordinat tidak sah, petak berbendera, dan petak terbuka tanpa mengubah state', () => {
    const state = craft([[1, 1]], [[1, 0]]);
    expect(revealCell(state, -1, 0)).toBe(state);
    expect(revealCell(state, 0, 9)).toBe(state);
    expect(revealCell(state, 1.5, 0)).toBe(state);
    expect(revealCell(state, 1, 0)).toBe(state);
    expect(revealCell(state, 1, 1)).toBe(state);
    const lost = revealCell(state, 3, 0);
    expect([lost.status, lost.grid[3]?.[0]?.revealed]).toEqual(['lost', true]);
    expect(lost.grid.flat().filter((cell) => cell.mine && cell.revealed)).toHaveLength(10);
    expect(revealCell(lost, 2, 2)).toBe(lost);
    expect(craft([[1, 1]]).status).toBe('playing');
  });

  it('menang saat semua petak aman terbuka, rekor tersimpan dan hanya turun', () => {
    const state = craft(safeCells([[1, 1]]), [], { seconds: 25 });
    const won = revealCell(state, 1, 1);
    expect([won.status, won.opened, won.best.pemula, won.seconds]).toEqual(['won', 71, 25, 25]);
    expect(won.grid.flat().filter((cell) => cell.mine && cell.revealed)).toHaveLength(10);
    expect(revealCell(won, 0, 0)).toBe(won);
    const slower = revealCell(craft(safeCells([[1, 1]]), [], { seconds: 40, best: { pemula: 25, tangguh: 18, ahli: null } }), 1, 1);
    expect(slower.best).toEqual({ pemula: 25, tangguh: 18, ahli: null });
    const faster = revealCell(craft(safeCells([[1, 1]]), [], { seconds: 12, best: { pemula: 25, tangguh: null, ahli: null } }), 1, 1);
    expect(faster.best).toEqual({ pemula: 12, tangguh: null, ahli: null });
  });

  it('toggleFlag memasang, melepas, menolak petak terbuka, dan dibatasi jumlah ranjau', () => {
    const state = craft([[1, 1]]);
    const one = toggleFlag(state, 0, 8);
    expect([one.flags, one.grid[0]?.[8]?.flagged, state.grid[0]?.[8]?.flagged]).toEqual([1, true, false]);
    const off = toggleFlag(one, 0, 8);
    expect([off.flags, off.grid[0]?.[8]?.flagged]).toEqual([0, false]);
    expect(toggleFlag(state, 1, 1)).toBe(state);
    expect(toggleFlag(state, -1, 0)).toBe(state);
    expect(toggleFlag(state, 0, 9)).toBe(state);
    expect(toggleFlag(state, 0.5, 0)).toBe(state);
    let full = state;
    for (const [r, c] of BOMBS) full = toggleFlag(full, r, c);
    expect(full.flags).toBe(10);
    expect(toggleFlag(full, 8, 8)).toBe(full);
    expect(toggleFlag(full, 0, 0).flags).toBe(9);
    const lost = craft([[0, 0]], [], { status: 'lost' });
    expect(toggleFlag(lost, 8, 8)).toBe(lost);
  });

  it('chordCell membuka tetangga hanya saat bendera cocok, termasuk menang dan kalah', () => {
    const ready = craft([[1, 1]]);
    expect(ready.grid[1]?.[1]?.adjacent).toBe(3);
    expect(chordCell(ready, 0, 0)).toBe(ready);
    expect(chordCell(ready, 1, 1)).toBe(ready);
    expect(chordCell(craft([[1, 1]], [[0, 0], [0, 1]]), 1, 1).opened).toBe(1);
    const flags: Pos[] = [[0, 0], [0, 1], [0, 2]];
    const opened = chordCell(craft([[1, 1]], flags), 1, 1);
    expect([opened.status, opened.opened, opened.flags]).toEqual(['playing', 6, 3]);
    for (const [r, c] of [[1, 0], [1, 2], [2, 0], [2, 1], [2, 2]] as const) expect(opened.grid[r]?.[c]?.revealed).toBe(true);
    expect(chordCell(opened, 1, 1)).toBe(opened);
    const boom = chordCell(craft([[1, 1]], [[0, 0], [0, 1], [2, 0]]), 1, 1);
    expect([boom.status, boom.grid[0]?.[2]?.revealed]).toEqual(['lost', true]);
    const almost = craft(safeCells([[1, 0], [1, 2], [2, 0], [2, 1], [2, 2]]), flags, { seconds: 18 });
    const last = chordCell(almost, 1, 1);
    expect([last.status, last.opened, last.best.pemula]).toEqual(['won', 71, 18]);
  });

  it('tickSecond hanya saat bermain dan berhenti di MAX_SECONDS; reset dan ganti tingkat mempertahankan rekor', () => {
    expect(tickSecond(freshState())).toEqual(freshState());
    const playing = craft([[1, 1]], [], { seconds: 5 });
    expect(tickSecond(playing).seconds).toBe(6);
    const maxed = tickSecond(craft([[1, 1]], [], { seconds: 5998 }));
    expect([maxed.seconds, tickSecond(maxed)]).toEqual([MAX_SECONDS, maxed]);
    const lost = craft([[0, 0]], [], { seconds: 9, status: 'lost' });
    expect(tickSecond(lost)).toBe(lost);
    const best = { pemula: 11, tangguh: 22, ahli: 33 };
    const kept = craft([[1, 1]], [], { best });
    const reset = resetSame(kept);
    expect([reset.status, reset.opened, reset.best]).toEqual(['ready', 0, best]);
    expect(reset.grid.flat().every((cell) => !cell.mine && !cell.revealed && !cell.flagged)).toBe(true);
    const changed = changeDifficulty(kept, 'ahli');
    expect([changed.difficulty, changed.size, changed.mines, changed.status, changed.best]).toEqual(['ahli', 16, 45, 'ready', best]);
  });

  it('parseSave menolak data rusak dan menerima state sah', () => {
    const valid = rawState([[1, 1]], [[0, 8]]);
    const parsed = parseSave(JSON.parse(JSON.stringify(valid)) as unknown);
    expect([parsed?.flags, parsed?.opened, parsed?.status]).toEqual([1, 1, 'playing']);
    expect(parseSave(null)).toBeNull();
    expect(parseSave('x')).toBeNull();
    expect(parseSave([])).toBeNull();
    expect(parseSave({ ...valid, difficulty: 'sulit' })).toBeNull();
    expect(parseSave({ ...valid, size: 10 })).toBeNull();
    expect(parseSave({ ...valid, mines: 9 })).toBeNull();
    expect(parseSave({ ...valid, best: undefined })).toBeNull();
    expect(parseSave({ ...valid, best: { pemula: -1, tangguh: null, ahli: null } })).toBeNull();
    expect(parseSave({ ...valid, best: { pemula: '5', tangguh: null, ahli: null } })).toBeNull();
    expect(parseSave({ ...valid, best: { pemula: 1.5, tangguh: null, ahli: null } })).toBeNull();
    const rows = valid.grid as unknown[][];
    expect(parseSave({ ...valid, grid: rows.slice(0, 8) })).toBeNull();
    expect(parseSave({ ...valid, grid: [...rows.slice(0, 8), (rows[8] ?? []).slice(0, 8)] })).toBeNull();
    expect(parseSave({ ...valid, grid: rows.map((row, r) => (r === 0 ? ['x', ...row.slice(1)] : row)) })).toBeNull();
    const badCell = (patch: Record<string, unknown>) => rows.map((row, r) => row.map((cell, c) => (r === 1 && c === 1 ? { ...(cell as Record<string, unknown>), ...patch } : cell)));
    expect(parseSave({ ...valid, grid: badCell({ mine: 'ya' }) })).toBeNull();
    expect(parseSave({ ...valid, grid: badCell({ adjacent: 9 }) })).toBeNull();
    expect(parseSave({ ...valid, grid: badCell({ adjacent: -1 }) })).toBeNull();
    expect(parseSave({ ...valid, grid: badCell({ adjacent: 1.5 }) })).toBeNull();
    expect(parseSave({ ...valid, grid: badCell({ flagged: 1 }) })).toBeNull();
    expect(parseSave({ ...valid, status: 'paused' })).toBeNull();
    expect(parseSave({ ...valid, firstClick: 'ya' })).toBeNull();
    expect(parseSave({ ...valid, flags: -1 })).toBeNull();
    expect(parseSave({ ...valid, opened: '2' })).toBeNull();
    expect(parseSave({ ...valid, seconds: -3 })).toBeNull();
    expect(parseSave(rawState([[1, 1]], [...BOMBS, [4, 4]]))).toBeNull();
    const ready = freshState('pemula');
    expect(parseSave({ ...ready, firstClick: false })).toBeNull();
    expect(parseSave({ ...ready, grid: craftGrid([]) })).toBeNull();
    expect(parseSave({ ...valid, firstClick: true })).toBeNull();
    const noMines = rows.map((row) => row.map((cell) => ({ ...(cell as Record<string, unknown>), mine: false })));
    expect(parseSave({ ...valid, grid: noMines })).toBeNull();
    expect(parseSave(rawState([], [], { firstClick: false }))).toBeNull();
    expect(parseSave(rawState([[1, 1]], [], { status: 'won' }))).toBeNull();
    expect(parseSave(rawState([[1, 1]], [], { status: 'lost' }))).toBeNull();
    expect(parseSave({ ...valid, seconds: 12_345 })?.seconds).toBe(MAX_SECONDS);
    expect(parseSave({ ...valid, best: { pemula: 2_000_000_000, tangguh: null, ahli: null } })?.best.pemula).toBe(1_000_000_000);
    expect([parseSave({ ...valid, flags: 99 })?.flags, parseSave({ ...valid, opened: 99 })?.opened]).toEqual([1, 1]);
  });

  it('saveGame dan loadGame bolak-balik lewat localStorage, rusak kembali ke state segar', () => {
    const store = memoryStorage();
    const played = craft([[1, 1]], [[0, 8]], { seconds: 7, best: { pemula: 33, tangguh: null, ahli: null } });
    saveGame(played);
    const raw = store.get(`fragmen.${SAVE_KEY}`);
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw ?? '{}')).toMatchObject({ v: SAVE_VERSION });
    const loaded = loadGame();
    expect([loaded.status, loaded.seconds, loaded.flags, loaded.opened, loaded.best]).toEqual(['playing', 7, 1, 1, { pemula: 33, tangguh: null, ahli: null }]);
    expect(loaded.grid).toEqual(played.grid);
    store.set(`fragmen.${SAVE_KEY}`, 'rusak');
    expect(loadGame()).toEqual(freshState());
    store.set(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: SAVE_VERSION, checksum: 'salah', data: played }));
    expect(loadGame()).toEqual(freshState());
    store.set(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: 9, checksum: 'x', data: played }));
    expect(loadGame()).toEqual(freshState());
    store.delete(`fragmen.${SAVE_KEY}`);
    expect(loadGame()).toEqual(freshState());
  });
});
