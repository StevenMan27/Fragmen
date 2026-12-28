// Logika murni Ingat: angka acak di grid 4 x 4, klik berurutan, naik level, dan simpan-muat tervalidasi.
import { isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';

export const SAVE_KEY = 'game.chimp-memory-grid.v1';
export const SAVE_VERSION = 1;
export const SIZE = 4;
export const CELL_COUNT = SIZE * SIZE;
export const START_COUNT = 4;
export const MAX_LEVEL = CELL_COUNT - START_COUNT + 1;
export const SHOW_MS = 1000;

export type Phase = 'show' | 'input' | 'done';

export interface Point {
  r: number;
  c: number;
}

// best: level tertinggi yang pernah dimulai (hanya naik). record: penanda putaran ini menaikkan rekor, dibawa sampai
// fase done lalu direset saat Main lagi. lastLevel tidak perlu disimpan: saat fase done, level adalah level terakhir.
export interface GameState {
  phase: Phase;
  started: boolean;
  level: number;
  positions: Point[];
  order: number[];
  progress: number;
  best: number;
  won: boolean;
  record: boolean;
  wrongCell: Point | null;
  cursor: Point;
}

const COUNT_WORDS: readonly string[] = [
  'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh',
  'Sebelas', 'Dua belas', 'Tiga belas', 'Empat belas', 'Lima belas', 'Enam belas',
];

// Level 1 memakai 4 angka, tiap level menambah satu angka sampai level 13 memakai seluruh 16 sel.
export function countForLevel(level: number): number {
  return Math.min(CELL_COUNT, START_COUNT + Math.max(0, level - 1));
}

export function countWord(count: number): string {
  const index = Math.max(0, Math.min(COUNT_WORDS.length - 1, count - START_COUNT));
  return COUNT_WORDS[index] ?? 'Empat';
}

export function inGrid(r: number, c: number): boolean {
  return Number.isInteger(r) && Number.isInteger(c) && r >= 0 && r < SIZE && c >= 0 && c < SIZE;
}

export function cellKey(r: number, c: number): string {
  return `${r}-${c}`;
}

export function samePoint(point: Point | null, r: number, c: number): boolean {
  return point !== null && point.r === r && point.c === c;
}

function rollUnit(rng: () => number): number {
  const raw = rng();
  return Number.isFinite(raw) ? Math.min(0.999999, Math.max(0, raw)) : 0;
}

// Pilih `count` sel berbeda dari 16 sel lewat pengocokan Fisher-Yates; positions[i] adalah letak angka i + 1.
export function randomPositions(count: number, rng: () => number = Math.random): Point[] {
  const cells = Array.from({ length: CELL_COUNT }, (_, index) => index);
  for (let i = cells.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rollUnit(rng) * (i + 1));
    const tmp = cells[i] ?? 0;
    cells[i] = cells[j] ?? 0;
    cells[j] = tmp;
  }
  const total = Math.max(0, Math.min(CELL_COUNT, count));
  return cells.slice(0, total).map((index) => ({ r: Math.floor(index / SIZE), c: index % SIZE }));
}

export function identityOrder(count: number): number[] {
  return Array.from({ length: count }, (_, index) => index + 1);
}

export function freshState(rng: () => number = Math.random): GameState {
  const count = countForLevel(1);
  return {
    phase: 'show',
    started: false,
    level: 1,
    positions: randomPositions(count, rng),
    order: identityOrder(count),
    progress: 0,
    best: 0,
    won: false,
    record: false,
    wrongCell: null,
    cursor: { r: 0, c: 0 },
  };
}

// Pemain menekan Mulai: angka level 1 siap ditampilkan dan rekor minimal 1 karena level 1 sudah dicapai.
export function startRound(state: GameState): GameState {
  if (state.started || state.phase !== 'show') return state;
  return { ...state, started: true, record: false, best: Math.max(state.best, 1), cursor: { r: 0, c: 0 } };
}

export function revealDone(state: GameState): GameState {
  if (state.phase !== 'show' || !state.started) return state;
  return { ...state, phase: 'input' };
}

// Main lagi setelah putaran selesai: level 1 langsung ditampilkan lagi, rekor tetap terbawa dan record direset.
export function restartRound(state: GameState, rng: () => number = Math.random): GameState {
  const base = freshState(rng);
  return { ...base, started: true, best: Math.max(state.best, base.level) };
}

// Klik satu sel saat fase input: cocok dengan angka berikutnya berarti maju, selain itu kalah.
// Menyelesaikan satu level menaikkan level dan rekor; level 13 yang selesai berarti menang total.
export function tapCell(state: GameState, r: number, c: number, rng: () => number = Math.random): GameState {
  if (state.phase !== 'input' || !state.started || !inGrid(r, c)) return state;
  const expected = state.order[state.progress];
  if (expected === undefined) return state;
  const index = state.positions.findIndex((point) => point.r === r && point.c === c);
  const tapped = index >= 0 ? index + 1 : 0;
  if (tapped !== expected) {
    return { ...state, phase: 'done', won: false, wrongCell: { r, c }, cursor: { r, c } };
  }
  const progress = state.progress + 1;
  if (progress < state.positions.length) return { ...state, progress, cursor: { r, c } };
  if (state.level >= MAX_LEVEL) {
    return {
      ...state,
      phase: 'done',
      won: true,
      record: state.record || MAX_LEVEL > state.best,
      best: Math.max(state.best, MAX_LEVEL),
      progress,
      wrongCell: null,
      cursor: { r, c },
    };
  }
  const level = state.level + 1;
  const count = countForLevel(level);
  return {
    ...state,
    phase: 'show',
    level,
    positions: randomPositions(count, rng),
    order: identityOrder(count),
    progress: 0,
    record: state.record || level > state.best,
    best: Math.max(state.best, level),
    won: false,
    wrongCell: null,
    cursor: { r: 0, c: 0 },
  };
}

// Kursor papan ketik dijepit di tepi papan, tanpa melingkar.
export function moveCursor(state: GameState, dr: number, dc: number): GameState {
  const r = Math.min(SIZE - 1, Math.max(0, state.cursor.r + dr));
  const c = Math.min(SIZE - 1, Math.max(0, state.cursor.c + dc));
  return r === state.cursor.r && c === state.cursor.c ? state : { ...state, cursor: { r, c } };
}

export function resetStats(rng: () => number = Math.random): GameState {
  return freshState(rng);
}

/* ---------- Validasi simpan ---------- */
function isIntIn(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

function toPoint(value: unknown): Point | null {
  if (!isRecord(value)) return null;
  const r = value.r;
  const c = value.c;
  if (!isIntIn(r, 0, SIZE - 1) || !isIntIn(c, 0, SIZE - 1)) return null;
  return { r, c };
}

// Semua pemeriksaan dilakukan sebelum nilai dipakai: tipe salah, pecahan, negatif, duplikat, atau di luar papan ditolak.
export function parseSave(value: unknown): GameState | null {
  if (!isRecord(value)) return null;
  const phase = value.phase;
  if (phase !== 'show' && phase !== 'input' && phase !== 'done') return null;
  const started = value.started;
  const won = value.won;
  const record = value.record;
  if (typeof started !== 'boolean' || typeof won !== 'boolean' || typeof record !== 'boolean') return null;
  const level = value.level;
  const progress = value.progress;
  const best = value.best;
  if (!isIntIn(level, 1, MAX_LEVEL) || !isIntIn(progress, 0, CELL_COUNT)) return null;
  if (!isIntIn(best, 0, MAX_LEVEL)) return null;
  const count = countForLevel(level);
  if (progress > count) return null;
  const rawPositions = value.positions;
  const rawOrder = value.order;
  if (!Array.isArray(rawPositions) || rawPositions.length !== count) return null;
  if (!Array.isArray(rawOrder) || rawOrder.length !== count) return null;
  const positions: Point[] = [];
  const cells = new Set<number>();
  for (const item of rawPositions) {
    const point = toPoint(item);
    if (!point) return null;
    const key = point.r * SIZE + point.c;
    if (cells.has(key)) return null;
    cells.add(key);
    positions.push(point);
  }
  const order: number[] = [];
  const numbers = new Set<number>();
  for (const item of rawOrder) {
    if (!isIntIn(item, 1, count) || numbers.has(item)) return null;
    numbers.add(item);
    order.push(item);
  }
  const rawWrong = value.wrongCell;
  const wrongCell = rawWrong === null ? null : toPoint(rawWrong);
  if (rawWrong !== null && wrongCell === null) return null;
  const cursor = toPoint(value.cursor);
  if (!cursor) return null;
  if (!started) {
    const idle = phase === 'show' && level === 1 && progress === 0 && best === 0;
    if (!idle || record || won || wrongCell !== null) return null;
  } else if (phase === 'done') {
    if (progress === 0) return null;
    if (won) {
      if (level !== MAX_LEVEL || count !== CELL_COUNT || progress !== count || best !== MAX_LEVEL) return null;
      if (wrongCell !== null) return null;
    } else {
      if (progress >= count || best < level || wrongCell === null) return null;
      if (record && (best !== level || level <= 1)) return null;
    }
  } else {
    if (won || wrongCell !== null || best < level) return null;
    if (record && (best !== level || level <= 1)) return null;
    if (phase === 'input' && progress >= count) return null;
    if (phase === 'show' && progress !== 0) return null;
  }
  return { phase, started, level, positions, order, progress, best, won, record, wrongCell, cursor };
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
