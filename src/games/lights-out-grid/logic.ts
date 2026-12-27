// Logika murni Padam: papan 5 x 5, sistem linier GF(2), bank 30 teka-teki, dan simpan-muat tervalidasi.
import { clampInt, isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';

export const SIZE = 5;
export const CELL_COUNT = SIZE * SIZE;
export const MIN_PRESSES = 3;
export const PUZZLE_COUNT = 30;
export const SAVE_KEY = 'game.lights-out-grid.v1';
export const SAVE_VERSION = 1;

export type Grid = boolean[][];
export interface Puzzle { id: string; name: string; rows: readonly string[] }
export interface GameState {
  puzzleId: string;
  grid: Grid; // keadaan papan SEKARANG, bukan pola awal teka-teki
  moves: number; // tekanan yang sudah dilakukan di putaran ini
  cursor: { r: number; c: number };
  solvedIds: string[];
}
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function inBounds(r: number, c: number): boolean {
  return Number.isInteger(r) && Number.isInteger(c) && r >= 0 && r < SIZE && c >= 0 && c < SIZE;
}
const PRESS_OFFSETS: readonly (readonly [number, number])[] = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]];
export function emptyGrid(): Grid {
  return Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => false));
}
export function cloneGrid(grid: Grid): Grid {
  return grid.map((row) => row.slice());
}
// Membalik satu lampu saja, tanpa tetangganya.
export function toggleAt(grid: Grid, r: number, c: number): Grid {
  if (!inBounds(r, c)) return grid;
  const next = cloneGrid(grid);
  const row = next[r];
  if (row) row[c] = !row[c];
  return next;
}
// Tekanan membalik lampu itu sendiri dan keempat tetangga ortogonalnya yang ada di dalam papan.
export function applyPress(grid: Grid, r: number, c: number): Grid {
  if (!inBounds(r, c)) return grid;
  const next = cloneGrid(grid);
  for (const [dr, dc] of PRESS_OFFSETS) {
    const rr = r + dr;
    const cc = c + dc;
    const row = inBounds(rr, cc) ? next[rr] : undefined;
    if (row) row[cc] = !row[cc];
  }
  return next;
}
export function applyPresses(grid: Grid, list: readonly number[]): Grid {
  let work = cloneGrid(grid);
  for (const index of list) work = applyPress(work, Math.floor(index / SIZE), index % SIZE);
  return work;
}
export function countLit(grid: Grid): number {
  return grid.reduce((total, row) => total + row.filter((cell) => cell).length, 0);
}
export function isSolved(grid: Grid): boolean {
  return grid.every((row) => row.every((cell) => !cell));
}
// Kejar: baris pertama ditekan sesuai pola 5 bit, lalu turun baris demi baris. Lampu menyala di baris atas
// dipaksa padam dengan menekan tepat di bawahnya. Pola yang menyisakan baris terakhir gelap adalah solusi.
function chase(grid: Grid, firstRow: number): number[] | null {
  let work = cloneGrid(grid);
  const list: number[] = [];
  for (let c = 0; c < SIZE; c += 1) {
    if ((firstRow >> c) & 1) {
      work = applyPress(work, 0, c);
      list.push(c);
    }
  }
  for (let r = 1; r < SIZE; r += 1) {
    const above = work[r - 1];
    if (!above) return null;
    for (let c = 0; c < SIZE; c += 1) {
      if (above[c]) {
        work = applyPress(work, r, c);
        list.push(r * SIZE + c);
      }
    }
  }
  const last = work[SIZE - 1];
  return last && last.every((cell) => !cell) ? list : null;
}
// Urutan tekanan tidak mengubah hasil, jadi semua 32 pola baris pertama dicoba dan yang paling sedikit dipilih.
// Papan 5 x 5 tidak berpangkat penuh: sebagian susunan memang tidak punya solusi, lalu hasilnya null.
export function solveFrom(grid: Grid): number[] | null {
  let best: number[] | null = null;
  for (let mask = 0; mask < 1 << SIZE; mask += 1) {
    const list = chase(grid, mask);
    if (list && (!best || list.length < best.length)) best = list;
  }
  return best;
}
export function parseRows(rows: readonly string[]): Grid | null {
  if (rows.length !== SIZE) return null;
  const out: Grid = [];
  for (const text of rows) {
    if (text.length !== SIZE || /[^#.]/.test(text)) return null;
    out.push([...text].map((ch) => ch === '#'));
  }
  return out;
}
export function rowsOf(grid: Grid): string[] {
  return grid.map((row) => row.map((cell) => (cell ? '#' : '.')).join(''));
}
const SAFE_ROWS: readonly string[] = ['.#.#.', '.###.', '.###.', '.###.', '.#.#.'];
// Teka-teki acak dibuat dengan menekan 6 sampai 12 kotak berbeda dari papan gelap, jadi selalu bisa diselesaikan.
export function randomPuzzle(rng: () => number = Math.random, minPresses: number = 4): Grid {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const count = 6 + Math.min(6, Math.floor(rng() * 7));
    const order = Array.from({ length: CELL_COUNT }, (_, index) => index);
    let work = emptyGrid();
    for (let i = 0; i < count; i += 1) {
      const pick = i + Math.min(order.length - 1 - i, Math.floor(rng() * (order.length - i)));
      const chosen = order[pick] ?? i;
      order[pick] = order[i] ?? chosen;
      order[i] = chosen;
      work = applyPress(work, Math.floor(chosen / SIZE), chosen % SIZE);
    }
    const list = solveFrom(work);
    if (!isSolved(work) && list && list.length >= minPresses) return work;
  }
  return parseRows(SAFE_ROWS) ?? emptyGrid();
}
/* ---------- Bank 30 teka-teki ---------- */
// Setiap pola tulisan tangan sudah diperiksa: bisa diselesaikan, unik, dan butuh sedikitnya tiga tekanan.
// Satu baris berisi 25 karakter untuk lima baris papan, '#' menyala dan '.' padam.
const HAND_WRITTEN: readonly (readonly [string, string, string])[] = [
  ['redup', 'Redup', '.#.#..###..###..###..#.#.'],
  ['pijar', 'Pijar', '.#....##....#.#...#...#..'],
  ['lonceng', 'Lonceng', '..#...###.#...#.###...#..'],
  ['sinar', 'Sinar', '..#....#...#.#.#...#.....'],
  ['suar', 'Suar', '..#...#.###...#.###...#..'],
  ['ombak', 'Ombak', '#.....#.....###...#.....#'],
  ['sore', 'Sore', '.###.....#..#...#........'],
  ['kilat', 'Kilat', '...#...#...###...#...#...'],
  ['berkas', 'Berkas', '###..#..#....##.#.....#..'],
  ['awan', 'Awan', '.###.#...#....#...#...##.'],
  ['jingga', 'Jingga', '.#.#.#...#.....#...#.#.#.'],
  ['fajar', 'Fajar', '.#.#...#...###...#...#.#.'],
  ['bulan', 'Bulan', '..##..#..#.#..#.#..#..##.'],
  ['tidur', 'Tidur', '.###..#.#.......#.#..###.'],
  ['cahaya', 'Cahaya', '..#...#.#.#.#.#.#.#...#..'],
  ['petir', 'Petir', '..###..#...###...#..###..'],
  ['bara', 'Bara', '.##..#..#..#.....#.....##'],
  ['kabut', 'Kabut', '.###.#...##...##...#.###.'],
  ['lilin', 'Lilin', '..#....#....#....#...###.'],
  ['nyala', 'Nyala', '.#.#.#.#.#.#.#.#.#.#.#.#.'],
  ['hujan', 'Hujan', '#.#.#..#.........#..#.#.#'],
  ['kembang', 'Kembang', '...#...#...#.#...#.....#.'],
  ['suluh', 'Suluh', '.#....##...#.#..##...#...'],
  ['bintang', 'Bintang', '..#....#..#####..#....#..'],
  ['peri', 'Peri', '.#....##....#......#...#.'],
  ['kerlip', 'Kerlip', '#...#.......#.......#...#'],
  ['rembulan', 'Rembulan', '...#...#.#.#..#..#.#...#.'],
  ['terang', 'Terang', '#...#.#.#...#...###..###.'],
  ['gelap', 'Gelap', '############.############'],
  ['embun', 'Embun', '......#.#...#...#.#......'],
];
function rowsFromFlat(flat: string): string[] {
  return Array.from({ length: SIZE }, (_, row) => flat.slice(row * SIZE, row * SIZE + SIZE));
}
// Bank disaring saat modul dimuat. Bila ada pola yang gugur, kekurangannya diisi teka-teki acak deterministik
// sehingga jumlahnya tetap 30 dan semuanya pasti bisa diselesaikan.
function buildBank(): Puzzle[] {
  const out: Puzzle[] = [];
  const seen = new Set<string>();
  for (const [id, name, flat] of HAND_WRITTEN) {
    const rows = rowsFromFlat(flat);
    const grid = parseRows(rows);
    if (!grid || seen.has(flat)) continue;
    const list = solveFrom(grid);
    if (!list || list.length < MIN_PRESSES || !isSolved(applyPresses(grid, list))) continue;
    seen.add(flat);
    out.push({ id, name, rows });
  }
  const rng = mulberry32(20261227);
  let extra = 1;
  while (out.length < PUZZLE_COUNT && extra <= 400) {
    const grid = randomPuzzle(rng, MIN_PRESSES + 2);
    const key = rowsOf(grid).join('');
    if (!seen.has(key)) {
      seen.add(key);
      out.push({ id: `malam-${extra}`, name: `Malam ${extra}`, rows: rowsOf(grid) });
    }
    extra += 1;
  }
  return out.slice(0, PUZZLE_COUNT);
}
const FALLBACK_PUZZLE: Puzzle = { id: 'redup', name: 'Redup', rows: SAFE_ROWS };
export const PUZZLES: readonly Puzzle[] = buildBank();
export function puzzleById(id: string): Puzzle | undefined {
  return PUZZLES.find((puzzle) => puzzle.id === id);
}
export function puzzleIndex(id: string): number {
  return Math.max(0, PUZZLES.findIndex((puzzle) => puzzle.id === id));
}
export function puzzleGrid(puzzle: Puzzle): Grid {
  return parseRows(puzzle.rows) ?? emptyGrid();
}
/* ---------- State permainan ---------- */
export function freshGame(puzzle: Puzzle, solvedIds: readonly string[] = []): GameState {
  return { puzzleId: puzzle.id, grid: puzzleGrid(puzzle), moves: 0, cursor: { r: 2, c: 2 }, solvedIds: solvedIds.slice() };
}
export function isRoundSolved(state: GameState): boolean {
  return isSolved(state.grid) && state.moves > 0 && state.solvedIds.includes(state.puzzleId);
}
export function startPuzzle(state: GameState, id: string): GameState {
  const puzzle = puzzleById(id);
  return !puzzle || puzzle.id === state.puzzleId ? state : freshGame(puzzle, state.solvedIds);
}
// Teka-teki berikutnya yang belum selesai setelah yang sekarang; bila semua sudah selesai, maju satu nomor.
export function nextPuzzle(state: GameState): GameState {
  const current = puzzleIndex(state.puzzleId);
  const target = PUZZLES.slice(current + 1).concat(PUZZLES.slice(0, current)).find((item) => !state.solvedIds.includes(item.id));
  return freshGame(target ?? PUZZLES[(current + 1) % PUZZLES.length] ?? FALLBACK_PUZZLE, state.solvedIds);
}
export function pressAt(state: GameState, r: number, c: number): GameState {
  if (!inBounds(r, c) || isRoundSolved(state)) return state;
  const grid = applyPress(state.grid, r, c);
  const solved = isSolved(grid) && !state.solvedIds.includes(state.puzzleId);
  const solvedIds = solved ? [...state.solvedIds, state.puzzleId] : state.solvedIds;
  return { ...state, grid, moves: state.moves + 1, cursor: { r, c }, solvedIds };
}
export function moveCursor(state: GameState, dr: number, dc: number): GameState {
  const r = Math.min(SIZE - 1, Math.max(0, state.cursor.r + dr));
  const c = Math.min(SIZE - 1, Math.max(0, state.cursor.c + dc));
  return r === state.cursor.r && c === state.cursor.c ? state : { ...state, cursor: { r, c } };
}
export function setCursor(state: GameState, r: number, c: number): GameState {
  if (!inBounds(r, c) || (r === state.cursor.r && c === state.cursor.c)) return state;
  return { ...state, cursor: { r, c } };
}
export function cellText(r: number, c: number): string {
  return `Baris ${r + 1}, kolom ${c + 1}`;
}
export function cellKey(r: number, c: number): string {
  return `${r}-${c}`;
}
/* ---------- Validasi simpan ---------- */
function toGrid(value: unknown): Grid | null {
  if (!Array.isArray(value) || value.length !== SIZE) return null;
  const out: Grid = [];
  for (const row of value) {
    if (!Array.isArray(row) || row.length !== SIZE || !row.every((cell): cell is boolean => typeof cell === 'boolean')) return null;
    out.push(row.slice());
  }
  return out;
}
export function parseSave(value: unknown): GameState | null {
  if (!isRecord(value) || typeof value.puzzleId !== 'string') return null;
  const puzzle = puzzleById(value.puzzleId);
  const grid = puzzle ? toGrid(value.grid) : null;
  if (!puzzle || !grid) return null;
  const moves = clampInt(value.moves, 0, 1_000_000, -1);
  if (moves < 0 || !isRecord(value.cursor)) return null;
  const r = clampInt(value.cursor.r, 0, SIZE - 1, -1);
  const c = clampInt(value.cursor.c, 0, SIZE - 1, -1);
  if (r < 0 || c < 0) return null;
  const raw = Array.isArray(value.solvedIds) ? value.solvedIds : [];
  const solvedIds: string[] = [];
  for (const id of raw) {
    if (typeof id === 'string' && puzzleById(id) && !solvedIds.includes(id)) solvedIds.push(id);
  }
  if (isSolved(grid) && moves > 0 && !solvedIds.includes(puzzle.id)) solvedIds.push(puzzle.id);
  return { puzzleId: puzzle.id, grid, moves, cursor: { r, c }, solvedIds };
}
function isSavedState(value: unknown): value is GameState {
  return parseSave(value) !== null;
}
export function loadGame(): GameState {
  const data = unpackSave<GameState>(readStorageRaw(SAVE_KEY), SAVE_VERSION, isSavedState);
  const safe = data ? parseSave(data) : null;
  return safe ?? freshGame(PUZZLES[0] ?? FALLBACK_PUZZLE);
}
export function saveGame(state: GameState): void {
  writeStorageRaw(SAVE_KEY, packSave(state, SAVE_VERSION));
}
