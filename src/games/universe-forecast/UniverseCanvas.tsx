// Kanvas semesta prosedural: bintang, galaksi, dan evolusi Matahari untuk tiap era.
// Latar memakai gradien kanvas (bukan CSS); pergantian era disilangkan dengan pudar.
import { useRef } from 'react';
import { useCanvas } from '../../engine/canvas';
import { useGameLoop } from '../../engine/loop';
import { TAU } from '../../engine/math';
import { seededRandom } from '../../engine/random';
import type { Era, EraLook, Motif } from './types';

const STAR_COUNT = 260;
const FADE_SECONDS = 0.75;
const FADE_CALM = 0.22;

interface Star { x: number; y: number; size: number; depth: number; phase: number }

function makeStars(): Star[] {
  const rng = seededRandom(20261227);
  return Array.from({ length: STAR_COUNT }, () => ({ x: rng(), y: rng(), size: 0.5 + rng() * 1.5, depth: 0.25 + rng() * 0.75, phase: rng() * TAU }));
}

function rgb(hex: string, alpha = 1): string {
  const n = Number.parseInt(hex.replace('#', ''), 16);
  return `rgb(${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255} / ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

function hex2(v: number): string {
  return Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
}

function mixHex(a: string, b: string, t: number): string {
  const pa = Number.parseInt(a.replace('#', ''), 16);
  const pb = Number.parseInt(b.replace('#', ''), 16);
  const ch = (shift: number) => ((pa >> shift) & 255) + (((pb >> shift) & 255) - ((pa >> shift) & 255)) * t;
  return `#${hex2(ch(16))}${hex2(ch(8))}${hex2(ch(0))}`;
}

function mixLook(a: EraLook, b: EraLook, t: number): EraLook {
  return {
    top: mixHex(a.top, b.top, t), bottom: mixHex(a.bottom, b.bottom, t), accent: mixHex(a.accent, b.accent, t),
    ink: mixHex(a.ink, b.ink, t), sun: mixHex(a.sun, b.sun, t),
    starCount: a.starCount + (b.starCount - a.starCount) * t,
    drift: a.drift + (b.drift - a.drift) * t,
    pulse: a.pulse + (b.pulse - a.pulse) * t,
  };
}

function disc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function ring(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, tilt: number, stroke: string, width: number): void {
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, tilt, 0, TAU);
  ctx.stroke();
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, strength: number): void {
  for (let i = 6; i >= 1; i -= 1) disc(ctx, x, y, (r * i) / 6, rgb(color, 0.07 * strength * (1.15 - i / 6)));
}

// Satu kurva spiral per lengan: dipakai menggambar garis lengan sekaligus titik bintang di atasnya.
function armPoints(cx: number, cy: number, r: number, tilt: number, rot: number, arms: number, arm: number): [number, number][] {
  const out: [number, number][] = [];
  for (let s = 0; s <= 36; s += 1) {
    const t = s / 36;
    const a = rot + (arm / arms) * TAU + t * 2.5;
    const d = r * (0.08 + t * 0.92);
    out.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d * tilt]);
  }
  return out;
}

function drawStars(ctx: CanvasRenderingContext2D, stars: readonly Star[], w: number, h: number, look: EraLook, time: number): void {
  const shown = Math.round(look.starCount);
  for (let i = 0; i < shown; i += 1) {
    const s = stars[i];
    if (!s) continue;
    const px = ((s.x + time * 0.014 * look.drift * s.depth) % 1) * w;
    const twinkle = 0.62 + 0.38 * Math.sin(time * (0.5 + s.depth) + s.phase);
    disc(ctx, px, s.y * h, s.size * (0.55 + s.depth * 0.55), rgb('#ffffff', (0.2 + s.depth * 0.7) * twinkle));
  }
}

// Galaksi spiral: tiap lengan adalah kurva logaritmik dengan titik bintang di atasnya.
function drawSpiral(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, tilt: number, color: string, core: string, rot: number, arms: number): void {
  glow(ctx, cx, cy, r * 1.15, core, 0.9);
  for (let arm = 0; arm < arms; arm += 1) {
    const pts = armPoints(cx, cy, r, tilt, rot, arms, arm);
    ctx.strokeStyle = rgb(color, 0.5);
    ctx.lineWidth = Math.max(1, r * 0.045);
    ctx.beginPath();
    pts.forEach(([x, y], s) => { if (s === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
    ctx.stroke();
    for (let s = 1; s < pts.length; s += 1) {
      const p = pts[s];
      if (p) disc(ctx, p[0], p[1], 1.3 - (s / pts.length) * 0.7, rgb(core, 0.7 * (1 - (s / pts.length) * 0.6)));
    }
  }
  glow(ctx, cx, cy, r * 0.32, core, 1.6);
}

function drawEarth(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, look: EraLook, spin: number, water: boolean, life: boolean, time: number): void {
  glow(ctx, cx, cy, r * 2.1, look.accent, 0.45);
  disc(ctx, cx, cy, r, water ? '#1e5aa8' : '#c9a36b');
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.clip();
  ctx.fillStyle = life ? '#3f8f5a' : '#6b5a3e';
  for (let i = 0; i < 7; i += 1) {
    const a = spin + i * 0.9;
    ctx.beginPath();
    ctx.ellipse(cx + Math.cos(a) * r * 0.62, cy + Math.sin(a * 1.3) * r * 0.5, r * (0.24 + (i % 3) * 0.08), r * 0.15, a, 0, TAU);
    ctx.fill();
  }
  disc(ctx, cx + r * 0.52, cy + r * 0.48, r * 0.98, 'rgb(0 0 0 / 0.3)');
  ctx.restore();
  ring(ctx, cx, cy, r + 1.5, r + 1.5, 0, rgb(look.accent, 0.4), 1);
  disc(ctx, cx + Math.cos(time * 0.2) * r * 1.75, cy + Math.sin(time * 0.2) * r * 0.6, r * 0.13, rgb(look.ink, 0.8));
}

function drawSun(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, look: EraLook, time: number, giant: boolean): void {
  const beat = 1 + Math.sin(time * (0.8 + look.pulse)) * 0.03;
  glow(ctx, cx, cy, r * 3, look.sun, giant ? 0.9 : 0.7);
  disc(ctx, cx, cy, r * beat, look.sun);
  disc(ctx, cx - r * 0.2, cy - r * 0.2, r * 0.55 * beat, rgb('#ffffff', 0.32));
  if (!giant) return;
  for (let i = 0; i < 3; i += 1) {
    ctx.strokeStyle = rgb('#7f1d1d', 0.3);
    ctx.lineWidth = Math.max(1, r * 0.03);
    ctx.beginPath();
    ctx.arc(cx, cy, r * (0.42 + i * 0.22) * beat, 0.3 + i, 2.1 + i);
    ctx.stroke();
  }
}

function drawEarthScene(ctx: CanvasRenderingContext2D, cx: number, cy: number, u: number, look: EraLook, time: number, ocean: boolean): void {
  if (!ocean) {
    drawEarth(ctx, cx, cy, u * 0.2, look, 0.4, true, true, time);
    return;
  }
  drawEarth(ctx, cx, cy, u * 0.2, look, 2.6, false, false, time);
  for (let i = 0; i < 7; i += 1) {
    const rise = (time * 0.05 + i * 0.14) % 1;
    disc(ctx, cx + Math.sin(i * 2.1) * u * 0.14, cy - u * 0.2 - rise * u * 0.45, 2.2, rgb(look.accent, 0.4 * (1 - rise)));
  }
}

function drawMotif(ctx: CanvasRenderingContext2D, motif: Motif, w: number, h: number, look: EraLook, time: number): void {
  const cx = w * 0.5;
  const cy = h * 0.54;
  const u = Math.min(w, h * 1.35);
  if (motif === 'earth') {
    drawEarthScene(ctx, cx, cy, u, look, time, false);
  } else if (motif === 'ocean') {
    drawEarthScene(ctx, cx, cy, u, look, time, true);
  } else if (motif === 'co2') {
    drawEarth(ctx, cx, cy, u * 0.2, look, 1.5, true, false, time);
    for (let i = 0; i < 4; i += 1) {
      const y = cy - u * 0.3 - i * 11 - ((time * 6 + i * 9) % 14);
      ctx.strokeStyle = rgb(look.accent, 0.22 - i * 0.04);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - u * 0.28, y);
      ctx.quadraticCurveTo(cx, y - 6, cx + u * 0.28, y);
      ctx.stroke();
    }
  } else if (motif === 'sun') {
    drawSun(ctx, cx, cy, u * 0.19, look, time, false);
  } else if (motif === 'sunRed') {
    drawSun(ctx, cx, cy, u * 0.36, look, time, true);
  } else if (motif === 'sunDwarf') {
    const r = u * 0.075;
    for (let i = 0; i < 3; i += 1) {
      const span = r * (1.8 + i * 0.55) + Math.sin(time * 0.25 + i) * 2;
      ring(ctx, cx, cy, span, span * 0.46, 0.35, rgb(look.accent, 0.32 - i * 0.08), 1.2);
    }
    glow(ctx, cx, cy, r * 2.6, look.sun, 0.7);
    disc(ctx, cx, cy, r, look.sun);
  } else if (motif === 'collide') {
    drawSpiral(ctx, cx - w * 0.17, cy - h * 0.06, u * 0.34, 0.55, look.accent, look.ink, time * 0.12, 2);
    drawSpiral(ctx, cx + w * 0.16, cy + h * 0.09, u * 0.24, 0.6, look.ink, look.accent, -time * 0.1 + 1.2, 2);
  } else if (motif === 'spiral') {
    ring(ctx, cx, cy, u * 0.56, u * 0.13, 0.16, rgb(look.ink, 0.3), 1.5);
    drawSpiral(ctx, cx, cy, u * 0.3, 0.42, look.accent, look.ink, time * 0.05, 3);
  } else if (motif === 'quench') {
    for (let i = 0; i < 12; i += 1) {
      const a = i * 2.4 + time * 0.02 * (i % 2 ? 1 : -1);
      const d = u * (0.12 + ((i * 37) % 10) * 0.045);
      const s = 3 + (i % 3) * 1.4;
      const lit = i % 3 === 0;
      const tone = lit ? look.sun : look.accent;
      glow(ctx, cx + Math.cos(a) * d * 1.4, cy + Math.sin(a) * d * 0.7, s * 3.2, tone, 0.6 + 0.2 * Math.sin(time + i));
      disc(ctx, cx + Math.cos(a) * d * 1.4, cy + Math.sin(a) * d * 0.7, s, tone);
    }
  } else if (motif === 'void') {
    const horizon = u * (0.44 + Math.sin(time * 0.15) * 0.012);
    ctx.strokeStyle = rgb(look.accent, 0.34);
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 9]);
    ctx.beginPath();
    ctx.arc(cx, cy, horizon, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < 6; i += 1) {
      const a = i * 1.7 + 0.4;
      ring(ctx, cx + Math.cos(a) * horizon * 1.25, cy + Math.sin(a) * horizon * 0.8, 5, 2.4, a, rgb(look.ink, 0.14), 2);
    }
    drawSpiral(ctx, cx - u * 0.04, cy + u * 0.02, u * 0.24, 0.46, look.accent, look.ink, time * 0.03, 2);
  } else {
    const r = u * 0.11;
    glow(ctx, cx, cy, r * 3, look.accent, 0.35);
    disc(ctx, cx, cy, r, '#000000');
    ring(ctx, cx, cy, r * 1.9, r * 0.34, -0.16 + Math.sin(time * 0.12) * 0.04, rgb(look.accent, 0.7), Math.max(1.5, r * 0.1));
    ring(ctx, cx, cy, r * 1.14, r * 1.14, 0, rgb(look.ink, 0.35), 1);
    for (let i = 0; i < 5; i += 1) {
      const a = i * 1.3 + time * 0.03;
      const d = r * (3.2 - ((time * 0.04 + i * 0.2) % 1) * 1.4);
      disc(ctx, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.4, 1.3, rgb(look.ink, 0.4));
    }
  }
}

function paint(ctx: CanvasRenderingContext2D, w: number, h: number, stars: readonly Star[], from: Era, to: Era, mix: number, time: number): void {
  const look = mixLook(from.look, to.look, mix);
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, look.top);
  bg.addColorStop(0.55, look.bottom);
  bg.addColorStop(1, look.top);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  const halo = ctx.createRadialGradient(w * 0.5, h * 0.54, 0, w * 0.5, h * 0.54, Math.max(w, h) * 0.55);
  halo.addColorStop(0, rgb(look.accent, 0.16));
  halo.addColorStop(1, rgb(look.accent, 0));
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);
  drawStars(ctx, stars, w, h, look, time);
  const layers: readonly [Era, number][] = mix < 1 ? [[from, 1 - mix], [to, mix]] : [[to, 1]];
  for (const [source, alpha] of layers) {
    ctx.save();
    ctx.globalAlpha = alpha;
    drawMotif(ctx, source.motif, w, h, source.look, time);
    ctx.restore();
  }
}

interface UniverseCanvasProps { era: Era; calm: boolean; paused: boolean }

export function UniverseCanvas({ era, calm, paused }: UniverseCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1 });
  const fromRef = useRef<Era>(era);
  const toRef = useRef<Era>(era);
  const mixRef = useRef(1);
  const timeRef = useRef(0);
  const starsRef = useRef<Star[] | null>(null);
  const lastIdRef = useRef(era.id);
  const calmRef = useRef(calm);
  const dirtyRef = useRef(true);
  if (lastIdRef.current !== era.id) {
    fromRef.current = toRef.current;
    lastIdRef.current = era.id;
    mixRef.current = 0;
    dirtyRef.current = true;
  }
  toRef.current = era;
  calmRef.current = calm;

  const resize = (width: number, height: number, dpr: number): void => {
    sizeRef.current = { w: width, h: height, dpr };
    dirtyRef.current = true;
  };
  useCanvas(canvasRef, ({ width, height, dpr }) => resize(width, height, dpr), { maxDpr: 2 });

  useGameLoop((dt) => {
    const ctx = canvasRef.current?.getContext('2d');
    const { w, h, dpr } = sizeRef.current;
    if (!ctx || w < 4 || h < 4) return;
    const still = calmRef.current;
    if (still && mixRef.current >= 1 && !dirtyRef.current) return;
    if (!starsRef.current) starsRef.current = makeStars();
    if (mixRef.current < 1) mixRef.current = Math.min(1, mixRef.current + dt / (still ? FADE_CALM : FADE_SECONDS));
    if (!still) timeRef.current += dt;
    dirtyRef.current = false;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint(ctx, w, h, starsRef.current, fromRef.current, toRef.current, mixRef.current, still ? 0 : timeRef.current);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }, { paused, maxDt: 0.05 });

  return <canvas ref={canvasRef} className="semesta-canvas" role="img" aria-label={`Ilustrasi prosedural era ${era.title}: ${era.forecast}`} />;
}
