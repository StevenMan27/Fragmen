// Ketapel Gravitasi: panggung kanvas. Dunia 1200 x 675 dimuat utuh di tengah, bintang mengisi sisa layar.
import { useRef } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
import { useCanvas } from '../../engine/canvas';
import { TAU, clamp, wrap } from '../../engine/math';
import { seededRandom } from '../../engine/random';
import { MAX_PULL, fitView } from './physics';
import type { PreviewEnd, View } from './physics';
import { WORLD_H, WORLD_W } from './types';
import type { Aim, Level, Particle, Planet, ShipState, Status, TrailPoint } from './types';

export interface Scene {
  level: Level; status: Status; aim: Aim; preview: TrailPoint[]; previewEnd: PreviewEnd;
  ship: ShipState; trail: TrailPoint[]; particles: Particle[]; heading: number;
}

const STAR_RNG = seededRandom(4177);
const STARS = Array.from({ length: 150 }, () => ({ x: STAR_RNG(), y: STAR_RNG(), r: 0.5 + STAR_RNG() * 1.25, p: STAR_RNG() * TAU, s: STAR_RNG() }));
// Empat warna planet, masing-masing dengan bentuk corak sendiri: pita, cincin, kawah, atau bintik.
const PALETTE = [
  { base: '#d97706', light: '#fcd34d', dark: '#7c2d12', mark: '#fde68a' },
  { base: '#0e7490', light: '#67e8f9', dark: '#164e63', mark: '#a5f3fc' },
  { base: '#7c3aed', light: '#c4b5fd', dark: '#3b0764', mark: '#ddd6fe' },
  { base: '#be123c', light: '#fda4af', dark: '#4c0519', mark: '#fecdd3' },
] as const;
const CRATERS: readonly (readonly [number, number, number])[] = [[0.25, -0.3, 0.2], [-0.32, 0.12, 0.15], [0.08, 0.42, 0.12]];
const RING = { rx: 1.62, ry: 0.4, tilt: -0.32 };
const TARGET_FONT = '600 15px "Space Grotesk Variable", ui-sans-serif, system-ui, sans-serif';
const DEG = 180 / Math.PI;

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}
function tri(ctx: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number, cx: number, cy: number): void {
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.closePath(); ctx.fill();
}

function drawStars(ctx: CanvasRenderingContext2D, view: View, reduced: boolean, time: number): void {
  for (const star of STARS) {
    const alpha = reduced ? 0.72 : 0.5 + 0.34 * Math.sin(time * (0.5 + star.s) + star.p);
    ctx.fillStyle = `rgb(214 224 255 / ${alpha.toFixed(2)})`;
    circle(ctx, star.x * view.w, star.y * view.h, star.r);
  }
}

function drawPlanet(ctx: CanvasRenderingContext2D, p: Planet): void {
  const c = PALETTE[p.color] ?? PALETTE[0];
  ctx.strokeStyle = 'rgb(148 163 184 / 0.22)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 9]);
  ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 2.05, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  const ring = (from: number, to: number) => {
    ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * RING.rx, p.r * RING.ry, RING.tilt, from, to); ctx.stroke();
  };
  if (p.color === 1) { ctx.strokeStyle = c.light; ctx.lineWidth = 5; ctx.globalAlpha = 0.8; ring(0, TAU); ctx.globalAlpha = 1; }
  ctx.strokeStyle = 'rgb(226 232 240 / 0.16)'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 4, 0, TAU); ctx.stroke();
  ctx.fillStyle = c.base; circle(ctx, p.x, p.y, p.r);
  ctx.save(); ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.clip();
  ctx.fillStyle = c.dark; ctx.globalAlpha = 0.55; circle(ctx, p.x + p.r * 0.42, p.y + p.r * 0.46, p.r * 1.08);
  ctx.globalAlpha = 0.5; ctx.fillStyle = c.light; circle(ctx, p.x - p.r * 0.36, p.y - p.r * 0.4, p.r * 0.42);
  ctx.globalAlpha = 0.4; ctx.fillStyle = c.mark;
  if (p.color === 0) {
    for (let i = -2; i <= 2; i += 1) { ctx.beginPath(); ctx.ellipse(p.x, p.y + i * p.r * 0.3, p.r * 1.02, p.r * 0.09, 0, 0, TAU); ctx.fill(); }
  } else if (p.color === 2) {
    for (const [ox, oy, k] of CRATERS) circle(ctx, p.x + ox * p.r, p.y + oy * p.r, k * p.r);
  } else if (p.color === 3) {
    circle(ctx, p.x - p.r * 0.2, p.y + p.r * 0.25, p.r * 0.2); circle(ctx, p.x + p.r * 0.32, p.y - p.r * 0.12, p.r * 0.13);
  }
  ctx.restore();
  if (p.color === 1) { ctx.strokeStyle = c.light; ctx.lineWidth = 5; ring(0.15, Math.PI - 0.15); }
  ctx.strokeStyle = c.light; ctx.lineWidth = 2; ctx.globalAlpha = 0.7;
  ctx.beginPath(); ctx.arc(p.x, p.y, p.r, Math.PI * 1.08, Math.PI * 1.55); ctx.stroke(); ctx.globalAlpha = 1;
}

// Cincin target ganda, garis bidik, titik pusat, dan label: bentuknya jelas tanpa mengandalkan warna.
function drawTarget(ctx: CanvasRenderingContext2D, level: Level, time: number, reduced: boolean): void {
  const t = level.target;
  ctx.save(); ctx.translate(t.x, t.y);
  ctx.fillStyle = 'rgb(103 232 249 / 0.09)'; circle(ctx, 0, 0, t.r);
  ctx.strokeStyle = '#67e8f9'; ctx.lineWidth = 2.5; ctx.setLineDash([11, 8]); ctx.lineDashOffset = reduced ? 0 : -time * 14;
  ctx.beginPath(); ctx.arc(0, 0, t.r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, t.r * 0.68, 0, TAU); ctx.stroke();
  ctx.globalAlpha = 0.7;
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a);
    ctx.beginPath(); ctx.moveTo(c * t.r * 0.68, s * t.r * 0.68); ctx.lineTo(c * t.r, s * t.r); ctx.stroke();
  }
  ctx.globalAlpha = 1; ctx.fillStyle = '#e0f2fe'; circle(ctx, 0, 0, 4);
  ctx.font = TARGET_FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('Target', 0, t.r + 20);
  ctx.restore();
}

function drawPreview(ctx: CanvasRenderingContext2D, scene: Scene): void {
  const pts = scene.preview, count = pts.length;
  const tone = scene.previewEnd === 'target' ? '#67e8f9' : scene.previewEnd === 'planet' ? '#fb7185' : '#fcd34d';
  ctx.fillStyle = tone;
  for (let i = 1; i < count; i += 1) {
    const p = pts[i]; if (!p) continue;
    const k = i / count;
    ctx.globalAlpha = 0.9 - k * 0.6; circle(ctx, p.x, p.y, 3.4 - k * 1.6);
  }
  ctx.globalAlpha = 1;
  const end = pts[count - 1]; if (!end) return;
  ctx.strokeStyle = tone; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  if (scene.previewEnd === 'planet') {
    ctx.beginPath(); ctx.moveTo(end.x - 7, end.y - 7); ctx.lineTo(end.x + 7, end.y + 7);
    ctx.moveTo(end.x + 7, end.y - 7); ctx.lineTo(end.x - 7, end.y + 7); ctx.stroke();
  } else if (scene.previewEnd === 'target') { ctx.beginPath(); ctx.arc(end.x, end.y, 11, 0, TAU); ctx.stroke(); }
  else if (scene.previewEnd === 'bounds') ctx.strokeRect(end.x - 6, end.y - 6, 12, 12);
}

// Arah luncur dan penerangan roket: arah berlawanan dengan tarikan, daya mengikuti panjang tarikan.
function drawAim(ctx: CanvasRenderingContext2D, scene: Scene): void {
  const s = scene.level.ship;
  const rad = -scene.aim.angle / DEG, dx = Math.cos(rad), dy = Math.sin(rad), px = -dy, py = dx;
  const pull = 16 + scene.aim.power * 74, bx = s.x - dx * pull, by = s.y - dy * pull, ax = s.x - dx * 8, ay = s.y - dy * 8;
  ctx.lineCap = 'round'; ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(ax + px * 15, ay + py * 15); ctx.lineTo(bx, by);
  ctx.moveTo(ax - px * 15, ay - py * 15); ctx.lineTo(bx, by); ctx.stroke();
  ctx.fillStyle = '#b45309'; circle(ctx, bx, by, 7);
  ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(bx, by, 7, 0, TAU); ctx.stroke();
  const len = 42 + scene.aim.power * 78, ex = s.x + dx * len, ey = s.y + dy * len;
  ctx.setLineDash([7, 6]); ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(s.x + dx * 18, s.y + dy * 18); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = '#fbbf24'; tri(ctx, ex + dx * 12, ey + dy * 12, ex - dy * 6.5, ey + dx * 6.5, ex + dy * 6.5, ey - dx * 6.5);
}
function drawRocket(ctx: CanvasRenderingContext2D, x: number, y: number, heading: number, flying: boolean, reduced: boolean, time: number): void {
  ctx.save(); ctx.translate(x, y); ctx.rotate(heading);
  if (flying && !reduced) {
    const flick = 0.75 + 0.25 * Math.sin(time * 42);
    ctx.fillStyle = '#fb923c'; tri(ctx, -8, -3, -15 - 6 * flick, 0, -8, 3);
    ctx.fillStyle = '#fef3c7'; tri(ctx, -8, -1.5, -12 - 3 * flick, 0, -8, 1.5);
  }
  ctx.fillStyle = '#fb923c'; tri(ctx, -5, -3.6, -11, -7.5, -7.5, -1.5); tri(ctx, -5, 3.6, -11, 7.5, -7.5, 1.5);
  ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.moveTo(11.5, 0); ctx.lineTo(3, -4.7); ctx.lineTo(-8, -3.6);
  ctx.lineTo(-8, 3.6); ctx.lineTo(3, 4.7); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fb923c'; tri(ctx, 11.5, 0, 4.5, -3.2, 4.5, 3.2);
  ctx.fillStyle = '#0e7490'; circle(ctx, -0.5, 0, 2.2);
  ctx.restore();
}

// Seluruh dunia digambar relative terhadap view supaya ukuran tetap proporsional di layar apa pun.
export function renderScene(canvas: HTMLCanvasElement | null, view: View, scene: Scene, reduced: boolean, time: number): void {
  if (!canvas || view.w <= 0) return;
  const ctx = canvas.getContext('2d'); if (!ctx) return;
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.fillStyle = '#070b18'; ctx.fillRect(0, 0, view.w, view.h);
  drawStars(ctx, view, reduced, time);
  ctx.setTransform(view.dpr * view.scale, 0, 0, view.dpr * view.scale, view.dpr * view.ox, view.dpr * view.oy);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, WORLD_W, WORLD_H); ctx.clip();
  for (const p of scene.level.planets) drawPlanet(ctx, p);
  drawTarget(ctx, scene.level, time, reduced);
  if (scene.trail.length > 1) {
    ctx.strokeStyle = 'rgb(253 230 138 / 0.55)'; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath();
    scene.trail.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.stroke();
  }
  if (scene.status === 'aim') { drawPreview(ctx, scene); drawAim(ctx, scene); }
  if (!reduced) {
    for (const p of scene.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.color; circle(ctx, p.x, p.y, p.size);
    }
    ctx.globalAlpha = 1;
  }
  const flying = scene.status === 'fly' || scene.status === 'won';
  const heading = scene.status === 'aim' ? -scene.aim.angle / DEG : scene.heading;
  drawRocket(ctx, scene.ship.x, scene.ship.y, heading, flying, reduced, time);
  ctx.restore();
}

interface SlingshotProps {
  canvasRef: RefObject<HTMLCanvasElement | null>; viewRef: RefObject<View>; onResize: () => void;
  onPullStart: () => Aim | null; onPull: (aim: Aim) => void; onPullEnd: () => void; onPullCancel: () => void;
}
interface DragState { id: number; x: number; y: number; moved: boolean }
// Tarik mundur dari mana saja: sudut dihitung dari titik awal ke penunjuk kini, daya dari panjang tarikan.
export function Slingshot({ canvasRef, viewRef, onResize, onPullStart, onPull, onPullEnd, onPullCancel }: SlingshotProps) {
  const dragRef = useRef<DragState | null>(null);
  useCanvas(canvasRef, ({ width, height, dpr }) => {
    fitView(viewRef.current, width, height, dpr);
    onResize();
  }, { maxDpr: 2, touchNone: true });

  const toWorld = (event: ReactPointerEvent<HTMLCanvasElement>): { x: number; y: number } => {
    const rect = event.currentTarget.getBoundingClientRect();
    const view = viewRef.current;
    return { x: (event.clientX - rect.left - view.ox) / view.scale, y: (event.clientY - rect.top - view.oy) / view.scale };
  };
  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if ((event.pointerType === 'mouse' && event.button !== 0) || dragRef.current) return;
    if (!onPullStart()) return;
    const p = toWorld(event);
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { id: event.pointerId, x: p.x, y: p.y, moved: false };
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current; if (!drag || drag.id !== event.pointerId) return;
    const p = toWorld(event), dx = p.x - drag.x, dy = p.y - drag.y, dist = Math.hypot(dx, dy);
    if (dist < 6) return;
    drag.moved = true;
    onPull({ angle: wrap(Math.atan2(dy, -dx) * DEG, 0, 360), power: clamp(dist / MAX_PULL, 0, 1) });
  };
  const finishDrag = (event: ReactPointerEvent<HTMLCanvasElement>, cancel: boolean) => {
    const drag = dragRef.current; if (!drag || drag.id !== event.pointerId) return;
    dragRef.current = null;
    event.currentTarget.releasePointerCapture(event.pointerId);
    if (cancel || !drag.moved) onPullCancel(); else onPullEnd();
  };

  return (
    <canvas
      ref={canvasRef} className="ketapel-canvas" role="img"
      aria-label="Medan gravitasi berisi roket, planet, dan cincin target"
      onPointerDown={onPointerDown} onPointerMove={onPointerMove}
      onPointerUp={(event) => finishDrag(event, false)}
      onPointerCancel={(event) => finishDrag(event, true)}
    />
  );
}
