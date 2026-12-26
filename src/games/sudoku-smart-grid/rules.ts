// Aturan main Sembilan: isian, salah, catatan pensil, petunjuk, undo, dan statistik. Semua murni.
import { clampInt } from '../../engine/save';
import { peersOf } from './generator';
import { CELLS, DIFFICULTIES, MAX_HINTS, MAX_HISTORY, MAX_MISTAKES, SIZE } from './generator';
import type { Cell, Difficulty, Flags, GameState, Grid, HistoryEntry, Notes, Puzzle, Status, Stats } from './generator';
// Daftar kawan (baris, kolom, kotak) untuk tiap indeks sel, dihitung sekali.
const PEERS: readonly (readonly number[])[] = Array.from({ length: CELLS }, (_, index) =>
  peersOf(Math.floor(index / SIZE), index % SIZE),
);

function cellIndex(r: number, c: number): number {
  return r * SIZE + c;
}

function cloneNotes(notes: Notes): Notes {
  return notes.map((line) => line.map((cell) => cell.slice()));
}

export function countFilled(values: Grid): number {
  let total = 0;
  for (const line of values) {
    for (const value of line) if (value !== 0) total += 1;
  }
  return total;
}

export function isComplete(state: GameState): boolean {
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      if ((state.values[r]?.[c] ?? 0) !== (state.solution[r]?.[c] ?? 0)) return false;
    }
  }
  return true;
}

// Sel yang perlu ditandai: isian pemain yang berbeda dari solusi.
export function conflictsOf(state: GameState): Flags {
  return state.values.map((line, r) =>
    line.map((value, c) => state.given[r]?.[c] !== true && value !== 0 && value !== (state.solution[r]?.[c] ?? 0)),
  );
}

// Sisa angka yang belum terpasang benar, untuk penanda tombol angka.
export function remainingCounts(state: GameState): number[] {
  const used: number[] = Array.from({ length: 10 }, () => 0);
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const value = state.values[r]?.[c] ?? 0;
      if (value >= 1 && value <= 9 && value === (state.solution[r]?.[c] ?? 0)) used[value] = (used[value] ?? 0) + 1;
    }
  }
  return Array.from({ length: 9 }, (_, index) => SIZE - (used[index + 1] ?? 0));
}

export function nextStats(stats: Stats, difficulty: Difficulty, status: Status, elapsed: number): Stats {
  if (status === 'playing') return stats;
  const best = { ...stats.best };
  if (status === 'won') {
    const previous = best[difficulty] ?? 0;
    if (previous === 0 || elapsed < previous) best[difficulty] = elapsed;
  }
  return { played: stats.played + 1, won: stats.won + (status === 'won' ? 1 : 0), best };
}

export function freshState(puzzle: Puzzle, difficulty: Difficulty, stats: Stats, nonce = 0): GameState {
  return {
    seed: puzzle.seed,
    nonce,
    difficulty,
    puzzle: puzzle.puzzle.map((line) => line.slice()),
    solution: puzzle.solution.map((line) => line.slice()),
    given: puzzle.given.map((line) => line.slice()),
    values: puzzle.puzzle.map((line) => line.slice()),
    notes: puzzle.puzzle.map((line) => line.map(() => [] as number[])),
    selected: [0, 0],
    noteMode: false,
    mistakes: 0,
    lastMove: null,
    shakeKey: 0,
    status: 'playing',
    elapsed: 0,
    hintsLeft: MAX_HINTS,
    history: [],
    stats,
  };
}

export function isGivenAt(state: GameState, r: number, c: number): boolean {
  return state.given[r]?.[c] === true;
}

function pushHistory(state: GameState, r: number, c: number): HistoryEntry[] {
  const entry: HistoryEntry = { r, c, value: state.values[r]?.[c] ?? 0, notes: (state.notes[r]?.[c] ?? []).slice() };
  return [...state.history, entry].slice(-MAX_HISTORY);
}

// Isian benar mengunci angka dan membersihkan catatan pensil bernilai sama di kawan selnya.
function settleCorrect(state: GameState, r: number, c: number, value: number): GameState {
  const values = state.values.map((line) => line.slice());
  const line = values[r];
  if (!line) return state;
  line[c] = value;
  const notes = cloneNotes(state.notes);
  for (const peer of PEERS[cellIndex(r, c)] ?? []) {
    const peerLine = notes[Math.floor(peer / SIZE)];
    if (peerLine) peerLine[peer % SIZE] = (peerLine[peer % SIZE] ?? []).filter((digit) => digit !== value);
  }
  const own = notes[r];
  if (own) own[c] = [];
  const next: GameState = { ...state, values, notes, history: pushHistory(state, r, c), lastMove: [r, c], shakeKey: 0 };
  return isComplete(next) ? { ...next, status: 'won', stats: nextStats(state.stats, state.difficulty, 'won', state.elapsed) } : next;
}

export function fillDigit(state: GameState, digit: number): GameState {
  if (state.status !== 'playing' || digit < 1 || digit > 9) return state;
  const [r, c] = state.selected;
  const current = state.values[r]?.[c] ?? 0;
  if (isGivenAt(state, r, c) || current === digit) return state;
  if ((state.solution[r]?.[c] ?? 0) === digit) return settleCorrect(state, r, c, digit);
  const values = state.values.map((line) => line.slice());
  const line = values[r];
  if (line) line[c] = digit;
  const notes = cloneNotes(state.notes);
  const own = notes[r];
  if (own) own[c] = [];
  const mistakes = Math.min(MAX_MISTAKES, state.mistakes + 1);
  const base: GameState = { ...state, values, notes, mistakes, history: pushHistory(state, r, c), lastMove: [r, c], shakeKey: state.shakeKey + 1 };
  return mistakes >= MAX_MISTAKES ? { ...base, status: 'lost', stats: nextStats(state.stats, state.difficulty, 'lost', state.elapsed) } : base;
}

// Catatan pensil: angka yang sama juga dicoret dari catatan kawan sel, karena mustahil dipakai di sana.
export function annotateDigit(state: GameState, digit: number): GameState {
  if (state.status !== 'playing' || digit < 1 || digit > 9) return state;
  const [r, c] = state.selected;
  if (isGivenAt(state, r, c) || (state.values[r]?.[c] ?? 0) !== 0) return state;
  const current = state.notes[r]?.[c] ?? [];
  const notes = cloneNotes(state.notes);
  if (current.includes(digit)) {
    const own = notes[r];
    if (own) own[c] = current.filter((d) => d !== digit);
    return { ...state, notes, lastMove: [r, c], shakeKey: 0 };
  }
  for (const peer of PEERS[cellIndex(r, c)] ?? []) {
    const peerLine = notes[Math.floor(peer / SIZE)];
    if (peerLine) peerLine[peer % SIZE] = (peerLine[peer % SIZE] ?? []).filter((d) => d !== digit);
  }
  const own = notes[r];
  if (own) own[c] = [...current, digit].sort((a, b) => a - b);
  return { ...state, notes, lastMove: [r, c], shakeKey: 0 };
}

export function clearCell(state: GameState): GameState {
  if (state.status !== 'playing') return state;
  const [r, c] = state.selected;
  if (isGivenAt(state, r, c)) return state;
  const value = state.values[r]?.[c] ?? 0;
  if (value === 0 && (state.notes[r]?.[c] ?? []).length === 0) return state;
  const values = state.values.map((line) => line.slice());
  const line = values[r];
  if (line) line[c] = 0;
  const notes = cloneNotes(state.notes);
  const own = notes[r];
  if (own) own[c] = [];
  return { ...state, values, notes, history: pushHistory(state, r, c), lastMove: [r, c], shakeKey: 0 };
}

// Petunjuk mengisi sel terpilih bila kosong; jika tidak, sel kosong pertama menurut urutan baris.
export function hintCell(state: GameState): GameState {
  if (state.status !== 'playing' || state.hintsLeft <= 0) return state;
  const [sr, sc] = state.selected;
  let target: Cell | null = (state.values[sr]?.[sc] ?? 0) === 0 ? [sr, sc] : null;
  if (!target) {
    for (let index = 0; index < CELLS && !target; index += 1) {
      const r = Math.floor(index / SIZE);
      const c = index % SIZE;
      if ((state.values[r]?.[c] ?? 0) === 0) target = [r, c];
    }
  }
  if (!target) return state;
  const [r, c] = target;
  const filled = settleCorrect({ ...state, hintsLeft: state.hintsLeft - 1 }, r, c, state.solution[r]?.[c] ?? 0);
  return { ...filled, selected: [r, c] };
}

export function undo(state: GameState): GameState {
  if (state.status !== 'playing') return state;
  const entry = state.history[state.history.length - 1];
  if (!entry) return state;
  const values = state.values.map((line) => line.slice());
  const line = values[entry.r];
  if (line) line[entry.c] = entry.value;
  const notes = cloneNotes(state.notes);
  const own = notes[entry.r];
  if (own) own[entry.c] = entry.notes.slice();
  return { ...state, values, notes, selected: [entry.r, entry.c], history: state.history.slice(0, -1), lastMove: [entry.r, entry.c], shakeKey: 0 };
}

export function clampCell(cell: Cell): Cell {
  return [clampInt(cell[0], 0, SIZE - 1, 0), clampInt(cell[1], 0, SIZE - 1, 0)];
}

export function isDifficulty(value: unknown): value is Difficulty {
  return typeof value === 'string' && (DIFFICULTIES as readonly string[]).includes(value);
}

// Papan saat kalah: angka salah diganti jawaban benar, semua sel selain petunjuk awal ditampilkan redup.
export function revealedBoard(state: GameState): { values: Grid; revealed: Flags } {
  return {
    values: state.status === 'lost' ? state.solution.map((line) => line.slice()) : state.values,
    revealed: state.status === 'lost' ? state.given.map((line) => line.map((isGiven) => !isGiven)) : state.values.map((line) => line.map(() => false)),
  };
}
