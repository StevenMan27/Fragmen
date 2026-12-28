// Logika murni Drift: state balapan, checkpoint berurutan, hitung lap, rekor waktu per sirkuit, dan validasi simpan ketat.
import { isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';
import { crossedCheckpoint, getGeom, startPose } from './geom';
import { MAX_DT, MAX_SPEED, REVERSE_MAX, stepCar } from './physics';
import { WORLD_H, WORLD_W, getTrack, isTrackId } from './track';
import type { BestTimes, Car, GameState, InputState, Phase, TrackId } from './types';

export const SAVE_KEY = 'game.micro-drift-circuit.v1';
export const SAVE_VERSION = 1;
export const LAPS = 3;
export const MAX_TIME_MS = 1_800_000;
const TRACK_IDS: readonly TrackId[] = ['oval', 'snake', 'maze'];

export function emptyBest(): BestTimes {
  return { oval: 0, snake: 0, maze: 0 };
}

export function formatTime(ms: number): string {
  const safe = Number.isFinite(ms) ? Math.max(0, Math.floor(ms)) : 0;
  const minutes = Math.floor(safe / 60000);
  const seconds = Math.floor((safe % 60000) / 1000);
  const centis = Math.floor((safe % 1000) / 10);
  return `${minutes}:${seconds.toString().padStart(2, '0')}.${centis.toString().padStart(2, '0')}`;
}

function poseCar(trackId: TrackId): Car {
  const pose = startPose(trackId);
  return { x: pose.x, y: pose.y, angle: pose.angle, speed: 0 };
}

export function freshState(trackId: TrackId = 'oval', best: BestTimes = emptyBest()): GameState {
  return {
    phase: 'idle',
    trackId,
    car: poseCar(trackId),
    lap: 0,
    nextCp: 1,
    timeMs: 0,
    best: { ...best },
    lastTimeMs: 0,
    record: false,
  };
}

// Memilih sirkuit hanya boleh sebelum balapan dimulai atau setelah selesai.
export function selectTrack(state: GameState, trackId: TrackId): GameState {
  if (state.phase === 'playing' || state.trackId === trackId) return state;
  return freshState(trackId, state.best);
}

export function startRace(state: GameState): GameState {
  if (state.phase === 'playing') return state;
  return { ...freshState(state.trackId, state.best), phase: 'playing' };
}

export function backToIdle(state: GameState): GameState {
  return freshState(state.trackId, state.best);
}

export function resetStats(state: GameState): GameState {
  return freshState(state.trackId);
}

// Melaju satu langkah waktu: mobil maju, timer berjalan, checkpoint berurutan menaikkan lap, 3 lap mengakhiri balapan.
export function step(state: GameState, input: InputState, dt: number): GameState {
  if (state.phase !== 'playing') return state;
  if (!(dt > 0)) return state;
  const h = Math.min(dt, MAX_DT);
  const track = getTrack(state.trackId);
  const geom = getGeom(state.trackId);
  const cpCount = track.points.length;
  const before = state.car;
  const moved = stepCar(before, input, h, track);
  let timeMs = Math.min(MAX_TIME_MS, state.timeMs + h * 1000);
  let lap = state.lap;
  let cursor = state.nextCp;
  let phase: Phase = 'playing';

  let guard = 0;
  while (guard < cpCount) {
    if (!crossedCheckpoint(geom, cursor, before, moved.car)) break;
    if (cursor === 0) {
      if (lap + 1 >= LAPS) {
        lap = LAPS;
        phase = 'done';
        break;
      }
      lap += 1;
      cursor = 1;
    } else {
      cursor = (cursor + 1) % cpCount;
    }
    guard += 1;
  }

  if (phase === 'done') {
    const lastTimeMs = Math.round(timeMs);
    const prevBest = state.best[state.trackId];
    const record = prevBest === 0 || lastTimeMs < prevBest;
    const best: BestTimes = record ? { ...state.best, [state.trackId]: lastTimeMs } : { ...state.best };
    return { ...state, phase, car: moved.car, lap, nextCp: cursor, timeMs: lastTimeMs, best, lastTimeMs, record };
  }
  return { ...state, phase, car: moved.car, lap, nextCp: cursor, timeMs, record: false, lastTimeMs: 0 };
}

/* ---------- Validasi simpan ---------- */
function isIntIn(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

function isNumIn(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function parseCar(value: unknown): Car | null {
  if (!isRecord(value)) return null;
  const { x, y, angle, speed } = value;
  if (!isNumIn(x, 0, WORLD_W) || !isNumIn(y, 0, WORLD_H)) return null;
  if (!isNumIn(angle, 0, 360) || !isNumIn(speed, -REVERSE_MAX, MAX_SPEED)) return null;
  return { x, y, angle, speed };
}

function parseBest(value: unknown): BestTimes | null {
  if (!isRecord(value)) return null;
  const out = emptyBest();
  for (const id of TRACK_IDS) {
    const entry = value[id];
    if (!isIntIn(entry, 0, MAX_TIME_MS)) return null;
    out[id] = entry;
  }
  return out;
}

// Tipe, rentang, dan kombinasi fase diperiksa ketat: nilai asing atau kombinasi mustahil ditolak, bukan dijepit.
export function parseSave(value: unknown): GameState | null {
  if (!isRecord(value)) return null;
  const { phase, trackId, car, lap, nextCp, timeMs, best, lastTimeMs, record } = value;
  if (phase !== 'idle' && phase !== 'playing' && phase !== 'done') return null;
  if (!isTrackId(trackId)) return null;
  const parsedCar = parseCar(car);
  const parsedBest = parseBest(best);
  if (!parsedCar || !parsedBest) return null;
  const cpCount = getTrack(trackId).points.length;
  if (!isIntIn(lap, 0, LAPS) || !isIntIn(nextCp, 0, cpCount - 1)) return null;
  if (!isNumIn(timeMs, 0, MAX_TIME_MS) || !isIntIn(lastTimeMs, 0, MAX_TIME_MS)) return null;
  if (typeof record !== 'boolean') return null;
  const pose = poseCar(trackId);

  if (phase === 'idle') {
    if (parsedCar.x !== pose.x || parsedCar.y !== pose.y || parsedCar.angle !== pose.angle || parsedCar.speed !== 0) return null;
    if (lap !== 0 || nextCp !== 1 || timeMs !== 0 || lastTimeMs !== 0 || record) return null;
  } else if (phase === 'playing') {
    if (lap >= LAPS || lastTimeMs !== 0 || record) return null;
    // Belum ada waktu berarti mobil masih di garis start dengan kecepatan nol.
    const parked = parsedCar.x === pose.x && parsedCar.y === pose.y && parsedCar.angle === pose.angle && parsedCar.speed === 0;
    if (timeMs === 0 && !parked) return null;
    if (lap === 0 && nextCp === 0) return null;
  } else {
    if (lap !== LAPS || nextCp !== 0 || timeMs <= 0 || lastTimeMs !== timeMs) return null;
    const own = parsedBest[trackId];
    if (own <= 0 || own > lastTimeMs) return null;
    if (record && own !== lastTimeMs) return null;
  }
  return { phase, trackId, car: parsedCar, lap, nextCp, timeMs, best: parsedBest, lastTimeMs, record };
}

function isSavedState(value: unknown): value is GameState {
  return parseSave(value) !== null;
}

// Balapan yang terputus saat halaman dimuat ulang tidak dilanjutkan; hanya rekor dan sirkuit terakhir yang dibawa.
export function loadGame(): GameState {
  const data = unpackSave<GameState>(readStorageRaw(SAVE_KEY), SAVE_VERSION, isSavedState);
  const saved = data ? parseSave(data) : null;
  return saved ? freshState(saved.trackId, saved.best) : freshState();
}

export function saveGame(state: GameState): void {
  writeStorageRaw(SAVE_KEY, packSave(state, SAVE_VERSION));
}
