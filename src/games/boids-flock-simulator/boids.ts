import { TAU } from '../../engine/math';
import { MAX_COUNT } from './types';
import type { Params } from './types';

export const CELL_SIZE = 60;
export const SEPARATION_RADIUS = 30;
export const STIR_RADIUS = 230;
export const STIR_CORE = 28;

const SPEED_BASE = 90;
const MIN_SPEED_FACTOR = 0.55;
const FORCE_CAP = 7;
const SEP_GAIN = 3.4;
const ALI_GAIN = 1.5;
const COH_GAIN = 0.85;
const EDGE_GAIN = 3.2;
const EDGE_MARGIN = 86;
const STIR_GAIN = 5.4;
const STIR_PULL = 0.4;
const CORE_GAIN = 7.5;
const CALM_SCALE = 0.5;

export interface Stir { active: boolean; x: number; y: number; }

// Structure-of-arrays flock. All buffers live for the whole session; nothing allocates per frame.
export interface World {
  x: Float32Array; y: Float32Array; vx: Float32Array; vy: Float32Array;
  cellOf: Int32Array;
  starts: Int32Array; cursor: Int32Array; items: Int32Array;
  count: number; width: number; height: number; cols: number; rows: number; seeded: boolean;
}

export function createWorld(): World {
  const z = (): Float32Array => new Float32Array(MAX_COUNT);
  return {
    x: z(), y: z(), vx: z(), vy: z(),
    cellOf: new Int32Array(MAX_COUNT),
    starts: new Int32Array(1), cursor: new Int32Array(1), items: new Int32Array(MAX_COUNT),
    count: 0, width: 0, height: 0, cols: 0, rows: 0, seeded: false,
  };
}

function speedCap(params: Params, calm: boolean): number {
  return SPEED_BASE * params.speed * (calm ? CALM_SCALE : 1);
}

function spawn(w: World, from: number, to: number): void {
  for (let i = from; i < to; i += 1) {
    w.x[i] = Math.random() * w.width;
    w.y[i] = Math.random() * w.height;
    const angle = Math.random() * TAU;
    const speed = SPEED_BASE * (0.62 + Math.random() * 0.38);
    w.vx[i] = Math.cos(angle) * speed;
    w.vy[i] = Math.sin(angle) * speed;
  }
}

// Keeps the grid sized to the canvas and rescales the flock instead of restarting it on resize.
export function resizeWorld(w: World, width: number, height: number): void {
  if (width < 1 || height < 1) return;
  const cols = Math.max(1, Math.ceil(width / CELL_SIZE) + 1);
  const rows = Math.max(1, Math.ceil(height / CELL_SIZE) + 1);
  if (cols !== w.cols || rows !== w.rows) {
    const cells = cols * rows;
    w.cols = cols;
    w.rows = rows;
    w.starts = new Int32Array(cells + 1);
    w.cursor = new Int32Array(cells);
  }
  if (w.seeded && w.width >= 4 && w.height >= 4 && (w.width !== width || w.height !== height)) {
    const kx = width / w.width;
    const ky = height / w.height;
    for (let i = 0; i < w.count; i += 1) {
      w.x[i] = (w.x[i] ?? 0) * kx;
      w.y[i] = (w.y[i] ?? 0) * ky;
    }
  }
  w.width = width;
  w.height = height;
  if (!w.seeded && width >= 4 && height >= 4) {
    w.seeded = true;
    spawn(w, 0, w.count);
  }
}

export function setCount(w: World, next: number): void {
  const target = Math.min(MAX_COUNT, Math.max(0, Math.round(next)));
  if (target > w.count && w.seeded) spawn(w, w.count, target);
  w.count = target;
}

// Counting sort into a uniform grid: O(n + cells), so every neighbour query is O(1) per cell.
function buildGrid(w: World, n: number): void {
  const cols = w.cols;
  const rows = w.rows;
  const starts = w.starts;
  const cursor = w.cursor;
  starts.fill(0);
  for (let i = 0; i < n; i += 1) {
    const cx = Math.min(cols - 1, Math.max(0, Math.floor((w.x[i] ?? 0) / CELL_SIZE)));
    const cy = Math.min(rows - 1, Math.max(0, Math.floor((w.y[i] ?? 0) / CELL_SIZE)));
    const c = cy * cols + cx;
    w.cellOf[i] = c;
    starts[c + 1] = (starts[c + 1] ?? 0) + 1;
  }
  for (let c = 0; c < cols * rows; c += 1) {
    starts[c + 1] = (starts[c + 1] ?? 0) + (starts[c] ?? 0);
    cursor[c] = starts[c] ?? 0;
  }
  for (let i = 0; i < n; i += 1) {
    const c = w.cellOf[i] ?? 0;
    const k = cursor[c] ?? 0;
    w.items[k] = i;
    cursor[c] = k + 1;
  }
}

export function stepWorld(w: World, params: Params, dt: number, stir: Stir, calm: boolean): void {
  const n = w.count;
  if (!w.seeded || n === 0 || w.width < 4 || w.height < 4 || dt <= 0) return;

  const cols = w.cols;
  const rows = w.rows;
  const starts = w.starts;
  const items = w.items;
  const cellOf = w.cellOf;
  const px = w.x;
  const py = w.y;
  const vx = w.vx;
  const vy = w.vy;
  const W = w.width;
  const H = w.height;
  buildGrid(w, n);

  const cap = speedCap(params, calm);
  const minSpeed = cap * MIN_SPEED_FACTOR;
  const forceCap = cap * FORCE_CAP;
  const sep2 = SEPARATION_RADIUS * SEPARATION_RADIUS;
  const perc2 = CELL_SIZE * CELL_SIZE;
  const stir2 = STIR_RADIUS * STIR_RADIUS;
  const sepWeight = SEP_GAIN * params.separation * cap;
  const aliWeight = ALI_GAIN * params.alignment;
  const cohWeight = COH_GAIN * params.cohesion;
  const margin = Math.min(EDGE_MARGIN, Math.min(W, H) * 0.3);
  const stirring = stir.active;
  const stirX = stir.x;
  const stirY = stir.y;

  for (let i = 0; i < n; i += 1) {
    const x = px[i] ?? 0;
    const y = py[i] ?? 0;
    const vxi = vx[i] ?? 0;
    const vyi = vy[i] ?? 0;
    const ci = cellOf[i] ?? 0;
    const cxi = ci % cols;
    const cyi = (ci - cxi) / cols;
    const gx0 = cxi > 0 ? cxi - 1 : 0;
    const gx1 = cxi < cols - 1 ? cxi + 1 : cols - 1;
    const gy0 = cyi > 0 ? cyi - 1 : 0;
    const gy1 = cyi < rows - 1 ? cyi + 1 : rows - 1;

    let sepX = 0, sepY = 0, aliX = 0, aliY = 0, cohX = 0, cohY = 0, mates = 0;
    for (let gy = gy0; gy <= gy1; gy += 1) {
      const base = gy * cols;
      for (let gx = gx0; gx <= gx1; gx += 1) {
        const c = base + gx;
        const from = starts[c] ?? 0;
        const to = starts[c + 1] ?? 0;
        for (let k = from; k < to; k += 1) {
          const j = items[k] ?? 0;
          if (j === i) continue;
          const dx = (px[j] ?? 0) - x;
          const dy = (py[j] ?? 0) - y;
          const d2 = dx * dx + dy * dy;
          if (d2 > perc2 || d2 < 0.0001) continue;
          mates += 1;
          aliX += vx[j] ?? 0;
          aliY += vy[j] ?? 0;
          cohX += px[j] ?? 0;
          cohY += py[j] ?? 0;
          if (d2 < sep2) {
            const d = Math.sqrt(d2);
            const push = 1 - d / SEPARATION_RADIUS;
            sepX -= (dx / d) * push;
            sepY -= (dy / d) * push;
          }
        }
      }
    }

    let ax = 0;
    let ay = 0;

    // Rule 1: separation. Steer away from crowded neighbours.
    if (sepX !== 0 || sepY !== 0) {
      const len = Math.hypot(sepX, sepY);
      ax += (sepX / len) * sepWeight;
      ay += (sepY / len) * sepWeight;
    }

    if (mates > 0) {
      // Rule 2: alignment. Match the average heading of the local flock.
      let tx = aliX / mates;
      let ty = aliY / mates;
      let len = Math.hypot(tx, ty);
      if (len > 0.0001) {
        ax += ((tx / len) * cap - vxi) * aliWeight;
        ay += ((ty / len) * cap - vyi) * aliWeight;
      }
      // Rule 3: cohesion. Drift toward the local centre of mass.
      tx = cohX / mates - x;
      ty = cohY / mates - y;
      len = Math.hypot(tx, ty);
      if (len > 0.0001) {
        const pull = Math.min(1, len / SEPARATION_RADIUS) * cap;
        ax += ((tx / len) * pull - vxi) * cohWeight;
        ay += ((ty / len) * pull - vyi) * cohWeight;
      }
    }

    // Soft walls keep the flock on the paper without a visible cage.
    if (x < margin) ax += EDGE_GAIN * (cap * (1 - x / margin) - vxi);
    else if (x > W - margin) ax -= EDGE_GAIN * (cap * (1 - (W - x) / margin) + vxi);
    if (y < margin) ay += EDGE_GAIN * (cap * (1 - y / margin) - vyi);
    else if (y > H - margin) ay -= EDGE_GAIN * (cap * (1 - (H - y) / margin) + vyi);

    // The pointer is a whirlpool: orbit it, drift inward, then bounce off its core.
    if (stirring) {
      const dx = stirX - x;
      const dy = stirY - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < stir2) {
        const d = Math.sqrt(d2);
        if (d > 0.001) {
          const fall = 1 - d / STIR_RADIUS;
          const swirl = STIR_GAIN * cap * fall * (0.35 + 0.65 * fall);
          const nx = dx / d;
          const ny = dy / d;
          ax += -ny * swirl + nx * cap * STIR_PULL * fall;
          ay += nx * swirl + ny * cap * STIR_PULL * fall;
          if (d < STIR_CORE) {
            const core = (1 - d / STIR_CORE) * CORE_GAIN * cap;
            ax -= nx * core;
            ay -= ny * core;
          }
        }
      }
    }

    const amag = Math.hypot(ax, ay);
    if (amag > forceCap) {
      ax *= forceCap / amag;
      ay *= forceCap / amag;
    }

    let nvx = vxi + ax * dt;
    let nvy = vyi + ay * dt;
    const sp2 = nvx * nvx + nvy * nvy;
    if (sp2 > cap * cap) {
      const s = cap / Math.sqrt(sp2);
      nvx *= s;
      nvy *= s;
    } else if (sp2 < minSpeed * minSpeed) {
      const sp = Math.sqrt(sp2);
      if (sp > 0.001) {
        nvx *= minSpeed / sp;
        nvy *= minSpeed / sp;
      } else {
        nvx = cap * 0.6;
        nvy = 0;
      }
    }

    let nx = x + nvx * dt;
    let ny = y + nvy * dt;
    if (nx < 0) { nx = 0; nvx = Math.abs(nvx); } else if (nx > W) { nx = W; nvx = -Math.abs(nvx); }
    if (ny < 0) { ny = 0; nvy = Math.abs(nvy); } else if (ny > H) { ny = H; nvy = -Math.abs(nvy); }
    px[i] = nx;
    py[i] = ny;
    vx[i] = nvx;
    vy[i] = nvy;
  }
}
