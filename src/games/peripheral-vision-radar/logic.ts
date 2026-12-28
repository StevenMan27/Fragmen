// Logika murni Pinggir: titik di pinggir layar, klik benar, ronde, validasi simpan, dan rekor.
import { isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';
import type { GameState, Point } from './types';

export const SAVE_KEY = 'game.peripheral-vision-radar.v1';
export const SAVE_VERSION = 1;
export const ROUNDS = 20;
export const HIT_FREQ = 760;
export const MIN_RADIUS = 96;
export const MAX_RADIUS = 1280;
export const SAFE_MARGIN = 56;

function roll(rng: () => number): number {
  const raw = rng();
  return Number.isFinite(raw) ? Math.min(0.999999, Math.max(0, raw)) : 0;
}

function roundTo(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function freshState(): GameState {
  return { phase: 'idle', angle: 0, radius: 0, score: 0, round: 1, best: 0, record: false, reason: null };
}

function rollAngle(rng: () => number): number {
  return roundTo(roll(rng) * 360, 1);
}

function rollRadius(rng: () => number): number {
  return roundTo(MIN_RADIUS + roll(rng) * (MAX_RADIUS - MIN_RADIUS), 1);
}

function safeLimit(width: number, height: number): number {
  const w = Number.isFinite(width) ? Math.max(0, width) : 0;
  const h = Number.isFinite(height) ? Math.max(0, height) : 0;
  return Math.max(0, Math.min(w / 2, h / 2) - SAFE_MARGIN);
}

// Posisi piksel titik target: pusat layar ditambah radius pada sudut tertentu, dijepit ke area aman saat resize.
export function targetPoint(state: GameState, width: number, height: number): Point {
  const w = Number.isFinite(width) ? Math.max(0, width) : 0;
  const h = Number.isFinite(height) ? Math.max(0, height) : 0;
  const radius = Math.min(state.radius, safeLimit(width, height));
  const rad = (state.angle * Math.PI) / 180;
  return { x: roundTo(w / 2 + Math.cos(rad) * radius, 1), y: roundTo(h / 2 + Math.sin(rad) * radius, 1) };
}

export function startGame(state: GameState, rng: () => number = Math.random): GameState {
  if (state.phase === 'playing') return state;
  return { ...freshState(), phase: 'playing', best: state.best, angle: rollAngle(rng), radius: rollRadius(rng) };
}

export function restartGame(state: GameState, rng: () => number = Math.random): GameState {
  return startGame({ ...state, phase: 'idle' }, rng);
}

// Klik titik benar: skor naik satu dan ronde berikutnya siap. Ronde 20 selesai menjadi hasil.
export function hitTarget(state: GameState, rng: () => number = Math.random): GameState {
  if (state.phase !== 'playing') return state;
  const score = state.score + 1;
  if (state.round >= ROUNDS) {
    return { ...state, phase: 'done', score, round: ROUNDS, record: score > state.best, best: Math.max(state.best, score), reason: 'complete' };
  }
  return { ...state, score, round: state.round + 1, angle: rollAngle(rng), radius: rollRadius(rng) };
}

// Klik di luar titik: ronde berakhir dan skor tercatat sebagai hasil.
export function missTarget(state: GameState): GameState {
  if (state.phase !== 'playing') return state;
  return { ...state, phase: 'done', record: state.score > state.best, best: Math.max(state.best, state.score), reason: 'miss' };
}

export function resetStats(): GameState {
  return freshState();
}

/* ---------- Validasi simpan ---------- */
function isIntIn(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

function isNumIn(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

// Tipe, rentang, dan kombinasi fase diperiksa ketat: nilai asing atau fase yang saling bertabrakan ditolak, bukan dijepit.
export function parseSave(value: unknown): GameState | null {
  if (!isRecord(value)) return null;
  const { phase, angle, radius, score, round, best, record, reason } = value;
  if (phase !== 'idle' && phase !== 'playing' && phase !== 'done') return null;
  if (!isNumIn(angle, 0, 360) || !isNumIn(radius, 0, MAX_RADIUS)) return null;
  if (!isIntIn(score, 0, ROUNDS) || !isIntIn(round, 1, ROUNDS) || !isIntIn(best, 0, ROUNDS)) return null;
  if (typeof record !== 'boolean') return null;
  if (reason !== null && reason !== 'miss' && reason !== 'complete') return null;
  if (phase === 'idle') {
    if (score !== 0 || round !== 1 || angle !== 0 || radius !== 0 || record || reason !== null) return null;
  } else if (phase === 'playing') {
    if (score >= ROUNDS || round !== score + 1 || radius < MIN_RADIUS || record || reason !== null) return null;
  } else if (reason === 'complete') {
    if (score !== ROUNDS || round !== ROUNDS) return null;
  } else if (reason === 'miss') {
    if (score >= ROUNDS || round !== score + 1) return null;
  } else {
    return null;
  }
  if (phase === 'done') {
    if (best < score) return null;
    if (record && (best !== score || score === 0)) return null;
  }
  return { phase, angle, radius, score, round, best, record, reason };
}

function isSavedState(value: unknown): value is GameState {
  return parseSave(value) !== null;
}

// Ronde yang terputus saat halaman dimuat ulang tidak dilanjutkan; hanya rekor yang dibawa.
export function loadGame(): GameState {
  const data = unpackSave<GameState>(readStorageRaw(SAVE_KEY), SAVE_VERSION, isSavedState);
  const saved = data ? parseSave(data) : null;
  return saved ? { ...freshState(), best: saved.best } : freshState();
}

export function saveGame(state: GameState): void {
  writeStorageRaw(SAVE_KEY, packSave(state, SAVE_VERSION));
}
