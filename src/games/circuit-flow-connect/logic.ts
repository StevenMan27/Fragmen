// Logika murni Sirkuit: papan pipa, putaran 90 derajat, daya dari sumber, dan simpan-muat tervalidasi.
import { clampInt, isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';

export const SAVE_KEY = 'game.circuit-flow-connect.v1';
export const SAVE_VERSION = 1;

export type TileType = 'straight' | 'corner' | 'tee' | 'end' | 'empty' | 'source';
export type Dir = 'N' | 'E' | 'S' | 'W';
export interface Tile { type: TileType; rot: number; fixed: boolean }
export interface Level { id: string; name: string; cols: number; rows: number; tiles: readonly string[]; hint: string }
export interface GameState { levelIndex: number; rots: number[]; moves: number; solvedIds: string[] }

const LETTERS: Record<string, TileType> = { S: 'source', I: 'straight', L: 'corner', T: 'tee', E: 'end', '.': 'empty' };
const DIRS: readonly Dir[] = ['N', 'E', 'S', 'W'];
const DIR_INDEX: Record<Dir, number> = { N: 0, E: 1, S: 2, W: 3 };
// Urutan langkah searah jarum jam: utara, timur, selatan, barat.
const STEPS: readonly (readonly [number, number])[] = [[-1, 0], [0, 1], [1, 0], [0, -1]];
const BASE_DIRS: Record<TileType, readonly Dir[]> = {
  straight: ['N', 'S'],
  corner: ['N', 'E'],
  tee: ['N', 'E', 'S'],
  end: ['N'],
  empty: [],
  source: ['N', 'E', 'S', 'W'],
};
const BASE_MASK: Record<TileType, number> = { straight: 5, corner: 3, tee: 7, end: 1, empty: 0, source: 15 };
const MAX_MOVES = 1_000_000;

export const TYPE_NAMES: Record<TileType, string> = {
  straight: 'lurus',
  corner: 'belokan',
  tee: 'cabang tiga',
  end: 'ujung',
  empty: 'kosong',
  source: 'sumber daya',
};

function typeOf(letter: string): TileType {
  return LETTERS[letter] ?? 'empty';
}
function fixedType(type: TileType): boolean {
  return type === 'empty' || type === 'source';
}
function normalizeRot(rot: number): number {
  return ((Math.trunc(rot) % 4) + 4) % 4;
}
function maskOf(type: TileType, rot: number): number {
  const base = BASE_MASK[type];
  const shift = normalizeRot(rot);
  return shift === 0 ? base : ((base << shift) | (base >> (4 - shift))) & 15;
}
// Bukaan sebuah pipa menurut jenis dan putarannya: lurus memakai urutan tetap, lainnya berputar searah jarum jam.
export function openings(tile: Tile): Dir[] {
  const shift = normalizeRot(tile.rot);
  if (tile.type === 'straight') return shift % 2 === 0 ? ['N', 'S'] : ['E', 'W'];
  if (tile.type === 'source' || tile.type === 'empty') return [...BASE_DIRS[tile.type]];
  return BASE_DIRS[tile.type].map((dir) => DIRS[(DIR_INDEX[dir] + shift) % 4] ?? dir);
}
/* ---------- Bank 20 level ---------- */
function design(id: string, name: string, cols: number, lines: readonly string[], hint: string): Level {
  return { id, name, cols, rows: lines.length, tiles: lines.flatMap((line) => [...line]), hint };
}
// Setiap baris adalah satu baris papan: S sumber, I lurus, L belokan, T cabang tiga, E ujung, . kosong.
// Semua level sudah diperiksa bisa diselesaikan dan tidak selesai pada putaran awalnya.
export const LEVELS: readonly Level[] = [
  // 3 x 3
  design('sambungan-pertama', 'Sambungan Pertama', 3, ['.E.', 'ESE', '.E.'],
    'Putar keempat ujung pipa agar menghadap sumber daya di tengah.'),
  design('lingkar-kecil', 'Lingkar Kecil', 3, ['LL.', 'LSL', '.LL'],
    'Enam belokan di sekeliling sumber daya saling mengunci membentuk satu lingkar penuh.'),
  // 4 x 4
  design('empat-sudut', 'Empat Sudut', 4, ['E.E.', 'LTT.', '.TSL', '.LTL'],
    'Mulai dari dua ujung di baris paling atas, lalu ikuti cabang ke bawah.'),
  design('siku-bawah', 'Siku Bawah', 4, ['....', 'ETTL', '.TST', '.LTL'],
    'Ujung di kiri atas tersambung lewat deretan cabang tiga, lalu turun ke sumber daya di tengah bawah.'),
  design('jaringan-kecil', 'Jaringan Kecil', 4, ['ETTL', '.TST', '.TTT', '.E.E'],
    'Semua petak terisi. Tiga ujung pipa menempel di kiri atas dan baris paling bawah.'),
  // 5 x 5
  design('cabang-pertama', 'Cabang Pertama', 5, ['.LTTL', '.TTST', '.E.TT', '...TT', '..ETL'],
    'Jaringan menyerupai tangga. Petak kosong di kiri atas dan kanan bawah bukan bagian jalur.'),
  design('sudut-terbuka', 'Sudut Terbuka', 5, ['E...E', 'I..LL', 'LTTT.', '.TTSL', 'EL.LL'],
    'Tiga ujung menempel di sudut atas dan kiri bawah. Belokan bawah memutar arus ke seluruh papan.'),
  design('lima-cabang', 'Lima Cabang', 5, ['ETTTL', '.TSTT', '.TT.E', '.TT..', '.LTIE'],
    'Ujung-ujung pipa menempel di tepi kiri dan kanan. Arahkan cabang tiga mengelilingi sumber daya.'),
  design('putaran-dalam', 'Putaran Dalam', 5, ['E.ETL', 'I..TL', 'LTTT.', '.TST.', 'ETTTE'],
    'Sumber daya di dekat tengah. Pipa lurus di tepi kiri dan kanan adalah pintu masuk putaran.'),
  design('jalur-samping', 'Jalur Samping', 5, ['EIITL', '...TL', 'LTTT.', 'TSTT.', 'LL.LE'],
    'Dua ujung di kiri atas dan kanan bawah. Petak kosong di tengah atas bukan bagian jaringan.'),
  design('denyut-kota', 'Denyut Kota', 5, ['ETTIL', '.TT.I', '.TT.I', 'LST.I', 'LTTIL'],
    'Tiga ujung di baris atas dan kanan bawah. Pipa lurus di tepi kanan menyambungkan cabang atas ke bawah.'),
  design('labirin-pipa', 'Labirin Pipa', 5, ['LITTE', 'I.TT.', 'LTSTL', '.TT.I', 'ETTIL'],
    'Ujung kanan atas dan kiri bawah. Siku di kiri atas memutar jaringan melewati tengah.'),
  // 6 x 6
  design('jalur-panjang', 'Jalur Panjang', 6, ['ETTIL.', '.TT.LL', 'LTT..I', 'I.TTTL', 'E.TST.', '..LTTE'],
    'Mulai dari ujung kiri atas, ikuti jaringan ke kanan lalu turun ke ujung kanan bawah.'),
  design('simpang-padat', 'Simpang Padat', 6, ['.ETTL.', '..TTT.', 'LTT.TL', 'LTSTTT', '..TT.I', 'EITTIL'],
    'Tidak ada petak kosong di dalam jaringan. Ujung di baris atas dan kiri bawah menutup susunan yang rapat.'),
  design('lingkar-luar', 'Lingkar Luar', 6, ['LIITTE', 'I..TT.', 'LTTST.', '.TTTTL', 'LT...I', 'LTIIIL'],
    'Satu ujung di kanan atas. Pipa lurus panjang di tepi kiri dan bawah membentuk bingkai luar.'),
  design('arus-deras', 'Arus Deras', 6, ['LTITTL', 'LT.TST', '.I.TTT', '.TIT.I', 'ET.TTT', '.LITTL'],
    'Ujung di kiri bawah. Pipa lurus di baris atas dan cabang tiga di kanan membagi arus ke seluruh papan.'),
  design('sambungan-rapat', 'Sambungan Rapat', 6, ['LTIITL', 'LT..TT', '.TTTTL', 'LSTT..', 'TT.TTL', 'LTITTL'],
    'Sumber daya di kiri bawah. Dua petak kosong di kanan tengah memisahkan cabang atas dan bawah.'),
  // 7 x 7
  design('kanal-utama', 'Kanal Utama', 7, ['LITIL.E', 'I.I.TTL', 'LTT.TT.', '.TT.TT.', 'ETTTSTL', '...TT.I', '..ETTIL'],
    'Tiga ujung di kanan atas, kiri tengah, dan bawah. Pipa lurus di tepi menjaga dua lajur tetap sejajar.'),
  design('jantung-papan', 'Jantung Papan', 7, ['ETTTIE.', '.TTT...', 'LT.TITL', 'LT.I.TL', '.TTTTT.', 'LST.TT.', 'LTTITTE'],
    'Tiga ujung di baris atas dan kanan bawah. Jaringan berputar mengelilingi sumber daya di kiri bawah.'),
  design('sirkuit-penuh', 'Sirkuit Penuh', 7, ['ETTTTIL', '.TSTT.I', 'LTT.TTL', 'I.TTTT.', 'I.TT.TL', 'E.TT.TT', '.ETTITL'],
    'Tidak ada petak kosong di dalam jaringan. Mulai dari sumber daya di dekat atas, putar cabang tiga mengelilingi papan.'),
];
export const LEVEL_COUNT: number = LEVELS.length;
const FALLBACK_LEVEL: Level = LEVELS[0] ?? { id: 'sambungan-pertama', name: 'Sambungan Pertama', cols: 3, rows: 3, tiles: ['.', 'E', '.', 'E', 'S', 'E', '.', 'E', '.'], hint: 'Putar keempat ujung pipa agar menghadap sumber daya di tengah.' };

export function levelAt(index: number): Level {
  return LEVELS[clampInt(index, 0, Math.max(0, LEVEL_COUNT - 1), 0)] ?? FALLBACK_LEVEL;
}
// Putaran awal: pipa yang bisa diputar diacak deterministik dari nomor petak dan posisinya.
function initialRots(level: Level): number[] {
  return level.tiles.map((letter, index) => {
    if (fixedType(typeOf(letter))) return 0;
    const row = Math.floor(index / level.cols);
    const col = index % level.cols;
    return (index * 3 + row * 2 + col) % 4;
  });
}
export function tileCount(level: Level): number {
  return level.tiles.length;
}
export function rotatableCount(level: Level): number {
  return level.tiles.filter((letter) => !fixedType(typeOf(letter))).length;
}

/* ---------- State permainan ---------- */
export function freshState(): GameState {
  return { levelIndex: 0, rots: initialRots(levelAt(0)), moves: 0, solvedIds: [] };
}
export function rotAt(state: GameState, index: number): number {
  const rot = state.rots[index];
  return rot === undefined ? 0 : normalizeRot(rot);
}
// Ubin pada nomor tertentu: jenis, putaran sekarang, dan apakah terkunci (sumber atau kosong).
export function tileAt(level: Level, index: number, rot: number): Tile {
  const type = typeOf(level.tiles[index] ?? '.');
  const fixed = fixedType(type);
  return { type, rot: fixed ? 0 : normalizeRot(rot), fixed };
}
// Nomor pipa pertama yang bisa diputar; 0 bila papan tidak punya pipa yang bisa diputar.
export function firstRotatable(level: Level): number {
  const index = level.tiles.findIndex((letter) => !fixedType(typeOf(letter)));
  return index < 0 ? 0 : index;
}
// Daya menjalar dari semua sel sumber melalui bukaan yang saling cocok di kedua sisi.
export function poweredCells(level: Level, rots: readonly number[]): boolean[] {
  const { cols, rows, tiles } = level;
  const total = cols * rows;
  const masks = tiles.map((letter, index) => maskOf(typeOf(letter), rots[index] ?? 0));
  const powered = new Array<boolean>(total).fill(false);
  const queue: number[] = [];
  for (let index = 0; index < total; index += 1) {
    if ((tiles[index] ?? '.') === 'S') {
      powered[index] = true;
      queue.push(index);
    }
  }
  for (let head = 0; head < queue.length; head += 1) {
    const index = queue[head] ?? 0;
    const mask = masks[index] ?? 0;
    const row = Math.floor(index / cols);
    const col = index % cols;
    for (const [d, step] of STEPS.entries()) {
      if (((mask >> d) & 1) === 0) continue;
      const nr = row + step[0];
      const nc = col + step[1];
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      const next = nr * cols + nc;
      if (powered[next] === true) continue;
      if ((((masks[next] ?? 0) >> ((d + 2) % 4)) & 1) === 0) continue;
      powered[next] = true;
      queue.push(next);
    }
  }
  return powered;
}
// Selesai bila setiap bukaan cocok dengan tetangganya, ada sumber, semua sel menyala, dan semuanya satu jaringan.
export function isSolved(level: Level, rots: readonly number[]): boolean {
  const { cols, rows, tiles } = level;
  const total = cols * rows;
  if (total === 0 || tiles.length !== total || !tiles.includes('S')) return false;
  const masks = tiles.map((letter, index) => maskOf(typeOf(letter), rots[index] ?? 0));
  let nonEmpty = 0;
  let start = -1;
  for (let index = 0; index < total; index += 1) {
    if ((tiles[index] ?? '.') === '.') continue;
    nonEmpty += 1;
    if (start < 0) start = index;
    const mask = masks[index] ?? 0;
    const row = Math.floor(index / cols);
    const col = index % cols;
    for (const [d, step] of STEPS.entries()) {
      if (((mask >> d) & 1) === 0) continue;
      const nr = row + step[0];
      const nc = col + step[1];
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) return false;
      const next = nr * cols + nc;
      if ((tiles[next] ?? '.') === '.') return false;
      if ((((masks[next] ?? 0) >> ((d + 2) % 4)) & 1) === 0) return false;
    }
  }
  if (start < 0) return false;
  if (poweredCells(level, rots).some((cell, index) => (tiles[index] ?? '.') !== '.' && !cell)) return false;
  const seen = new Array<boolean>(total).fill(false);
  const queue: number[] = [start];
  seen[start] = true;
  for (let head = 0; head < queue.length; head += 1) {
    const index = queue[head] ?? 0;
    const mask = masks[index] ?? 0;
    const row = Math.floor(index / cols);
    const col = index % cols;
    for (const [d, step] of STEPS.entries()) {
      if (((mask >> d) & 1) === 0) continue;
      const next = (row + step[0]) * cols + (col + step[1]);
      if (seen[next] !== true) {
        seen[next] = true;
        queue.push(next);
      }
    }
  }
  return queue.length === nonEmpty;
}
// Pilih tetangga yang bisa diputar terdekat ke arah (dr, dc); bila tidak ada, tetap di ubin sekarang.
export function moveCursor(level: Level, cursor: number, dr: number, dc: number): number {
  let row = Math.floor(cursor / level.cols) + dr;
  let col = (cursor % level.cols) + dc;
  while (row >= 0 && row < level.rows && col >= 0 && col < level.cols) {
    const index = row * level.cols + col;
    if (!fixedType(typeOf(level.tiles[index] ?? '.'))) return index;
    row += dr;
    col += dc;
  }
  return cursor;
}
export function rotateTile(state: GameState, level: Level, index: number): { state: GameState; solved: boolean } {
  if (!Number.isInteger(index) || index < 0 || index >= level.tiles.length) return { state, solved: false };
  if (fixedType(typeOf(level.tiles[index] ?? '.')) || isSolved(level, state.rots)) return { state, solved: false };
  const rots = state.rots.slice();
  rots[index] = normalizeRot((rots[index] ?? 0) + 1);
  const solved = isSolved(level, rots);
  const solvedIds = solved && !state.solvedIds.includes(level.id) ? [...state.solvedIds, level.id] : state.solvedIds;
  return { state: { ...state, rots, moves: state.moves + 1, solvedIds }, solved };
}
export function resetLevel(state: GameState, level: Level): GameState {
  return { levelIndex: state.levelIndex, rots: initialRots(level), moves: 0, solvedIds: state.solvedIds.slice() };
}
export function startLevel(state: GameState, index: number): GameState {
  const levelIndex = clampInt(index, 0, Math.max(0, LEVEL_COUNT - 1), state.levelIndex);
  return { levelIndex, rots: initialRots(levelAt(levelIndex)), moves: 0, solvedIds: state.solvedIds.slice() };
}
export function nextLevel(state: GameState): GameState {
  return startLevel(state, (state.levelIndex + 1) % LEVEL_COUNT);
}
/* ---------- Validasi simpan ---------- */
export function parseSave(value: unknown): GameState | null {
  if (!isRecord(value)) return null;
  if (typeof value.levelIndex !== 'number' || !Number.isInteger(value.levelIndex)) return null;
  if (value.levelIndex < 0 || value.levelIndex >= LEVEL_COUNT) return null;
  const levelIndex = value.levelIndex;
  const level = levelAt(levelIndex);
  const rawRots: readonly unknown[] = Array.isArray(value.rots) ? value.rots : [];
  if (rawRots.length !== level.tiles.length) return null;
  const rots: number[] = [];
  for (let index = 0; index < level.tiles.length; index += 1) {
    const raw = rawRots[index];
    if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < 0 || raw > 3) return null;
    rots.push(fixedType(typeOf(level.tiles[index] ?? '.')) ? 0 : raw);
  }
  const rawMoves = value.moves;
  if (typeof rawMoves !== 'number' || !Number.isFinite(rawMoves) || rawMoves < 0) return null;
  const moves = clampInt(rawMoves, 0, MAX_MOVES, 0);
  const solvedIds: string[] = [];
  const rawSolved: readonly unknown[] = Array.isArray(value.solvedIds) ? value.solvedIds : [];
  for (const item of rawSolved) {
    if (typeof item === 'string' && LEVELS.some((entry) => entry.id === item) && !solvedIds.includes(item)) solvedIds.push(item);
  }
  if (isSolved(level, rots) && !solvedIds.includes(level.id)) solvedIds.push(level.id);
  return { levelIndex, rots, moves, solvedIds };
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
