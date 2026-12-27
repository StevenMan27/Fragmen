// Ayun: panggung kanvas. Pivot di atas tengah; bandul, panduan sudut, dan dua jejak digambar prosedural.
import { useEffect, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
import { useCanvas } from '../../engine/canvas';
import { formatDecimal } from '../../engine/format';
import { TAU, clamp } from '../../engine/math';
import { bob1Pos, bob2Pos, fitView as resizeView } from './physics';
import type { PendulumState, Vec, View } from './physics';

export interface RenderInput {
  state: PendulumState;
  ghost: PendulumState | null;
  ghostOn: boolean;
  trail: readonly Vec[];
  ghostTrail: readonly Vec[];
  trailOn: boolean;
  ready: boolean;
  dragging: boolean;
  focus: 1 | 2;
  dark: boolean;
  calm: boolean;
  time: number;
}

interface Palette { paper: string; ink: string; ink2: string; ink3: string; accent: string; ghost: string }
const LIGHT: Palette = { paper: '#faf7f2', ink: '#1c1917', ink2: '#44403c', ink3: '#766f6a', accent: '#c2410c', ghost: 'rgb(118 111 106 / 0.8)' };
const DARK: Palette = { paper: '#17150f', ink: '#f5f1ea', ink2: '#d6cfc2', ink3: '#a8a093', accent: '#f97316', ghost: 'rgb(168 160 147 / 0.85)' };
const FONT = '500 11px "JetBrains Mono Variable", ui-monospace, SFMono-Regular, monospace';

export function bobRadius(view: View): number {
  return Math.round(clamp(view.scale * 0.062, 6, 13));
}

export function px(view: View, p: Vec): Vec {
  return { x: view.cx + p.x * view.scale, y: view.cy + p.y * view.scale };
}

// Tarik salah satu bob: bob 2 bila penunjuk lebih dekat ke sana, selain itu bob 1.
// Menekan jauh dari kedua bob tidak memulai tarikan (null).
export function bobUnder(view: View, state: PendulumState, x: number, y: number): 1 | 2 | null {
  const p1 = px(view, bob1Pos(state));
  const p2 = px(view, bob2Pos(state));
  const d1 = Math.hypot(x - p1.x, y - p1.y);
  const d2 = Math.hypot(x - p2.x, y - p2.y);
  if (Math.min(d1, d2) > bobRadius(view) + 28) return null;
  return d2 <= d1 ? 2 : 1;
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

// Busur panduan dari garis bawah pivot ke sudut tiap bandul, plus garis vertikal putus-putus.
function drawGuides(ctx: CanvasRenderingContext2D, view: View, pal: Palette, a1: number, a2: number): void {
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 5]);
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = pal.ink3;
  ctx.beginPath();
  ctx.moveTo(view.cx, view.cy);
  ctx.lineTo(view.cx, view.cy + view.scale * 2.08);
  ctx.stroke();
  ctx.setLineDash([]);
  const arc = (radius: number, a: number) => {
    const start = Math.PI / 2;
    const end = start - a;
    ctx.beginPath();
    ctx.arc(view.cx, view.cy, radius, Math.min(start, end), Math.max(start, end));
    ctx.stroke();
  };
  ctx.lineWidth = 1.4;
  ctx.globalAlpha = 0.75;
  ctx.strokeStyle = pal.accent;
  arc(view.scale * 0.56, a1);
  ctx.strokeStyle = pal.ink3;
  arc(view.scale * 0.36, a2);
  ctx.globalAlpha = 1;
  ctx.font = FONT;
  ctx.fillStyle = pal.ink3;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const l1 = px(view, { x: Math.sin(a1 / 2) * 0.67, y: Math.cos(a1 / 2) * 0.67 });
  const l2 = px(view, { x: Math.sin(a2 / 2) * 0.46, y: Math.cos(a2 / 2) * 0.46 });
  ctx.fillText('s1', l1.x, l1.y);
  ctx.fillText('s2', l2.x, l2.y);
}

function drawTrail(ctx: CanvasRenderingContext2D, view: View, pts: readonly Vec[], color: string, width: number, dash: boolean): void {
  if (pts.length < 2) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (dash) ctx.setLineDash([5, 5]);
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 1) {
    const pt = pts[i];
    if (!pt) continue;
    const p = px(view, pt);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  if (dash) ctx.setLineDash([]);
}

function drawArm(ctx: CanvasRenderingContext2D, a: Vec, b: Vec, color: string, width: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

// Keterangan warna tepat di bawah jangkauan bandul: jejak utama dan kembaran.
function drawLegend(ctx: CanvasRenderingContext2D, view: View, pal: Palette, input: RenderInput): void {
  const rows: Array<{ label: string; color: string; dash: boolean }> = [];
  if (input.trailOn) rows.push({ label: 'Jejak bandul 2', color: pal.accent, dash: false });
  if (input.ghostOn) rows.push({ label: `Kembaran, selisih ${formatDecimal(0.5, 1)}°`, color: pal.ink3, dash: true });
  if (rows.length === 0) return;
  const top = view.cy + view.scale * 2.08 + 13;
  ctx.font = FONT;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  rows.forEach((row, i) => {
    const y = top + i * 17;
    const width = 22 + ctx.measureText(row.label).width;
    const left = Math.max(10, Math.min(view.w - width - 10, view.cx - width / 2));
    ctx.strokeStyle = row.color;
    ctx.lineWidth = 2;
    if (row.dash) ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(left + 16, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = pal.ink2;
    ctx.fillText(row.label, left + 22, y);
  });
}

function drawBob(ctx: CanvasRenderingContext2D, pal: Palette, p: Vec, rad: number, hot: boolean): void {
  ctx.fillStyle = pal.paper;
  circle(ctx, p.x, p.y, rad + 3);
  ctx.fillStyle = hot ? pal.accent : pal.ink;
  circle(ctx, p.x, p.y, rad);
  ctx.fillStyle = pal.paper;
  circle(ctx, p.x, p.y, Math.max(1.5, rad * 0.32));
}

export function renderScene(canvas: HTMLCanvasElement | null, view: View, input: RenderInput): void {
  if (!canvas || view.w <= 0 || view.scale <= 0) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const pal = input.dark ? DARK : LIGHT;
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.fillStyle = pal.paper;
  ctx.fillRect(0, 0, view.w, view.h);

  const r = bobRadius(view);
  const g = input.ghostOn ? input.ghost : null;
  if (input.trailOn && g) drawTrail(ctx, view, input.ghostTrail, pal.ghost, 1.5, true);
  if (input.trailOn) drawTrail(ctx, view, input.trail, pal.accent, 1.8, false);
  drawGuides(ctx, view, pal, input.state.a1, input.state.a2);

  const pivot = { x: view.cx, y: view.cy };
  if (g) {
    const g1 = px(view, bob1Pos(g));
    const g2 = px(view, bob2Pos(g));
    ctx.globalAlpha = 0.7;
    drawArm(ctx, pivot, g1, pal.ink3, 1.6);
    drawArm(ctx, g1, g2, pal.ink3, 1.6);
    ctx.globalAlpha = 1;
    ctx.fillStyle = pal.paper;
    circle(ctx, g2.x, g2.y, r * 0.86 + 3);
    ctx.fillStyle = pal.ink3;
    circle(ctx, g2.x, g2.y, r * 0.86);
  }

  const b1 = px(view, bob1Pos(input.state));
  const b2 = px(view, bob2Pos(input.state));
  const hot1 = input.dragging && input.focus === 1;
  const hot2 = input.dragging && input.focus === 2;
  drawArm(ctx, pivot, b1, hot1 ? pal.accent : pal.ink, hot1 ? 3.4 : 2.4);
  drawArm(ctx, b1, b2, hot2 ? pal.accent : pal.ink, hot2 ? 3.4 : 2.4);
  ctx.fillStyle = pal.ink2;
  circle(ctx, pivot.x, pivot.y, 5);
  ctx.strokeStyle = pal.paper;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pivot.x - 16, pivot.y - 5);
  ctx.lineTo(pivot.x + 16, pivot.y - 5);
  ctx.stroke();

  if (input.ready) {
    const ring = input.focus === 2 ? b2 : b1;
    const pulse = input.calm ? 0 : 1 + Math.sin(input.time * 2.6) * 0.07;
    ctx.strokeStyle = pal.accent;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, (r + 11) * pulse, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
  drawBob(ctx, pal, b1, r, hot1);
  drawBob(ctx, pal, b2, r * 1.08, hot2);
  drawLegend(ctx, view, pal, input);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

interface StageProps {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  viewRef: RefObject<View>;
  onResize: () => void;
  onDown: (x: number, y: number) => boolean;
  onMove: (x: number, y: number) => void;
  onUp: () => void;
  onHover: (x: number, y: number) => string;
}

// Penunjuk ditangkap saat menekan bob; lepas berarti melepas bandul dari keadaan diam.
export function Stage({ canvasRef, viewRef, onResize, onDown, onMove, onUp, onHover }: StageProps) {
  const activeRef = useRef<number | null>(null);
  const live = useRef({ onDown, onMove, onUp, onHover });
  live.current = { onDown, onMove, onUp, onHover };

  useCanvas(canvasRef, ({ width, height, dpr }) => {
    resizeView(viewRef.current, width, height, dpr);
    onResize();
  }, { maxDpr: 2, touchNone: true });

  const at = (event: ReactPointerEvent<HTMLCanvasElement>): { x: number; y: number } => {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };
  const down = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if ((event.pointerType === 'mouse' && event.button !== 0) || activeRef.current !== null) return;
    const p = at(event);
    if (!live.current.onDown(p.x, p.y)) return;
    event.preventDefault();
    activeRef.current = event.pointerId;
    event.currentTarget.style.cursor = 'grabbing';
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Penangkapan penunjuk bisa gagal bila penunjuk sudah dilepas.
    }
  };
  const move = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const p = at(event);
    if (activeRef.current === null) {
      event.currentTarget.style.cursor = live.current.onHover(p.x, p.y);
      return;
    }
    if (activeRef.current === event.pointerId) live.current.onMove(p.x, p.y);
  };
  const finish = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (activeRef.current === null || activeRef.current !== event.pointerId) return;
    activeRef.current = null;
    event.currentTarget.style.cursor = '';
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Penangkapan penunjuk mungkin sudah hilang.
    }
    live.current.onUp();
  };

  useEffect(() => {
    const onBlur = () => {
      if (activeRef.current === null) return;
      activeRef.current = null;
      live.current.onUp();
    };
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="ayun-canvas"
      role="img"
      aria-label="Bandul ganda di atas latar kertas: dua bandul, satu kekacauan"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={finish}
      onPointerCancel={finish}
      onLostPointerCapture={finish}
    />
  );
}
