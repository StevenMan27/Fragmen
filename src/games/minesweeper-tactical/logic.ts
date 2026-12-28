// Logika murni Ranah: papan sapu ranjau, klik pertama aman, banjir area kosong, rantai, simpan-muat tervalidasi.
import { clampInt, isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';

export const SAVE_KEY = 'game.minesweeper-tactical.v1';
export const SAVE_VERSION = 1;
export const MAX_SIZE = 16;
export const MAX_SECONDS = 5999;
const MAX_VALUE = 1_000_000_000;

export type Difficulty = 'pemula' | 'tangguh' | 'ahli';
export type GameStatus = 'ready' | 'playing' | 'won' | 'lost';
export interface DifficultySpec { id: Difficulty; label: string; size: number; mines: number }
export interface Cell { mine: boolean; revealed: boolean; flagged: boolean; adjacent: number }
export interface Cursor { r: number; c: number }
export interface GameState { difficulty: Difficulty; size: number; mines: number; grid: Cell[][]; status: GameStatus; flags: number; opened: number; seconds: number; firstClick: boolean; best: Record<Difficulty, number | null>; }
export const DIFFICULTIES: readonly DifficultySpec[] = [
  { id: 'pemula', label: 'Pemula', size: 9, mines: 10 },
  { id: 'tangguh', label: 'Tangguh', size: 12, mines: 24 },
  { id: 'ahli', label: 'Ahli', size: 16, mines: 45 },
];
const FALLBACK_SPEC: DifficultySpec = { id: 'pemula', label: 'Pemula', size: 9, mines: 10 };

export function isDifficulty(value: unknown): value is Difficulty {
  return value === 'pemula' || value === 'tangguh' || value === 'ahli';
}
export function specOf(difficulty: Difficulty): DifficultySpec {
  return DIFFICULTIES.find((item) => item.id === difficulty) ?? FALLBACK_SPEC;
}
export function formatTime(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
}
function copyBest(best: Record<Difficulty, number | null>): Record<Difficulty, number | null> {
  return { pemula: best.pemula, tangguh: best.tangguh, ahli: best.ahli };
}
function emptyCell(): Cell {
  return { mine: false, revealed: false, flagged: false, adjacent: 0 };
}
function cloneGrid(grid: readonly (readonly Cell[])[]): Cell[][] {
  return grid.map((row) => row.map((cell) => ({ ...cell })));
}

export function freshState(difficulty: Difficulty = 'pemula', best?: Record<Difficulty, number | null>): GameState {
  const spec = specOf(difficulty);
  const grid = Array.from({ length: spec.size }, () => Array.from({ length: spec.size }, emptyCell));
  return { difficulty: spec.id, size: spec.size, mines: spec.mines, grid, status: 'ready', flags: 0, opened: 0, seconds: 0, firstClick: true, best: best ? copyBest(best) : { pemula: null, tangguh: null, ahli: null } };
}
export function countMines(grid: readonly (readonly Cell[])[]): number {
  return grid.reduce((total, row) => total + row.filter((cell) => cell.mine).length, 0);
}
export function countOpened(grid: readonly (readonly Cell[])[]): number {
  return grid.reduce((total, row) => total + row.filter((cell) => cell.revealed && !cell.mine).length, 0);
}
export function countFlags(grid: readonly (readonly Cell[])[]): number {
  return grid.reduce((total, row) => total + row.filter((cell) => cell.flagged).length, 0);
}
export function placeMines(size: number, mines: number, safeR: number, safeC: number, rng: () => number = Math.random): boolean[][] {
  const n = clampInt(size, 1, MAX_SIZE, 9);
  const grid = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));
  const total = n * n;
  const want = clampInt(mines, 0, total, 0);
  if (want === 0) return grid;
  const ring = want <= total - 9;
  const candidates: number[] = [];
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      const near = Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1;
      if (ring ? near : r === safeR && c === safeC) continue;
      candidates.push(r * n + c);
    }
  }
  for (let i = candidates.length - 1; i > 0; i -= 1) {
    const roll = rng();
    const unit = Number.isFinite(roll) ? Math.min(0.999999999, Math.max(0, roll)) : 0;
    const j = Math.floor(unit * (i + 1));
    const a = candidates[i];
    const b = candidates[j];
    if (a === undefined || b === undefined) continue;
    candidates[i] = b;
    candidates[j] = a;
  }
  const count = Math.min(want, candidates.length);
  for (let k = 0; k < count; k += 1) {
    const index = candidates[k];
    const row = index === undefined ? undefined : grid[Math.floor(index / n)];
    if (index !== undefined && row) row[index % n] = true;
  }
  return grid;
}
export function computeAdjacency(minesGrid: readonly (readonly boolean[])[]): number[][] {
  const n = minesGrid.length;
  const out: number[][] = [];
  for (let r = 0; r < n; r += 1) {
    const row: number[] = [];
    for (let c = 0; c < n; c += 1) {
      let count = 0;
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          if (dr === 0 && dc === 0) continue;
          if (minesGrid[r + dr]?.[c + dc] === true) count += 1;
        }
      }
      row.push(count);
    }
    out.push(row);
  }
  return out;
}
function finish(state: GameState, grid: Cell[][], status: GameStatus, best: Record<Difficulty, number | null>): GameState {
  return { ...state, grid, status, firstClick: false, flags: countFlags(grid), opened: countOpened(grid), best };
}
function revealAllMines(grid: Cell[][]): void {
  for (const row of grid) for (const cell of row) if (cell.mine) cell.revealed = true;
}

export function revealCell(state: GameState, r: number, c: number, rng: () => number = Math.random): GameState {
  if (state.status === 'won' || state.status === 'lost') return state;
  const { size } = state;
  if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r >= size || c < 0 || c >= size) return state;
  const start = state.grid[r]?.[c];
  if (!start || start.revealed || start.flagged) return state;
  const grid = cloneGrid(state.grid);
  if (state.firstClick) {
    const minesGrid = placeMines(size, state.mines, r, c, rng);
    const adjacent = computeAdjacency(minesGrid);
    for (let row = 0; row < size; row += 1) {
      const line = grid[row];
      if (!line) continue;
      for (let col = 0; col < size; col += 1) {
        const cell = line[col];
        if (!cell) continue;
        cell.mine = minesGrid[row]?.[col] === true;
        cell.adjacent = adjacent[row]?.[col] ?? 0;
      }
    }
  }
  const clicked = grid[r]?.[c];
  if (!clicked) return state;
  if (clicked.mine) {
    revealAllMines(grid);
    return finish(state, grid, 'lost', state.best);
  }
  const stack: [number, number][] = [[r, c]];
  while (stack.length > 0) {
    const item = stack.pop();
    if (!item) continue;
    const [cr, cc] = item;
    const cell = grid[cr]?.[cc];
    if (!cell || cell.revealed || cell.flagged || cell.mine) continue;
    cell.revealed = true;
    if (cell.adjacent !== 0) continue;
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        if (dr === 0 && dc === 0) continue;
        const nr = cr + dr;
        const nc = cc + dc;
        if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
        const near = grid[nr]?.[nc];
        if (near && !near.revealed && !near.flagged && !near.mine) stack.push([nr, nc]);
      }
    }
  }
  if (countOpened(grid) >= size * size - state.mines) {
    revealAllMines(grid);
    const seconds = Math.max(0, Math.floor(state.seconds));
    const previous = state.best[state.difficulty];
    const best = previous === null || seconds < previous ? { ...copyBest(state.best), [state.difficulty]: seconds } : state.best;
    return finish(state, grid, 'won', best);
  }
  return finish(state, grid, 'playing', state.best);
}

export function toggleFlag(state: GameState, r: number, c: number): GameState {
  if (state.status === 'won' || state.status === 'lost') return state;
  const { size } = state;
  if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r >= size || c < 0 || c >= size) return state;
  const cell = state.grid[r]?.[c];
  if (!cell || cell.revealed) return state;
  if (!cell.flagged && state.flags >= state.mines) return state;
  const grid = cloneGrid(state.grid);
  const target = grid[r]?.[c];
  if (!target) return state;
  target.flagged = !target.flagged;
  return { ...state, grid, flags: countFlags(grid), opened: countOpened(grid) };
}
export function chordCell(state: GameState, r: number, c: number, rng: () => number = Math.random): GameState {
  if (state.status !== 'playing') return state;
  const { size } = state;
  if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r >= size || c < 0 || c >= size) return state;
  const cell = state.grid[r]?.[c];
  if (!cell || !cell.revealed || cell.adjacent <= 0) return state;
  const targets: [number, number][] = [];
  let flagsAround = 0;
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      const near = state.grid[nr]?.[nc];
      if (!near) continue;
      if (near.flagged) flagsAround += 1;
      else if (!near.revealed) targets.push([nr, nc]);
    }
  }
  if (flagsAround !== cell.adjacent || targets.length === 0) return state;
  let next = state;
  for (const [nr, nc] of targets) {
    next = revealCell(next, nr, nc, rng);
    if (next.status === 'lost' || next.status === 'won') break;
  }
  return next;
}

export function resetSame(state: GameState): GameState {
  return freshState(state.difficulty, state.best);
}
export function changeDifficulty(state: GameState, difficulty: Difficulty): GameState {
  return freshState(difficulty, state.best);
}
export function tickSecond(state: GameState): GameState {
  if (state.status !== 'playing' || state.seconds >= MAX_SECONDS) return state;
  return { ...state, seconds: state.seconds + 1 };
}

function readCount(value: unknown, max = MAX_VALUE): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value) || value < 0) return null;
  return clampInt(value, 0, max, 0);
}
function readBest(value: unknown): Record<Difficulty, number | null> | null {
  if (!isRecord(value)) return null;
  const best: Record<Difficulty, number | null> = { pemula: null, tangguh: null, ahli: null };
  for (const spec of DIFFICULTIES) {
    const raw = value[spec.id];
    if (raw === undefined || raw === null) continue;
    if (typeof raw !== 'number' || !Number.isFinite(raw) || !Number.isInteger(raw) || raw < 0) return null;
    best[spec.id] = clampInt(raw, 0, MAX_VALUE, MAX_VALUE);
  }
  return best;
}
function readCell(raw: unknown): Cell | null {
  if (!isRecord(raw)) return null;
  const { mine, revealed, flagged, adjacent } = raw;
  if (typeof mine !== 'boolean' || typeof revealed !== 'boolean' || typeof flagged !== 'boolean') return null;
  if (typeof adjacent !== 'number' || !Number.isInteger(adjacent) || adjacent < 0 || adjacent > 8) return null;
  return { mine, revealed, flagged, adjacent };
}

export function parseSave(value: unknown): GameState | null {
  if (!isRecord(value) || !isDifficulty(value.difficulty)) return null;
  const spec = specOf(value.difficulty);
  if (value.size !== spec.size || value.mines !== spec.mines) return null;
  const best = readBest(value.best);
  if (!best) return null;
  const rawGrid = value.grid;
  if (!Array.isArray(rawGrid) || rawGrid.length !== spec.size) return null;
  const grid: Cell[][] = [];
  for (let r = 0; r < spec.size; r += 1) {
    const rawRow: unknown = rawGrid[r];
    if (!Array.isArray(rawRow) || rawRow.length !== spec.size) return null;
    const row: Cell[] = [];
    for (let c = 0; c < spec.size; c += 1) {
      const cell = readCell(rawRow[c]);
      if (!cell) return null;
      row.push(cell);
    }
    grid.push(row);
  }
  const status = value.status;
  if (status !== 'ready' && status !== 'playing' && status !== 'won' && status !== 'lost') return null;
  if (typeof value.firstClick !== 'boolean') return null;
  const flags = readCount(value.flags);
  const opened = readCount(value.opened);
  const seconds = readCount(value.seconds, MAX_SECONDS);
  if (flags === null || opened === null || seconds === null) return null;
  if (countFlags(grid) > spec.mines) return null;
  const firstClick = value.firstClick;
  const minesOnBoard = countMines(grid);
  const openedOnBoard = countOpened(grid);
  if (status === 'ready') {
    if (!firstClick || minesOnBoard !== 0 || openedOnBoard !== 0) return null;
  } else if (firstClick || minesOnBoard !== spec.mines) return null;
  if (status === 'playing' && openedOnBoard === 0) return null;
  if (status === 'won' && openedOnBoard !== spec.size * spec.size - spec.mines) return null;
  if (status === 'lost' && !grid.some((row) => row.some((cell) => cell.mine && cell.revealed))) return null;
  return { difficulty: spec.id, size: spec.size, mines: spec.mines, grid, status, flags: countFlags(grid), opened: openedOnBoard, seconds, firstClick, best };
}
function isSavedState(value: unknown): value is GameState {
  return parseSave(value) !== null;
}
export function loadGame(): GameState {
  const data = unpackSave<GameState>(readStorageRaw(SAVE_KEY), SAVE_VERSION, isSavedState);
  const safe = data ? parseSave(data) : null;
  return safe ?? freshState();
}
export function saveGame(state: GameState): void {
  writeStorageRaw(SAVE_KEY, packSave(state, SAVE_VERSION));
}
