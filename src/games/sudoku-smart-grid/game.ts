// Reducer Sembilan dan penyimpanan: validasi simpan ketat, simpan korup dimulai bersih.
import { clampInt, isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';
import { annotateDigit, clearCell, fillDigit, freshState, hintCell, isDifficulty, undo } from './rules';
import { MAX_ELAPSED_SECONDS, MAX_HINTS, MAX_HISTORY, MAX_MISTAKES, SIZE } from './generator';
import type { Cell, Difficulty, Flags, GameState, Grid, HistoryEntry, Notes, Puzzle, Stats, Status } from './generator';

export const SAVE_KEY = 'game.sudoku-smart-grid.v1';
export const SAVE_VERSION = 1;

export type GameAction =
  | { type: 'select'; r: number; c: number }
  | { type: 'move'; dr: number; dc: number }
  | { type: 'fill'; digit: number }
  | { type: 'note'; digit: number }
  | { type: 'toggleNoteMode' }
  | { type: 'erase' }
  | { type: 'hint' }
  | { type: 'undo' }
  | { type: 'tick' }
  | { type: 'newGame'; difficulty: Difficulty; puzzle: Puzzle; nonce: number };

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'select': {
      const r = clampInt(action.r, 0, SIZE - 1, 0);
      const c = clampInt(action.c, 0, SIZE - 1, 0);
      if (r === state.selected[0] && c === state.selected[1]) return state;
      return { ...state, selected: [r, c] };
    }
    case 'move': {
      if (state.status !== 'playing') return state;
      const r = clampInt(state.selected[0] + action.dr, 0, SIZE - 1, 0);
      const c = clampInt(state.selected[1] + action.dc, 0, SIZE - 1, 0);
      if (r === state.selected[0] && c === state.selected[1]) return state;
      return { ...state, selected: [r, c] };
    }
    case 'fill':
      return state.noteMode ? annotateDigit(state, action.digit) : fillDigit(state, action.digit);
    case 'note':
      return annotateDigit(state, action.digit);
    case 'toggleNoteMode':
      return state.status === 'playing' ? { ...state, noteMode: !state.noteMode } : state;
    case 'erase':
      return clearCell(state);
    case 'hint':
      return hintCell(state);
    case 'undo':
      return undo(state);
    case 'tick': {
      if (state.status !== 'playing' || state.elapsed >= MAX_ELAPSED_SECONDS) return state;
      return { ...state, elapsed: state.elapsed + 1 };
    }
    case 'newGame':
      return freshState(action.puzzle, action.difficulty, state.stats, action.nonce);
    default:
      return state;
  }
}

export function emptyStats(): Stats {
  return { played: 0, won: 0, best: { easy: 0, medium: 0, hard: 0 } };
}

/* ---------- Validasi dan normalisasi simpan ---------- */

function toGrid(value: unknown, min: number, max: number): Grid | null {
  if (!Array.isArray(value) || value.length !== SIZE) return null;
  const out: Grid = [];
  for (const line of value) {
    if (!Array.isArray(line) || line.length !== SIZE) continue;
    const row: number[] = [];
    for (const cell of line) {
      if (typeof cell !== 'number' || !Number.isInteger(cell) || cell < min || cell > max) return null;
      row.push(cell);
    }
    if (row.length !== SIZE) return null;
    out.push(row);
  }
  return out.length === SIZE ? out : null;
}

function toFlags(value: unknown): Flags | null {
  if (!Array.isArray(value) || value.length !== SIZE) return null;
  const out: Flags = [];
  for (const line of value) {
    if (!Array.isArray(line) || line.length !== SIZE) return null;
    const row: boolean[] = [];
    for (const cell of line) {
      if (typeof cell !== 'boolean') return null;
      row.push(cell);
    }
    out.push(row);
  }
  return out;
}

function toNotes(value: unknown): Notes | null {
  if (!Array.isArray(value) || value.length !== SIZE) return null;
  const out: Notes = [];
  for (const line of value) {
    if (!Array.isArray(line) || line.length !== SIZE) return null;
    const row: number[][] = [];
    for (const cell of line) {
      const digits = toDigits(cell);
      if (!digits) return null;
      row.push(digits);
    }
    out.push(row);
  }
  return out;
}

const toDigits = (value: unknown): number[] | null => {
  if (!Array.isArray(value) || value.length > SIZE) return null;
  const digits: number[] = [];
  for (const item of value) {
    if (typeof item !== 'number' || !Number.isInteger(item) || item < 1 || item > SIZE || digits.includes(item)) return null;
    digits.push(item);
  }
  return digits.sort((a, b) => a - b);
};

function toHistory(value: unknown): HistoryEntry[] | null {
  if (!Array.isArray(value) || value.length > MAX_HISTORY) return null;
  const out: HistoryEntry[] = [];
  for (const item of value) {
    if (!isRecord(item)) return null;
    const { r, c, value: v, notes } = item;
    if (typeof r !== 'number' || typeof c !== 'number' || typeof v !== 'number') return null;
    if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || c < 0 || r >= SIZE || c >= SIZE) return null;
    if (!Number.isInteger(v) || v < 0 || v > SIZE) return null;
    const digits = toDigits(notes);
    if (!digits) return null;
    out.push({ r, c, value: v, notes: digits });
  }
  return out;
}

function isLatinSolution(grid: Grid): boolean {
  for (let i = 0; i < SIZE; i += 1) {
    const row = new Set<number>();
    const col = new Set<number>();
    const box = new Set<number>();
    for (let j = 0; j < SIZE; j += 1) {
      row.add(grid[i]?.[j] ?? 0);
      col.add(grid[j]?.[i] ?? 0);
      const br = Math.floor(i / 3) * 3 + Math.floor(j / 3);
      const bc = (i % 3) * 3 + (j % 3);
      box.add(grid[br]?.[bc] ?? 0);
    }
    if (row.size !== SIZE || col.size !== SIZE || box.size !== SIZE) return false;
  }
  return true;
}

function toStats(value: unknown): Stats {
  const stats = emptyStats();
  if (!isRecord(value)) return stats;
  stats.played = clampInt(value.played, 0, 1_000_000, 0);
  stats.won = Math.min(stats.played, clampInt(value.won, 0, 1_000_000, 0));
  if (isRecord(value.best)) {
    for (const key of ['easy', 'medium', 'hard'] as const) {
      stats.best[key] = clampInt(value.best[key], 0, MAX_ELAPSED_SECONDS, 0);
    }
  }
  return stats;
}

// Mengembalikan state yang sudah dinormalisasi, atau null bila ada yang tidak konsisten.
export function parseSave(value: unknown): GameState | null {
  if (!isRecord(value) || typeof value.seed !== 'number' || !Number.isFinite(value.seed)) return null;
  if (!isDifficulty(value.difficulty) || typeof value.noteMode !== 'boolean') return null;
  const puzzle = toGrid(value.puzzle, 0, SIZE);
  const solution = toGrid(value.solution, 1, SIZE);
  const given = toFlags(value.given);
  const values = toGrid(value.values, 0, SIZE);
  const notes = toNotes(value.notes);
  const history = toHistory(value.history);
  if (!puzzle || !solution || !given || !values || !notes || !history) return null;
  if (!isLatinSolution(solution)) return null;
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const isGiven = given[r]?.[c] === true;
      const clue = puzzle[r]?.[c] ?? 0;
      const answer = solution[r]?.[c] ?? 0;
      const filled = (values[r]?.[c] ?? 0) !== 0;
      if (isGiven !== (clue !== 0)) return null;
      if (isGiven && clue !== answer) return null;
      if (isGiven && (values[r]?.[c] ?? 0) !== clue) return null;
      if (isGiven && (notes[r]?.[c] ?? []).length > 0) return null;
      if (filled && (notes[r]?.[c] ?? []).length > 0) return null;
    }
  }
  const selected = Array.isArray(value.selected) && value.selected.length === 2 ? value.selected : [0, 0];
  const sr = clampInt(selected[0], 0, SIZE - 1, 0);
  const sc = clampInt(selected[1], 0, SIZE - 1, 0);
  let lastMove: Cell | null = null;
  if (Array.isArray(value.lastMove) && value.lastMove.length === 2) {
    const lr = clampInt(value.lastMove[0], -1, SIZE - 1, -1);
    const lc = clampInt(value.lastMove[1], -1, SIZE - 1, -1);
    if (lr >= 0 && lc >= 0) lastMove = [lr, lc];
  }
  const mistakes = clampInt(value.mistakes, 0, MAX_MISTAKES, 0);
  let status: Status = value.status === 'won' || value.status === 'lost' ? value.status : 'playing';
  let complete = true;
  for (let r = 0; r < SIZE && complete; r += 1) {
    for (let c = 0; c < SIZE && complete; c += 1) {
      if ((values[r]?.[c] ?? 0) !== (solution[r]?.[c] ?? 0)) complete = false;
    }
  }
  if (status === 'won' && !complete) status = 'playing';
  if (status === 'playing' && complete) status = 'won';
  return {
    seed: Math.floor(value.seed),
    nonce: clampInt(value.nonce, 0, 1_000_000, 0),
    difficulty: value.difficulty,
    puzzle,
    solution,
    given,
    values,
    notes,
    selected: [sr, sc],
    noteMode: value.noteMode && status === 'playing',
    mistakes: status === 'lost' ? MAX_MISTAKES : mistakes,
    lastMove,
    shakeKey: 0,
    status,
    elapsed: clampInt(value.elapsed, 0, MAX_ELAPSED_SECONDS, 0),
    hintsLeft: clampInt(value.hintsLeft, 0, MAX_HINTS, MAX_HINTS),
    history,
    stats: toStats(value.stats),
  };
}

function isSavedState(value: unknown): value is GameState {
  return parseSave(value) !== null;
}

export function loadGame(makePuzzle: (difficulty: Difficulty, seed: number) => Puzzle, seed: number): GameState {
  const data = unpackSave<GameState>(readStorageRaw(SAVE_KEY), SAVE_VERSION, isSavedState);
  const safe = data ? parseSave(data) : null;
  if (safe) return safe;
  return freshState(makePuzzle('easy', seed), 'easy', emptyStats(), 0);
}

export function saveGame(state: GameState): void {
  writeStorageRaw(SAVE_KEY, packSave(state, SAVE_VERSION));
}
