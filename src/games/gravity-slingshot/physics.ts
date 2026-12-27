// Fisika roket: gravitasi Newton yang dilembutkan di inti planet, integrator velocity-Verlet.
import { TAU, clamp01, wrap } from '../../engine/math';
import { WORLD_H, WORLD_W } from './types';
import type { Aim, Level, LoseReason, Particle, Planet, ShipState, TrailPoint, Vec } from './types';

export const SPEED_MIN = 80;
export const SPEED_MAX = 320;
export const SHIP_R = 9;
export const TIME_LIMIT = 16;
export const PREVIEW_TIME = 1.5;
export const STEP = 1 / 240;
export const MAX_PULL = 230;
export const MIN_POWER = 0.08;
export const DEFAULT_POWER = 0.8;
const SOFT = 0.55;
const PREVIEW_SAMPLE = 4;
const PARTICLE_CAP = 280;
const DEG = 180 / Math.PI;

export function launchSpeed(power: number): number {
  return SPEED_MIN + clamp01(power) * (SPEED_MAX - SPEED_MIN);
}

export function velocityFor(aim: Aim): Vec {
  const rad = (aim.angle * Math.PI) / 180;
  const speed = launchSpeed(aim.power);
  return { x: Math.cos(rad) * speed, y: -Math.sin(rad) * speed };
}

// Arah awal: langsung menuju target. Lintasan lurus itu sengaja menabrak planet pertama.
export function defaultAim(level: Level): Aim {
  const dx = level.target.x - level.ship.x;
  const dy = level.target.y - level.ship.y;
  return { angle: wrap(Math.atan2(-dy, dx) * DEG, 0, 360), power: DEFAULT_POWER };
}

export function gravityAt(x: number, y: number, planets: readonly Planet[]): Vec {
  let ax = 0;
  let ay = 0;
  for (const p of planets) {
    const dx = p.x - x;
    const dy = p.y - y;
    const soft = p.r * SOFT;
    const d2 = dx * dx + dy * dy + soft * soft;
    const inv = p.mu / (d2 * Math.sqrt(d2));
    ax += dx * inv;
    ay += dy * inv;
  }
  return { x: ax, y: ay };
}

// Satu langkah velocity-Verlet; planet diam sehingga akselerasi cukup dihitung dua kali.
export function stepShip(ship: ShipState, planets: readonly Planet[], dt: number): void {
  const a = gravityAt(ship.x, ship.y, planets);
  ship.x += ship.vx * dt + 0.5 * a.x * dt * dt;
  ship.y += ship.vy * dt + 0.5 * a.y * dt * dt;
  const b = gravityAt(ship.x, ship.y, planets);
  ship.vx += 0.5 * (a.x + b.x) * dt;
  ship.vy += 0.5 * (a.y + b.y) * dt;
  ship.t += dt;
}

export function createShip(level: Level, aim?: Aim): ShipState {
  if (!aim) return { x: level.ship.x, y: level.ship.y, vx: 0, vy: 0, t: 0 };
  const v = velocityFor(aim);
  return { x: level.ship.x, y: level.ship.y, vx: v.x, vy: v.y, t: 0 };
}

export function outcomeOf(ship: ShipState, level: Level): 'won' | LoseReason | null {
  const { target, planets } = level;
  if (Math.hypot(ship.x - target.x, ship.y - target.y) < target.r) return 'won';
  for (const p of planets) {
    if (Math.hypot(ship.x - p.x, ship.y - p.y) < p.r + SHIP_R) return 'crash';
  }
  if (ship.x < 0 || ship.x > WORLD_W || ship.y < 0 || ship.y > WORLD_H) return 'bounds';
  if (ship.t >= TIME_LIMIT) return 'timeout';
  return null;
}

export type PreviewEnd = 'planet' | 'bounds' | 'target' | 'time';

export interface Preview {
  points: TrailPoint[];
  end: PreviewEnd;
}

// Pratinjau 1,5 detik dengan integrator yang sama dengan penerbangan, berhenti di kejadian pertama.
export function predictPath(level: Level, aim: Aim): Preview {
  const sim = createShip(level, aim);
  const points: TrailPoint[] = [{ x: sim.x, y: sim.y }];
  const steps = Math.round(PREVIEW_TIME / STEP);
  let end: PreviewEnd = 'time';
  for (let i = 1; i <= steps; i += 1) {
    stepShip(sim, level.planets, STEP);
    const hit = outcomeOf(sim, level);
    if (hit) {
      end = hit === 'won' ? 'target' : hit === 'crash' ? 'planet' : 'bounds';
      points.push({ x: sim.x, y: sim.y });
      break;
    }
    if (i % PREVIEW_SAMPLE === 0) points.push({ x: sim.x, y: sim.y });
  }
  return { points, end };
}

export interface StepResult {
  acc: number;
  outcome: 'won' | LoseReason | null;
}

// Memajukan penerbangan dengan substep tetap 1/240 detik, sisa waktu disimpan di acc.
export function stepFlight(ship: ShipState, level: Level, acc: number, dt: number): StepResult {
  let next = acc + dt;
  let outcome: 'won' | LoseReason | null = null;
  while (next >= STEP && !outcome) {
    stepShip(ship, level.planets, STEP);
    outcome = outcomeOf(ship, level);
    next -= STEP;
  }
  return { acc: outcome ? 0 : next, outcome };
}

export function nearestGap(x: number, y: number, planets: readonly Planet[]): number {
  let min = Infinity;
  for (const p of planets) {
    const gap = Math.hypot(x - p.x, y - p.y) - p.r;
    if (gap < min) min = gap;
  }
  return min;
}

// Partikel hias: dibatasi 280 agar tetap ringan di layar besar.
export function emit(list: Particle[], x: number, y: number, count: number, color: string, speed: number): void {
  for (let i = 0; i < count; i += 1) {
    const ang = Math.random() * TAU;
    const sp = speed * (0.25 + Math.random() * 0.75);
    const life = 0.35 + Math.random() * 0.45;
    list.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life, max: life, size: 1.2 + Math.random() * 2, color });
  }
  if (list.length > PARTICLE_CAP) list.splice(0, list.length - PARTICLE_CAP);
}

export interface View { w: number; h: number; dpr: number; scale: number; ox: number; oy: number }

export function createView(): View {
  return { w: 0, h: 0, dpr: 1, scale: 1, ox: 0, oy: 0 };
}

// Dunia 16:9 dimuat utuh di tengah kanvas; sisa layar diisi bintang.
export function fitView(view: View, w: number, h: number, dpr: number): void {
  view.w = w; view.h = h; view.dpr = dpr;
  view.scale = Math.max(0.1, Math.min(w / WORLD_W, h / WORLD_H));
  view.ox = (w - WORLD_W * view.scale) / 2; view.oy = (h - WORLD_H * view.scale) / 2;
}

export function stepParticles(list: Particle[], dt: number): void {
  let kept = 0;
  for (let i = 0; i < list.length; i += 1) {
    const p = list[i];
    if (!p) continue;
    p.life -= dt;
    if (p.life <= 0) continue;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.985;
    p.vy *= 0.985;
    list[kept] = p;
    kept += 1;
  }
  list.length = kept;
}
