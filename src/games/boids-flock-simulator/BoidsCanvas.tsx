import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { useCanvas } from '../../engine/canvas';
import { useGameLoop } from '../../engine/loop';
import { createFpsMonitor } from '../../engine/perf';
import { TAU } from '../../engine/math';
import { AUTO_COUNT } from './types';
import type { Params } from './types';
import { resizeWorld, setCount, stepWorld } from './boids';
import type { Stir, World } from './boids';

const LOW_FPS = 40;
const SLOW_LIMIT = 2.5;
const PAPER = '#f5f1ea';
const NIGHT = '#1b1916';
const INK = 'rgb(28 25 23 / 0.9)';
const INK_MID = 'rgb(28 25 23 / 0.52)';
const INK_SOFT = 'rgb(28 25 23 / 0.2)';
const INK_SHADOW = 'rgb(28 25 23 / 0.075)';
const NIGHT_INK = 'rgb(245 241 234 / 0.92)';
const NIGHT_MID = 'rgb(245 241 234 / 0.5)';
const NIGHT_SOFT = 'rgb(245 241 234 / 0.2)';
const NIGHT_SHADOW = 'rgb(0 0 0 / 0.28)';
const STIR_RING = 'rgb(194 65 12 / 0.6)';
const STIR_DOT = '#c2410c';
const DAY_LAYERS: readonly string[] = [INK_SHADOW, INK_SOFT, INK_MID, INK];
const NIGHT_LAYERS: readonly string[] = [NIGHT_SHADOW, NIGHT_SOFT, NIGHT_MID, NIGHT_INK];

// Scratch heading tables reused every frame so no vector or object is allocated in the loop.
const COS = new Float32Array(800);
const SIN = new Float32Array(800);

export interface BoidsCanvasProps {
  worldRef: RefObject<World>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  params: Params;
  paused: boolean;
  calm: boolean;
  stirring: boolean;
  night: boolean;
  onFps: (fps: number) => void;
  onAutoCount: () => void;
  onFirstDrag: () => void;
}

function buildGrain(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  const tile = document.createElement('canvas');
  tile.width = 128;
  tile.height = 128;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;
  for (let i = 0; i < 420; i += 1) {
    tctx.fillStyle = i % 3 !== 0 ? 'rgba(28, 25, 23, 0.05)' : 'rgba(255, 255, 255, 0.4)';
    const size = i % 7 === 0 ? 2 : 1;
    tctx.fillRect((i * 53) % 126, (i * 97) % 126, size, size);
  }
  return ctx.createPattern(tile, 'repeat');
}

function drawStir(ctx: CanvasRenderingContext2D, stir: Stir, time: number): void {
  if (!stir.active) return;
  ctx.save();
  ctx.strokeStyle = STIR_RING;
  ctx.lineWidth = 1.25;
  ctx.setLineDash([3, 6]);
  ctx.lineDashOffset = -time * 24;
  ctx.beginPath();
  ctx.arc(stir.x, stir.y, 36, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(stir.x, stir.y, 24, -0.5, 1.1);
  ctx.stroke();
  ctx.fillStyle = STIR_DOT;
  ctx.beginPath();
  ctx.arc(stir.x, stir.y, 3.4, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// Draws every bird with four batched fills: paper shadow, soft tail, mid tail, solid body.
// Each fill is a local-space transform per bird plus one shared path, so nothing allocates per bird.
function drawFlock(ctx: CanvasRenderingContext2D, w: World, dpr: number, night: boolean): void {
  const n = w.count;
  const px = w.x;
  const py = w.y;
  const vx = w.vx;
  const vy = w.vy;
  const area = (w.width * w.height) / (1280 * 720);
  // Local bird units are CSS pixels; a 4.5-unit silhouette was invisible on a
  // full-width stage, so draw the flock at 2.3x (body about 10 CSS px long).
  const scale = Math.min(1.2, Math.max(0.72, Math.sqrt(area))) * dpr * 2.3;
  const layers = night ? NIGHT_LAYERS : DAY_LAYERS;
  const count = Math.min(n, COS.length);

  for (let i = 0; i < count; i += 1) {
    const angle = Math.atan2(vy[i] ?? 0, vx[i] ?? 0);
    COS[i] = Math.cos(angle);
    SIN[i] = Math.sin(angle);
  }

  for (let layer = 0; layer < layers.length; layer += 1) {
    ctx.fillStyle = layers[layer] ?? INK;
    ctx.beginPath();
    for (let i = 0; i < count; i += 1) {
      const c = COS[i] ?? 1;
      const s = SIN[i] ?? 0;
      const ox = layer === 0 ? 2.2 : 0;
      const oy = layer === 0 ? 2.8 : 0;
      ctx.setTransform(c * scale, s * scale, -s * scale, c * scale, ((px[i] ?? 0) + ox) * dpr, ((py[i] ?? 0) + oy) * dpr);
      if (layer === 0) {
        ctx.moveTo(1.15, 0);
        ctx.lineTo(-0.58, -0.64);
        ctx.lineTo(-0.08, 0);
        ctx.lineTo(-0.58, 0.64);
        ctx.closePath();
        ctx.moveTo(-2.6, 0);
        ctx.lineTo(-0.06, -0.34);
        ctx.lineTo(-0.06, 0.34);
        ctx.closePath();
      } else if (layer === 1) {
        ctx.moveTo(-3.4, 0);
        ctx.lineTo(-0.06, -0.36);
        ctx.lineTo(-0.06, 0.36);
        ctx.closePath();
      } else if (layer === 2) {
        ctx.moveTo(-1.9, 0);
        ctx.lineTo(-0.06, -0.38);
        ctx.lineTo(-0.06, 0.38);
        ctx.closePath();
      } else {
        ctx.moveTo(1.15, 0);
        ctx.lineTo(-0.58, -0.64);
        ctx.lineTo(-0.08, 0);
        ctx.lineTo(-0.58, 0.64);
        ctx.closePath();
      }
    }
    ctx.fill();
  }
}

export function BoidsCanvas(props: BoidsCanvasProps) {
  const { worldRef, canvasRef, params, paused, calm, stirring, night, onFps, onAutoCount, onFirstDrag } = props;
  const paramsRef = useRef(params);
  const calmRef = useRef(calm);
  const stirringRef = useRef(stirring);
  const nightRef = useRef(night);
  const fpsCbRef = useRef(onFps);
  const autoCbRef = useRef(onAutoCount);
  const dragCbRef = useRef(onFirstDrag);
  const fpsRef = useRef(createFpsMonitor());
  const slowRef = useRef(0);
  const syncRef = useRef(0);
  const elapsedRef = useRef(0);
  const pointerRef = useRef({ active: false, x: 0, y: 0 });
  const stirRef = useRef<Stir>({ active: false, x: 0, y: 0 });
  const grainRef = useRef<CanvasPattern | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);

  paramsRef.current = params;
  calmRef.current = calm;
  stirringRef.current = stirring;
  nightRef.current = night;
  fpsCbRef.current = onFps;
  autoCbRef.current = onAutoCount;
  dragCbRef.current = onFirstDrag;

  useCanvas(
    canvasRef,
    ({ width, height }) => {
      resizeWorld(worldRef.current, width, height);
    },
    { maxDpr: 2, touchNone: true },
  );

  // Grow or shrink the live flock in place whenever the count slider moves.
  useEffect(() => {
    slowRef.current = 0;
    setCount(worldRef.current, params.count);
  }, [params.count, worldRef]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const track = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const world = worldRef.current;
      pointerRef.current.x = ((event.clientX - rect.left) / Math.max(1, rect.width)) * world.width;
      pointerRef.current.y = ((event.clientY - rect.top) / Math.max(1, rect.height)) * world.height;
    };
    const onDown = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      track(event);
      pointerRef.current.active = true;
      dragCbRef.current();
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        // Capture can fail when the pointer was already released.
      }
    };
    const onMove = (event: PointerEvent) => {
      if (pointerRef.current.active) track(event);
    };
    const onUp = () => {
      pointerRef.current.active = false;
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('lostpointercapture', onUp);
    return () => {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('lostpointercapture', onUp);
    };
  }, [canvasRef, worldRef]);

  useGameLoop(
    (dt) => {
      const canvas = canvasRef.current;
      const world = worldRef.current;
      if (!canvas || world.width < 4) return;
      let ctx = ctxRef.current;
      if (!ctx) {
        ctx = canvas.getContext('2d');
        ctxRef.current = ctx;
      }
      if (!ctx) return;
      if (!grainRef.current) grainRef.current = buildGrain(ctx);

      const now = (elapsedRef.current += dt);
      const stir = stirRef.current;
      const pointer = pointerRef.current;
      if (pointer.active) {
        stir.active = true;
        stir.x = pointer.x;
        stir.y = pointer.y;
      } else if (stirringRef.current) {
        // Keyboard and button users get a stirring point they can watch drift around the flock.
        const radius = Math.min(world.width, world.height) * 0.26;
        stir.active = true;
        stir.x = world.width * 0.5 + Math.cos(now * 1.15) * radius;
        stir.y = world.height * 0.47 + Math.sin(now * 1.6) * radius * 0.62;
      } else {
        stir.active = false;
      }

      stepWorld(world, paramsRef.current, dt, stir, calmRef.current);

      const dpr = canvas.width / Math.max(1, world.width);
      const night = nightRef.current;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = night ? NIGHT : PAPER;
      ctx.fillRect(0, 0, world.width, world.height);
      if (grainRef.current) {
        ctx.fillStyle = grainRef.current;
        ctx.fillRect(0, 0, world.width, world.height);
      }
      drawStir(ctx, stir, calmRef.current ? 0 : now);
      drawFlock(ctx, world, dpr, night);
      ctx.setTransform(1, 0, 0, 1, 0, 0);

      const sample = fpsRef.current.sample(dt);
      syncRef.current += dt;
      if (syncRef.current >= 0.5) {
        syncRef.current = 0;
        fpsCbRef.current(Math.round(sample.fps));
      }
      if (paramsRef.current.count > AUTO_COUNT) {
        slowRef.current = sample.fps < LOW_FPS ? slowRef.current + dt : Math.max(0, slowRef.current - dt * 0.5);
        if (slowRef.current >= SLOW_LIMIT) {
          slowRef.current = 0;
          autoCbRef.current();
        }
      } else {
        slowRef.current = 0;
      }
    },
    { paused, maxDt: 0.05 },
  );

  return (
    <canvas
      ref={canvasRef}
      className="boids-canvas"
      role="img"
      aria-label={`Kawanan ${params.count} burung terbang di atas kertas. Seret untuk mengaduk, atau tekan tombol Aduk.`}
    />
  );
}
