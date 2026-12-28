// Geometri sirkuit Drift: pusat lintasan padat (Catmull-Rom), titik terdekat, dan uji lintas checkpoint.
import type { Point, TrackId } from './types';
import { CP_PAD, getTrack } from './track';

export const SUBDIV = 14;
export const CP_HALF = 62;

export interface Geom {
  points: Point[];
  angles: number[];
  /** Indeks sampel padat untuk tiap titik kontrol checkpoint. */
  cpSample: number[];
  /** Arah maju lintasan (derajat) di tiap checkpoint; normal potongan checkpoint. */
  cpTangents: Point[];
}

const cache = new Map<TrackId, Geom>();

function averageAngle(a: number, b: number): number {
  const ar = (a * Math.PI) / 180;
  const br = (b * Math.PI) / 180;
  const x = Math.cos(ar) + Math.cos(br);
  const y = Math.sin(ar) + Math.sin(br);
  return (Math.atan2(y, x) * 180) / Math.PI;
}

function build(id: TrackId): Geom {
  const ctrl = getTrack(id).points;
  const n = ctrl.length;
  const at = (index: number): Point => ctrl[((index % n) + n) % n] ?? { x: 0, y: 0 };
  const points: Point[] = [];
  const cpSample: number[] = [];
  for (let i = 0; i < n; i += 1) {
    cpSample.push(points.length);
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    for (let s = 0; s < SUBDIV; s += 1) {
      const t = s / SUBDIV;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
      const y =
        0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
      points.push({ x, y });
    }
  }
  const m = points.length;
  const angles: number[] = [];
  for (let i = 0; i < m; i += 1) {
    const a = points[(i - 1 + m) % m] ?? { x: 0, y: 0 };
    const b = points[(i + 1) % m] ?? { x: 0, y: 0 };
    angles.push((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI);
  }
  const cpTangents: Point[] = [];
  for (let k = 0; k < n; k += 1) {
    const idx = cpSample[k] ?? 0;
    const back = angles[(idx - 2 + m) % m] ?? 0;
    const fwd = angles[(idx + 1) % m] ?? 0;
    const rad = (averageAngle(back, fwd) * Math.PI) / 180;
    cpTangents.push({ x: Math.cos(rad), y: Math.sin(rad) });
  }
  return { points, angles, cpSample, cpTangents };
}

export function getGeom(id: TrackId): Geom {
  const existing = cache.get(id);
  if (existing) return existing;
  const built = build(id);
  cache.set(id, built);
  return built;
}

export interface Nearest {
  point: Point;
  dist: number;
  angle: number;
  index: number;
}

export function nearestOnTrack(geom: Geom, x: number, y: number): Nearest {
  const pts = geom.points;
  let best = 0;
  let bestD = Number.POSITIVE_INFINITY;
  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i];
    if (!p) continue;
    const dx = p.x - x;
    const dy = p.y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  const p = pts[best] ?? { x: 0, y: 0 };
  return { point: p, dist: Math.sqrt(bestD), angle: geom.angles[best] ?? 0, index: best };
}

export function normalizeDeg(value: number): number {
  const wrapped = value % 360;
  return wrapped < 0 ? wrapped + 360 : wrapped;
}

export function startPose(id: TrackId): { x: number; y: number; angle: number } {
  const geom = getGeom(id);
  const idx = geom.cpSample[0] ?? 0;
  const p = geom.points[idx] ?? { x: 0, y: 0 };
  const t = geom.cpTangents[0] ?? { x: 1, y: 0 };
  return { x: p.x, y: p.y, angle: normalizeDeg((Math.atan2(t.y, t.x) * 180) / Math.PI) };
}

function cutSide(center: Point, tangent: Point, point: Point): number {
  return (point.x - center.x) * tangent.x + (point.y - center.y) * tangent.y;
}

// Memeriksa apakah segmen from ke to melintasi potongan checkpoint ke arah maju lintasan.
export function crossedCheckpoint(geom: Geom, cp: number, from: Point, to: Point): boolean {
  const center = geom.points[geom.cpSample[cp] ?? 0];
  const tangent = geom.cpTangents[cp];
  if (!center || !tangent) return false;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx * tangent.x + dy * tangent.y <= 0) return false;
  const d0 = cutSide(center, tangent, from);
  const d1 = cutSide(center, tangent, to);
  if ((d0 > 0 && d1 > 0) || (d0 < 0 && d1 < 0)) return false;
  if (Math.abs(d0 - d1) < 0.0001) return false;
  const t = d0 / (d0 - d1);
  const ix = from.x + dx * t;
  const iy = from.y + dy * t;
  // Sumbu lateral tegak lurus arah maju.
  const along = Math.abs((ix - center.x) * tangent.y - (iy - center.y) * tangent.x);
  return along <= CP_HALF + CP_PAD;
}
