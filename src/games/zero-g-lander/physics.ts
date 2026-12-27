// Pendarat: fisika gravitasi rendah, landasan, skor, dan simpan skor terbaik.
import { clamp } from '../../engine/math';
import { formatDecimal, formatNumber } from '../../engine/format';
import { clampFinite, clampInt, isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';
import type { Best, Hud, Impact, Input, State } from './types';

export const WORLD_H = 600;
export const PX_PER_M = 24;
export const GRAVITY = 1.62 * PX_PER_M;
export const THRUST = GRAVITY * 3.1;
export const STRAFE = GRAVITY * 1.55;
export const SOFT_LIMIT = 5;
export const MAX_FUEL = 100;
export const BURN = 19;
export const SIDE_BURN = 4.5;
export const LANDER_HALF = 12;
export const START_Y = 64;
export const SPAWN_FRACTION = 0.38;
export const PAD_FRACTIONS: readonly number[] = [0.24, 0.5, 0.76];
export const CHORD: readonly number[] = [392, 523.25, 659.25, 783.99];
export const SAVE_KEY = 'game.zero-g-lander.v1';
const SAVE_VERSION = 1;
const PAD_INSET = 8;

// Permukaan bulan tanpa landasan, dalam satuan dunia (px logis).
function rawTerrain(x: number): number {
  return 478 + Math.sin(x * 0.009 + 0.5) * 22 + Math.sin(x * 0.022 + 1.4) * 10 + Math.sin(x * 0.047) * 4;
}

export function padWidth(worldW: number): number {
  return clamp(worldW * 0.17, 64, 120);
}

export interface PadInfo { x: number; top: number; half: number }

export function padInfos(worldW: number): PadInfo[] {
  return PAD_FRACTIONS.map((fraction) => ({
    x: worldW * fraction,
    top: rawTerrain(worldW * fraction),
    half: padWidth(worldW) / 2,
  }));
}

export function terrainAt(x: number, worldW: number): number {
  for (const pad of padInfos(worldW)) {
    if (Math.abs(x - pad.x) <= pad.half) return pad.top;
  }
  return rawTerrain(x);
}

function padHit(x: number, worldW: number): boolean {
  return padInfos(worldW).some((pad) => Math.abs(x - pad.x) <= pad.half - PAD_INSET);
}

export function createState(worldW: number): State {
  return { x: worldW * SPAWN_FRACTION, y: START_Y, vx: 0, vy: 0, fuel: MAX_FUEL, status: 'flying' };
}

export function resetState(s: State, worldW: number): void {
  s.x = worldW * SPAWN_FRACTION;
  s.y = START_Y;
  s.vx = 0;
  s.vy = 0;
  s.fuel = MAX_FUEL;
  s.status = 'flying';
}

export function speedMs(s: State): number {
  return Math.hypot(s.vx, s.vy) / PX_PER_M;
}

// Skor = bahan bakar tersisa ditambah kelembutan sentuhan, maksimal 500.
export function scoreOf(fuel: number, speed: number): number {
  return Math.round(fuel * 10 + Math.max(0, SOFT_LIMIT - speed) * 100);
}

export function step(s: State, input: Input, dt: number, worldW: number): Impact | null {
  if (s.status !== 'flying') return null;
  const d = clamp(dt, 0, 0.05);
  const side = input.right === input.left ? 0 : input.right ? 1 : -1;
  if ((input.thrust || side !== 0) && s.fuel > 0) {
    if (input.thrust) {
      s.vy -= THRUST * d;
      s.fuel -= BURN * d;
    }
    if (side !== 0) {
      s.vx += side * STRAFE * d;
      s.fuel -= SIDE_BURN * d;
    }
    if (s.fuel < 0) s.fuel = 0;
  }
  s.vy += GRAVITY * d;
  s.x += s.vx * d;
  s.y += s.vy * d;
  // Dinding samping dan langit-langit menahan pendarat di dalam dunia.
  if (s.x < 10) {
    s.x = 10;
    if (s.vx < 0) s.vx = 0;
  }
  if (s.x > worldW - 10) {
    s.x = worldW - 10;
    if (s.vx > 0) s.vx = 0;
  }
  if (s.y < 18) {
    s.y = 18;
    if (s.vy < 0) s.vy = 0;
  }
  const ground = terrainAt(s.x, worldW);
  if (s.y + LANDER_HALF < ground) return null;
  const soft = s.vy / PX_PER_M < SOFT_LIMIT && Math.abs(s.vx) / PX_PER_M < SOFT_LIMIT && s.vy > 0;
  const onPad = padHit(s.x, worldW);
  const speed = speedMs(s);
  s.y = ground - LANDER_HALF;
  s.vx = 0;
  s.vy = 0;
  if (soft && onPad) {
    s.status = 'landed';
    return { kind: 'landed', speed, reason: 'pad' };
  }
  s.status = 'crashed';
  return { kind: 'crashed', speed, reason: onPad ? 'fast' : 'offpad' };
}

export function readHud(s: State, worldW: number): Hud {
  return {
    altitude: Math.max(0, terrainAt(s.x, worldW) - (s.y + LANDER_HALF)) / PX_PER_M,
    vy: s.vy / PX_PER_M,
    vx: s.vx / PX_PER_M,
    fuel: s.fuel,
  };
}

export function sameHud(a: Hud, b: Hud): boolean {
  return a.altitude === b.altitude && a.vy === b.vy && a.vx === b.vx && a.fuel === b.fuel;
}

export function formatSpeed(speed: number): string {
  if (speed >= 9.95) return formatNumber(Math.round(speed));
  return formatDecimal(Math.floor(speed * 10 + 1e-6) / 10, 1);
}

export function announceFlight(s: State, worldW: number): string {
  const hud = readHud(s, worldW);
  return `Ketinggian ${formatNumber(Math.round(hud.altitude))} meter, kecepatan turun ${formatSpeed(Math.max(0, hud.vy))} meter per detik.`;
}

export function announceImpact(impact: Impact): string {
  const verb = impact.kind === 'landed' ? 'Mendarat mulus' : 'Menabrak';
  return `${verb}: kecepatan ${formatSpeed(impact.speed)} m/s.`;
}

const EMPTY_BEST: Best = { score: 0, speed: 0 };

function isBest(value: unknown): value is Best {
  if (!isRecord(value)) return false;
  const scoreOk = typeof value.score === 'number' && Number.isFinite(value.score);
  const speedOk = typeof value.speed === 'number' && Number.isFinite(value.speed);
  return scoreOk && speedOk;
}

export function loadBest(): Best {
  const raw = unpackSave<Best>(readStorageRaw(SAVE_KEY), SAVE_VERSION, isBest);
  if (!raw) return EMPTY_BEST;
  return { score: clampInt(raw.score, 0, 999_999, 0), speed: clampFinite(raw.speed, 0, 99, 0) };
}

export function saveBest(best: Best): void {
  writeStorageRaw(SAVE_KEY, packSave(best, SAVE_VERSION));
}

export function betterBest(prev: Best, score: number, speed: number): boolean {
  if (score <= 0) return false;
  if (score !== prev.score) return score > prev.score;
  return prev.score === 0 || speed < prev.speed;
}
