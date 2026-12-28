import { describe, expect, it } from 'vitest';
import {
  CELL_COUNT, MAX_LEVEL, SAVE_KEY, SAVE_VERSION, SHOW_MS, SIZE, START_COUNT, cellKey, countForLevel, countWord,
  freshState, identityOrder, inGrid, loadGame, moveCursor, parseSave, randomPositions, restartRound, revealDone,
  saveGame, samePoint, startRound, tapCell,
} from '../../src/games/chimp-memory-grid/logic';
import type { GameState, Point } from '../../src/games/chimp-memory-grid/logic';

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

const CELLS: readonly Point[] = Array.from({ length: CELL_COUNT }, (_v, i) => ({ r: Math.floor(i / SIZE), c: i % SIZE }));
const zero = () => 0;
const EMPTY = { phase: 'show', started: false, level: 1, progress: 0, best: 0, won: false, record: false, wrongCell: null, cursor: { r: 0, c: 0 } };

function atInput(level: number, best = level, progress = 0, record = false): GameState {
  const count = countForLevel(level);
  const base = freshState(zero);
  return {
    ...base, phase: 'input', started: true, level, positions: CELLS.slice(0, count), order: identityOrder(count),
    progress, best, record,
  };
}

function rawState(level: number, patch: Record<string, unknown> = {}): Record<string, unknown> {
  return { ...atInput(level), ...patch };
}

describe('ingat: memori posisi angka', () => {
  it('konstanta, countForLevel, countWord, dan helper koordinat', () => {
    expect([SIZE, CELL_COUNT, START_COUNT, MAX_LEVEL, SHOW_MS, SAVE_KEY, SAVE_VERSION]).toEqual([4, 16, 4, 13, 1000, 'game.chimp-memory-grid.v1', 1]);
    expect([countForLevel(1), countForLevel(2), countForLevel(13), countForLevel(99), countForLevel(0)]).toEqual([4, 5, 16, 16, 4]);
    expect([countWord(4), countWord(5), countWord(13), countWord(99), countWord(0)]).toEqual(['Empat', 'Lima', 'Tiga belas', 'Enam belas', 'Empat']);
    expect([inGrid(0, 0), inGrid(3, 3), inGrid(4, 0), inGrid(-1, 0), inGrid(1.5, 2), inGrid(Number.NaN, 0)]).toEqual([true, true, false, false, false, false]);
    expect(cellKey(1, 2)).toBe('1-2');
    expect([samePoint({ r: 1, c: 2 }, 1, 2), samePoint({ r: 1, c: 2 }, 2, 1), samePoint(null, 0, 0)]).toEqual([true, false, false]);
  });

  it('randomPositions deterministik, unik, di dalam grid, dan menjepit rng liar', () => {
    const first = randomPositions(4, seq([0.1, 0.9, 0.35, 0.7, 0.2, 0.55]));
    expect(randomPositions(4, seq([0.1, 0.9, 0.35, 0.7, 0.2, 0.55]))).toEqual(first);
    const keys = first.map((p) => p.r * SIZE + p.c);
    expect(new Set(keys).size).toBe(4);
    expect(first.every((p) => inGrid(p.r, p.c))).toBe(true);
    const all = randomPositions(99, zero);
    expect(all).toHaveLength(16);
    expect(new Set(all.map((p) => p.r * SIZE + p.c)).size).toBe(16);
    expect(randomPositions(0, zero)).toEqual([]);
    const weird = randomPositions(5, seq([Number.NaN, 7, -3, Number.POSITIVE_INFINITY, 0.5]));
    expect(weird).toHaveLength(5);
    expect(new Set(weird.map((p) => p.r * SIZE + p.c)).size).toBe(5);
  });

  it('freshState belum mulai, startRound sekali, revealDone butuh started, restartRound membawa rekor', () => {
    const start = freshState(zero);
    expect(start).toMatchObject({ phase: 'show', started: false, level: 1, progress: 0, best: 0, won: false, record: false, wrongCell: null, cursor: { r: 0, c: 0 } });
    expect(start.positions).toHaveLength(4);
    expect(start.order).toEqual([1, 2, 3, 4]);
    expect(revealDone(start)).toBe(start);
    const begun = startRound(start);
    expect([begun.started, begun.phase, begun.best, begun.record]).toEqual([true, 'show', 1, false]);
    expect(startRound(begun)).toBe(begun);
    const shown = revealDone(begun);
    expect([shown.phase, shown.started]).toEqual(['input', true]);
    expect(revealDone(shown)).toBe(shown);
    const restarted = restartRound({ ...shown, best: 5, record: true });
    expect([restarted.phase, restarted.started, restarted.level, restarted.best, restarted.record, restarted.positions.length]).toEqual(['show', true, 1, 5, false, 4]);
  });

  it('tapCell salah: kalah dengan sel salah dan posisi kursor di sel itu', () => {
    const state = atInput(1);
    const wrongCell = CELLS[15];
    const lost = tapCell(state, 3, 3, zero);
    expect([lost.phase, lost.won, lost.progress, lost.wrongCell, lost.cursor]).toEqual(['done', false, 0, wrongCell, wrongCell]);
    expect(tapCell(lost, 0, 0, zero)).toBe(lost);
    const outside = tapCell(state, 4, 0, zero);
    expect(outside).toBe(state);
    const ready = freshState(zero);
    expect(tapCell(ready, 0, 0, zero)).toBe(ready);
  });

  it('tapCell benar: progres maju, kursor ikut, dan level selesai menaikkan level, angka, rekor, papan baru', () => {
    const state = atInput(1);
    const one = tapCell(state, 0, 0, zero);
    expect([one.phase, one.progress, one.best, one.record, one.cursor, one.positions]).toEqual(['input', 1, 1, false, { r: 0, c: 0 }, state.positions]);
    const two = tapCell(one, 0, 1, zero);
    const three = tapCell(two, 0, 2, zero);
    expect(three.progress).toBe(3);
    const next = tapCell(three, 0, 3, zero);
    expect([next.phase, next.level, next.progress, next.best, next.record, next.won, next.wrongCell, next.cursor]).toEqual(['show', 2, 0, 2, true, false, null, { r: 0, c: 0 }]);
    expect(next.positions).toHaveLength(5);
    expect(next.order).toEqual([1, 2, 3, 4, 5]);
    expect(new Set(next.positions.map((p) => p.r * SIZE + p.c)).size).toBe(5);
    expect(next.positions.every((p) => inGrid(p.r, p.c))).toBe(true);
    expect(next.positions).not.toEqual(state.positions.slice(0, 5));
    const later = tapCell({ ...atInput(3, 3, 0, true) }, 0, 0, zero);
    expect(later.record).toBe(true);
    expect(later.progress).toBe(1);
    const stale = atInput(2, 2, 5);
    expect(tapCell(stale, 0, 0, zero)).toBe(stale);
  });

  it('menang total: level 13 selesai, won true, rekor 13', () => {
    const state = atInput(MAX_LEVEL, 13, 15, false);
    const won = tapCell(state, 3, 3, zero);
    expect([won.phase, won.won, won.progress, won.best, won.record, won.wrongCell, won.level]).toEqual(['done', true, 16, 13, false, null, 13]);
    const freshBest = tapCell({ ...atInput(MAX_LEVEL, 12, 15, false) }, 3, 3, zero);
    expect([freshBest.won, freshBest.record, freshBest.best]).toEqual([true, true, 13]);
    const noRecord = tapCell({ ...state, best: 13, record: true }, 3, 3, zero);
    expect([noRecord.won, noRecord.record, noRecord.best]).toEqual([true, true, 13]);
    const wrongLast = tapCell(state, 0, 0, zero);
    expect([wrongLast.phase, wrongLast.won, wrongLast.wrongCell]).toEqual(['done', false, { r: 0, c: 0 }]);
  });

  it('moveCursor menjepit di tepi tanpa melingkar dan mengembalikan state sama bila tidak bergerak', () => {
    const state = freshState(zero);
    const right = moveCursor(state, 0, 1);
    expect(right.cursor).toEqual({ r: 0, c: 1 });
    expect(moveCursor(state, 0, 0)).toBe(state);
    const top = moveCursor(state, -1, 0);
    expect(top).toBe(state);
    const corner = moveCursor({ ...state, cursor: { r: 3, c: 3 } }, 1, 1);
    expect(corner.cursor).toEqual({ r: 3, c: 3 });
    const left = moveCursor(right, 0, -1);
    expect(left.cursor).toEqual({ r: 0, c: 0 });
    const down = moveCursor({ ...state, cursor: { r: 3, c: 2 } }, 1, 0);
    expect(down.cursor).toEqual({ r: 3, c: 2 });
  });

  it('parseSave menerima state sah dan menolak angka, tipe, serta kombinasi tidak sah', () => {
    const valid = rawState(2, { phase: 'input', progress: 1 });
    const parsed = parseSave(JSON.parse(JSON.stringify(valid)) as unknown);
    expect(parsed).toMatchObject({ phase: 'input', started: true, level: 2, progress: 1, best: 2, record: false });
    expect(parseSave(JSON.parse(JSON.stringify({ ...freshState(zero), phase: 'show', started: false })) as unknown)?.started).toBe(false);
    expect(parseSave(null)).toBeNull();
    expect(parseSave('x')).toBeNull();
    expect(parseSave([])).toBeNull();
    expect(parseSave({ ...valid, phase: 'done2' })).toBeNull();
    expect(parseSave({ ...valid, started: 'ya' })).toBeNull();
    expect(parseSave({ ...valid, won: 1 })).toBeNull();
    expect(parseSave({ ...valid, record: 'tidak' })).toBeNull();
    expect(parseSave({ ...valid, level: 0 })).toBeNull();
    expect(parseSave({ ...valid, level: 14 })).toBeNull();
    expect(parseSave({ ...valid, level: 2.5 })).toBeNull();
    expect(parseSave({ ...valid, progress: -1 })).toBeNull();
    expect(parseSave({ ...valid, progress: 6 })).toBeNull();
    expect(parseSave({ ...valid, best: -1 })).toBeNull();
    expect(parseSave({ ...valid, best: '2' })).toBeNull();
    expect(parseSave({ ...valid, best: 1 })).toBeNull();
    expect(parseSave({ ...valid, positions: (valid.positions as unknown[]).slice(0, 4) })).toBeNull();
    expect(parseSave({ ...valid, order: (valid.order as unknown[]).slice(0, 4) })).toBeNull();
    expect(parseSave({ ...valid, positions: [CELLS[0], CELLS[0], CELLS[1], CELLS[2], CELLS[3]] })).toBeNull();
    expect(parseSave({ ...valid, positions: [CELLS[0], CELLS[1], CELLS[2], CELLS[3], { r: 4, c: 0 }] })).toBeNull();
    expect(parseSave({ ...valid, positions: [CELLS[0], CELLS[1], CELLS[2], CELLS[3], { r: 1.5, c: 0 }] })).toBeNull();
    expect(parseSave({ ...valid, positions: [CELLS[0], CELLS[1], CELLS[2], CELLS[3], { r: '1', c: 0 }] })).toBeNull();
    expect(parseSave({ ...valid, order: [1, 2, 3, 4, 4] })).toBeNull();
    expect(parseSave({ ...valid, order: [1, 2, 3, 4, 6] })).toBeNull();
    expect(parseSave({ ...valid, order: [1, 2, 3, 4, 0] })).toBeNull();
    expect(parseSave({ ...valid, order: [1, 2, 3, 4, '5'] })).toBeNull();
    expect(parseSave({ ...valid, wrongCell: { r: 0, c: 0 } })).toBeNull();
    expect(parseSave({ ...valid, wrongCell: 'x' })).toBeNull();
    expect(parseSave({ ...valid, cursor: { r: 4, c: 0 } })).toBeNull();
    expect(parseSave({ ...valid, cursor: null })).toBeNull();
    expect(parseSave({ ...valid, phase: 'show', progress: 1 })).toBeNull();
    expect(parseSave({ ...valid, progress: 5 })).toBeNull();
    expect(parseSave({ ...valid, won: true })).toBeNull();
    expect(parseSave({ ...valid, record: true, best: 3 })).toBeNull();
    expect(parseSave({ ...valid, record: true })?.record).toBe(true);
    expect(parseSave(rawState(1, { best: 1, record: true }))).toBeNull();
    expect(parseSave(rawState(3, { best: 3, record: true, progress: 2 }))).not.toBeNull();
    expect(parseSave(rawState(1, { started: false, best: 0 }))).toBeNull();
    expect(parseSave(rawState(2, { started: false, level: 1, progress: 0, best: 0 }))).toBeNull();
    expect(parseSave(rawState(1, { started: false, level: 1, progress: 0, best: 0, positions: CELLS.slice(0, 4), order: [1, 2, 3, 4] }))).toBeNull();
    expect(parseSave({ ...freshState(zero), record: true })).toBeNull();
    const lostNoWrong = rawState(2, { phase: 'done', progress: 1, wrongCell: null, best: 2 });
    expect(parseSave(lostNoWrong)).toBeNull();
    expect(parseSave(rawState(2, { phase: 'done', progress: 0, wrongCell: { r: 0, c: 0 }, best: 2 }))).toBeNull();
    expect(parseSave(rawState(2, { phase: 'done', progress: 1, wrongCell: { r: 0, c: 0 }, best: 2, record: true }))).not.toBeNull();
    expect(parseSave(rawState(2, { phase: 'done', progress: 1, wrongCell: { r: 0, c: 0 }, best: 3 }))).not.toBeNull();
    expect(parseSave(rawState(2, { phase: 'done', progress: 1, wrongCell: { r: 0, c: 0 }, best: 3, record: true }))).toBeNull();
    expect(parseSave(rawState(2, { phase: 'done', progress: 1, wrongCell: { r: 0, c: 0 }, best: 1 }))).toBeNull();
    const doneLost = parseSave(rawState(2, { phase: 'done', progress: 1, wrongCell: { r: 0, c: 0 }, best: 2 }));
    expect(doneLost).toMatchObject({ phase: 'done', won: false, level: 2, best: 2 });
    expect(parseSave({ ...doneLost, won: true })).toBeNull();
    expect(parseSave({ ...doneLost, level: 13, progress: 16, positions: CELLS, order: identityOrder(16), best: 13, wrongCell: null, won: true, record: true })?.won).toBe(true);
    expect(parseSave({ ...doneLost, level: 13, progress: 15, positions: CELLS, order: identityOrder(16), best: 13, wrongCell: null, won: true })).toBeNull();
  });

  it('saveGame dan loadGame bolak-balik lewat localStorage, rusak atau versi salah kembali segar', () => {
    const store = memoryStorage();
    const played: GameState = { ...atInput(3, 3, 2, true), cursor: { r: 1, c: 2 } };
    saveGame(played);
    const raw = store.get(`fragmen.${SAVE_KEY}`);
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw ?? '{}')).toMatchObject({ v: SAVE_VERSION });
    expect(loadGame()).toEqual(played);
    store.set(`fragmen.${SAVE_KEY}`, 'rusak');
    expect(loadGame()).toMatchObject(EMPTY);
    store.set(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: SAVE_VERSION, checksum: 'salah', data: played }));
    expect(loadGame()).toMatchObject(EMPTY);
    store.set(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: 9, checksum: 'x', data: played }));
    expect(loadGame()).toMatchObject(EMPTY);
    store.set(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: SAVE_VERSION, checksum: 'x', data: { ...played, best: -1 } }));
    expect(loadGame()).toMatchObject(EMPTY);
    store.delete(`fragmen.${SAVE_KEY}`);
    expect(loadGame()).toMatchObject(EMPTY);
  });
});
