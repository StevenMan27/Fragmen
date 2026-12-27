// Lapisan kanvas Hantaman: asteroid jatuh, empat cincin kejut, kawah, dan guncangan tanah.
import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { useCanvas } from '../../engine/canvas';
import { useGameLoop } from '../../engine/loop';
import { clamp, clamp01, easeOutCubic } from '../../engine/math';
import { shakeOffset } from '../../engine/motion';
import { hashString } from '../../engine/random';
import type { City } from './cities';
import { craterRadiusPx } from './impact';
import type { Shot } from './impact';
import {
  FALL_TIME,
  RING_TIME,
  buildSparks,
  drawBackdrop,
  drawCrater,
  drawFlash,
  drawReticle,
  drawRings,
  drawScrim,
  drawSparks,
  drawStreak,
} from './paint';
import type { Spark } from './paint';

export interface ImpactCanvasProps {
  shot: Shot | null;
  city: City;
  calm: boolean;
  paused: boolean;
  hasPhoto: boolean;
  worldRef: RefObject<HTMLDivElement | null>;
  onImpact: (shotId: number) => void;
}

interface Fx {
  shot: Shot;
  t: number;
  impacted: boolean;
  settled: boolean;
  sparks: Spark[];
  seed: number;
}

interface Trail {
  tailX: number;
  tailY: number;
  headX: number;
  headY: number;
}

// Posisi ekor dan kepala batuan pada fraksi p (0..1) di lintasan dengan sudut terhadap horizontal.
function trailAt(ix: number, iy: number, w: number, h: number, angleDeg: number, p: number): Trail {
  const a = (angleDeg * Math.PI) / 180;
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  const span = Math.min(ix / ux, iy / uy, Math.hypot(w, h)) * 0.98;
  const e = Math.pow(clamp01(p), 1.55);
  const sx = ix - ux * span;
  const sy = iy - uy * span;
  const headX = sx + ux * span * e;
  const headY = sy + uy * span * e;
  const trail = Math.min(span * e, span * (0.1 + 0.28 * e));
  return { tailX: headX - ux * trail, tailY: headY - uy * trail, headX, headY };
}

export function ImpactCanvas({ shot, city, calm, paused, hasPhoto, worldRef, onImpact }: ImpactCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1 });
  const dirtyRef = useRef(true);
  const fxRef = useRef<Fx | null>(null);
  const cityRef = useRef(city);
  const calmRef = useRef(calm);
  const photoRef = useRef(hasPhoto);
  const onImpactRef = useRef(onImpact);
  cityRef.current = city;
  calmRef.current = calm;
  photoRef.current = hasPhoto;
  onImpactRef.current = onImpact;
  dirtyRef.current = true;

  useCanvas(
    canvasRef,
    ({ width, height, dpr }) => {
      sizeRef.current = { w: width, h: height, dpr };
      dirtyRef.current = true;
    },
    { maxDpr: 2 },
  );

  useEffect(() => {
    const world = worldRef.current;
    if (!shot) {
      fxRef.current = null;
      if (world) world.style.transform = '';
      return;
    }
    const prev = fxRef.current;
    if (prev && prev.shot.id === shot.id) {
      if (prev.shot !== shot) fxRef.current = { ...prev, shot };
      return;
    }
    fxRef.current = {
      shot,
      t: 0,
      impacted: false,
      settled: false,
      sparks: buildSparks(shot.id * 7919 + hashString(shot.cityId)),
      seed: (97 + (hashString(`${shot.cityId}:${shot.id}`) % 9000)) | 0,
    };
  }, [shot, worldRef]);

  // Saat lapisan dilepas, kembalikan guncangan dunia.
  useEffect(
    () => () => {
      const world = worldRef.current;
      if (world) world.style.transform = '';
    },
    [worldRef],
  );

  useGameLoop(
    (dt) => {
      const fx = fxRef.current;
      const wasActive = fx !== null && !fx.settled;
      if (fx && !fx.settled) {
        if (fx.shot.calm) {
          if (!fx.impacted) {
            fx.impacted = true;
            onImpactRef.current(fx.shot.id);
          }
          fx.settled = true;
        } else {
          fx.t += dt;
          if (!fx.impacted && fx.t >= FALL_TIME) {
            fx.impacted = true;
            onImpactRef.current(fx.shot.id);
          }
          if (fx.impacted && fx.t >= FALL_TIME + RING_TIME + 0.12) fx.settled = true;
        }
      }
      // Adegan diam tidak digambar ulang; hanya saat animasi berjalan atau ada yang berubah.
      if (!wasActive && !dirtyRef.current) return;

      const canvas = canvasRef.current;
      const size = sizeRef.current;
      if (!canvas || size.w < 2 || size.h < 2) return;
      let ctx = ctxRef.current;
      if (!ctx) {
        ctx = canvas.getContext('2d');
        ctxRef.current = ctx;
      }
      if (!ctx) return;
      dirtyRef.current = false;

      const { w, h, dpr } = size;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const calmNow = calmRef.current;
      if (!photoRef.current) drawBackdrop(ctx, w, h, cityRef.current);
      drawScrim(ctx, w, h);

      const ix = w * 0.55;
      const iy = h * 0.6;
      const minDim = Math.min(w, h);
      const live = fxRef.current;
      let shake = 0;
      let shakeMs = 0;

      if (!live) {
        drawReticle(ctx, ix, iy, 20);
      } else {
        const result = live.shot.result;
        const craterR = craterRadiusPx(result.craterKm, minDim);
        const rMax = Math.min(minDim * 0.66, craterR * 7.4);
        if (live.settled) {
          drawRings(ctx, ix, iy, craterR, rMax, 0, true);
          drawCrater(ctx, ix, iy, craterR, live.seed, 1);
        } else if (!live.impacted) {
          drawReticle(ctx, ix, iy, 20);
          const tr = trailAt(ix, iy, w, h, result.angleDeg, live.t / FALL_TIME);
          const rockR = 4.5 + 1.7 * clamp(Math.log10(1 + result.megatons), 0, 3.2);
          drawStreak(ctx, tr.tailX, tr.tailY, tr.headX, tr.headY, rockR);
        } else {
          const timp = Math.max(0, live.t - FALL_TIME);
          drawRings(ctx, ix, iy, craterR, rMax, timp, false);
          drawSparks(ctx, ix, iy, live.sparks, timp, rMax);
          drawCrater(ctx, ix, iy, craterR * easeOutCubic(clamp01(timp / 0.32)), live.seed, 1);
          if (timp < 0.42) drawFlash(ctx, ix, iy, craterR, timp / 0.42);
          if (timp < 0.55) {
            shake = 6 * (1 - timp / 0.55);
            shakeMs = timp * 1000;
          }
        }
      }

      const world = worldRef.current;
      if (world) {
        if (shake > 0.05 && !calmNow) {
          const off = shakeOffset(shakeMs, shake, calmNow);
          world.style.transform = `translate3d(${off.x.toFixed(2)}px, ${off.y.toFixed(2)}px, 0) scale(1.03)`;
        } else if (world.style.transform !== '') {
          world.style.transform = '';
        }
      }
    },
    { paused, maxDt: 0.05 },
  );

  return <canvas ref={canvasRef} className="hantam-canvas" aria-hidden="true" />;
}
