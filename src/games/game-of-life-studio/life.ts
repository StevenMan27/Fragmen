import { clampInt, isRecord, packSave, unpackSave } from '../../engine/save';
import { hashString, seededRandom } from '../../engine/random';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';

// Sel: Conway's Game of Life on a fixed 100 x 100 grid with bounded edges.
// Anything outside the grid counts as dead, so patterns shrink at the border instead of wrapping.

export type PaintMode = 'hidup' | 'hapus';

export type PatternId = 'glider' | 'blinker' | 'pulsar' | 'gun' | 'rpentomino' | 'acorn';

export interface PatternDef {
  id: PatternId;
  name: string;
  note: string;
  cells: readonly (readonly [number, number])[];
}

export interface LifeSave {
  grid: string;
  generation: number;
  speed: number;
}

export const GRID_W = 100;
export const GRID_H = 100;
export const CELLS = GRID_W * GRID_H;
export const MAX_GENERATION = 1_000_000;

export const MIN_SPEED = 1;
export const MAX_SPEED = 30;
const DEFAULT_SPEED = 8;

const SAVE_KEY = 'game.game-of-life-studio.v1';
const SAVE_VERSION = 1;
const ENCODED_LENGTH = Math.ceil(CELLS / 24) * 4;

function createEmptyGrid(): Uint8Array {
  return new Uint8Array(CELLS);
}

function cellIndex(x: number, y: number): number {
  return y * GRID_W + x;
}

// Classic B3/S23 with a double buffer; the previous generation is written back into `out`.
export function stepInto(grid: Uint8Array, out: Uint8Array): void {
  for (let y = 0; y < GRID_H; y += 1) {
    const up = (y - 1) * GRID_W;
    const row = y * GRID_W;
    const down = (y + 1) * GRID_W;
    for (let x = 0; x < GRID_W; x += 1) {
      let n = 0;
      if (y > 0) {
        if (x > 0) n += grid[up + x - 1] ?? 0;
        n += grid[up + x] ?? 0;
        if (x < GRID_W - 1) n += grid[up + x + 1] ?? 0;
      }
      if (x > 0) n += grid[row + x - 1] ?? 0;
      if (x < GRID_W - 1) n += grid[row + x + 1] ?? 0;
      if (y < GRID_H - 1) {
        if (x > 0) n += grid[down + x - 1] ?? 0;
        n += grid[down + x] ?? 0;
        if (x < GRID_W - 1) n += grid[down + x + 1] ?? 0;
      }
      const alive = (grid[row + x] ?? 0) === 1;
      out[row + x] = n === 3 || (alive && n === 2) ? 1 : 0;
    }
  }
}

export function countAlive(grid: Uint8Array): number {
  let total = 0;
  for (let i = 0; i < grid.length; i += 1) total += grid[i] ?? 0;
  return total;
}

export function paintLine(grid: Uint8Array, x0: number, y0: number, x1: number, y1: number, mode: PaintMode): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
  const value = mode === 'hapus' ? 0 : 1;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = Math.round(x0 + dx * t);
    const y = Math.round(y0 + dy * t);
    if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) continue;
    grid[cellIndex(x, y)] = value;
  }
}

export function randomFill(grid: Uint8Array, density = 0.3): void {
  const rng = seededRandom((Date.now() & 0x7fffffff) || 1);
  for (let i = 0; i < grid.length; i += 1) grid[i] = rng() < density ? 1 : 0;
}

export function clearGrid(grid: Uint8Array): void {
  grid.fill(0);
}

// Stamps a pattern around (cx, cy) while nudging the origin so no live cell falls outside the dish.
export function stampPattern(grid: Uint8Array, pattern: PatternDef, cx: number, cy: number): void {
  const minX = pattern.cells.reduce((acc, [x]) => Math.min(acc, x), 0);
  const maxX = pattern.cells.reduce((acc, [x]) => Math.max(acc, x), 0);
  const minY = pattern.cells.reduce((acc, [, y]) => Math.min(acc, y), 0);
  const maxY = pattern.cells.reduce((acc, [, y]) => Math.max(acc, y), 0);
  const originX = clampInt(cx - (minX + maxX) / 2, -minX, GRID_W - 1 - maxX, 0);
  const originY = clampInt(cy - (minY + maxY) / 2, -minY, GRID_H - 1 - maxY, 0);
  for (const [dx, dy] of pattern.cells) {
    const x = originX + dx;
    const y = originY + dy;
    if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) continue;
    grid[cellIndex(x, y)] = 1;
  }
}

// Six seeded presets, from the tiniest oscillator to a gun that keeps firing gliders.
export const PATTERNS: readonly PatternDef[] = [
  {
    id: 'glider',
    name: 'Glider',
    note: 'Lima sel yang terus meluncur ke pojok kanan bawah.',
    cells: [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]],
  },
  {
    id: 'blinker',
    name: 'Blinker',
    note: 'Tiga sel yang berdenyut horizontal dan vertikal.',
    cells: [[0, 0], [1, 0], [2, 0]],
  },
  {
    id: 'pulsar',
    name: 'Pulsar',
    note: 'Bunga bersimetri tiga yang berdenyut tiap tiga generasi.',
    cells: [
      [2, 0], [3, 0], [4, 0], [8, 0], [9, 0], [10, 0],
      [0, 2], [5, 2], [7, 2], [12, 2],
      [0, 3], [5, 3], [7, 3], [12, 3],
      [0, 4], [5, 4], [7, 4], [12, 4],
      [2, 5], [3, 5], [4, 5], [8, 5], [9, 5], [10, 5],
      [2, 7], [3, 7], [4, 7], [8, 7], [9, 7], [10, 7],
      [0, 8], [5, 8], [7, 8], [12, 8],
      [0, 9], [5, 9], [7, 9], [12, 9],
      [0, 10], [5, 10], [7, 10], [12, 10],
      [2, 12], [3, 12], [4, 12], [8, 12], [9, 12], [10, 12],
    ],
  },
  {
    id: 'gun',
    name: 'Gosper',
    note: 'Meriam 36 sel yang menembakkan glider baru tiap 30 generasi.',
    cells: [
      [24, 0], [22, 1], [24, 1], [12, 2], [13, 2], [20, 2], [21, 2], [34, 2], [35, 2],
      [11, 3], [15, 3], [20, 3], [21, 3], [34, 3], [35, 3],
      [0, 4], [1, 4], [10, 4], [16, 4], [20, 4], [21, 4],
      [0, 5], [1, 5], [10, 5], [14, 5], [16, 5], [17, 5], [22, 5], [24, 5],
      [10, 6], [16, 6], [24, 6],
      [11, 7], [15, 7],
      [12, 8], [13, 8],
    ],
  },
  {
    id: 'rpentomino',
    name: 'R-pentomino',
    note: 'Lima sel kecil yang bergolak lebih dari seribu generasi.',
    cells: [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]],
  },
  {
    id: 'acorn',
    name: 'Acorn',
    note: 'Tujuh sel yang perlahan membangun koloni besar.',
    cells: [[1, 0], [3, 1], [0, 2], [1, 2], [4, 2], [5, 2], [6, 2]],
  },
];

export function patternById(id: string): PatternDef | undefined {
  return PATTERNS.find((pattern) => pattern.id === id);
}

// 10.000 bits -> 1.250 bytes -> 1.668 base64 characters, short enough for one storage key.
function encodeGrid(grid: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < grid.length; i += 1) binary += (grid[i] ?? 0) === 1 ? '1' : '0';
  const bytes = new Uint8Array(Math.ceil(binary.length / 8));
  for (let i = 0; i < binary.length; i += 8) {
    bytes[i / 8] = parseInt(binary.slice(i, i + 8).padEnd(8, '0'), 2);
  }
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) out += String.fromCharCode(bytes[i] ?? 0);
  return btoa(out);
}

function decodeGrid(encoded: string): Uint8Array {
  const grid = createEmptyGrid();
  if (encoded.length !== ENCODED_LENGTH) return grid;
  try {
    const binary = atob(encoded);
    if (binary.length * 8 !== CELLS) return grid;
    for (let i = 0; i < binary.length; i += 1) {
      const byte = binary.charCodeAt(i);
      for (let bit = 0; bit < 8; bit += 1) {
        if (((byte >> (7 - bit)) & 1) === 1) grid[i * 8 + bit] = 1;
      }
    }
  } catch {
    // Corrupt payload: fall back to the empty grid.
  }
  return grid;
}

export function normalizeSpeed(value: number): number {
  return clampInt(value, MIN_SPEED, MAX_SPEED, DEFAULT_SPEED);
}

function isLifeSave(value: unknown): value is LifeSave {
  if (!isRecord(value)) return false;
  if (typeof value.grid !== 'string' || value.grid.length !== ENCODED_LENGTH) return false;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value.grid)) return false;
  if (typeof value.generation !== 'number' || !Number.isFinite(value.generation)) return false;
  if (typeof value.speed !== 'number' || !Number.isFinite(value.speed)) return false;
  return true;
}

export interface LoadedLife {
  grid: Uint8Array;
  generation: number;
  speed: number;
  fresh: boolean;
}

export function loadLife(): LoadedLife {
  const raw = readStorageRaw(SAVE_KEY);
  const saved = unpackSave<LifeSave>(raw, SAVE_VERSION, isLifeSave);
  if (!saved) return { grid: createEmptyGrid(), generation: 0, speed: DEFAULT_SPEED, fresh: true };
  return {
    grid: decodeGrid(saved.grid),
    generation: clampInt(saved.generation, 0, MAX_GENERATION, 0),
    speed: normalizeSpeed(saved.speed),
    fresh: false,
  };
}

export function saveLife(grid: Uint8Array, generation: number, speed: number): void {
  const data: LifeSave = { grid: encodeGrid(grid), generation: clampInt(generation, 0, MAX_GENERATION, 0), speed: normalizeSpeed(speed) };
  writeStorageRaw(SAVE_KEY, packSave(data, SAVE_VERSION));
}

// Stable palette index per cell so the dish keeps the same green hues across repaints.
export function shadeOf(index: number): number {
  return hashString(`sel-${index}`) % 3;
}
