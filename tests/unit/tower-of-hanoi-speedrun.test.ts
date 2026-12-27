import { describe, expect, it } from 'vitest';
import {
  DISCS, MIN_MOVES, PALETTE, SAVE_KEY, SAVE_VERSION, applyMove, canMove, discColor, discName,
  finishIfSolved, formatTime, freshState, freshTowers, isSolved, loadGame, moveDisc, optimalMoves,
  parseSave, resetBoard, saveGame, solveSequence, timerRunning, topDisc,
} from '../../src/games/tower-of-hanoi-speedrun/logic';
import type { GameState } from '../../src/games/tower-of-hanoi-speedrun/logic';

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

function play(state: GameState, moves: readonly { from: number; to: number }[]): GameState {
  let current = state;
  for (const move of moves) current = moveDisc(current, move.from, move.to);
  return current;
}

describe('menara: tower of hanoi 8 cakram', () => {
  it('konstanta, palet 8 warna unik, dan tiang awal 8..1 di tiang kiri', () => {
    expect([DISCS, MIN_MOVES]).toEqual([8, 255]);
    expect(PALETTE).toHaveLength(8);
    expect(new Set(PALETTE.map((c) => c.bg)).size).toBe(8);
    expect(discName(1)).toBe('Merah');
    expect(discName(8)).toBe('Merah muda');
    expect(discColor(99).id).toBe(1);
    expect(freshTowers()).toEqual([[8, 7, 6, 5, 4, 3, 2, 1], [], []]);
    expect(topDisc([])).toBeNull();
    expect(topDisc([8, 7, 1])).toBe(1);
    expect(optimalMoves(8)).toBe(255);
    expect(optimalMoves(0)).toBe(0);
    expect(optimalMoves(Number.NaN)).toBe(0);
  });

  it('solveSequence(8) menghasilkan 255 langkah sah yang membawa semua cakram ke tiang kanan', () => {
    const seq = solveSequence(8);
    expect(seq).toHaveLength(255);
    const end = play({ ...freshState(), elapsedMs: 12345 }, seq);
    expect(end.moves).toBe(255);
    expect(isSolved(end.towers)).toBe(true);
    expect(end.towers).toEqual([[], [], [8, 7, 6, 5, 4, 3, 2, 1]]);
    expect(end.bestMoves).toBe(255);
    expect(end.bestMs).toBe(12345);
    expect(end.solvedCount).toBe(1);
    expect(solveSequence(0)).toEqual([]);
    expect(solveSequence(2, 0, 0, 1)).toEqual([]);
    expect(solveSequence(2, 0, 2, 5)).toEqual([]);
    expect(solveSequence(3).length).toBe(7);
  });

  it('canMove: hanya ke tiang kosong atau di atas cakram lebih besar', () => {
    const towers = freshTowers();
    expect(canMove(towers, 0, 0)).toBe(false);
    expect(canMove(towers, 0, 1)).toBe(true);
    expect(canMove(towers, 1, 0)).toBe(false);
    expect(canMove(towers, 0, 3)).toBe(false);
    expect(canMove(towers, -1, 1)).toBe(false);
    expect(canMove(towers, 0.5, 1)).toBe(false);
    const after = applyMove(freshState(), 0, 1);
    expect(after.moves).toBe(1);
    expect(canMove(after.towers, 0, 1)).toBe(false);
    expect(canMove(after.towers, 1, 0)).toBe(true);
  });

  it('langkah ilegal mengembalikan objek state yang sama dan tidak menambah langkah', () => {
    const start = freshState();
    expect(moveDisc(start, 0, 0)).toBe(start);
    expect(moveDisc(start, 1, 2)).toBe(start);
    expect(moveDisc(start, 0, 5)).toBe(start);
    const one = moveDisc(start, 0, 1);
    expect(moveDisc(one, 0, 1)).toBe(one);
    expect(one.moves).toBe(1);
    expect(moveDisc(one, 1, 2).moves).toBe(2);
  });

  it('timer baru berjalan setelah langkah pertama dan berhenti saat selesai', () => {
    const start = freshState();
    expect(timerRunning(start)).toBe(false);
    const one = moveDisc(start, 0, 1);
    expect(timerRunning(one)).toBe(true);
    const done = play({ ...one, elapsedMs: 5000 }, solveSequence(8));
    expect(timerRunning(done)).toBe(false);
    expect(moveDisc(done, 1, 0)).toBe(done);
  });

  it('finishIfSolved menyimpan rekor waktu tercepat dan langkah tersedikit secara terpisah', () => {
    const done = (towers: number[][], elapsedMs: number, moves: number) =>
      finishIfSolved({ towers, moves, elapsedMs, bestMs: 0, bestMoves: 0, solvedCount: 0 });
    const solvedTowers = [[], [], [8, 7, 6, 5, 4, 3, 2, 1]];
    const first = done(solvedTowers, 9000, 255);
    expect(first.bestMs).toBe(9000);
    expect(first.bestMoves).toBe(255);
    expect(first.solvedCount).toBe(1);
    const slower = finishIfSolved({ ...first, elapsedMs: 12000, moves: 300, towers: solvedTowers });
    expect(slower.bestMs).toBe(9000);
    expect(slower.bestMoves).toBe(255);
    expect(slower.solvedCount).toBe(2);
    const faster = finishIfSolved({ ...first, elapsedMs: 4000, moves: 260, towers: solvedTowers });
    expect(faster.bestMs).toBe(4000);
    expect(faster.bestMoves).toBe(255);
    expect(finishIfSolved({ ...freshState(), towers: solvedTowers })).toEqual({ ...freshState(), towers: solvedTowers });
    expect(finishIfSolved(freshState())).toEqual(freshState());
  });

  it('resetBoard mengosongkan papan dan waktu tapi mempertahankan rekor', () => {
    const done = play({ ...freshState(), elapsedMs: 7000 }, solveSequence(8));
    const reset = resetBoard(done);
    expect(reset.towers).toEqual(freshTowers());
    expect(reset.moves).toBe(0);
    expect(reset.elapsedMs).toBe(0);
    expect(reset.bestMs).toBe(7000);
    expect(reset.bestMoves).toBe(255);
    expect(reset.solvedCount).toBe(1);
  });

  it('formatTime mm:ss dengan menit lebih dari 59', () => {
    expect(formatTime(0)).toBe('00:00');
    expect(formatTime(59_999)).toBe('00:59');
    expect(formatTime(60_000)).toBe('01:00');
    expect(formatTime(3_600_000)).toBe('60:00');
    expect(formatTime(-10)).toBe('00:00');
    expect(formatTime(Number.NaN)).toBe('00:00');
  });

  it('parseSave menolak tiang salah, cakram duplikat atau hilang, dan angka rusak', () => {
    const start = freshState();
    expect(parseSave(JSON.parse(JSON.stringify(start)) as unknown)).toEqual(start);
    const one = moveDisc(start, 0, 1);
    const roundtrip = parseSave(JSON.parse(JSON.stringify(one)) as unknown);
    expect(roundtrip?.towers).toEqual(one.towers);
    expect(roundtrip?.moves).toBe(1);
    expect(parseSave(null)).toBeNull();
    expect(parseSave('x')).toBeNull();
    expect(parseSave({ ...start, towers: [[], []] })).toBeNull();
    expect(parseSave({ ...start, towers: [[8, 7, 6, 5, 4, 3, 2], [1, 1], []] })).toBeNull();
    expect(parseSave({ ...start, towers: [[8, 7, 6, 5, 4, 3, 2], [], []] })).toBeNull();
    expect(parseSave({ ...start, towers: [[9, 8, 7, 6, 5, 4, 3], [2], [1]] })).toBeNull();
    expect(parseSave({ ...start, towers: [[8, 7, 6, 5, 4, 3, 2, 1], ['1'], []] })).toBeNull();
    expect(parseSave({ ...start, towers: [8, 7, 6, 5, 4, 3, 2, 1] })).toBeNull();
    expect(parseSave({ ...start, moves: -1 })).toBeNull();
    expect(parseSave({ ...start, moves: '3' })).toBeNull();
    expect(parseSave({ ...start, moves: Number.NaN })).toBeNull();
    expect(parseSave({ ...start, moves: Number.POSITIVE_INFINITY })).toBeNull();
    const clamped = parseSave({ ...start, moves: 12, elapsedMs: -50, bestMs: 99_999_999_999, bestMoves: -3, solvedCount: 'x' });
    expect(clamped?.moves).toBe(12);
    expect(clamped?.elapsedMs).toBe(0);
    expect(clamped?.bestMs).toBe(86_400_000);
    expect(clamped?.bestMoves).toBe(0);
    expect(clamped?.solvedCount).toBe(0);
  });

  it('saveGame dan loadGame bolak-balik lewat localStorage, rusak kembali ke state segar', () => {
    const store = memoryStorage();
    const one = { ...moveDisc(freshState(), 0, 1), elapsedMs: 2500 };
    saveGame(one);
    const raw = store.get(`fragmen.${SAVE_KEY}`);
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw ?? '{}')).toMatchObject({ v: SAVE_VERSION });
    const loaded = loadGame();
    expect(loaded.towers).toEqual(one.towers);
    expect(loaded.moves).toBe(1);
    expect(loaded.elapsedMs).toBe(2500);
    store.set(`fragmen.${SAVE_KEY}`, 'rusak');
    expect(loadGame()).toEqual(freshState());
    store.set(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: SAVE_VERSION, checksum: 'salah', data: one }));
    expect(loadGame()).toEqual(freshState());
    store.delete(`fragmen.${SAVE_KEY}`);
    expect(loadGame()).toEqual(freshState());
  });
});
