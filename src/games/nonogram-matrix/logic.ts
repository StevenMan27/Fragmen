// Logika murni Pola: bank nonogram, petunjuk baris dan kolom, status garis, dan simpan-muat tervalidasi.
import { clampInt, isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';

export type BoardSize = 10 | 15;
export type LineStatus = 'ok' | 'over' | 'partial';
export type PointerMode = 'fill' | 'mark';
export type CellMode = 'fill' | 'mark' | 'clear';
export type PaintValue = 0 | 1 | 2;

export interface Puzzle { id: string; name: string; size: BoardSize; rows: string[] }
export interface CellPos { r: number; c: number }
export interface GameState { size: BoardSize; puzzleId: string; cells: number[][]; elapsedMs: number; solvedIds: string[] }

export const SAVE_KEY = 'game.nonogram-matrix.v1';
export const SAVE_VERSION = 1;
export const SIZES: readonly BoardSize[] = [10, 15];

// Setiap pola ditulis sebagai baris `#` (isi) dan `.` (kosong), tepat size x size.
const PUZZLES_10: readonly Puzzle[] = [
  { id: 'hati', name: 'Hati', size: 10, rows: ['..........', '..##..##..', '.########.', '.########.', '.########.', '..######..', '...####...', '....##....', '..........', '..........'] },
  { id: 'kucing', name: 'Kucing', size: 10, rows: ['.#......#.', '.##....##.', '.#.####.#.', '.########.', '.##.##.##.', '.#.#..#.#.', '.#.####.#.', '..######..', '..........', '..........'] },
  { id: 'rumah', name: 'Rumah', size: 10, rows: ['....##....', '...####...', '..######..', '.########.', '.########.', '.#......#.', '.#..##..#.', '.#..##..#.', '.#......#.', '.########.'] },
  { id: 'roket', name: 'Roket', size: 10, rows: ['....##....', '...####...', '...####...', '..######..', '..#.##.#..', '..######..', '..#.##.#..', '...####...', '..#.##.#..', '.##....##.'] },
  { id: 'bintang', name: 'Bintang', size: 10, rows: ['....##....', '....##....', '##########', '.########.', '..######..', '.########.', '.###..###.', '.##....##.', '.#......#.', '..........'] },
  { id: 'jamur', name: 'Jamur', size: 10, rows: ['..........', '..######..', '.########.', '##########', '##########', '..######..', '....##....', '....##....', '...####...', '..........'] },
  { id: 'ikan', name: 'Ikan', size: 10, rows: ['..........', '...####...', '..#####.#.', '.######.##', '.######.##', '..#####.#.', '...####...', '..........', '..........', '..........'] },
  { id: 'cemara', name: 'Cemara', size: 10, rows: ['....##....', '...####...', '..######..', '...####...', '..######..', '.########.', '...####...', '....##....', '....##....', '...####...'] },
];
const PUZZLES_15: readonly Puzzle[] = [
  { id: 'bulan', name: 'Bulan Sabit', size: 15, rows: ['...............', '.....######....', '...####........', '..####.........', '.####..........', '.####..........', '####...........', '####...........', '####...........', '.####..........', '.####..........', '..####.........', '...####........', '.....######....', '...............'] },
  { id: 'perahu', name: 'Perahu Layar', size: 15, rows: ['...............', '.......#.......', '......##.......', '.....###.......', '....####.......', '...#####.......', '..######.......', '.#######.......', '...............', '...............', '..###########..', '...#########...', '....#######....', '.....#####.....', '...............'] },
  { id: 'payung', name: 'Payung', size: 15, rows: ['...............', '......###......', '....#######....', '..###########..', '.#############.', '###############', '.......#.......', '.......#.......', '.......#.......', '.......#.......', '.......#.......', '.......#.......', '.......#.......', '......##.......', '...............'] },
  { id: 'kunci', name: 'Kunci', size: 15, rows: ['...............', '...####........', '..#....#.......', '..#....#.......', '...####........', '.....#.........', '.....#.........', '.....#.........', '.....#.........', '.....#.........', '.....##........', '.....#.#.......', '.....#..#......', '.....##........', '...............'] },
  { id: 'hantu', name: 'Hantu', size: 15, rows: ['...............', '.....#####.....', '...#########...', '..###########..', '..###########..', '..##.#####.##..', '..##.#####.##..', '..##.#####.##..', '..###########..', '..###########..', '..###########..', '..###########..', '..###.###.###..', '..##..##..##...', '...............'] },
  { id: 'jangkar', name: 'Jangkar', size: 15, rows: ['...............', '......###......', '.......#.......', '.......#.......', '...#######.....', '.......#.......', '.......#.......', '.......#.......', '.......#.......', '.#.....#.....#.', '.#.....#.....#.', '..#....#....#..', '..##...#...##..', '...#########...', '...............'] },
  { id: 'bunga', name: 'Bunga', size: 15, rows: ['...............', '......###......', '.....#####.....', '....#######....', '....#######....', '.....#####.....', '......###......', '.......#.......', '...#...#...#...', '..###..#..###..', '...#...#...#...', '.......#.......', '.......#.......', '......###......', '...............'] },
  { id: 'pinguin', name: 'Pinguin', size: 15, rows: ['...............', '.....#####.....', '....#######....', '...#########...', '...##.###.##...', '...##.###.##...', '...#########...', '....#######....', '...#########...', '..###########..', '..##.#####.##..', '..##.#####.##..', '..###########..', '...#.#...#.#...', '...............'] },
];

export const PUZZLES: readonly Puzzle[] = [...PUZZLES_10, ...PUZZLES_15];
const FALLBACK_PUZZLE: Puzzle = { id: 'hati', name: 'Hati', size: 10, rows: [] };
export const FIRST_PUZZLE: Puzzle = PUZZLES_10[0] ?? FALLBACK_PUZZLE;

export function isValidSize(value: unknown): value is BoardSize {
  return value === 10 || value === 15;
}
export function puzzleById(id: string): Puzzle | undefined {
  return PUZZLES.find((puzzle) => puzzle.id === id);
}
export function puzzlesBySize(size: BoardSize): Puzzle[] {
  const list = PUZZLES.filter((puzzle) => puzzle.size === size);
  return list.length > 0 ? list : [FIRST_PUZZLE];
}

const solutionCache = new Map<string, number[][]>();
// Solusi 0/1 dari baris `#` dan `.`, dihitung sekali lalu dipakai ulang.
export function solutionOf(puzzle: Puzzle): number[][] {
  const cached = solutionCache.get(puzzle.id);
  if (cached) return cached;
  const solution = puzzle.rows.map((row) => Array.from(row, (ch) => (ch === '#' ? 1 : 0)));
  solutionCache.set(puzzle.id, solution);
  return solution;
}

/* ---------- Petunjuk dan status garis ---------- */

// Panjang deret sel terisi pada satu garis; garis kosong menghasilkan [0].
export function cluesFor(line: number[]): number[] {
  const runs: number[] = [];
  let count = 0;
  for (const value of line) {
    if (value !== 0) count += 1;
    else if (count > 0) {
      runs.push(count);
      count = 0;
    }
  }
  if (count > 0) runs.push(count);
  return runs.length > 0 ? runs : [0];
}
export function rowClues(solution: number[][]): number[][] {
  return solution.map((row) => cluesFor(row));
}
export function colClues(solution: number[][]): number[][] {
  const out: number[][] = [];
  for (let c = 0; c < solution.length; c += 1) out.push(cluesFor(solution.map((row) => row[c] ?? 0)));
  return out;
}

// ok: deret isi persis sama dengan petunjuk. over: deret sudah mustahil cocok. partial: masih mungkin.
export function lineStatus(clue: number[], line: number[]): LineStatus {
  const target = clue.filter((value) => value > 0);
  const runs: { len: number; atEnd: boolean }[] = [];
  let count = 0;
  for (const value of line) {
    if (value === 1) count += 1;
    else if (count > 0) {
      runs.push({ len: count, atEnd: false });
      count = 0;
    }
  }
  if (count > 0) runs.push({ len: count, atEnd: true });
  if (runs.length === target.length && runs.every((run, index) => run.len === target[index])) return 'ok';
  if (runs.length > target.length) return 'over';
  for (let i = 0; i < runs.length; i += 1) {
    const run = runs[i];
    if (!run) continue;
    const want = target[i] ?? 0;
    if (run.len > want || (run.len < want && !run.atEnd)) return 'over';
  }
  return 'partial';
}

/* ---------- Papan ---------- */

export function emptyCells(size: number): number[][] {
  return Array.from({ length: size }, () => new Array<number>(size).fill(0));
}
// X dan sel kosong sama-sama dihitung belum terisi; semua sel solusi wajib terisi dan tidak ada isi yang meleset.
export function isSolved(cells: number[][], solution: number[][]): boolean {
  if (cells.length !== solution.length) return false;
  for (let r = 0; r < solution.length; r += 1) {
    const row = cells[r];
    const want = solution[r];
    if (!row || !want || row.length !== want.length) return false;
    for (let c = 0; c < want.length; c += 1) {
      if ((row[c] === 1) !== (want[c] === 1)) return false;
    }
  }
  return true;
}
function withCell(cells: number[][], r: number, c: number, value: number): number[][] {
  const row = cells[r];
  if (!row || c < 0 || c >= row.length || row[c] === value) return cells;
  const next = cells.slice();
  const nextRow = row.slice();
  nextRow[c] = value;
  next[r] = nextRow;
  return next;
}
export function cycleCell(cells: number[][], r: number, c: number, mode: CellMode): number[][] {
  if (mode === 'fill') return toggleFill(cells, r, c);
  if (mode === 'mark') return toggleMark(cells, r, c);
  return withCell(cells, r, c, 0);
}
// Kosong ke isi ke kosong; X menjadi isi.
export function toggleFill(cells: number[][], r: number, c: number): number[][] {
  return withCell(cells, r, c, (cells[r]?.[c] ?? 0) === 1 ? 0 : 1);
}
// Kosong ke X ke kosong; isi menjadi X.
export function toggleMark(cells: number[][], r: number, c: number): number[][] {
  return withCell(cells, r, c, (cells[r]?.[c] ?? 0) === 2 ? 0 : 2);
}
// Menulis nilai kuas langsung tanpa membalik sel, dipakai saat menyeret.
export function paintCell(cells: number[][], r: number, c: number, value: 1 | 2): number[][] {
  return withCell(cells, r, c, value);
}
// Sel-sel dari `from` sampai `to` pada satu baris atau kolom, keduanya ikut; bila tidak sejajar hanya `to`.
export function linePath(from: CellPos, to: CellPos): CellPos[] {
  const out: CellPos[] = [];
  if (from.r === to.r && from.c === to.c) return [{ r: to.r, c: to.c }];
  if (from.r === to.r) {
    const step = to.c > from.c ? 1 : -1;
    for (let c = from.c; step > 0 ? c <= to.c : c >= to.c; c += step) out.push({ r: from.r, c });
    return out;
  }
  if (from.c === to.c) {
    const step = to.r > from.r ? 1 : -1;
    for (let r = from.r; step > 0 ? r <= to.r : r >= to.r; r += step) out.push({ r, c: from.c });
    return out;
  }
  return [{ r: to.r, c: to.c }];
}
// Menulis nilai kuas langsung tanpa membalik sel (0 kosong, 1 isi, 2 tanda X).
export function applyPaint(cells: number[][], from: CellPos, to: CellPos, value: PaintValue): number[][] {
  let next = cells;
  for (const pos of linePath(from, to)) next = withCell(next, pos.r, pos.c, value);
  return next;
}
export function applyLine(cells: number[][], from: CellPos, to: CellPos, value: 1 | 2): number[][] {
  return applyPaint(cells, from, to, value);
}
// Nilai awal kuas untuk satu tekanan: menekan sel yang sudah bernilai sama akan menghapusnya.
export function brushStart(cell: number, mode: PointerMode, secondary: boolean): PaintValue {
  if (secondary || mode === 'mark') return cell === 2 ? 0 : 2;
  return cell === 1 ? 0 : 1;
}
// State baru setelah sel berubah; status selesai selalu dihitung ulang dari papan.
export function commitCells(state: GameState, cells: number[][]): GameState {
  const puzzle = puzzleById(state.puzzleId);
  const solved = puzzle ? isSolved(cells, solutionOf(puzzle)) : false;
  const solvedIds = solved && !state.solvedIds.includes(state.puzzleId) ? [...state.solvedIds, state.puzzleId] : state.solvedIds;
  return { ...state, cells, solvedIds };
}
export function firstUnsolvedId(size: BoardSize, solvedIds: readonly string[]): string {
  const list = puzzlesBySize(size);
  const pick = list.find((puzzle) => !solvedIds.includes(puzzle.id)) ?? list[0] ?? FIRST_PUZZLE;
  return pick.id;
}
// Pola belum selesai berikutnya pada ukuran yang sama; bila semua sudah selesai, maju satu pola.
export function nextPuzzle(currentId: string, solvedIds: readonly string[]): Puzzle {
  const current = puzzleById(currentId) ?? FIRST_PUZZLE;
  const list = puzzlesBySize(current.size);
  const unsolved = list.find((puzzle) => puzzle.id !== currentId && !solvedIds.includes(puzzle.id));
  if (unsolved) return unsolved;
  const index = list.findIndex((puzzle) => puzzle.id === currentId);
  return list[(index + 1) % list.length] ?? current;
}
export function formatTime(ms: number): string {
  const total = Math.floor((Number.isFinite(ms) ? Math.max(0, ms) : 0) / 1000);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}
export function freshGame(puzzle: Puzzle, solvedIds: readonly string[] = []): GameState {
  return {
    size: puzzle.size,
    puzzleId: puzzle.id,
    cells: emptyCells(puzzle.size),
    elapsedMs: 0,
    solvedIds: [...new Set(solvedIds.filter((id) => puzzleById(id) !== undefined))],
  };
}

/* ---------- Validasi simpan ---------- */

function toCells(value: unknown, size: number): number[][] | null {
  if (!Array.isArray(value) || value.length !== size) return null;
  const out: number[][] = [];
  for (const row of value) {
    if (!Array.isArray(row) || row.length !== size) return null;
    const items: readonly unknown[] = row;
    const cells: number[] = [];
    for (const item of items) {
      if (item !== 0 && item !== 1 && item !== 2) return null;
      cells.push(item);
    }
    out.push(cells);
  }
  return out;
}
export function parseSave(value: unknown): GameState | null {
  if (!isRecord(value) || !isValidSize(value.size) || typeof value.puzzleId !== 'string') return null;
  const size = value.size;
  const puzzle = puzzleById(value.puzzleId);
  if (!puzzle || puzzle.size !== size) return null;
  const cells = toCells(value.cells, size);
  if (!cells) return null;
  const elapsedMs = clampInt(value.elapsedMs, 0, 86_400_000, 0);
  const rawSolved: readonly unknown[] = Array.isArray(value.solvedIds) ? value.solvedIds : [];
  const solvedIds: string[] = [];
  for (const id of rawSolved) {
    if (typeof id === 'string' && id !== puzzle.id && puzzleById(id) && !solvedIds.includes(id)) solvedIds.push(id);
  }
  if (isSolved(cells, solutionOf(puzzle))) solvedIds.push(puzzle.id);
  return { size, puzzleId: puzzle.id, cells, elapsedMs, solvedIds };
}
function isSavedState(value: unknown): value is GameState {
  return parseSave(value) !== null;
}
export function loadGame(): GameState {
  const data = unpackSave<GameState>(readStorageRaw(SAVE_KEY), SAVE_VERSION, isSavedState);
  const safe = data ? parseSave(data) : null;
  return safe ?? freshGame(FIRST_PUZZLE);
}
export function saveGame(state: GameState): void {
  writeStorageRaw(SAVE_KEY, packSave(state, SAVE_VERSION));
}
