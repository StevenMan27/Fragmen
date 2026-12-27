// Logika murni Gudang: Sokoban di papan ubin kecil, bank 30 level, aksi, dan simpan-muat tervalidasi.
// Solver BFS untuk memeriksa level ada di solve.ts (tidak dipanggil saat modul dimuat).
import { clampInt, isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';

export const SAVE_KEY = 'game.sokoban-warehouse.v1';
export const SAVE_VERSION = 1;
export const HISTORY_LIMIT = 500;
export const PERSIST_HISTORY = 200;

export type Grid = string[][];
export type MoveOutcome = 'move' | 'push' | 'blocked' | 'solved';
export interface Level { id: string; name: string; rows: readonly string[] }
export interface GameState {
  levelIndex: number;
  grid: Grid;
  moves: number;
  pushes: number;
  history: Grid[];
  solvedIds: string[];
}
export interface MoveResult { state: GameState; outcome: MoveOutcome }

// Karakter papan: '#' dinding, ' ' lantai, '.' target, '$' kotak, '*' kotak di target, '@' pemain, '+' pemain di target.
// Setiap level ditulis dengan baris dipisah '/'. Semua level sudah diperiksa dengan solveLevel: bisa diselesaikan,
// belum selesai di awal, dan tidak ada kotak yang lahir di sudut mati.
const LEVEL_ROWS: readonly (readonly [string, string, string])[] = [
  ['muatan-pertama', 'Muatan Pertama', '######/#    #/# @ $#/#   .#/#    #/######'],
  ['lorong-pendek', 'Lorong Pendek', '######/#.  .#/# $  #/# $@ #/#    #/######'],
  ['sudut-kanan', 'Sudut Kanan', '######/#.  .#/# $ $#/#  @ #/#    #/######'],
  ['rak-tinggi', 'Rak Tinggi', '######/# .  #/# $  #/# $@ #/#  . #/######'],
  ['dua-peti', 'Dua Peti', '######/#  . #/# $$ #/#  @ #/# .  #/######'],
  ['belokan', 'Belokan', '#######/#.    #/# $   #/#  @  #/#   $ #/#    .#/#######'],
  ['gudang-kecil', 'Gudang Kecil', '#######/#. .  #/# $ $ #/#  @  #/# $   #/#    .#/#######'],
  ['pintu-sempit', 'Pintu Sempit', '#######/#.   .#/#  #  #/# $ $ #/#  @  #/#     #/#######'],
  ['jalur-buntu', 'Jalur Buntu', '#######/#  .  #/#  $  #/#. $  #/#  @  #/#     #/#######'],
  ['pindah-rak', 'Pindah Rak', '#######/#. . .#/# $ $ #/#  #  #/# $ @ #/#     #/#######'],
  ['tiga-kardus', 'Tiga Kardus', '#######/#. . .#/# $ $ #/#  @  #/#  $  #/#     #/#######'],
  ['palet', 'Palet', '#######/#  .  #/# $ $ #/#. $ .#/#  @  #/#     #/#######'],
  ['tumpukan', 'Tumpukan', '#######/#  .  #/#  $  #/# $ $ #/#  @  #/# . . #/#######'],
  ['lorong-dua', 'Lorong Dua', '#######/#. .  #/#  #  #/# $ $ #/#  @  #/#  $  #/#  .  #/#######'],
  ['gudang-tua', 'Gudang Tua', '#######/#. . .#/#  #  #/# $ $ #/#  @  #/#   $ #/#     #/#######'],
  ['kotak-hijau', 'Kotak Hijau', '########/#      #/# . . .#/#  $   #/# $ $  #/#  @   #/#      #/########'],
  ['segi-empat', 'Segi Empat', '########/#.    .#/#  ##  #/#  $   #/#   $  #/#  $ @ #/#     .#/########'],
  ['teras', 'Teras', '########/#      #/#. ..  #/# #    #/#  $   #/# $ $  #/#  @   #/########'],
  ['bongkar-muat', 'Bongkar Muat', '#######/#. . .#/# $$  #/#  @  #/#  $$ #/#   . #/#######'],
  ['rak-belakang', 'Rak Belakang', '########/#. .  .#/#  $   #/# $$   #/#  @ # #/#    $ #/#   .  #/########'],
  ['tuang-rapat', 'Tuang Rapat', '########/#      #/# .$. .#/# $ $  #/#  @ $ #/#      #/#    . #/########'],
  ['jalan-tikus', 'Jalan Tikus', '########/#  #   #/#. # . #/#  $ $ #/# $ $  #/#  @   #/# .  . #/########'],
  ['empat-sisi', 'Empat Sisi', '########/#.    .#/#  $   #/# $ $  #/#  $   #/#  @   #/#.    .#/########'],
  ['sudut-mati', 'Sudut Mati', '########/#.    .#/# $  $ #/#  ##  #/#  @   #/# $  $ #/#.    .#/########'],
  ['kardus-rapuh', 'Kardus Rapuh', '########/# .  . #/# $  $ #/#  ##  #/# $  $ #/#  @   #/#  ..  #/########'],
  ['antar-dulu', 'Antar Dulu', '########/#  ..  #/#  $$  #/# $  $ #/#  @   #/#      #/#  ..  #/########'],
  ['gudang-penuh', 'Gudang Penuh', '########/#. . . #/# $$ $ #/#  @   #/# $ $  #/#  .   #/#  .   #/########'],
  ['rak-ganda', 'Rak Ganda', '########/#. .   #/# $ $ $#/#  @   #/# $ $  #/#  .  .#/#  .   #/########'],
  ['muatan-akhir', 'Muatan Akhir', '########/#. .. .#/# $  $ #/#  $$  #/# $ @  #/#      #/#  .   #/########'],
  ['rapi-semua', 'Rapi Semua', '########/#. .  .#/#  $   #/# $ $ $#/#  $   #/#  @   #/#  .  .#/########'],
];
export const LEVELS: readonly Level[] = LEVEL_ROWS.map(([id, name, flat]) => ({ id, name, rows: flat.split('/') }));
export const LEVEL_COUNT = LEVELS.length;
const FALLBACK_LEVEL: Level = { id: 'muatan-pertama', name: 'Muatan Pertama', rows: ['######', '#    #', '# @ $#', '#   .#', '#    #', '######'] };
const TILE_PATTERN = /^[ #.$*@+]+$/;

export function levelAt(index: number): Level {
  return LEVELS[clampInt(index, 0, Math.max(0, LEVEL_COUNT - 1), 0)] ?? LEVELS[0] ?? FALLBACK_LEVEL;
}
export function levelIndexById(id: string): number {
  return Math.max(0, LEVELS.findIndex((level) => level.id === id));
}
export function parseLevel(rows: readonly string[]): Grid {
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
  return rows.map((row) => [...row.padEnd(width, ' ')]);
}
export function cloneGrid(grid: Grid): Grid {
  return grid.map((row) => row.slice());
}
export function findPlayer(grid: Grid): { r: number; c: number } | null {
  for (let r = 0; r < grid.length; r += 1) {
    const c = (grid[r] ?? []).findIndex((ch) => ch === '@' || ch === '+');
    if (c >= 0) return { r, c };
  }
  return null;
}
function countCells(grid: Grid, chars: readonly string[]): number {
  return grid.reduce((total, row) => total + row.filter((ch) => chars.includes(ch)).length, 0);
}
export function boxCount(grid: Grid): number {
  return countCells(grid, ['$', '*']);
}
export function targetCount(grid: Grid): number {
  return countCells(grid, ['.', '*', '+']);
}
export function onTargetCount(grid: Grid): number {
  return countCells(grid, ['*']);
}
// Selesai saat tidak ada kotak di lantai dan tidak ada target yang kosong.
export function isSolved(grid: Grid): boolean {
  return targetCount(grid) > 0 && countCells(grid, ['$', '.', '+']) === 0;
}
function boxCells(grid: Grid): string {
  const out: string[] = [];
  for (let r = 0; r < grid.length; r += 1) {
    const row = grid[r] ?? [];
    for (let c = 0; c < row.length; c += 1) if (row[c] === '$' || row[c] === '*') out.push(`${r},${c}`);
  }
  return out.join(' ');
}

/* ---------- Validasi papan ---------- */
function gridShape(value: unknown): Grid | null {
  if (!Array.isArray(value) || value.length < 3) return null;
  const out: Grid = [];
  let width = -1;
  for (const row of value) {
    if (!Array.isArray(row) || row.length < 3) return null;
    if (width < 0) width = row.length;
    if (row.length !== width) return null;
    const cells: string[] = [];
    for (const ch of row) {
      if (typeof ch !== 'string' || ch.length !== 1 || !TILE_PATTERN.test(ch)) return null;
      cells.push(ch);
    }
    out.push(cells);
  }
  let players = 0;
  let targets = 0;
  for (const row of out) {
    for (const ch of row) {
      if (ch === '@' || ch === '+') players += 1;
      if (ch === '.' || ch === '*' || ch === '+') targets += 1;
    }
  }
  return players === 1 && targets >= 1 ? out : null;
}
export function isValidGrid(value: unknown): value is Grid {
  return gridShape(value) !== null;
}

/* ---------- State permainan ---------- */
export function freshGame(levelIndex: number = 0): GameState {
  const index = clampInt(levelIndex, 0, Math.max(0, LEVEL_COUNT - 1), 0);
  return { levelIndex: index, grid: parseLevel(levelAt(index).rows), moves: 0, pushes: 0, history: [], solvedIds: [] };
}
export function startLevel(state: GameState, index: number): GameState {
  const levelIndex = clampInt(index, 0, Math.max(0, LEVEL_COUNT - 1), state.levelIndex);
  if (levelIndex === state.levelIndex) return state;
  const grid = parseLevel(levelAt(levelIndex).rows);
  return { ...state, levelIndex, grid, moves: 0, pushes: 0, history: [], solvedIds: state.solvedIds.slice() };
}
export function nextLevel(state: GameState): GameState {
  return LEVEL_COUNT < 2 ? state : startLevel(state, (state.levelIndex + 1) % LEVEL_COUNT);
}
export function resetLevel(state: GameState): GameState {
  if (state.moves === 0 && state.pushes === 0 && state.history.length === 0) return state;
  const grid = parseLevel(levelAt(state.levelIndex).rows);
  return { ...state, grid, moves: 0, pushes: 0, history: [] };
}
// Pemain berjalan ke lantai atau target; bila ada kotak, kotak terdorong hanya jika sel di belakangnya kosong.
export function tryMove(state: GameState, dr: number, dc: number): MoveResult {
  const blocked: MoveResult = { state, outcome: 'blocked' };
  if (Math.abs(dr) + Math.abs(dc) !== 1 || isSolved(state.grid)) return blocked;
  const player = findPlayer(state.grid);
  if (!player) return blocked;
  const nr = player.r + dr;
  const nc = player.c + dc;
  const dest = state.grid[nr]?.[nc];
  if (dest === undefined || dest === '#') return blocked;
  const next = cloneGrid(state.grid);
  const fromRow = next[player.r];
  const toRow = next[nr];
  if (!fromRow || !toRow) return blocked;
  let pushed = false;
  if (dest === '$' || dest === '*') {
    const beyondRow = next[nr + dr];
    const beyond = beyondRow?.[nc + dc];
    if (!beyondRow || (beyond !== ' ' && beyond !== '.')) return blocked;
    beyondRow[nc + dc] = beyond === '.' ? '*' : '$';
    toRow[nc] = dest === '*' ? '+' : '@';
    pushed = true;
  } else {
    toRow[nc] = dest === '.' ? '+' : '@';
  }
  fromRow[player.c] = fromRow[player.c] === '+' ? '.' : ' ';
  const history = [...state.history, cloneGrid(state.grid)];
  if (history.length > HISTORY_LIMIT) history.splice(0, history.length - HISTORY_LIMIT);
  const id = levelAt(state.levelIndex).id;
  const solved = isSolved(next);
  const solvedIds = solved && !state.solvedIds.includes(id) ? [...state.solvedIds, id] : state.solvedIds;
  return {
    state: { ...state, grid: next, moves: state.moves + 1, pushes: state.pushes + (pushed ? 1 : 0), history, solvedIds },
    outcome: solved ? 'solved' : pushed ? 'push' : 'move',
  };
}
// Urungkan satu langkah; bila langkah itu mendorong kotak, hitungan dorongan ikut turun satu.
export function undo(state: GameState): GameState {
  const prev = state.history[state.history.length - 1];
  if (!prev || state.moves <= 0) return state;
  const wasPush = boxCells(prev) !== boxCells(state.grid);
  return {
    ...state,
    grid: cloneGrid(prev),
    moves: state.moves - 1,
    pushes: Math.max(0, state.pushes - (wasPush ? 1 : 0)),
    history: state.history.slice(0, -1),
  };
}
export function parseSave(value: unknown): GameState | null {
  if (!isRecord(value)) return null;
  const levelIndex = clampInt(value.levelIndex, 0, Math.max(0, LEVEL_COUNT - 1), -1);
  const base = levelIndex >= 0 ? parseLevel(levelAt(levelIndex).rows) : null;
  if (!base) return null;
  const h = base.length;
  const w = base[0]?.length ?? 0;
  const shape = gridShape(value.grid);
  if (!shape || shape.length !== h || shape[0]?.length !== w || boxCount(shape) !== boxCount(base)) return null;
  const moves = clampInt(value.moves, 0, 9_999_999, -1);
  const pushes = clampInt(value.pushes, 0, 9_999_999, -1);
  if (moves < 0 || pushes < 0 || pushes > moves || !Array.isArray(value.history)) return null;
  const history: Grid[] = [];
  for (const entry of value.history.slice(-PERSIST_HISTORY)) {
    const grid = gridShape(entry);
    if (!grid || grid.length !== h || grid[0]?.length !== w) return null;
    history.push(grid);
  }
  if (history.length > moves) return null;
  const solvedIds: string[] = [];
  for (const id of Array.isArray(value.solvedIds) ? value.solvedIds : []) {
    if (typeof id === 'string' && LEVELS.some((level) => level.id === id) && !solvedIds.includes(id)) solvedIds.push(id);
  }
  const id = levelAt(levelIndex).id;
  if (moves > 0 && isSolved(shape) && !solvedIds.includes(id)) solvedIds.push(id);
  return { levelIndex, grid: shape, moves, pushes, history, solvedIds };
}
function isSavedState(value: unknown): value is GameState {
  return parseSave(value) !== null;
}
export function loadGame(): GameState {
  const data = unpackSave<GameState>(readStorageRaw(SAVE_KEY), SAVE_VERSION, isSavedState);
  return (data ? parseSave(data) : null) ?? freshGame(0);
}
export function saveGame(state: GameState): void {
  const history = state.history.slice(-PERSIST_HISTORY).map(cloneGrid);
  writeStorageRaw(SAVE_KEY, packSave({ ...state, history }, SAVE_VERSION));
}
// Solver hanya untuk pengujian dan desain level; tidak pernah dipanggil saat modul dimuat.
export { SOLVE_CAP, solveLevel } from './solve';
