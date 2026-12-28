import { describe, expect, it } from 'vitest';
import {
  CELL_COUNT, SAVE_KEY, SAVE_VERSION, applyMove, colOf, emptyBoard, findWinner, freshState, hasUndo,
  indexOf, initialAnnounce, lastMoveIndex, loadGame, neighbours, parseSave, placeStone, resetMatch,
  resultText, rowOf, saveGame, setDifficulty, undoMove, winningPath,
} from '../../src/games/hex-territory-capture/logic';
import type { GameState, Player } from '../../src/games/hex-territory-capture/logic';
import { chooseMove } from '../../src/games/hex-territory-capture/ai';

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

function boardWith(cells: ReadonlyArray<readonly [number, Player]>): number[] {
  const board = emptyBoard();
  for (const [index, player] of cells) board[index] = player;
  return board;
}

function stateWith(board: number[], extra: Partial<GameState> = {}): GameState {
  return { ...freshState(), board, ...extra };
}

describe('wilayah: papan heksagon 7x7', () => {
  it('konstanta, indeks, dan tetangga odd-r simetris', () => {
    expect([CELL_COUNT, rowOf(24), colOf(24), indexOf(3, 3)]).toEqual([49, 3, 3, 24]);
    expect(emptyBoard()).toHaveLength(49);
    expect(emptyBoard().every((v) => v === 0)).toBe(true);
    expect(neighbours(0)).toEqual([1, 7]);
    expect(neighbours(24)).toEqual([23, 25, 17, 18, 31, 32]);
    expect(neighbours(-1)).toEqual([]);
    expect(neighbours(49)).toEqual([]);
    expect(neighbours(1.5)).toEqual([]);
    expect(neighbours(48)).toEqual([47, 40, 41]);
    for (let index = 0; index < CELL_COUNT; index += 1) {
      for (const next of neighbours(index)) {
        expect(neighbours(next), `${index} -> ${next}`).toContain(index);
      }
    }
  });

  it('placeStone menolak sel terisi dan indeks tidak sah tanpa mengubah papan asli', () => {
    const empty = emptyBoard();
    const placed = placeStone(empty, 5, 1);
    expect(placed?.[5]).toBe(1);
    expect(empty[5]).toBe(0);
    expect(placeStone(placed ?? [], 5, 2)).toBeNull();
    expect(placeStone(empty, -1, 1)).toBeNull();
    expect(placeStone(empty, 49, 1)).toBeNull();
    expect(placeStone(empty, 2.5, 1)).toBeNull();
  });

  it('findWinner: kosong nol, pemain 1 kiri-kanan, pemain 2 atas-bawah', () => {
    expect(findWinner(emptyBoard())).toBe(0);
    const human = boardWith(Array.from({ length: 6 }, (_v, i) => [i, 1] as const));
    expect(findWinner(human)).toBe(0);
    const humanWin = boardWith(Array.from({ length: 7 }, (_v, i) => [i, 1] as const));
    expect(findWinner(humanWin)).toBe(1);
    expect(winningPath(humanWin)).toHaveLength(7);
    const aiWin = boardWith([0, 7, 14, 21, 28, 35, 42].map((i) => [i, 2] as const));
    expect(findWinner(aiWin)).toBe(2);
    expect(winningPath(aiWin)).toHaveLength(7);
    expect(winningPath(emptyBoard())).toEqual([]);
    // Jalur menang boleh berbelok; rantai pendek di tepi saja tidak cukup.
    const zigzag = boardWith([[0, 1], [1, 1], [8, 1], [9, 1], [16, 1], [17, 1], [24, 1], [25, 1], [32, 1], [33, 1], [40, 1], [41, 1], [48, 1]]);
    expect(findWinner(zigzag)).toBe(1);
  });

  it('papan penuh selalu punya pemenang (teorema Hex), nol hanya saat masih ada sel kosong', () => {
    const rng = seq([0.13, 0.71, 0.42, 0.9, 0.05, 0.33, 0.58]);
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const board = emptyBoard().map(() => (rng() < 0.5 ? 1 : 2));
      const winner = findWinner(board);
      expect(winner === 1 || winner === 2).toBe(true);
    }
    const almostFull = emptyBoard().map(() => 1);
    almostFull[24] = 0;
    expect(findWinner(almostFull) === 1 || findWinner(almostFull) === 2).toBe(true);
    const oneGap = emptyBoard();
    oneGap[0] = 1;
    for (let i = 1; i < CELL_COUNT; i += 1) oneGap[i] = i % 2 === 0 ? 1 : 2;
    expect([0, 1, 2, 3]).toContain(findWinner(oneGap));
  });

  it('applyMove: giliran berganti, langkah dan skor menang bertambah, riwayat dicatat', () => {
    const start = freshState();
    expect(start.difficulty).toBe('tangguh');
    const one = applyMove(start, 0);
    expect(one.turn).toBe(1);
    expect(one.moves).toBe(1);
    expect(one.board[0]).toBe(1);
    expect(one.history).toHaveLength(1);
    expect(one.history[0]?.board[0]).toBe(0);
    expect(applyMove(one, 0)).toBe(one);
    expect(applyMove(one, 99)).toBe(one);
    const two = applyMove(one, 7);
    expect(two.turn).toBe(0);
    expect(two.moves).toBe(2);
    expect(two.board[7]).toBe(2);
    expect(lastMoveIndex(two)).toBe(7);
    expect(lastMoveIndex(start)).toBe(-1);
    const won = applyMove(stateWith(boardWith([[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1]]), { turn: 0, moves: 6 }), 6);
    expect(won.winner).toBe(1);
    expect(won.wins).toEqual({ human: 1, ai: 0, draws: 0 });
    expect(won.turn).toBe(0);
    expect(applyMove(won, 8)).toBe(won);
    expect(resultText(won)).toBe('Kamu menyambungkan sisi kiri ke kanan dalam 7 langkah.');
    const lost = applyMove(stateWith(boardWith([0, 7, 14, 21, 28, 35].map((i) => [i, 2] as const)), { turn: 1, moves: 6 }), 42);
    expect(lost.winner).toBe(2);
    expect(lost.wins).toEqual({ human: 0, ai: 1, draws: 0 });
    expect(resultText(lost)).toBe('Komputer menyambungkan sisi atas ke bawah dalam 7 langkah.');
    expect(resultText(stateWith(emptyBoard(), { winner: 3, moves: 49 }))).toBe('Papan penuh, hasil seri.');
    expect(initialAnnounce(start)).toBe('Wilayah siap. Kamu bermain lebih dulu.');
    expect(initialAnnounce(two)).toBe('Melanjutkan pertandingan, 2 langkah.');
  });

  it('undoMove menarik langkah manusia beserta balasan komputer dan memulihkan skor', () => {
    const start = freshState();
    expect(hasUndo(start)).toBe(false);
    expect(undoMove(start)).toBe(start);
    const one = applyMove(start, 0);
    const two = applyMove(one, 7);
    expect(hasUndo(two)).toBe(true);
    const back = undoMove(two);
    expect(back.board).toEqual(start.board);
    expect(back.moves).toBe(0);
    expect(back.turn).toBe(0);
    expect(back.history).toEqual([]);
    expect(hasUndo(back)).toBe(false);
    const winningBoard = boardWith([[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1]]);
    const won = applyMove(stateWith(winningBoard, { turn: 0, moves: 6 }), 6);
    expect(won.wins.human).toBe(1);
    const undoneWin = undoMove(won);
    expect(undoneWin.winner).toBe(0);
    expect(undoneWin.moves).toBe(6);
    expect(undoneWin.wins.human).toBe(0);
    expect(undoneWin.board[6]).toBe(0);
    // Riwayat dipangkas di 200 langkah.
    const emptySnap = { board: emptyBoard(), turn: 0 as const, winner: 0 as const, moves: 0, wins: { human: 0, ai: 0, draws: 0 } };
    const filled = stateWith(emptyBoard(), { history: Array.from({ length: 200 }, () => emptySnap) });
    const capped = applyMove(filled, 24);
    expect(capped.history.length).toBe(200);
    expect(capped.history[199]?.board[24]).toBe(0);
  });

  it('resetMatch dan setDifficulty mempertahankan skor', () => {
    const won = stateWith(emptyBoard(), { difficulty: 'ahli', moves: 5, wins: { human: 3, ai: 2, draws: 1 } });
    const reset = resetMatch(won);
    expect(reset.board).toEqual(emptyBoard());
    expect(reset.moves).toBe(0);
    expect(reset.difficulty).toBe('ahli');
    expect(reset.wins).toEqual({ human: 3, ai: 2, draws: 1 });
    const changed = setDifficulty(reset, 'pemula');
    expect(changed.difficulty).toBe('pemula');
    expect(changed.wins).toEqual({ human: 3, ai: 2, draws: 1 });
    expect(changed.board).toEqual(emptyBoard());
  });

  it('parseSave menolak data rusak dan menerima state sah', () => {
    const played = applyMove(applyMove(freshState(), 24), 23);
    expect(parseSave(JSON.parse(JSON.stringify(played)) as unknown)).toEqual(played);
    expect(parseSave(null)).toBeNull();
    expect(parseSave('x')).toBeNull();
    expect(parseSave([])).toBeNull();
    expect(parseSave({ ...played, board: played.board.map(String) })).toBeNull();
    expect(parseSave({ ...played, board: played.board.slice(0, 48) })).toBeNull();
    expect(parseSave({ ...played, board: [...played.board, 0] })).toBeNull();
    expect(parseSave({ ...played, board: played.board.map((v, i) => (i === 0 ? 3 : v)) })).toBeNull();
    expect(parseSave({ ...played, board: played.board.map((v, i) => (i === 0 ? 1.5 : v)) })).toBeNull();
    expect(parseSave({ ...played, turn: 2 })).toBeNull();
    expect(parseSave({ ...played, winner: 4 })).toBeNull();
    expect(parseSave({ ...played, difficulty: 'sulit' })).toBeNull();
    expect(parseSave({ ...played, moves: -1 })).toBeNull();
    expect(parseSave({ ...played, moves: '2' })).toBeNull();
    expect(parseSave({ ...played, moves: 2.5 })).toBeNull();
    expect(parseSave({ ...played, wins: { human: -1, ai: 0, draws: 0 } })).toBeNull();
    expect(parseSave({ ...played, wins: { human: 1, ai: 0 } })).toBeNull();
    expect(parseSave({ ...played, history: 'x' })).toBeNull();
    expect(parseSave({ ...played, history: [{ ...played.history[0], turn: 2 }] })).toBeNull();
    // Papan dengan jalur menang tapi winner 0 ditolak.
    const humanWin = boardWith(Array.from({ length: 7 }, (_v, i) => [i, 1] as const));
    expect(parseSave({ ...freshState(), board: humanWin })).toBeNull();
    expect(parseSave({ ...freshState(), board: humanWin, winner: 2 })).toBeNull();
    expect(parseSave({ ...freshState(), board: humanWin, winner: 1 })?.winner).toBe(1);
    const clamped = parseSave({
      ...played,
      moves: 50_000_000,
      wins: { human: 50_000_000, ai: 2_000_000, draws: 0 },
    });
    expect(clamped?.moves).toBe(1_000_000);
    expect(clamped?.wins).toEqual({ human: 1_000_000, ai: 1_000_000, draws: 0 });
  });

  it('saveGame dan loadGame bolak-balik lewat localStorage, rusak kembali ke state segar', () => {
    const store = memoryStorage();
    const played = applyMove(applyMove(freshState(), 24), 23);
    saveGame(played);
    const raw = store.get(`fragmen.${SAVE_KEY}`);
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw ?? '{}')).toMatchObject({ v: SAVE_VERSION });
    const loaded = loadGame();
    expect(loaded.board).toEqual(played.board);
    expect(loaded.moves).toBe(2);
    expect(loaded.history).toHaveLength(2);
    store.set(`fragmen.${SAVE_KEY}`, 'rusak');
    expect(loadGame()).toEqual(freshState());
    store.set(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: SAVE_VERSION, checksum: 'salah', data: played }));
    expect(loadGame()).toEqual(freshState());
    store.set(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: 9, checksum: 'x', data: played }));
    expect(loadGame()).toEqual(freshState());
    store.delete(`fragmen.${SAVE_KEY}`);
    expect(loadGame()).toEqual(freshState());
  });

  it('AI memilih langkah sah, merebut kemenangan langsung, dan memblokir ancaman', () => {
    const empty = emptyBoard();
    const rng = seq([0.1, 0.7, 0.3, 0.9, 0.5]);
    for (const difficulty of ['pemula', 'tangguh', 'ahli'] as const) {
      const pick = chooseMove(empty, difficulty, rng);
      expect(pick).toBeGreaterThanOrEqual(0);
      expect(pick).toBeLessThan(CELL_COUNT);
      expect(empty[pick]).toBe(0);
    }
    expect(chooseMove(emptyBoard().map(() => 1), 'tangguh')).toBe(-1);
    expect(chooseMove(emptyBoard().map(() => 2), 'ahli')).toBe(-1);
    const aiThreat = boardWith([0, 7, 14, 21, 28, 35].map((i) => [i, 2] as const));
    for (const difficulty of ['pemula', 'tangguh', 'ahli'] as const) {
      expect(chooseMove(aiThreat, difficulty, rng), difficulty).toBe(42);
    }
    const humanThreat = boardWith([[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1]]);
    for (const difficulty of ['pemula', 'tangguh', 'ahli'] as const) {
      expect(chooseMove(humanThreat, difficulty, rng), difficulty).toBe(6);
    }
    // Nilai aneh di papan dianggap kosong dan AI tetap memilih sel kosong.
    const junk = emptyBoard();
    junk[0] = 5;
    junk[1] = -1;
    const junkPick = chooseMove(junk, 'tangguh');
    expect(junkPick).toBeGreaterThanOrEqual(2);
    expect(junkPick).toBeLessThan(CELL_COUNT);
    // ahli dengan rng deterministik stabil dan tidak lambat di papan kosong.
    const ahliPick = chooseMove(empty, 'ahli', seq([0.25, 0.75, 0.5]));
    expect(empty[ahliPick]).toBe(0);
    expect(colOf(ahliPick)).toBeGreaterThanOrEqual(0);
    expect(rowOf(ahliPick)).toBeLessThan(7);
  });
});
