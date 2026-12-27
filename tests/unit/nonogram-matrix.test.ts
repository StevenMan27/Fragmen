import { describe, expect, it } from 'vitest';
import {
  FIRST_PUZZLE, PUZZLES, SAVE_KEY, SAVE_VERSION, SIZES,
  applyLine, applyPaint, brushStart, cluesFor, colClues, commitCells, cycleCell,
  emptyCells, firstUnsolvedId, formatTime, freshGame, isSolved, isValidSize, linePath,
  lineStatus, loadGame, nextPuzzle, paintCell, parseSave, puzzleById, puzzlesBySize,
  rowClues, saveGame, solutionOf, toggleFill, toggleMark,
} from '../../src/games/nonogram-matrix/logic';
import type { BoardSize, Puzzle } from '../../src/games/nonogram-matrix/logic';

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

describe('pola: nonogram 10 x 10 dan 15 x 15', () => {
  it('bank 16 pola: 8 per ukuran, id unik, baris tepat size x size, tidak kosong semua', () => {
    expect(SIZES).toEqual([10, 15]);
    expect(PUZZLES).toHaveLength(16);
    expect(new Set(PUZZLES.map((p) => p.id)).size).toBe(16);
    expect(puzzlesBySize(10)).toHaveLength(8);
    expect(puzzlesBySize(15)).toHaveLength(8);
    expect(FIRST_PUZZLE.id).toBe('hati');
    expect(FIRST_PUZZLE.size).toBe(10);
    for (const puzzle of PUZZLES) {
      expect(puzzle.rows).toHaveLength(puzzle.size);
      expect(puzzle.rows.every((row) => row.length === puzzle.size && /^[#.]+$/.test(row)), puzzle.id).toBe(true);
      const solution = solutionOf(puzzle);
      const filled = solution.flat().filter((v) => v === 1).length;
      expect(filled, puzzle.id).toBeGreaterThan(0);
      expect(filled, puzzle.id).toBeLessThan(puzzle.size * puzzle.size);
      expect(isSolved(solution, solution)).toBe(true);
      expect(rowClues(solution)).toHaveLength(puzzle.size);
      expect(colClues(solution)).toHaveLength(puzzle.size);
      expect(solutionOf(puzzle)).toBe(solution);
    }
    expect(isValidSize(10)).toBe(true);
    expect(isValidSize(15)).toBe(true);
    expect(isValidSize(12)).toBe(false);
    expect(isValidSize('10')).toBe(false);
    expect(puzzleById('tidak-ada')).toBeUndefined();
    expect(puzzlesBySize(10)[0]?.id).toBe('hati');
  });

  it('cluesFor: deret sel terisi berurutan dan garis kosong menghasilkan [0]', () => {
    expect(cluesFor([0, 0, 0, 0])).toEqual([0]);
    expect(cluesFor([1, 1, 0, 1, 0, 1, 1, 1])).toEqual([2, 1, 3]);
    expect(cluesFor([2, 0, 2])).toEqual([1, 1]);
    expect(cluesFor([1, 1, 1, 1])).toEqual([4]);
    const grid = [[1, 0, 1], [0, 0, 0], [1, 1, 0]];
    expect(rowClues(grid)).toEqual([[1, 1], [0], [2]]);
    expect(colClues(grid)).toEqual([[1, 1], [1], [1]]);
  });

  it('lineStatus: ok, over, partial termasuk X yang dianggap kosong', () => {
    expect(lineStatus([0], [0, 0, 2, 0])).toBe('ok');
    expect(lineStatus([0], [1, 0])).toBe('over');
    expect(lineStatus([2], [1, 1, 0, 0])).toBe('ok');
    expect(lineStatus([2], [1, 1, 2, 1])).toBe('over');
    // Satu sel isi yang sudah tertutup kosong tidak mungkin tumbuh menjadi deret 2.
    expect(lineStatus([2], [1, 0, 0, 0])).toBe('over');
    expect(lineStatus([2], [0, 0, 1])).toBe('partial');
    expect(lineStatus([2], [0, 1, 0])).toBe('over');
    expect(lineStatus([2], [0, 0, 1, 1])).toBe('ok');
    // [1, 0, 2] adalah deret 1 lalu 1: terlalu pendek untuk petunjuk 2 di deret kedua, tapi belum pasti mustahil.
    expect(lineStatus([1, 2], [1, 0, 2, 0, 0])).toBe('partial');
    expect(lineStatus([1, 2], [1, 0, 1, 1, 0])).toBe('ok');
    expect(lineStatus([1, 2], [0, 1, 0, 1, 1])).toBe('ok');
    expect(lineStatus([1, 2], [0, 1, 0, 2, 2])).toBe('partial');
    expect(lineStatus([1, 2], [1, 1, 0, 0, 0])).toBe('over');
    expect(lineStatus([1, 2], [0, 0, 1, 0, 0])).toBe('partial');
    expect(lineStatus([2, 1], [0, 1, 0, 0, 0])).toBe('over');
    expect(lineStatus([2, 1], [0, 0, 2, 0, 0])).toBe('partial');
    expect(lineStatus([3], [1, 1, 1])).toBe('ok');
    expect(lineStatus([3], [0, 1, 1])).toBe('partial');
  });

  it('isSolved: hanya solusi persis; X dan sel kosong sama-sama belum terisi', () => {
    const puzzle = puzzleById('hati') ?? FIRST_PUZZLE;
    const solution = solutionOf(puzzle);
    expect(isSolved(emptyCells(10), solution)).toBe(false);
    const marked = solution.map((row) => row.map((v) => (v === 1 ? 2 : 0)));
    expect(isSolved(marked, solution)).toBe(false);
    const wrong = solution.map((row) => row.slice());
    const wrongRow = wrong[4];
    if (wrongRow) wrongRow[4] = wrongRow[4] === 1 ? 0 : 1;
    expect(isSolved(wrong, solution)).toBe(false);
    expect(isSolved(solution, solution)).toBe(true);
    const withX = solution.map((row) => row.map((v) => (v === 1 ? 1 : 2)));
    expect(isSolved(withX, solution)).toBe(true);
    expect(isSolved(solution.slice(0, 9), solution)).toBe(false);
    expect(isSolved(solution.map((row) => row.slice(0, 9)), solution)).toBe(false);
  });

  it('toggleFill, toggleMark, cycleCell, paintCell: transisi 0/1/2 yang benar', () => {
    const size = 4;
    let cells = emptyCells(size);
    cells = toggleFill(cells, 1, 1);
    expect(cells[1]?.[1]).toBe(1);
    cells = toggleFill(cells, 1, 1);
    expect(cells[1]?.[1]).toBe(0);
    cells = toggleMark(cells, 1, 2);
    expect(cells[1]?.[2]).toBe(2);
    cells = toggleFill(cells, 1, 2);
    expect(cells[1]?.[2]).toBe(1);
    cells = toggleMark(cells, 1, 2);
    expect(cells[1]?.[2]).toBe(2);
    cells = toggleMark(cells, 1, 2);
    expect(cells[1]?.[2]).toBe(0);
    expect(cycleCell(cells, 2, 2, 'fill')[2]?.[2]).toBe(1);
    expect(cycleCell(cells, 2, 2, 'mark')[2]?.[2]).toBe(2);
    const painted = paintCell(cells, 2, 2, 2);
    expect(painted[2]?.[2]).toBe(2);
    expect(paintCell(painted, 2, 2, 2)).toBe(painted);
    expect(paintCell(cells, 2, 2, 1)[2]?.[2]).toBe(1);
    expect(cycleCell(painted, 2, 2, 'clear')[2]?.[2]).toBe(0);
    expect(toggleFill(emptyCells(size), -1, 0)).toEqual(emptyCells(size));
    expect(toggleFill(emptyCells(size), 0, 9)).toEqual(emptyCells(size));
  });

  it('linePath dan applyPaint: baris, kolom, mundur, dan tidak sejajar', () => {
    expect(linePath({ r: 1, c: 1 }, { r: 1, c: 1 })).toEqual([{ r: 1, c: 1 }]);
    expect(linePath({ r: 1, c: 1 }, { r: 1, c: 4 })).toEqual([{ r: 1, c: 1 }, { r: 1, c: 2 }, { r: 1, c: 3 }, { r: 1, c: 4 }]);
    expect(linePath({ r: 3, c: 2 }, { r: 3, c: 0 })).toEqual([{ r: 3, c: 2 }, { r: 3, c: 1 }, { r: 3, c: 0 }]);
    expect(linePath({ r: 0, c: 2 }, { r: 2, c: 2 })).toEqual([{ r: 0, c: 2 }, { r: 1, c: 2 }, { r: 2, c: 2 }]);
    expect(linePath({ r: 0, c: 0 }, { r: 2, c: 2 })).toEqual([{ r: 2, c: 2 }]);
    const base = emptyCells(5);
    const row = applyPaint(base, { r: 1, c: 1 }, { r: 1, c: 3 }, 1);
    expect(row[1]?.join('')).toBe('01110');
    expect(row[0]?.join('')).toBe('00000');
    const col = applyLine(base, { r: 0, c: 4 }, { r: 3, c: 4 }, 2);
    expect(col.map((r) => r[4]).join('')).toBe('22220');
    expect(applyPaint(base, { r: 1, c: 1 }, { r: 1, c: 1 }, 0)).toBe(base);
  });

  it('brushStart: klik sel bernilai sama menghapus; klik kanan selalu menandai', () => {
    expect(brushStart(0, 'fill', false)).toBe(1);
    expect(brushStart(1, 'fill', false)).toBe(0);
    expect(brushStart(2, 'fill', false)).toBe(1);
    expect(brushStart(0, 'mark', false)).toBe(2);
    expect(brushStart(2, 'mark', false)).toBe(0);
    expect(brushStart(1, 'mark', false)).toBe(2);
    expect(brushStart(0, 'fill', true)).toBe(2);
    expect(brushStart(2, 'fill', true)).toBe(0);
    expect(brushStart(1, 'fill', true)).toBe(2);
  });

  it('commitCells: menandai selesai sekali saja, solvedIds lama dipertahankan', () => {
    const puzzle = puzzleById('hati') ?? FIRST_PUZZLE;
    const solution = solutionOf(puzzle);
    const start = freshGame(puzzle, ['kucing']);
    expect(start.solvedIds).toEqual(['kucing']);
    expect(start.cells).toEqual(emptyCells(10));
    const partial = commitCells(start, toggleFill(start.cells, 0, 0));
    expect(partial.solvedIds).toEqual(['kucing']);
    const done = commitCells(partial, solution);
    expect(done.solvedIds).toEqual(['kucing', 'hati']);
    const again = commitCells(done, solution);
    expect(again.solvedIds).toEqual(['kucing', 'hati']);
    const unknownId = freshGame(puzzle, ['tidak-ada', 'hati', 'hati']);
    expect(unknownId.solvedIds).toEqual(['hati']);
    const sized15 = freshGame(puzzleById('bulan') ?? FIRST_PUZZLE);
    expect(sized15.size).toBe(15);
    expect(sized15.cells).toHaveLength(15);
  });

  it('nextPuzzle dan firstUnsolvedId: lewati yang selesai, bungkus di ujung', () => {
    const list10 = puzzlesBySize(10);
    const ids = list10.map((p) => p.id);
    expect(firstUnsolvedId(10, [])).toBe(ids[0]);
    expect(firstUnsolvedId(10, [ids[0] ?? ''])).toBe(ids[1]);
    expect(firstUnsolvedId(15, [])).toBe(puzzlesBySize(15)[0]?.id);
    const all10 = ids.slice();
    expect(firstUnsolvedId(10, all10)).toBe(ids[0]);
    expect(nextPuzzle(ids[0] ?? '', []).id).toBe(ids[1]);
    expect(nextPuzzle(ids[0] ?? '', [ids[1] ?? '']).id).toBe(ids[2]);
    // Kucing sudah selesai: pilih pola belum selesai pertama dari awal, yaitu Hati.
    expect(nextPuzzle(ids[1] ?? '', [ids[1] ?? '']).id).toBe(ids[0]);
    expect(nextPuzzle(ids[1] ?? '', [ids[0] ?? '', ids[1] ?? '']).id).toBe(ids[2]);
    expect(nextPuzzle(ids[ids.length - 1] ?? '', all10).id).toBe(ids[0]);
    const all: BoardSize = 10;
    expect(nextPuzzle(ids[ids.length - 1] ?? '', [ids[0] ?? '']).id).toBe(ids[1]);
    expect(nextPuzzle('bulan', []).size).toBe(all + 5);
    // Id tidak dikenal dibandingkan apa adanya, jadi Hati yang belum selesai langsung terpilih.
    expect(nextPuzzle('tidak-ada', []).id).toBe(ids[0]);
  });

  it('formatTime: menit dan detik dua digit, nilai aneh jadi 00:00', () => {
    expect(formatTime(0)).toBe('00:00');
    expect(formatTime(999)).toBe('00:00');
    expect(formatTime(1000)).toBe('00:01');
    expect(formatTime(59_999)).toBe('00:59');
    expect(formatTime(60_000)).toBe('01:00');
    expect(formatTime(3_725_000)).toBe('62:05');
    expect(formatTime(-500)).toBe('00:00');
    expect(formatTime(Number.NaN)).toBe('00:00');
    expect(formatTime(Number.POSITIVE_INFINITY)).toBe('00:00');
  });

  it('parseSave menolak bentuk rusak dan menyelaraskan solvedIds dengan papan', () => {
    const puzzle = puzzleById('hati') ?? FIRST_PUZZLE;
    const state = commitCells(freshGame(puzzle), toggleFill(emptyCells(10), 0, 0));
    const parsed = parseSave(JSON.parse(JSON.stringify(state)));
    expect(parsed).toEqual(state);
    expect(parseSave(null)).toBeNull();
    expect(parseSave({})).toBeNull();
    expect(parseSave({ ...state, size: 12 })).toBeNull();
    expect(parseSave({ ...state, puzzleId: 'tidak-ada' })).toBeNull();
    expect(parseSave({ ...state, puzzleId: 'bulan' })).toBeNull();
    const state15 = freshGame(puzzleById('bulan') ?? FIRST_PUZZLE);
    const parsed15 = parseSave(JSON.parse(JSON.stringify(state15)));
    expect(parsed15).toEqual(state15);
    expect(parsed15?.cells).toHaveLength(15);
    expect(parsed15?.cells[0]).toHaveLength(15);
    expect(parseSave({ ...state, cells: [] })).toBeNull();
    expect(parseSave({ ...state, cells: state.cells.slice(0, 9) })).toBeNull();
    expect(parseSave({ ...state, cells: state.cells.map((row, r) => (r === 0 ? row.map((v, c) => (c === 0 ? 3 : v)) : row)) })).toBeNull();
    expect(parseSave({ ...state, cells: state.cells.map((row) => row.map(() => 'x')) })).toBeNull();
    expect(parseSave({ ...state, elapsedMs: -50 })?.elapsedMs).toBe(0);
    expect(parseSave({ ...state, elapsedMs: 'lama' })?.elapsedMs).toBe(0);
    expect(parseSave({ ...state, solvedIds: ['kucing', 7, 'kucing', 'tidak-ada', 'hati'] })?.solvedIds).toEqual(['kucing']);
    const solvedState = { ...state, cells: solutionOf(puzzle), solvedIds: [] };
    expect(parseSave(solvedState)?.solvedIds).toEqual(['hati']);
  });

  it('simpan dan muat: pulih dari localStorage, rusak atau versi salah kembali ke Hati segar', () => {
    memoryStorage();
    const start = loadGame();
    expect(start).toEqual(freshGame(FIRST_PUZZLE));
    const moved = commitCells(start, applyPaint(start.cells, { r: 1, c: 1 }, { r: 1, c: 4 }, 1));
    const timed = { ...moved, elapsedMs: 12_345 };
    saveGame(timed);
    const raw = localStorage.getItem(`fragmen.${SAVE_KEY}`);
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw ?? '{}').v).toBe(SAVE_VERSION);
    const loaded = loadGame();
    expect(loaded.cells).toEqual(timed.cells);
    expect(loaded.elapsedMs).toBe(12_345);
    expect(loaded.puzzleId).toBe('hati');
    localStorage.setItem(`fragmen.${SAVE_KEY}`, 'rusak');
    expect(loadGame()).toEqual(freshGame(FIRST_PUZZLE));
    localStorage.setItem(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: 99, checksum: 'x', data: timed }));
    expect(loadGame()).toEqual(freshGame(FIRST_PUZZLE));
    localStorage.setItem(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: SAVE_VERSION, checksum: 'salah', data: timed }));
    expect(loadGame()).toEqual(freshGame(FIRST_PUZZLE));
    const undefinedPuzzle: Puzzle | undefined = puzzleById('perahu');
    expect(undefinedPuzzle?.size).toBe(15);
  });
});
