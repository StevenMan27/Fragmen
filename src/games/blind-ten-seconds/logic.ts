// Logika murni Sepuluh Detik: mulai hitungan, berhenti, selisih terhadap 10 detik, rekor, dan simpan-muat tervalidasi.
import { isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';

export const SAVE_KEY = 'game.blind-ten-seconds.v1';
export const SAVE_VERSION = 1;
export const TARGET_SEC = 10;
export const MAX_RESULT_SEC = 3600;

export type Phase = 'idle' | 'counting' | 'done';

// startedAt: cap waktu (ms) saat hitungan dimulai. result: detik yang berlalu saat berhenti.
// best: selisih terkecil terhadap 10 detik dalam detik (null bila belum pernah selesai).
export interface GameState {
  phase: Phase;
  started: boolean;
  startedAt: number;
  result: number | null;
  best: number | null;
  record: boolean;
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function errorFor(result: number): number {
  return round2(Math.abs(result - TARGET_SEC));
}

export function freshState(): GameState {
  return { phase: 'idle', started: false, startedAt: 0, result: null, best: null, record: false };
}

export function startCount(state: GameState, now: number): GameState {
  if (state.phase === 'counting') return state;
  return { ...state, phase: 'counting', started: true, startedAt: now, result: null, record: false };
}

// Berhenti kapan pun: elapsed minimal 1 ms, hasil dan selisih dibulatkan dua desimal.
export function finishCount(state: GameState, now: number): GameState {
  if (state.phase !== 'counting') return state;
  const elapsedMs = Math.max(1, Math.round(now - state.startedAt));
  const result = round2(elapsedMs / 1000);
  const error = errorFor(result);
  const better = state.best === null || error < state.best;
  return {
    ...state,
    phase: 'done',
    started: true,
    result,
    best: better ? error : state.best,
    record: better && state.best !== null,
  };
}

// Tab tersembunyi atau muat ulang saat menghitung: kembali ke idle, rekor tetap.
export function abortCount(state: GameState): GameState {
  if (state.phase !== 'counting') return state;
  return { ...freshState(), best: state.best };
}

export function resetStats(state: GameState): GameState {
  return { ...freshState(), best: state.best };
}

/* ---------- Validasi simpan ---------- */
function isFiniteIn(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

export function parseSave(value: unknown): GameState | null {
  if (!isRecord(value)) return null;
  const phase = value.phase;
  if (phase !== 'idle' && phase !== 'counting' && phase !== 'done') return null;
  const started = value.started;
  const record = value.record;
  if (typeof started !== 'boolean' || typeof record !== 'boolean') return null;
  const startedAt = value.startedAt;
  if (typeof startedAt !== 'number' || !Number.isInteger(startedAt) || startedAt < 0) return null;
  const rawResult = value.result;
  const rawBest = value.best;
  const result = rawResult === null ? null : isFiniteIn(rawResult, 0.01, MAX_RESULT_SEC) ? rawResult : undefined;
  const best = rawBest === null ? null : isFiniteIn(rawBest, 0, TARGET_SEC) ? rawBest : undefined;
  if (result === undefined || best === undefined) return null;
  if (phase === 'idle') {
    if (started || startedAt !== 0 || result !== null || record) return null;
    return { phase, started, startedAt, result, best, record };
  }
  if (startedAt <= 0) return null;
  if (phase === 'counting') {
    if (!started || result !== null || record) return null;
    return { phase, started, startedAt, result, best, record };
  }
  if (!started || result === null) return null;
  const error = errorFor(result);
  if (best === null || error > best) return null;
  if (record && best !== error) return null;
  return { phase, started, startedAt, result, best, record };
}

function isSavedState(value: unknown): value is GameState {
  return parseSave(value) !== null;
}

export function loadGame(): GameState {
  const data = unpackSave<GameState>(readStorageRaw(SAVE_KEY), SAVE_VERSION, isSavedState);
  const parsed = data ? parseSave(data) : null;
  if (!parsed) return freshState();
  return abortCount(parsed);
}

export function saveGame(state: GameState): void {
  writeStorageRaw(SAVE_KEY, packSave(state, SAVE_VERSION));
}
