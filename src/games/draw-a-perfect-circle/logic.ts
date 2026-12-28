// Logika murni Lingkar: titik tarikan, penilaian kebulatan, rekor, dan simpan-muat tervalidasi.
import { isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';

export const SAVE_KEY = 'game.draw-a-perfect-circle.v1';
export const SAVE_VERSION = 1;
export const CANVAS_W = 600;
export const CANVAS_H = 400;
// Sampling jarak minimum menjaga satu tarikan tetap di bawah 1000 titik.
export const MAX_POINTS = 1000;
export const MIN_POINTS = 12;
export const MIN_STEP = 6;
export const MIN_SPAN = 40;
export const MIN_RADIUS = 20;
export const MAX_ATTEMPTS = 9999;
export const KEY_STEP = 18;
export const KEY_TURN = Math.PI / 12;
export const P_RAISE = 95;
const DEVIATION_FACTOR = 2.2;

export interface Point {
  x: number;
  y: number;
}

export interface GameState {
  points: Point[];
  score: number;
  attempts: number;
  best: number;
  done: boolean;
  record: boolean;
}

export type FinishOutcome = 'short' | 'scored';

export interface FinishResult {
  state: GameState;
  outcome: FinishOutcome;
}

export interface KeyboardResult {
  state: GameState;
  heading: number;
  blocked: boolean;
}

// Titik awal keyboard: puncak lingkaran berjari-jari 70 di tengah kertas.
export const KEY_START: Point = { x: CANVAS_W / 2, y: CANVAS_H / 2 - 70 };

export function freshState(): GameState {
  return { points: [], score: 0, attempts: 0, best: 0, done: false, record: false };
}

// Bentuk yang ditulis ke penyimpanan: hanya statistik, kanvas selalu mulai bersih saat dimuat ulang.
export function toSaved(state: GameState): GameState {
  return { points: [], score: 0, attempts: state.attempts, best: state.best, done: false, record: false };
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

export function clampToCanvas(point: Point): Point {
  const x = Math.min(CANVAS_W, Math.max(0, finiteOr(point.x, 0)));
  const y = Math.min(CANVAS_H, Math.max(0, finiteOr(point.y, 0)));
  return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
}

// Mulai tarikan baru: kanvas, skor, dan penanda rekor lama dibersihkan, statistik dipertahankan.
export function beginTrace(state: GameState, raw: Point): GameState {
  return {
    points: [clampToCanvas(raw)],
    score: 0,
    attempts: state.attempts,
    best: state.best,
    done: false,
    record: false,
  };
}

// Tambah titik hanya bila belum 1000 dan jaraknya dari titik terakhir minimal minStep.
export function extendTrace(state: GameState, raw: Point, minStep: number = MIN_STEP): GameState {
  if (state.done || state.points.length === 0 || state.points.length >= MAX_POINTS) return state;
  const point = clampToCanvas(raw);
  const last = state.points[state.points.length - 1];
  if (last && Math.hypot(point.x - last.x, point.y - last.y) < minStep) return state;
  return { ...state, points: [...state.points, point] };
}

export function clearTrace(state: GameState): GameState {
  if (state.points.length === 0 && !state.done && state.score === 0 && !state.record) return state;
  return { ...state, points: [], score: 0, done: false, record: false };
}

// Skor 0 sampai 100 dari keseragaman jari-jari terhadap titik pusat (koefisien variasi).
// Lingkaran sempurna punya variasi nol dan bernilai 100; garis lurus dan elips jelas turun.
// Mengembalikan null bila tarikan terlalu pendek, terlalu kecil, atau berisi koordinat tidak sah.
export function evaluateTrace(points: readonly Point[]): number | null {
  const count = points.length;
  if (count < MIN_POINTS) return null;
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let sx = 0;
  let sy = 0;
  for (const point of points) {
    if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
    sx += point.x;
    sy += point.y;
  }
  if (Math.max(maxX - minX, maxY - minY) < MIN_SPAN) return null;
  const cx = sx / count;
  const cy = sy / count;
  let sum = 0;
  let sumSq = 0;
  for (const point of points) {
    const radius = Math.hypot(point.x - cx, point.y - cy);
    sum += radius;
    sumSq += radius * radius;
  }
  const mean = sum / count;
  if (mean < MIN_RADIUS) return null;
  const variance = Math.max(0, sumSq / count - mean * mean);
  const variation = Math.sqrt(variance) / mean;
  const raw = 100 * (1 - variation * DEVIATION_FACTOR);
  return Math.max(0, Math.min(100, Math.round(raw)));
}

// Lepas jari atau Enter: nilai tarikan. Tarikan pendek dibersihkan tanpa menambah percobaan.
export function finishTrace(state: GameState): FinishResult {
  if (state.done) return { state, outcome: 'scored' };
  const score = evaluateTrace(state.points);
  if (score === null) return { state: clearTrace(state), outcome: 'short' };
  const attempts = Math.min(MAX_ATTEMPTS, state.attempts + 1);
  const record = score > state.best;
  const best = Math.max(state.best, score);
  return {
    state: { points: state.points, score, attempts, best, done: true, record },
    outcome: 'scored',
  };
}

export function gradeLabel(score: number): string {
  if (score >= P_RAISE) return 'Hampir sempurna';
  if (score >= 85) return 'Sangat bulat';
  if (score >= 70) return 'Cukup bulat';
  if (score >= 50) return 'Masih meleset';
  return 'Belum lingkaran';
}

// Satu langkah keyboard: kiri dan kanan membelok 15 derajat lalu maju 18px, atas maju lurus,
// bawah mundur. Titik awal dipakai saat kanvas masih kosong atau hasil terakhir sudah dinilai.
export function stepKeyboard(state: GameState, heading: number, turn: -1 | 0 | 1, backward = false): KeyboardResult {
  const baseHeading = Number.isFinite(heading) ? heading : 0;
  const nextHeading = baseHeading + turn * KEY_TURN;
  const fresh = state.done || state.points.length === 0;
  const origin = fresh ? KEY_START : state.points[state.points.length - 1];
  if (!origin) return { state, heading: nextHeading, blocked: false };
  const direction = backward ? -1 : 1;
  const nx = origin.x + Math.cos(nextHeading) * KEY_STEP * direction;
  const ny = origin.y + Math.sin(nextHeading) * KEY_STEP * direction;
  if (nx < 0 || nx > CANVAS_W || ny < 0 || ny > CANVAS_H) {
    return { state, heading: nextHeading, blocked: true };
  }
  const point = clampToCanvas({ x: nx, y: ny });
  if (fresh) {
    const started = beginTrace(state, origin);
    return { state: { ...started, points: [...started.points, point] }, heading: nextHeading, blocked: false };
  }
  if (state.points.length >= MAX_POINTS) return { state, heading: nextHeading, blocked: true };
  return { state: { ...state, points: [...state.points, point] }, heading: nextHeading, blocked: false };
}

export function resetStats(): GameState {
  return freshState();
}

/* ---------- Validasi simpan ---------- */
function isIntIn(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

function parsePoint(value: unknown): Point | null {
  if (!isRecord(value)) return null;
  const x = value.x;
  const y = value.y;
  if (typeof x !== 'number' || typeof y !== 'number') return null;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  if (x < 0 || x > CANVAS_W || y < 0 || y > CANVAS_H) return null;
  return { x, y };
}

// Tipe, rentang, jumlah titik, dan kecocokan antar-bidang diperiksa ketat tanpa clamp diam-diam.
export function parseSave(value: unknown): GameState | null {
  if (!isRecord(value)) return null;
  const score = value.score;
  const attempts = value.attempts;
  const best = value.best;
  if (!isIntIn(score, 0, 100) || !isIntIn(attempts, 0, MAX_ATTEMPTS) || !isIntIn(best, 0, 100)) return null;
  const done = value.done;
  const record = value.record;
  if (typeof done !== 'boolean' || typeof record !== 'boolean') return null;
  const rawPoints = value.points;
  if (!Array.isArray(rawPoints) || rawPoints.length > MAX_POINTS) return null;
  const points: Point[] = [];
  for (const item of rawPoints) {
    const point = parsePoint(item);
    if (!point) return null;
    points.push(point);
  }
  if (attempts === 0 && best !== 0) return null;
  if (!done) {
    if (points.length !== 0 || score !== 0 || record) return null;
    return { points: [], score: 0, attempts, best, done: false, record: false };
  }
  if (attempts < 1 || points.length < MIN_POINTS) return null;
  if (score > best) return null;
  if (record && (score !== best || score < 1)) return null;
  return { points, score, attempts, best, done: true, record };
}

function isSavedState(value: unknown): value is GameState {
  return parseSave(value) !== null;
}

export function loadGame(): GameState {
  const data = unpackSave<GameState>(readStorageRaw(SAVE_KEY), SAVE_VERSION, isSavedState);
  return (data ? parseSave(data) : null) ?? freshState();
}

export function saveGame(state: GameState): void {
  writeStorageRaw(SAVE_KEY, packSave(toSaved(state), SAVE_VERSION));
}
