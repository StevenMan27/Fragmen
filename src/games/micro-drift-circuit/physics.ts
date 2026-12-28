// Fisika mobil top-down Drift: gas, rem, kemudi yang bergantung kecepatan, gesekan aspal, dan perlambatan saat keluar trek.
import { getGeom, nearestOnTrack, normalizeDeg } from './geom';
import { WORLD_H, WORLD_W, type TrackDef } from './track';
import type { Car, InputState } from './types';

export const MAX_SPEED = 300;
export const REVERSE_MAX = 90;
export const ACCEL = 250;
export const BRAKE = 380;
export const STEER_RATE = 170;
export const STEER_ENGAGE = 70;
export const ROAD_DRAG = 0.55;
export const OFF_CAP = 140;
export const OFF_ACCEL = 0.45;
export const OFF_DRAG = 2.4;
export const WALL_MARGIN = 36;
export const WALL_KEEP = 0.35;
export const MAX_DT = 0.05;

export interface StepResult {
  car: Car;
  offroad: boolean;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function clampInput(input: InputState): InputState {
  return { steer: clamp(Number.isFinite(input.steer) ? input.steer : 0, -1, 1), gas: input.gas === true, brake: input.brake === true };
}

export function isOffroad(track: TrackDef, car: Car): boolean {
  return nearestOnTrack(getGeom(track.id), car.x, car.y).dist > track.halfWidth;
}

export function speedKmh(speed: number): number {
  // Skala tampilan: kecepatan maksimum dunia 300 satuan per detik setara 180 km/jam.
  return Math.round(Math.abs(speed) * 0.6);
}

// Memajukan mobil satu langkah tetap. dt dijepit ke MAX_DT agar fisika tidak melompat.
export function stepCar(car: Car, input: InputState, dt: number, track: TrackDef): StepResult {
  if (!(dt > 0)) return { car, offroad: isOffroad(track, car) };
  const h = Math.min(dt, MAX_DT);
  const geom = getGeom(track.id);
  const startNearest = nearestOnTrack(geom, car.x, car.y);
  const wasOffroad = startNearest.dist > track.halfWidth;
  const ctrl = clampInput(input);
  const maxSpeed = wasOffroad ? OFF_CAP : MAX_SPEED;

  let speed = car.speed;
  if (ctrl.gas) speed += ACCEL * (wasOffroad ? OFF_ACCEL : 1) * h;
  if (ctrl.brake) speed -= BRAKE * h;
  speed *= Math.exp(-(wasOffroad ? OFF_DRAG : ROAD_DRAG) * h);
  speed = clamp(speed, -REVERSE_MAX, maxSpeed);

  const engage = Math.min(1, Math.abs(speed) / STEER_ENGAGE);
  const direction = speed < 0 ? -1 : 1;
  const angle = normalizeDeg(car.angle + ctrl.steer * STEER_RATE * engage * direction * h);

  const rad = (angle * Math.PI) / 180;
  let x = car.x + Math.cos(rad) * speed * h;
  let y = car.y + Math.sin(rad) * speed * h;

  // Dinding lembut di tepi luar area off-road: mobil dipantulkan pelan ke dalam, tidak keluar dunia.
  const limit = track.halfWidth + WALL_MARGIN;
  const edge = nearestOnTrack(geom, x, y);
  if (edge.dist > limit) {
    const pull = limit / edge.dist;
    x = edge.point.x + (x - edge.point.x) * pull;
    y = edge.point.y + (y - edge.point.y) * pull;
    speed *= WALL_KEEP;
  }
  x = clamp(x, 12, WORLD_W - 12);
  y = clamp(y, 12, WORLD_H - 12);

  const finalNearest = nearestOnTrack(geom, x, y);
  return {
    car: { x, y, angle, speed },
    offroad: finalNearest.dist > track.halfWidth,
  };
}
