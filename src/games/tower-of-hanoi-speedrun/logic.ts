// Logika murni Menara: delapan cakram, tiga tiang, rekor waktu dan langkah, serta simpan-muat tervalidasi.
import { clampInt, isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';

export const DISCS = 8;
export const TOWER_COUNT = 3;
export const MIN_MOVES = 255;
export const SAVE_KEY = 'game.tower-of-hanoi-speedrun.v1';
export const SAVE_VERSION = 1;
const MAX_ELAPSED_MS = 86_400_000;
const MAX_COUNT = 1_000_000;

export interface DiscColor {
  id: number;
  name: string;
  bg: string;
  ink: string;
}

const MERAH: DiscColor = { id: 1, name: 'Merah', bg: '#c81e1e', ink: '#ffffff' };

export const PALETTE: readonly DiscColor[] = [
  MERAH,
  { id: 2, name: 'Oranye', bg: '#ea580c', ink: '#1c1917' },
  { id: 3, name: 'Kuning', bg: '#f5c400', ink: '#1c1917' },
  { id: 4, name: 'Hijau', bg: '#15803d', ink: '#ffffff' },
  { id: 5, name: 'Toska', bg: '#0f766e', ink: '#ffffff' },
  { id: 6, name: 'Biru', bg: '#1d4ed8', ink: '#ffffff' },
  { id: 7, name: 'Ungu', bg: '#7e22ce', ink: '#ffffff' },
  { id: 8, name: 'Merah muda', bg: '#be185d', ink: '#ffffff' },
];

export function discColor(n: number): DiscColor {
  return PALETTE[n - 1] ?? MERAH;
}

export function discName(n: number): string {
  return discColor(n).name;
}

export interface GameState {
  towers: number[][]; // setiap tiang berisi cakram dari bawah ke atas
  moves: number;
  elapsedMs: number;
  bestMs: number;
  bestMoves: number;
  solvedCount: number;
}

export interface Move {
  from: number;
  to: number;
}

export interface Shake {
  tower: number;
  nonce: number;
}

export function freshTowers(): number[][] {
  const left = Array.from({ length: DISCS }, (_, index) => DISCS - index);
  return [left, [], []];
}

export function freshState(): GameState {
  return { towers: freshTowers(), moves: 0, elapsedMs: 0, bestMs: 0, bestMoves: 0, solvedCount: 0 };
}

export function topDisc(tower: readonly number[]): number | null {
  return tower.length > 0 ? (tower[tower.length - 1] ?? null) : null;
}

export function canMove(towers: readonly number[][], from: number, to: number): boolean {
  if (from === to || !Number.isInteger(from) || !Number.isInteger(to)) return false;
  if (from < 0 || from >= TOWER_COUNT || to < 0 || to >= TOWER_COUNT) return false;
  const source = towers[from];
  const target = towers[to];
  if (!source || !target || source.length === 0) return false;
  const moving = topDisc(source);
  const targetTop = topDisc(target);
  if (moving === null) return false;
  return targetTop === null || targetTop > moving;
}

export function isSolved(towers: readonly number[][]): boolean {
  const left = towers[0];
  const middle = towers[1];
  const right = towers[2];
  if (!left || !middle || !right) return false;
  return left.length === 0 && middle.length === 0 && right.length === DISCS;
}

// Memindahkan satu cakram teratas dan menambah hitungan langkah; papan yang sudah selesai tidak berubah lagi.
export function applyMove(state: GameState, from: number, to: number): GameState {
  if (isSolved(state.towers) || !canMove(state.towers, from, to)) return state;
  const towers = state.towers.map((tower) => tower.slice());
  const source = towers[from];
  const target = towers[to];
  if (!source || !target) return state;
  const moving = source.pop();
  if (moving === undefined) return state;
  target.push(moving);
  return { ...state, towers, moves: state.moves + 1 };
}

// Mencatat rekor saat papan selesai: waktu tercepat dan langkah tersedikit disimpan terpisah.
export function finishIfSolved(state: GameState): GameState {
  if (state.moves <= 0 || !isSolved(state.towers)) return state;
  const nextBestMs =
    state.bestMs === 0
      ? state.elapsedMs
      : state.elapsedMs > 0 && state.elapsedMs < state.bestMs
        ? state.elapsedMs
        : state.bestMs;
  const nextBestMoves = state.bestMoves === 0 ? state.moves : Math.min(state.bestMoves, state.moves);
  return { ...state, bestMs: nextBestMs, bestMoves: nextBestMoves, solvedCount: state.solvedCount + 1 };
}

export function moveDisc(state: GameState, from: number, to: number): GameState {
  if (isSolved(state.towers)) return state;
  const next = applyMove(state, from, to);
  return next === state ? state : finishIfSolved(next);
}

export function resetBoard(state: GameState): GameState {
  return { ...freshState(), bestMs: state.bestMs, bestMoves: state.bestMoves, solvedCount: state.solvedCount };
}

export function optimalMoves(n: number): number {
  const count = Math.max(0, Math.floor(Number.isFinite(n) ? n : 0));
  return 2 ** count - 1;
}

function pushMoves(out: Move[], n: number, from: number, to: number, via: number): void {
  if (n <= 0) return;
  pushMoves(out, n - 1, from, via, to);
  out.push({ from, to });
  pushMoves(out, n - 1, via, to, from);
}

// Urutan langkah optimal untuk n cakram; kedalaman rekursi hanya n, jadi n = 8 aman.
export function solveSequence(n: number, from = 0, to = 2, via = 1): Move[] {
  const out: Move[] = [];
  if (!Number.isInteger(n) || n <= 0) return out;
  const valid = (index: number) => Number.isInteger(index) && index >= 0 && index < TOWER_COUNT;
  if (!valid(from) || !valid(to) || !valid(via) || from === to || from === via || to === via) return out;
  pushMoves(out, n, from, to, via);
  return out;
}

export function timerRunning(state: GameState): boolean {
  return state.moves > 0 && !isSolved(state.towers);
}

// Waktu ditampilkan sebagai mm:ss; menit boleh lebih dari 59, sama seperti Pola.
export function formatTime(ms: number): string {
  const total = Math.floor((Number.isFinite(ms) ? Math.max(0, ms) : 0) / 1000);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/* ---------- Validasi simpan ---------- */

function readTowers(value: unknown): number[][] | null {
  if (!Array.isArray(value) || value.length !== TOWER_COUNT) return null;
  const items: readonly unknown[] = value;
  const seen = new Set<number>();
  const towers: number[][] = [];
  for (const item of items) {
    if (!Array.isArray(item)) return null;
    const list: readonly unknown[] = item;
    const tower: number[] = [];
    for (const disc of list) {
      if (typeof disc !== 'number' || !Number.isInteger(disc) || disc < 1 || disc > DISCS) return null;
      if (seen.has(disc)) return null;
      seen.add(disc);
      tower.push(disc);
    }
    towers.push(tower);
  }
  return seen.size === DISCS ? towers : null;
}

export function parseSave(value: unknown): GameState | null {
  if (!isRecord(value)) return null;
  const towers = readTowers(value.towers);
  if (!towers) return null;
  const rawMoves = value.moves;
  if (typeof rawMoves !== 'number' || !Number.isFinite(rawMoves) || rawMoves < 0) return null;
  return {
    towers,
    moves: clampInt(rawMoves, 0, MAX_COUNT, 0),
    elapsedMs: clampInt(value.elapsedMs, 0, MAX_ELAPSED_MS, 0),
    bestMs: clampInt(value.bestMs, 0, MAX_ELAPSED_MS, 0),
    bestMoves: clampInt(value.bestMoves, 0, MAX_COUNT, 0),
    solvedCount: clampInt(value.solvedCount, 0, MAX_COUNT, 0),
  };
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
