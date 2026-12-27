// Diagram empat lintasan konsentris: latar bintang prosedural dan satu titik per lintasan.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useCanvas } from '../../engine/canvas';
import { useGameLoop } from '../../engine/loop';
import { clamp, TAU } from '../../engine/math';
import { seededRandom } from '../../engine/random';
import type { TrackId } from './types';

interface Star {
  x: number;
  y: number;
  r: number;
  a: number;
  phase: number;
  speed: number;
  tone: number;
}

interface Scene {
  width: number;
  height: number;
  dpr: number;
  angle: number;
  lowPower: boolean;
  stars: Star[];
}

interface View {
  track: TrackId;
  scale: number;
  reduced: boolean;
  label: string;
}

export interface DiagramProps {
  track: TrackId;
  scale: number;
  reduced: boolean;
  paused: boolean;
  label: string;
  description: string;
}

const TRACK_ORDER: readonly TrackId[] = ['rotation', 'orbit', 'solar', 'galaxy'];
const RING_RATIO: Record<TrackId, number> = { rotation: 0.26, orbit: 0.48, solar: 0.72, galaxy: 1 };
const START_ANGLE: Record<TrackId, number> = { rotation: -1.25, orbit: 0.4, solar: 2.15, galaxy: 3.7 };
const ANGULAR: Record<TrackId, number> = { rotation: 0.95, orbit: 0.58, solar: 0.36, galaxy: 0.2 };
const STAR_TONES: readonly string[] = ['#f8fafc', '#bfdbfe', '#fde68a'];
const SPACE = '#070b1e';
const RING_DIM = 'rgba(165, 180, 252, 0.34)';
const RING_ACTIVE = '#a5b4fc';
const DOT_DIM = '#c7d2fe';
const DOT_ACTIVE = '#fdba74';
const BADGE_ANGLE = -2.3;
const MONO = 'ui-monospace, SFMono-Regular, monospace';

function createScene(): Scene {
  const rng = seededRandom(0xea27);
  const stars: Star[] = [];
  for (let i = 0; i < 150; i += 1) {
    const bright = rng() > 0.9;
    stars.push({
      x: rng(),
      y: rng(),
      r: bright ? 1.5 + rng() * 0.5 : 0.4 + rng() * 0.9,
      a: 0.35 + rng() * 0.5,
      phase: rng() * TAU,
      speed: 0.4 + rng() * 1.4,
      tone: Math.floor(rng() * 3),
    });
  }
  // Pita samar Bima Sakti: bintang redup yang memusat di sepanjang diagonal.
  for (let i = 0; i < 80; i += 1) {
    const t = rng();
    const spread = (rng() + rng() + rng() - 1.5) * 0.09;
    stars.push({
      x: 0.06 + t * 0.88,
      y: clamp(0.86 - t * 0.72 + spread, 0.02, 0.98),
      r: 0.4 + rng() * 0.7,
      a: 0.18 + rng() * 0.32,
      phase: rng() * TAU,
      speed: 0.3 + rng() * 0.8,
      tone: rng() > 0.7 ? 1 : 0,
    });
  }
  return { width: 0, height: 0, dpr: 1, angle: 0, lowPower: false, stars };
}

function drawStars(ctx: CanvasRenderingContext2D, scene: Scene, time: number): void {
  const count = scene.lowPower ? Math.round(scene.stars.length * 0.72) : scene.stars.length;
  for (let i = 0; i < count; i += 1) {
    const star = scene.stars[i];
    if (!star) continue;
    const twinkle = time === 0 ? 1 : 0.72 + 0.28 * Math.sin(time * star.speed + star.phase);
    const x = star.x * scene.width;
    const y = star.y * scene.height;
    ctx.globalAlpha = star.a * twinkle;
    ctx.fillStyle = STAR_TONES[star.tone] ?? '#f8fafc';
    if (star.r >= 1.5) {
      ctx.fillRect(x - 1, y - 1, 2, 2);
      ctx.fillRect(x - star.r * 2, y - 0.5, star.r * 4, 1);
      ctx.fillRect(x - 0.5, y - star.r * 2, 1, star.r * 4);
    } else {
      ctx.beginPath();
      ctx.arc(x, y, star.r, 0, TAU);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawBadge(ctx: CanvasRenderingContext2D, x: number, y: number, n: number, active: boolean): void {
  ctx.fillStyle = SPACE;
  ctx.beginPath();
  ctx.arc(x, y, 8, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = active ? RING_ACTIVE : RING_DIM;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = active ? '#fde68a' : DOT_DIM;
  ctx.font = `600 10px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(n), x, y + 0.5);
}

function drawDot(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, angle: number, active: boolean): void {
  const x = cx + Math.cos(angle) * r;
  const y = cy + Math.sin(angle) * r;
  if (active) {
    ctx.strokeStyle = 'rgba(253, 186, 116, 0.55)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, TAU);
    ctx.stroke();
  }
  ctx.fillStyle = active ? DOT_ACTIVE : DOT_DIM;
  ctx.beginPath();
  ctx.arc(x, y, active ? 6 : 3.8, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = SPACE;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawTag(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, right: boolean, w: number, h: number): void {
  ctx.font = `600 10px ${MONO}`;
  const boxW = ctx.measureText(text).width + 12;
  const boxH = 18;
  let bx = right ? x + 14 : x - 14 - boxW;
  let by = y - boxH - 12;
  if (by < 8) by = y + 14;
  const maxBy = Math.max(8, h - boxH - 78);
  bx = clamp(bx, 8, Math.max(8, w - boxW - 8));
  by = clamp(by, h < 180 ? 8 : 40, Math.max(8, maxBy));
  ctx.fillStyle = 'rgba(7, 11, 30, 0.88)';
  ctx.fillRect(bx, by, boxW, boxH);
  ctx.strokeStyle = 'rgba(253, 186, 116, 0.6)';
  ctx.lineWidth = 1;
  ctx.strokeRect(bx + 0.5, by + 0.5, boxW - 1, boxH - 1);
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bx + 6, by + boxH / 2 + 0.5);
  ctx.textAlign = 'start';
  ctx.textBaseline = 'alphabetic';
}

function drawRings(ctx: CanvasRenderingContext2D, scene: Scene, view: View, time: number): void {
  const cx = scene.width / 2;
  const cy = scene.height / 2 - 12;
  const base = Math.min(scene.width, Math.max(140, scene.height - 84)) * 0.3 * view.scale;

  // Cakram tipis di tengah sebagai penanda pusat acuan.
  ctx.fillStyle = 'rgba(79, 70, 229, 0.12)';
  ctx.beginPath();
  ctx.arc(cx, cy, base, 0, TAU);
  ctx.fill();

  for (let i = 0; i < TRACK_ORDER.length; i += 1) {
    const id = TRACK_ORDER[i];
    if (!id) continue;
    const r = base * RING_RATIO[id];
    const active = id === view.track;
    ctx.strokeStyle = active ? RING_ACTIVE : RING_DIM;
    ctx.lineWidth = active ? 1.6 : 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.stroke();
    if (r > 28) drawBadge(ctx, cx + Math.cos(BADGE_ANGLE) * r, cy + Math.sin(BADGE_ANGLE) * r, i + 1, active);
  }

  ctx.strokeStyle = 'rgba(253, 230, 138, 0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, 7, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(cx, cy, 2.6, 0, TAU);
  ctx.fill();

  for (const id of TRACK_ORDER) {
    if (id === view.track) continue;
    drawDot(ctx, cx, cy, base * RING_RATIO[id], START_ANGLE[id] + time * ANGULAR[id], false);
  }

  const activeR = base * RING_RATIO[view.track];
  const activeAngle = START_ANGLE[view.track] + time * ANGULAR[view.track];
  ctx.strokeStyle = 'rgba(253, 186, 116, 0.9)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, activeR, activeAngle - 0.55, activeAngle);
  ctx.stroke();
  ctx.lineCap = 'butt';
  drawDot(ctx, cx, cy, activeR, activeAngle, true);
  drawTag(
    ctx,
    cx + Math.cos(activeAngle) * activeR,
    cy + Math.sin(activeAngle) * activeR,
    view.label.toUpperCase(),
    Math.cos(activeAngle) >= 0,
    scene.width,
    scene.height,
  );
}

function renderScene(ctx: CanvasRenderingContext2D, scene: Scene, view: View): void {
  if (scene.width < 2 || scene.height < 2) return;
  ctx.setTransform(scene.dpr, 0, 0, scene.dpr, 0, 0);
  ctx.fillStyle = SPACE;
  ctx.fillRect(0, 0, scene.width, scene.height);
  const time = view.reduced ? 0 : scene.angle;
  drawStars(ctx, scene, time);
  drawRings(ctx, scene, view, time);
}

// Kanvas lintasan: loop berhenti saat shell dijeda, tab tersembunyi, atau gerak dikurangi.
export function Diagram({ track, scale, reduced, paused, label, description }: DiagramProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [scene] = useState<Scene>(createScene);
  const [hidden, setHidden] = useState(false);
  const viewRef = useRef<View>({ track, scale, reduced, label });
  viewRef.current = { track, scale, reduced, label };

  const draw = useCallback(() => {
    const ctx = canvasRef.current?.getContext('2d') ?? null;
    if (ctx) renderScene(ctx, scene, viewRef.current);
  }, [scene]);
  const drawRef = useRef(draw);
  drawRef.current = draw;

  useCanvas(
    canvasRef,
    (size) => {
      scene.width = size.width;
      scene.height = size.height;
      scene.dpr = size.dpr;
      scene.lowPower = size.width < 420;
      drawRef.current();
    },
    { maxDpr: 2 },
  );

  useEffect(() => {
    const sync = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, []);

  useEffect(() => {
    draw();
  }, [draw, track, scale, reduced, label, paused, hidden]);

  useGameLoop(
    (dt) => {
      scene.angle += dt;
      drawRef.current();
    },
    { paused: paused || reduced || hidden, maxDt: 0.05 },
  );

  return <canvas ref={canvasRef} className="cepat-canvas" role="img" aria-label={description} />;
}
