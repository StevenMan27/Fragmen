// Logika murni Milidetik: fase percobaan reaksi, riwayat waktu, statistik, dan simpan-muat tervalidasi.
import { clampInt, isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';
import { formatNumber } from '../../engine/format';

export const SAVE_KEY = 'game.millisecond-reflex.v1';
export const SAVE_VERSION = 1;
export const HISTORY_MAX = 20;
export const DELAY_MIN_MS = 1800;
export const DELAY_SPAN_MS = 2400;
export const DELAY_MAX_MS = 4200;

const STARTED_MAX = 1_000_000_000_000_000;
const MS_MAX = 600_000;
const COUNT_MAX = 1_000_000_000;

export type Phase = 'idle' | 'waiting' | 'go' | 'done' | 'early';

export interface GameState {
  phase: Phase;
  startedAt: number;
  result: number | null;
  history: number[];
  attempts: number;
  best: number | null;
  earlyCount: number;
}

const PHASES: readonly Phase[] = ['idle', 'waiting', 'go', 'done', 'early'];

export function freshState(): GameState {
  return { phase: 'idle', startedAt: 0, result: null, history: [], attempts: 0, best: null, earlyCount: 0 };
}

// Mulai percobaan baru hanya dari fase yang tidak sedang berjalan; fase waiting/go mengembalikan state yang sama.
export function startAttempt(state: GameState): GameState {
  if (state.phase !== 'idle' && state.phase !== 'done' && state.phase !== 'early') return state;
  return { ...state, phase: 'waiting', startedAt: 0, result: null };
}

// Lampu hijau hanya boleh menyala dari fase waiting.
export function markGo(state: GameState, now: number): GameState {
  if (state.phase !== 'waiting') return state;
  return { ...state, phase: 'go', startedAt: Number.isFinite(now) ? Math.max(0, now) : 0 };
}

// Klik saat lampu hijau: hitung selisih waktu, catat ke riwayat (maksimal HISTORY_MAX), dan perbarui rekor.
export function clickDuringGo(state: GameState, now: number): GameState {
  if (state.phase !== 'go') return state;
  const raw = Number.isFinite(now) ? now - state.startedAt : 0;
  const result = Math.max(0, Math.round(raw));
  const history = [...state.history, result].slice(-HISTORY_MAX);
  const best = state.best === null || result < state.best ? result : state.best;
  return {
    ...state,
    phase: 'done',
    result,
    history,
    attempts: state.attempts + 1,
    best,
  };
}

// Klik saat lampu masih merah: dihitung terlalu cepat dan tidak masuk riwayat.
export function clickDuringWaiting(state: GameState): GameState {
  if (state.phase !== 'waiting') return state;
  return { ...state, phase: 'early', earlyCount: state.earlyCount + 1 };
}

export function resetStats(_state: GameState): GameState {
  return freshState();
}

export function average(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  let sum = 0;
  for (const value of values) sum += value;
  return Math.round(sum / values.length);
}

export function bestOf(values: readonly number[]): number | null {
  let best: number | null = null;
  for (const value of values) {
    if (!Number.isFinite(value)) continue;
    if (best === null || value < best) best = value;
  }
  return best;
}

export function formatMs(ms: number): string {
  return `${formatNumber(Math.round(Number.isFinite(ms) ? ms : 0))} ms`;
}

// Jeda acak 1800 sampai 4200 ms; rng dijepit ke [0, 1) agar keluaran selalu sah.
export function nextDelay(rng: () => number = Math.random): number {
  const raw = rng();
  const roll = Number.isFinite(raw) ? Math.min(0.999999, Math.max(0, raw)) : 0;
  return DELAY_MIN_MS + Math.floor(roll * (DELAY_SPAN_MS + 1));
}

function parseClock(value: unknown, max: number): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  return Math.min(value, max);
}

function parseCount(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) return null;
  return clampInt(value, 0, COUNT_MAX, 0);
}

export function parseSave(value: unknown): GameState | null {
  if (!isRecord(value)) return null;
  const phase = value.phase;
  if (typeof phase !== 'string' || !PHASES.includes(phase as Phase)) return null;
  const startedAt = parseClock(value.startedAt, STARTED_MAX);
  if (startedAt === null) return null;
  let result: number | null = null;
  if (value.result !== null) {
    result = parseClock(value.result, MS_MAX);
    if (result === null) return null;
    result = Math.round(result);
  }
  if (!Array.isArray(value.history) || value.history.length > HISTORY_MAX) return null;
  const history: number[] = [];
  for (const item of value.history) {
    const ms = parseClock(item, MS_MAX);
    if (ms === null) return null;
    history.push(Math.round(ms));
  }
  const attempts = parseCount(value.attempts);
  const earlyCount = parseCount(value.earlyCount);
  if (attempts === null || earlyCount === null) return null;
  let best: number | null = null;
  if (value.best !== null) {
    best = parseClock(value.best, MS_MAX);
    if (best === null) return null;
    best = Math.round(best);
  }
  if (best === null && history.length > 0) best = bestOf(history);
  return {
    phase: phase as Phase,
    startedAt,
    result,
    history,
    attempts,
    best,
    earlyCount,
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
