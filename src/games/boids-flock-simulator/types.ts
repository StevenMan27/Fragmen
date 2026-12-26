export interface Params {
  separation: number;
  alignment: number;
  cohesion: number;
  speed: number;
  count: number;
}

export type ParamKey = 'separation' | 'alignment' | 'cohesion' | 'speed' | 'count';

export const MIN_COUNT = 100;
export const MAX_COUNT = 800;
export const AUTO_COUNT = 400;
export const COUNT_STEP = 50;

export const SAVE_KEY = 'boids-params';
export const SAVE_VERSION = 1;

export const DEFAULT_PARAMS: Params = {
  separation: 1.6,
  alignment: 1.2,
  cohesion: 1,
  speed: 1,
  count: 400,
};

export function isParams(value: unknown): value is Params {
  if (typeof value !== 'object' || value === null) return false;
  const raw = value as Record<string, unknown>;
  const keys: readonly ParamKey[] = ['separation', 'alignment', 'cohesion', 'speed', 'count'];
  return keys.every((key) => {
    const field = raw[key];
    return typeof field === 'number' && Number.isFinite(field);
  });
}

function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function normalizeParams(value: Params): Params {
  const count = clampNumber(Math.round(value.count / COUNT_STEP) * COUNT_STEP, MIN_COUNT, MAX_COUNT);
  return {
    separation: clampNumber(value.separation, 0.5, 4),
    alignment: clampNumber(value.alignment, 0, 4),
    cohesion: clampNumber(value.cohesion, 0, 4),
    speed: clampNumber(value.speed, 0.5, 2.5),
    count,
  };
}
