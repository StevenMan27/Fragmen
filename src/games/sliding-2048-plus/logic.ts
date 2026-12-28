// Logika murni Geser: papan 4 kali 4, penggabungan ubin, skor, riwayat langkah, dan simpan-muat tervalidasi.
import { clampInt, isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';

export const SAVE_KEY = 'game.sliding-2048-plus.v1';
export const SAVE_VERSION = 1;
export const SIZE = 4;
export const TARGET = 2048;
export const HISTORY_MAX = 50;
export const MAX_TILE_VALUE = 65536;

export type Dir = 'up' | 'down' | 'left' | 'right';
export interface Spawn { r: number; c: number; value: number }
export interface Snapshot { grid: number[][]; score: number; moves: number }
export interface SlideResult { row: number[]; gained: number; merged: number[] }

export interface GameState {
  grid: number[][];
  score: number;
  best: number;
  moves: number;
  won: boolean;
  keepPlaying: boolean;
  over: boolean;
  history: Snapshot[];
  lastSpawn: Spawn | null;
  lastMerged: number[];
  nextId: number;
}

const SCORE_MAX = 1_000_000_000;
const ID_MAX = 1_000_000_000;

export function isTileValue(value: number): boolean {
  return Number.isInteger(value) && value >= 2 && value <= MAX_TILE_VALUE && (value & (value - 1)) === 0;
}

function cloneGrid(grid: readonly (readonly number[])[]): number[][] {
  return grid.map((row) => row.slice());
}

export function emptyGrid(): number[][] {
  return Array.from({ length: SIZE }, () => new Array<number>(SIZE).fill(0));
}

function validGrid(value: unknown): value is number[][] {
  if (!Array.isArray(value) || value.length !== SIZE) return false;
  for (const row of value) {
    if (!Array.isArray(row) || row.length !== SIZE) return false;
    for (const cell of row) {
      if (typeof cell !== 'number' || !Number.isFinite(cell)) return false;
      if (cell !== 0 && !isTileValue(cell)) return false;
    }
  }
  return true;
}

// Pilih satu petak kosong secara merata memakai rng, lalu isi 2 (90 persen) atau 4 (10 persen). Selalu mengembalikan salinan papan.
export function spawnRandom(grid: readonly number[][], rng: () => number = Math.random): { grid: number[][]; spawn: Spawn | null } {
  const copy = cloneGrid(grid);
  const empties: { r: number; c: number }[] = [];
  for (let r = 0; r < copy.length; r += 1) {
    const row = copy[r] ?? [];
    for (let c = 0; c < row.length; c += 1) if ((row[c] ?? 0) === 0) empties.push({ r, c });
  }
  if (empties.length === 0) return { grid: copy, spawn: null };
  const roll = Math.min(0.999999, Math.max(0, rng()));
  const pick = empties[Math.min(empties.length - 1, Math.floor(roll * empties.length))];
  const target = pick ? copy[pick.r] : undefined;
  if (!pick || !target) return { grid: copy, spawn: null };
  const value = rng() < 0.9 ? 2 : 4;
  target[pick.c] = value;
  return { grid: copy, spawn: { r: pick.r, c: pick.c, value } };
}

// Geser satu baris ke arah dir (1 = menuju indeks 3, -1 = menuju indeks 0). Tiap ubin hanya boleh bergabung sekali per langkah.
export function slideRow(row: readonly number[], dir: 1 | -1): SlideResult {
  const len = row.length;
  const out = new Array<number>(len).fill(0);
  const sources: number[] = [];
  for (let i = 0; i < len; i += 1) {
    const value = row[dir === 1 ? len - 1 - i : i] ?? 0;
    if (value !== 0) sources.push(value);
  }
  const mergedIdx = new Set<number>();
  let gained = 0;
  let write = 0;
  let i = 0;
  while (i < sources.length) {
    const value = sources[i] ?? 0;
    const next = sources[i + 1];
    const slot = dir === 1 ? len - 1 - write : write;
    if (next !== undefined && next === value) {
      out[slot] = value * 2;
      gained += value * 2;
      mergedIdx.add(slot);
      i += 2;
    } else {
      out[slot] = value;
      i += 1;
    }
    write += 1;
  }
  return { row: out, gained, merged: [...mergedIdx].sort((a, b) => a - b) };
}

export function maxTile(grid: readonly (readonly number[])[]): number {
  let max = 0;
  for (const row of grid) for (const cell of row) if (cell > max) max = cell;
  return max;
}

export function countEmpty(grid: readonly (readonly number[])[]): number {
  let count = 0;
  for (const row of grid) for (const cell of row) if (cell === 0) count += 1;
  return count;
}

export function hasWon(grid: readonly (readonly number[])[]): boolean {
  return maxTile(grid) >= TARGET;
}

// Masih ada langkah bila ada petak kosong atau dua ubin bersebelahan yang sama.
export function canMove(grid: readonly (readonly number[])[]): boolean {
  for (let r = 0; r < grid.length; r += 1) {
    const row = grid[r] ?? [];
    for (let c = 0; c < row.length; c += 1) {
      const value = row[c] ?? 0;
      if (value === 0 || (c + 1 < row.length && row[c + 1] === value)) return true;
      if (grid[r + 1]?.[c] === value) return true;
    }
  }
  return false;
}

function stateOf(grid: number[][], best: number, lastSpawn: Spawn | null): GameState {
  return { grid, score: 0, best: Math.max(0, best), moves: 0, won: false, keepPlaying: false, over: false, history: [], lastSpawn, lastMerged: [], nextId: 16 };
}

export function freshState(): GameState {
  const first = spawnRandom(emptyGrid());
  const second = spawnRandom(first.grid);
  return stateOf(second.grid, 0, second.spawn);
}

export function newGame(best: number, rng: () => number = Math.random): GameState {
  const first = spawnRandom(emptyGrid(), rng);
  const second = spawnRandom(first.grid, rng);
  return stateOf(second.grid, clampInt(best, 0, SCORE_MAX, 0), second.spawn);
}

// Geser ke empat arah. Langkah tidak sah mengembalikan state yang sama persis tanpa spawn dan tanpa riwayat.
export function applyMove(state: GameState, dir: Dir, rng: () => number = Math.random): GameState {
  if (state.over || (state.won && !state.keepPlaying)) return state;
  const next = emptyGrid();
  const horizontal = dir === 'left' || dir === 'right';
  const direction: 1 | -1 = dir === 'right' || dir === 'down' ? 1 : -1;
  const mergedIdx: number[] = [];
  let gained = 0;
  for (let line = 0; line < SIZE; line += 1) {
    const source: number[] = [];
    for (let k = 0; k < SIZE; k += 1) source.push(state.grid[horizontal ? line : k]?.[horizontal ? k : line] ?? 0);
    const res = slideRow(source, direction);
    gained += res.gained;
    for (const slot of res.merged) mergedIdx.push(horizontal ? line * SIZE + slot : slot * SIZE + line);
    for (let k = 0; k < SIZE; k += 1) {
      const target = next[horizontal ? line : k];
      if (target) target[horizontal ? k : line] = res.row[k] ?? 0;
    }
  }
  if (!next.some((row, r) => row.some((cell, c) => cell !== (state.grid[r]?.[c] ?? 0)))) return state;
  const spawned = spawnRandom(next, rng);
  const score = state.score + gained;
  const history = [...state.history, { grid: cloneGrid(state.grid), score: state.score, moves: state.moves }].slice(-HISTORY_MAX);
  return {
    grid: spawned.grid,
    score,
    best: Math.max(state.best, score),
    moves: state.moves + 1,
    won: state.won || hasWon(spawned.grid),
    keepPlaying: state.keepPlaying,
    over: !canMove(spawned.grid),
    history,
    lastSpawn: spawned.spawn,
    lastMerged: mergedIdx.sort((a, b) => a - b),
    nextId: state.nextId + 1,
  };
}

export function undoMove(state: GameState): GameState {
  const last = state.history[state.history.length - 1];
  if (!last) return state;
  const grid = cloneGrid(last.grid);
  const won = hasWon(grid);
  return {
    ...state,
    grid,
    score: last.score,
    moves: last.moves,
    won,
    keepPlaying: won ? state.keepPlaying : false,
    over: !canMove(grid),
    history: state.history.slice(0, -1),
    lastSpawn: null,
    lastMerged: [],
  };
}

export function continueAfterWin(state: GameState): GameState {
  if (!state.won || state.keepPlaying) return state;
  return { ...state, keepPlaying: true };
}

function parseCount(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) return null;
  return clampInt(value, 0, SCORE_MAX, 0);
}

function parseSnapshot(value: unknown): Snapshot | null {
  if (!isRecord(value) || !validGrid(value.grid)) return null;
  const score = parseCount(value.score);
  const moves = parseCount(value.moves);
  return score === null || moves === null ? null : { grid: cloneGrid(value.grid), score, moves };
}

function parseSpawn(value: unknown): Spawn | null | 'bad' {
  if (value === null) return null;
  if (!isRecord(value)) return 'bad';
  const { r, c, value: tile } = value;
  if (typeof r !== 'number' || typeof c !== 'number' || typeof tile !== 'number') return 'bad';
  if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || c < 0 || r >= SIZE || c >= SIZE) return 'bad';
  return isTileValue(tile) ? { r, c, value: tile } : 'bad';
}

export function parseSave(value: unknown): GameState | null {
  if (!isRecord(value) || !validGrid(value.grid)) return null;
  const score = parseCount(value.score);
  const best = parseCount(value.best);
  const moves = parseCount(value.moves);
  const { won, keepPlaying, over } = value;
  if (score === null || best === null || moves === null) return null;
  if (typeof won !== 'boolean' || typeof keepPlaying !== 'boolean' || typeof over !== 'boolean') return null;
  if (!Array.isArray(value.history) || value.history.length > HISTORY_MAX) return null;
  const history: Snapshot[] = [];
  for (const item of value.history) {
    const snap = parseSnapshot(item);
    if (!snap) return null;
    history.push(snap);
  }
  if (typeof value.nextId !== 'number' || !Number.isInteger(value.nextId) || value.nextId < 1) return null;
  const spawn = parseSpawn(value.lastSpawn);
  if (spawn === 'bad') return null;
  const grid = cloneGrid(value.grid);
  const lastMerged: number[] = [];
  for (const idx of Array.isArray(value.lastMerged) ? value.lastMerged : []) {
    if (typeof idx === 'number' && Number.isInteger(idx) && idx >= 0 && idx < SIZE * SIZE && !lastMerged.includes(idx)) lastMerged.push(idx);
  }
  return {
    grid,
    score,
    best: Math.max(best, score),
    moves,
    won: won || (hasWon(grid) && !keepPlaying),
    keepPlaying,
    over: !canMove(grid),
    history,
    lastSpawn: spawn,
    lastMerged: lastMerged.sort((a, b) => a - b),
    nextId: clampInt(value.nextId, 1, ID_MAX, 1),
  };
}

function isSavedState(value: unknown): value is GameState {
  return parseSave(value) !== null;
}

export function loadGame(): GameState {
  const data = unpackSave<GameState>(readStorageRaw(SAVE_KEY), SAVE_VERSION, isSavedState);
  return (data ? parseSave(data) : null) ?? freshState();
}

export function saveGame(state: GameState): void {
  writeStorageRaw(SAVE_KEY, packSave(state, SAVE_VERSION));
}
