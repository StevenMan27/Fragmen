// Generator sudoku deterministik: isi papan penuh secara acak, lalu kurangi petunjuk sambil menguji solusi tunggal.
import { randomInt, seededRandom, shuffle } from '../../engine/random';
import type { Rng } from '../../engine/random';

const DIGITS: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const CONFETTI_COLORS: readonly string[] = ['var(--accent)', 'var(--ok)', 'var(--info)', 'var(--warn)', 'var(--ink-2)', 'var(--cat)'];

function emptyGrid(): Grid {
  return Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => 0));
}

// 20 sel kawan: baris, kolom, dan kotak 3x3 yang sama.
export function peersOf(r: number, c: number): number[] {
  const out: number[] = [];
  const br = r - (r % BOX);
  const bc = c - (c % BOX);
  for (let i = 0; i < SIZE; i += 1) {
    if (i !== r) out.push(i * SIZE + c);
    if (i !== c) out.push(r * SIZE + i);
  }
  for (let rr = br; rr < br + BOX; rr += 1) {
    for (let cc = bc; cc < bc + BOX; cc += 1) {
      if (rr !== r && cc !== c) out.push(rr * SIZE + cc);
    }
  }
  return out;
}

function optionsFor(grid: Grid, row: number, col: number): number[] {
  const used = new Set<number>();
  const line = grid[row];
  if (!line) return [];
  for (let i = 0; i < SIZE; i += 1) {
    const a = line[i] ?? 0;
    const b = grid[i]?.[col] ?? 0;
    if (a !== 0) used.add(a);
    if (b !== 0) used.add(b);
  }
  const br = row - (row % BOX);
  const bc = col - (col % BOX);
  for (let r = br; r < br + BOX; r += 1) {
    for (let c = bc; c < bc + BOX; c += 1) {
      const digit = grid[r]?.[c] ?? 0;
      if (digit !== 0) used.add(digit);
    }
  }
  return DIGITS.filter((digit) => !used.has(digit));
}

function fillGrid(grid: Grid, rng: Rng, pos: number): boolean {
  if (pos >= CELLS) return true;
  const row = Math.floor(pos / SIZE);
  const col = pos % SIZE;
  const line = grid[row];
  if (!line) return false;
  if ((line[col] ?? 0) !== 0) return fillGrid(grid, rng, pos + 1);
  for (const digit of shuffle(rng, DIGITS)) {
    if (!optionsFor(grid, row, col).includes(digit)) continue;
    line[col] = digit;
    if (fillGrid(grid, rng, pos + 1)) return true;
    line[col] = 0;
  }
  return false;
}

// Hitung solusi sampai batas; sel dengan kandidat paling sedikit dipilih agar pencarian tetap cepat.
function countSolutions(grid: Grid, limit: number): number {
  if (limit <= 0) return 0;
  let bestRow = -1;
  let bestCol = -1;
  let bestOptions: number[] = [];
  for (let index = 0; index < CELLS; index += 1) {
    const row = Math.floor(index / SIZE);
    const col = index % SIZE;
    if ((grid[row]?.[col] ?? 0) !== 0) continue;
    const options = optionsFor(grid, row, col);
    if (options.length === 0) return 0;
    if (bestRow < 0 || options.length < bestOptions.length) {
      bestRow = row;
      bestCol = col;
      bestOptions = options;
      if (options.length === 1) break;
    }
  }
  if (bestRow < 0) return 1;
  const line = grid[bestRow];
  if (!line) return 0;
  let total = 0;
  for (const digit of bestOptions) {
    line[bestCol] = digit;
    total += countSolutions(grid, limit - total);
    line[bestCol] = 0;
    if (total >= limit) break;
  }
  return total;
}

// Hapus satu sel hanya jika papan tetap punya tepat satu solusi.
function removeIfUnique(grid: Grid, r: number, c: number): boolean {
  const line = grid[r];
  if (!line) return false;
  const saved = line[c] ?? 0;
  if (saved === 0) return false;
  line[c] = 0;
  if (countSolutions(grid, 2) === 1) return true;
  line[c] = saved;
  return false;
}

export function makePuzzle(difficulty: Difficulty, seed: number): Puzzle {
  const rng = seededRandom(seed);
  const solution = emptyGrid();
  fillGrid(solution, rng, 0);
  const puzzle = solution.map((line) => line.slice());
  const target = DIFFICULTY_CLUES[difficulty];
  let clues = CELLS;

  // Putaran pertama: hapus pasangan simetris (sel a dan 80 - a) selama solusi tetap tunggal.
  const half = Math.ceil(CELLS / 2);
  for (const a of shuffle(rng, Array.from({ length: half }, (_, i) => i))) {
    if (clues <= target) break;
    const b = CELLS - 1 - a;
    const rowA = Math.floor(a / SIZE);
    const colA = a % SIZE;
    const rowB = Math.floor(b / SIZE);
    const colB = b % SIZE;
    const lineA = puzzle[rowA];
    const lineB = puzzle[rowB];
    if (!lineA || !lineB) continue;
    const savedA = lineA[colA] ?? 0;
    const savedB = lineB[colB] ?? 0;
    if (savedA === 0 || savedB === 0) continue;
    if (a === b) {
      if (removeIfUnique(puzzle, rowA, colA)) clues -= 1;
      continue;
    }
    lineA[colA] = 0;
    lineB[colB] = 0;
    if (countSolutions(puzzle, 2) === 1) {
      clues -= 2;
    } else {
      lineA[colA] = savedA;
      lineB[colB] = savedB;
    }
  }

  // Putaran kedua: sisa sel yang gagal berpasangan dicoba satu per satu sampai target tercapai.
  if (clues > target) {
    for (const index of shuffle(rng, Array.from({ length: CELLS }, (_, i) => i))) {
      if (clues <= target) break;
      if (removeIfUnique(puzzle, Math.floor(index / SIZE), index % SIZE)) clues -= 1;
    }
  }

  const given: Flags = puzzle.map((line) => line.map((value) => value !== 0));
  return { seed, puzzle, solution, given };
}

export function buildConfetti(seed: number, count = 60): ConfettiPiece[] {
  const rng = seededRandom(seed + 977);
  return Array.from({ length: count }, (_, index) => ({
    id: index,
    left: randomInt(rng, 2, 98),
    drift: randomInt(rng, -90, 90),
    delay: randomInt(rng, 0, 500),
    duration: randomInt(rng, 1500, 2500),
    spin: randomInt(rng, -540, 540),
    size: randomInt(rng, 6, 11),
    color: CONFETTI_COLORS[index % CONFETTI_COLORS.length] ?? 'var(--accent)',
  }));
}

/* ---------- Model data Sembilan ---------- */

export const SIZE = 9;
export const CELLS = 81;
export const BOX = 3;
export const MAX_MISTAKES = 3;
export const MAX_HINTS = 3;
export const MAX_HISTORY = 50;

export type Difficulty = 'easy' | 'medium' | 'hard';
export type Status = 'playing' | 'won' | 'lost';

export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard'];

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: 'Mudah',
  medium: 'Sedang',
  hard: 'Sulit',
};

export const DIFFICULTY_NOTE: Record<Difficulty, string> = {
  easy: 'Banyak angka awal, cocok untuk pemanasan.',
  medium: 'Angka awal sedang, mulai butuh catatan pensil.',
  hard: 'Sedikit angka awal, uji kesabaran dan logika.',
};

export const DIFFICULTY_CLUES: Record<Difficulty, number> = { easy: 42, medium: 33, hard: 27 };
export const MAX_ELAPSED_SECONDS = 86_400;

export type Cell = readonly [number, number];
export type Grid = number[][];
export type Flags = boolean[][];
export type Notes = number[][][];

export interface HistoryEntry {
  r: number;
  c: number;
  value: number;
  notes: number[];
}

export interface Stats {
  played: number;
  won: number;
  best: Record<Difficulty, number>;
}

export interface Puzzle {
  seed: number;
  puzzle: Grid;
  solution: Grid;
  given: Flags;
}

export interface GameState {
  seed: number;
  nonce: number;
  difficulty: Difficulty;
  puzzle: Grid;
  solution: Grid;
  given: Flags;
  values: Grid;
  notes: Notes;
  selected: Cell;
  noteMode: boolean;
  mistakes: number;
  lastMove: Cell | null;
  shakeKey: number;
  status: Status;
  elapsed: number;
  hintsLeft: number;
  history: HistoryEntry[];
  stats: Stats;
}

export interface ConfettiPiece {
  id: number;
  left: number;
  drift: number;
  delay: number;
  duration: number;
  spin: number;
  size: number;
  color: string;
}
