// Logika murni Pantul: tipe, papan cermin, lintasan laser, dua puluh level, dan simpan-muat tervalidasi.
import { clampInt, isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';

export type Cell = '#' | '.' | '\\' | '/' | 'L' | 'T' | '*';
export type Dir = 'E' | 'S' | 'W' | 'N';
export type Orientation = '\\' | '/';
export interface Mirror {
  r: number;
  c: number;
  orientation: Orientation;
}
export interface Level {
  id: string;
  name: string;
  rows: readonly string[];
  dir: Dir;
  hint: string;
}
export interface BeamPoint {
  r: number;
  c: number;
}
export interface Trace {
  points: BeamPoint[];
  hitTarget: boolean;
  hitMirror: { r: number; c: number } | null;
}
export interface GameState {
  levelIndex: number;
  orientations: Orientation[];
  moves: number;
  solvedIds: string[];
}

export const SAVE_KEY = 'game.laser-mirror-labyrinth.v1';
export const SAVE_VERSION = 1;

// Dua puluh level tangan: papan 7 x 5, 9 x 7, dan 11 x 9 dengan cermin yang makin banyak.
// Semua level diperiksa menyeluruh: selalu punya solusi dan tidak selesai di posisi awal.
export const LEVELS: readonly Level[] = [
  { id: 'berkas-pertama', name: 'Berkas Pertama', dir: 'N', hint: 'Putar cermin di atas laser agar sinar berbelok ke kanan.', rows: ['#######', '#..\\.T#', '#.\\L..#', '#.....#', '#######'] },
  { id: 'sudut-kanan', name: 'Sudut Kanan', dir: 'E', hint: 'Sinar berjalan ke kanan dulu, lalu berbelok ke atas menuju target.', rows: ['#######', '#...T.#', '#.....#', '#\\L.\\.#', '#######'] },
  { id: 'pantulan-kembar', name: 'Pantulan Kembar', dir: 'W', hint: 'Sinar melaju ke kiri, turun satu petak, lalu berbelok lagi ke kiri.', rows: ['#######', '#.\\L..#', '#.....#', '#T\\.\\.#', '#######'] },
  { id: 'cermin-miring', name: 'Cermin Miring', dir: 'E', hint: 'Sinar naik ke kanan atas, lalu memutar di pojok sebelum turun ke target.', rows: ['#########', '#....\\.\\#', '#..\\....#', '#..L.\\..#', '#.......#', '#..\\...T#', '#########'] },
  { id: 'lorong-sempit', name: 'Lorong Sempit', dir: 'S', hint: 'Laser di kiri atas menembak ke bawah. Cermin kiri bawah membelokkannya ke kanan.', rows: ['#########', '#.L.....#', '#.....\\T#', '#....\\..#', '#.\\...\\.#', '#......\\#', '#########'] },
  { id: 'tiga-putaran', name: 'Tiga Putaran', dir: 'N', hint: 'Sinar naik dulu, memutar ke kiri di baris atas, lalu turun lewat kiri bawah.', rows: ['#########', '#\\.\\.\\..#', '#.......#', '#....L..#', '#\\.\\....#', '#T\\.....#', '#########'] },
  { id: 'belok-kiri', name: 'Belok Kiri', dir: 'W', hint: 'Laser di kanan menembak ke kiri. Cermin di kiri bawah memutar sinar kembali ke target.', rows: ['#########', '#.......#', '#\\T\\.L.\\#', '#.\\.....#', '#\\.\\....#', '#.......#', '#########'] },
  { id: 'simpang-empat', name: 'Simpang Empat', dir: 'N', hint: 'Sinar naik dari tengah papan, berputar di kanan, lalu meluncur ke target.', rows: ['#########', '#...\\.\\.#', '#.......#', '#.\\....T#', '#\\..L\\..#', '#.\\...\\.#', '#########'] },
  { id: 'silang-balik', name: 'Silang Balik', dir: 'E', hint: 'Laser di kiri atas menembak ke kanan, lalu berputar di separuh kanan sebelum naik ke target.', rows: ['#########', '#T...L\\.#', '#.\\.....#', '#..\\..\\.#', '#......\\#', '#\\.\\....#', '#########'] },
  { id: 'jebakan-sudut', name: 'Jebakan Sudut', dir: 'N', hint: 'Sinar naik ke atas, memutar lewat kanan, lalu turun ke kiri bawah.', rows: ['#########', '#...\\.\\.#', '#.......#', '#..\\..\\.#', '#\\..L\\..#', '#T.\\....#', '#########'] },
  { id: 'cermin-ganda', name: 'Cermin Ganda', dir: 'S', hint: 'Laser di kanan atas menembak ke bawah. Sinar memutar lewat kiri bawah sebelum kembali ke kanan atas.', rows: ['#########', '#\\...L\\T#', '#.\\..\\..#', '#...\\...#', '#.......#', '#.\\...\\.#', '#########'] },
  { id: 'pojok-kanan', name: 'Pojok Kanan', dir: 'W', hint: 'Sinar menyusuri sisi kiri dan bawah papan sebelum naik ke pojok kanan atas.', rows: ['#########', '#\\..L..T#', '#....\\.\\#', '#.\\.....#', '#..\\...\\#', '#\\...\\..#', '#########'] },
  { id: 'lintasan-zigzag', name: 'Lintasan Zigzag', dir: 'W', hint: 'Sinar menjelajah hampir seluruh papan. Cermin di baris tengah dan kanan atas ikut menentukan.', rows: ['###########', '#....\\.\\..#', '#.......\\.#', '#.........#', '#.\\..\\T\\.\\#', '#.........#', '#.\\...L...#', '#......\\..#', '###########'] },
  { id: 'ruang-tengah', name: 'Ruang Tengah', dir: 'E', hint: 'Laser di tengah kiri menembak ke kanan. Sinar naik lewat tepi kanan, lalu memutar lewat kiri atas.', rows: ['###########', '#..\\.....T#', '#.....\\..\\#', '#.........#', '#\\.\\..\\...#', '#...L....\\#', '#..\\......#', '#........\\#', '###########'] },
  { id: 'pintu-putar', name: 'Pintu Putar', dir: 'E', hint: 'Sinar dari tengah bawah naik ke atas, lalu berputar di setengah kiri papan sebelum tiba di target.', rows: ['###########', '#.....T...#', '#.\\...\\...#', '#...\\...\\.#', '#.....\\...#', '#.\\.\\....\\#', '#.........#', '#....\\L.\\.#', '###########'] },
  { id: 'pantul-beruntun', name: 'Pantul Beruntun', dir: 'S', hint: 'Laser di tengah menembak ke bawah. Sinar memutar lewat kiri bawah, naik ke atas, lalu kembali ke tengah.', rows: ['###########', '#...\\..\\..#', '#.........#', '#\\........#', '#.........#', '#.\\.\\T.\\..#', '#\\..L.\\...#', '#.\\.\\.....#', '###########'] },
  { id: 'labirin-kecil', name: 'Labirin Kecil', dir: 'E', hint: 'Laser di kanan bawah menembak ke kanan. Sinar menyusuri papan lewat kiri sebelum tiba di pojok kanan atas.', rows: ['###########', '#........T#', '#......\\..#', '#..\\.....\\#', '#....\\..\\.#', '#.........#', '#.\\....L\\.#', '#\\.\\.\\....#', '###########'] },
  { id: 'ujung-labirin', name: 'Ujung Labirin', dir: 'E', hint: 'Jalur sinar panjang dan berputar. Cermin di kanan atas dekat target adalah kunci terakhir.', rows: ['###########', '#.\\.......#', '#..\\......#', '#.......\\T#', '#...\\....\\#', '#\\......\\.#', '#.\\.......#', '#\\..\\L...\\#', '###########'] },
  { id: 'cermin-terbalik', name: 'Cermin Terbalik', dir: 'N', hint: 'Laser di kanan papan menembak ke atas. Sinar memutar lewat kanan bawah, lalu naik lewat kiri tengah.', rows: ['###########', '#..\\.T....#', '#......\\.\\#', '#..\\.\\.L..#', '#.\\.......#', '#......\\.\\#', '#.....\\...#', '#..\\...\\..#', '###########'] },
  { id: 'cahaya-terakhir', name: 'Cahaya Terakhir', dir: 'W', hint: 'Sinar berkeliling hampir penuh sebelum turun ke target di kiri bawah.', rows: ['###########', '#\\L\\..\\..\\#', '#....\\....#', '#\\....\\...#', '#....\\...\\#', '#.........#', '#.........#', '#T...\\.\\..#', '###########'] },
];
export const LEVEL_COUNT = LEVELS.length;

const DELTA: Record<Dir, readonly [number, number]> = { E: [0, 1], S: [1, 0], W: [0, -1], N: [-1, 0] };
const SLASH: Record<Dir, Dir> = { E: 'N', N: 'E', W: 'S', S: 'W' };
const BACK: Record<Dir, Dir> = { E: 'S', S: 'E', W: 'N', N: 'W' };
const FALLBACK: Level = { id: 'kosong', name: 'Kosong', rows: ['###', '#L#', '###'], dir: 'E', hint: '' };

export function levelAt(index: number): Level {
  return LEVELS[clampInt(index, 0, Math.max(0, LEVEL_COUNT - 1), 0)] ?? LEVELS[0] ?? FALLBACK;
}

export function parseLevel(rows: readonly string[]): Cell[][] {
  return rows.map((row) => [...row].map((ch): Cell => (ch === '#' || ch === '\\' || ch === '/' || ch === 'L' || ch === 'T' || ch === '*' ? ch : '.')));
}

export function emitterOf(grid: readonly (readonly Cell[])[], dir: Dir = 'E'): { r: number; c: number; dir: Dir } | null {
  for (let r = 0; r < grid.length; r += 1) {
    const row = grid[r];
    if (!row) continue;
    for (let c = 0; c < row.length; c += 1) {
      if (row[c] === 'L') return { r, c, dir };
    }
  }
  return null;
}

export function mirrorsOf(rows: readonly string[]): { r: number; c: number }[] {
  const out: { r: number; c: number }[] = [];
  rows.forEach((text, r) => {
    [...text].forEach((ch, c) => {
      if (ch === '\\' || ch === '/') out.push({ r, c });
    });
  });
  return out;
}

export function freshOrientations(level: Level): Orientation[] {
  return mirrorsOf(level.rows).map(() => '\\');
}

export function mirrorCount(level: Level): number {
  return mirrorsOf(level.rows).length;
}

export function applyOrientations(level: Level, orientations: readonly Orientation[]): Cell[][] {
  const grid = parseLevel(level.rows);
  let index = 0;
  for (const row of grid) {
    for (let c = 0; c < row.length; c += 1) {
      const ch = row[c];
      if (ch === '\\' || ch === '/') {
        row[c] = orientations[index] === '/' ? '/' : '\\';
        index += 1;
      }
    }
  }
  return grid;
}

// Sinar berjalan lurus petak demi petak. Dinding dan tepi papan menghentikannya, target menyerap sinar.
export function traceBeam(grid: readonly (readonly Cell[])[], emitter: { r: number; c: number; dir: Dir }): Trace {
  const points: BeamPoint[] = [{ r: emitter.r, c: emitter.c }];
  const visited = new Set<string>([`${emitter.r},${emitter.c},${emitter.dir}`]);
  let { r, c, dir } = emitter;
  let hitMirror: { r: number; c: number } | null = null;
  for (;;) {
    const [dr, dc] = DELTA[dir];
    const nr = r + dr;
    const nc = c + dc;
    const row = grid[nr];
    const ch = row?.[nc];
    if (ch === undefined || ch === '#') return { points, hitTarget: false, hitMirror };
    points.push({ r: nr, c: nc });
    r = nr;
    c = nc;
    if (ch === 'T') return { points, hitTarget: true, hitMirror };
    if (ch === '\\' || ch === '/' || ch === '*') {
      if (ch !== '*') hitMirror = { r, c };
      dir = ch === '/' ? SLASH[dir] : BACK[dir];
    }
    const state = `${r},${c},${dir}`;
    if (visited.has(state)) return { points, hitTarget: false, hitMirror };
    visited.add(state);
  }
}

export function isSolved(level: Level, orientations: readonly Orientation[]): boolean {
  const grid = applyOrientations(level, orientations);
  const emitter = emitterOf(grid, level.dir);
  if (!emitter) return false;
  return traceBeam(grid, emitter).hitTarget;
}

export function freshState(): GameState {
  return { levelIndex: 0, orientations: freshOrientations(levelAt(0)), moves: 0, solvedIds: [] };
}

function withSolved(state: GameState, level: Level): string[] {
  if (state.solvedIds.includes(level.id) || !isSolved(level, state.orientations)) return state.solvedIds;
  return [...state.solvedIds, level.id];
}

export function toggleMirror(state: GameState, level: Level, mirrorIndex: number): { state: GameState; solved: boolean } {
  if (isSolved(level, state.orientations) || !Number.isInteger(mirrorIndex)) return { state, solved: isSolved(level, state.orientations) };
  if (mirrorIndex < 0 || mirrorIndex >= state.orientations.length) return { state, solved: false };
  const orientations = state.orientations.map((item, index) => (index === mirrorIndex ? (item === '\\' ? '/' : '\\') : item));
  const next: GameState = { ...state, orientations, moves: state.moves + 1 };
  const solved = isSolved(level, orientations);
  const solvedIds = withSolved(next, level);
  return { state: { ...next, solvedIds }, solved };
}

export function resetLevel(state: GameState): GameState {
  return { ...state, orientations: freshOrientations(levelAt(state.levelIndex)), moves: 0, solvedIds: state.solvedIds.slice() };
}

export function startLevel(state: GameState, index: number): GameState {
  const levelIndex = clampInt(index, 0, Math.max(0, LEVEL_COUNT - 1), state.levelIndex);
  if (levelIndex === state.levelIndex) return state;
  return { levelIndex, orientations: freshOrientations(levelAt(levelIndex)), moves: 0, solvedIds: state.solvedIds.slice() };
}

export function nextLevel(state: GameState): GameState {
  return LEVEL_COUNT < 2 ? state : startLevel(state, (state.levelIndex + 1) % LEVEL_COUNT);
}

export function parseSave(value: unknown): GameState | null {
  if (!isRecord(value)) return null;
  const rawLevel = typeof value.levelIndex === 'number' && Number.isInteger(value.levelIndex) ? value.levelIndex : -1;
  if (rawLevel < 0 || rawLevel >= LEVEL_COUNT) return null;
  const levelIndex = rawLevel;
  const level = levelAt(levelIndex);
  const count = mirrorCount(level);
  const raw = value.orientations;
  if (!Array.isArray(raw) || raw.length !== count) return null;
  const orientations: Orientation[] = [];
  for (const item of raw) {
    if (item !== '\\' && item !== '/') return null;
    orientations.push(item);
  }
  const rawMoves = value.moves;
  if (typeof rawMoves !== 'number' || !Number.isFinite(rawMoves) || rawMoves < 0) return null;
  const moves = clampInt(rawMoves, 0, 9_999_999, 0);
  const solvedIds: string[] = [];
  if (Array.isArray(value.solvedIds)) {
    for (const id of value.solvedIds) {
      if (typeof id === 'string' && LEVELS.some((item) => item.id === id) && !solvedIds.includes(id)) solvedIds.push(id);
    }
  }
  const state: GameState = { levelIndex, orientations, moves, solvedIds };
  return { ...state, solvedIds: withSolved(state, level) };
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

export function orientationAt(orientation: Orientation): number {
  return orientation === '/' ? 135 : 45;
}

export function rotateTone(orientation: Orientation): number {
  return orientation === '/' ? 660 : 520;
}

