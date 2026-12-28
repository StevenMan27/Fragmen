// Logika murni Bidik: tiga mode latihan, target, skor, validasi simpan, dan rekor per mode.
import { isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';
import { formatNumber } from '../../engine/format';

export const SAVE_KEY = 'game.aim-trainer-micro.v1';
export const SAVE_VERSION = 1;
export const SESSION_MS = 30_000;
export const HIT_FREQ = 880;
export const MISS_FREQ = 200;
export const GRID_COLS = 5;
export const GRID_ROWS = 4;

const MAX_TARGETS = 20;
const TARGET_BIG = 64;
const TARGET_SMALL = 28;
const DECAY_SCORE = 3800;
const POINT_BASE = 100;
const POINT_BONUS = 150;
const SPEED_BASE = 0.08;
const SPEED_PER_POINT = 0.00004;
const SPEED_SCORE_CAP = 3000;
const TRACK_GAIN = 160;
const COUNT_MAX = 1_000_000_000;
const SCORE_MAX = 100_000_000;
const COORD_MAX = 10_000;

export type Mode = 'grid' | 'flick' | 'tracking';
export type Phase = 'idle' | 'playing' | 'paused' | 'done';

export interface Point { x: number; y: number; }

export interface GameState {
  mode: Mode;
  targets: Point[];
  score: number;
  hits: number;
  misses: number;
  timeMs: number;
  record: boolean;
  best: Record<Mode, number>;
}

export interface HitResult { state: GameState; points: number; }

export const MODES: readonly Mode[] = ['grid', 'flick', 'tracking'];
export const MODE_LABEL: Readonly<Record<Mode, string>> = { grid: 'Grid', flick: 'Flick', tracking: 'Tracking' };

export function freshState(): GameState {
  return { mode: 'grid', targets: [], score: 0, hits: 0, misses: 0, timeMs: SESSION_MS, record: false, best: { grid: 0, flick: 0, tracking: 0 } };
}

function roll(rng: () => number): number {
  const raw = rng();
  return Number.isFinite(raw) ? Math.min(0.999999, Math.max(0, raw)) : 0;
}

// Ukuran target mengecil seiring skor, dari 64 px sampai 28 px.
export function targetSizeFor(score: number): number {
  const safe = Number.isFinite(score) ? Math.max(0, score) : 0;
  const size = Math.round(TARGET_BIG - (TARGET_BIG - TARGET_SMALL) * Math.min(1, safe / DECAY_SCORE));
  return Math.max(TARGET_SMALL, Math.min(TARGET_BIG, size));
}

function pointsFor(score: number): number {
  const progress = (TARGET_BIG - targetSizeFor(score)) / (TARGET_BIG - TARGET_SMALL);
  return POINT_BASE + Math.round(progress * POINT_BONUS);
}

// Kecepatan target tracking (px per ms) naik pelan seiring skor, tetap di bawah 0,2 px/ms.
function speedFor(score: number): number {
  const safe = Number.isFinite(score) ? Math.max(0, score) : 0;
  return SPEED_BASE + SPEED_PER_POINT * Math.min(safe, SPEED_SCORE_CAP);
}

function clampPoint(point: Point, width: number, height: number, size: number): Point {
  const maxX = Math.max(0, width - size);
  const maxY = Math.max(0, height - size);
  const x = Number.isFinite(point.x) ? Math.round(Math.max(0, Math.min(point.x, maxX))) : 0;
  const y = Number.isFinite(point.y) ? Math.round(Math.max(0, Math.min(point.y, maxY))) : 0;
  return { x, y };
}

function randPoint(width: number, height: number, size: number, rng: () => number): Point {
  const px = Math.max(0, width - size);
  const py = Math.max(0, height - size);
  return clampPoint({ x: roll(rng) * px, y: roll(rng) * py }, width, height, size);
}

// Grid 5 x 4: target selalu berada di satu sel dan tidak pernah keluar bidang.
function gridSlot(index: number, width: number, height: number, size: number): Point {
  const total = GRID_COLS * GRID_ROWS;
  const safe = ((Math.trunc(index) % total) + total) % total;
  const cellW = width / GRID_COLS;
  const cellH = height / GRID_ROWS;
  const col = safe % GRID_COLS;
  const row = Math.floor(safe / GRID_COLS);
  return clampPoint({ x: col * cellW + (cellW - size) / 2, y: row * cellH + (cellH - size) / 2 }, width, height, size);
}

function nextGridSlot(prev: number, rng: () => number): number {
  const total = GRID_COLS * GRID_ROWS;
  const picked = Math.min(total - 1, Math.floor(roll(rng) * total));
  return picked === prev ? (picked + 1) % total : picked;
}

function nearestSlot(point: Point, width: number, height: number, size: number): number {
  let best = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (let index = 0; index < GRID_COLS * GRID_ROWS; index += 1) {
    const slot = gridSlot(index, width, height, size);
    const distance = (slot.x - point.x) ** 2 + (slot.y - point.y) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = index;
    }
  }
  return best;
}

// Target tracking mengelilingi bidang lewat kurva Lissajous yang selalu dijepit di dalam batas.
export function trackAt(elapsedMs: number, width: number, height: number, size: number, score: number): Point {
  const elapsed = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
  const phase = elapsed * (speedFor(score) / TRACK_GAIN);
  const cx = Math.max(0, width - size) / 2;
  const cy = Math.max(0, height - size) / 2;
  const ax = Math.max(0, cx - 4);
  const ay = Math.max(0, cy - 4);
  const x = cx + Math.sin(phase) * ax;
  const y = cy + Math.sin(phase * 1.5 + Math.PI / 5) * ay * 0.82;
  return clampPoint({ x, y }, width, height, size);
}

export function initialTarget(mode: Mode, width: number, height: number, score: number, rng: () => number = Math.random): Point {
  if (width <= 0 || height <= 0) return { x: 0, y: 0 };
  const size = targetSizeFor(score);
  if (mode === 'grid') return gridSlot(nextGridSlot(-1, rng), width, height, size);
  if (mode === 'flick') return randPoint(width, height, size, rng);
  return trackAt(0, width, height, size, score);
}

function withTargets(state: GameState, targets: readonly Point[]): GameState {
  return { ...state, targets: targets.slice(0, MAX_TARGETS) };
}

export function startRound(state: GameState, mode: Mode, width: number, height: number, rng: () => number = Math.random): GameState {
  const base = state.mode === mode ? state : { ...state, mode };
  const fresh = { ...base, score: 0, hits: 0, misses: 0, timeMs: SESSION_MS, record: false };
  return withTargets(fresh, [initialTarget(mode, width, height, 0, rng)]);
}

export function selectMode(state: GameState, mode: Mode, width: number, height: number, rng: () => number = Math.random): GameState {
  return state.mode === mode ? state : startRound(state, mode, width, height, rng);
}

export function resetStats(state: GameState, width: number, height: number): GameState {
  return { ...freshState(), mode: state.mode, targets: [initialTarget(state.mode, width, height, 0)] };
}

function farPoint(origin: Point, width: number, height: number, size: number, rng: () => number): Point {
  const dist = (p: Point) => (p.x - origin.x) ** 2 + (p.y - origin.y) ** 2;
  let best = randPoint(width, height, size, rng);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidate = randPoint(width, height, size, rng);
    if (dist(candidate) > dist(best)) best = candidate;
  }
  return best;
}

// Kena target: skor naik, target pindah (grid ke sel lain, flick ke posisi jauh, tracking di kurva saat ini).
export function hitTarget(state: GameState, width: number, height: number, elapsedMs: number, rng: () => number = Math.random): HitResult {
  const points = pointsFor(state.score);
  const score = state.score + points;
  const nextSize = targetSizeFor(score);
  const current = state.targets[0];
  let target: Point;
  if (state.mode === 'grid') {
    const prev = current ? nearestSlot(current, width, height, targetSizeFor(state.score)) : 0;
    target = gridSlot(nextGridSlot(prev, rng), width, height, nextSize);
  } else if (state.mode === 'flick') {
    target = randPoint(width, height, nextSize, rng);
    if (current && (target.x - current.x) ** 2 + (target.y - current.y) ** 2 < 160 * 160) {
      target = farPoint(current, width, height, nextSize, rng);
    }
  } else {
    target = trackAt(elapsedMs, width, height, nextSize, score);
  }
  return { state: withTargets({ ...state, score, hits: state.hits + 1 }, [target]), points };
}

export function missTarget(state: GameState): GameState {
  return { ...state, misses: state.misses + 1 };
}

export function endRound(state: GameState): GameState {
  const record = state.score > state.best[state.mode] && state.score > 0;
  const best = { ...state.best, [state.mode]: Math.max(state.best[state.mode], state.score) };
  return { ...state, targets: [], timeMs: 0, record, best };
}

function samePoints(a: readonly Point[], b: readonly Point[]): boolean {
  return a.length === b.length && a.every((point, index) => point.x === b[index]?.x && point.y === b[index]?.y);
}

// Setelah resize: target grid dijepit ke sel terdekat, target tracking dihitung ulang dari waktu berjalan.
export function resizeTargets(state: GameState, width: number, height: number, elapsedMs: number): GameState {
  if (state.targets.length === 0 || width <= 0 || height <= 0) return state;
  const size = targetSizeFor(state.score);
  const targets = state.targets.map((point, index) => {
    if (state.mode === 'grid') return gridSlot(nearestSlot(point, width, height, size), width, height, size);
    if (state.mode === 'tracking' && index === 0) return trackAt(elapsedMs, width, height, size, state.score);
    return clampPoint(point, width, height, size);
  });
  return samePoints(state.targets, targets) ? state : withTargets(state, targets);
}

export function accuracyPercent(hits: number, misses: number): number {
  const total = hits + misses;
  return total <= 0 ? 0 : Math.round((hits / total) * 100);
}

export function formatRemaining(ms: number): string {
  const tenths = Math.floor(Math.max(0, Number.isFinite(ms) ? ms : 0) / 100);
  return `${Math.floor(tenths / 10)},${tenths % 10} dtk`;
}

export function formatScore(score: number): string {
  return formatNumber(Math.max(0, Math.round(Number.isFinite(score) ? score : 0)));
}

function parseWhole(value: unknown, max: number): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > max) return null;
  return value;
}

function parsePoint(value: unknown): Point | null {
  if (!isRecord(value)) return null;
  const x = value.x;
  const y = value.y;
  if (typeof x !== 'number' || !Number.isInteger(x) || typeof y !== 'number' || !Number.isInteger(y)) return null;
  if (x < 0 || y < 0 || x > COORD_MAX || y > COORD_MAX) return null;
  return { x, y };
}

function parseBest(value: unknown): Record<Mode, number> | null {
  if (!isRecord(value)) return null;
  const grid = parseWhole(value.grid, SCORE_MAX);
  const flick = parseWhole(value.flick, SCORE_MAX);
  const tracking = parseWhole(value.tracking, SCORE_MAX);
  if (grid === null || flick === null || tracking === null) return null;
  return { grid, flick, tracking };
}

// Validasi ketat sebelum clamp: tolak string, float, negatif, mode asing, array salah bentuk, dan best tidak sah.
export function parseSave(value: unknown): GameState | null {
  if (!isRecord(value)) return null;
  const mode = value.mode;
  if (typeof mode !== 'string' || !MODES.includes(mode as Mode)) return null;
  const rawTargets = value.targets;
  if (!Array.isArray(rawTargets) || rawTargets.length > MAX_TARGETS) return null;
  const targets: Point[] = [];
  for (const item of rawTargets) {
    const point = parsePoint(item);
    if (point === null) return null;
    targets.push(point);
  }
  const score = parseWhole(value.score, SCORE_MAX);
  const hits = parseWhole(value.hits, COUNT_MAX);
  const misses = parseWhole(value.misses, COUNT_MAX);
  const timeMs = parseWhole(value.timeMs, SESSION_MS);
  const best = parseBest(value.best);
  const record = value.record;
  if (typeof record !== 'boolean') return null;
  if (score === null || hits === null || misses === null || timeMs === null || best === null) return null;
  if (record && score <= 0) return null;
  return { mode: mode as Mode, targets, score, hits, misses, timeMs, record, best };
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
