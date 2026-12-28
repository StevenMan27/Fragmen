// Panggung kanvas Drift: latar gelap, sirkuit SVG-like dari Path2D, mobil oranye, dan jejak ban maksimal 280 titik.
import { useCallback } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
import { useCanvas } from '../../engine/canvas';
import { getGeom } from './geom';
import { getTrack, WORLD_H, WORLD_W } from './track';
import type { TrackDef } from './track';
import type { Car, GameState, TrackId } from './types';

export const VIEW_MIN = 380;
export const TRAIL_MAX = 280;
export const TRAIL_LIFE_MS = 2600;
const DPR_MAX = 2;

const OUTSIDE = '#0b0f0d';
const GROUND = '#111914';
const KERB = '#b3a792';
const ASPHALT = '#2b2825';
const CENTER = 'rgb(250 247 242 / 0.22)';
const GRID = 'rgb(250 247 242 / 0.035)';
const MARK = '#fb923c';
const CAR_BODY = '#fb923c';
const CAR_EDGE = '#7c2d12';
const INK = '#1c1917';
const CREAM = '#faf7f2';
const WHEELS: readonly (readonly [number, number])[] = [[-11, -7], [-11, 7], [10, -7], [10, 7]];

export interface TrailPoint {
  x: number;
  y: number;
  born: number;
}

export interface Scene {
  width: number;
  height: number;
  dpr: number;
  scale: number;
  camX: number;
  camY: number;
  camReady: boolean;
  trail: TrailPoint[];
  emitX: number;
  emitY: number;
}

export function createScene(): Scene {
  return { width: 0, height: 0, dpr: 1, scale: 1, camX: WORLD_W / 2, camY: WORLD_H / 2, camReady: false, trail: [], emitX: 0, emitY: 0 };
}

export function resetScene(scene: Scene): void {
  scene.trail = [];
  scene.camReady = false;
  scene.emitX = 0;
  scene.emitY = 0;
}

const paths = new Map<TrackId, Path2D>();

function trackPath(track: TrackDef): Path2D {
  const existing = paths.get(track.id);
  if (existing) return existing;
  const made = new Path2D(track.path);
  paths.set(track.id, made);
  return made;
}

function clampCamera(value: number, view: number, world: number): number {
  if (view >= world) return world / 2;
  return Math.min(world - view / 2, Math.max(view / 2, value));
}

function updateCamera(scene: Scene, car: Car, dt: number, snap: boolean): void {
  const scale = Math.max(0.2, scene.scale);
  const viewW = scene.width / scale;
  const viewH = scene.height / scale;
  const tx = clampCamera(car.x, viewW, WORLD_W);
  const ty = clampCamera(car.y, viewH, WORLD_H);
  if (snap || !scene.camReady || !(dt > 0)) {
    scene.camX = tx;
    scene.camY = ty;
    scene.camReady = true;
    return;
  }
  const k = 1 - Math.exp(-dt * 6);
  scene.camX += (tx - scene.camX) * k;
  scene.camY += (ty - scene.camY) * k;
}

// Mencatat jejak ban di belakang roda saat mobil cepat dan berbelok atau mengerem.
export function emitTrail(scene: Scene, car: Car, steer: number, brake: boolean, now: number): void {
  const speed = Math.abs(car.speed);
  if (speed < 95) return;
  if (Math.abs(steer) < 0.2 && !brake && speed < 250) return;
  if (scene.trail.length > 0 && Math.hypot(car.x - scene.emitX, car.y - scene.emitY) < 3.5) return;
  scene.emitX = car.x;
  scene.emitY = car.y;
  const rad = (car.angle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  for (const side of [-6.5, 6.5]) {
    const lx = -12;
    scene.trail.push({ x: car.x + lx * cos - side * sin, y: car.y + lx * sin + side * cos, born: now });
  }
  if (scene.trail.length > TRAIL_MAX) scene.trail.splice(0, scene.trail.length - TRAIL_MAX);
}

function drawGrid(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.strokeStyle = GRID;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 100; x < WORLD_W; x += 100) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, WORLD_H);
  }
  for (let y = 100; y < WORLD_H; y += 100) {
    ctx.moveTo(0, y);
    ctx.lineTo(WORLD_W, y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawStartLine(ctx: CanvasRenderingContext2D, track: TrackDef): void {
  const geom = getGeom(track.id);
  const center = geom.points[geom.cpSample[0] ?? 0];
  const tangent = geom.cpTangents[0];
  if (!center || !tangent) return;
  const hw = track.halfWidth;
  const rows = 10;
  const cell = (hw * 2) / rows;
  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.rotate(Math.atan2(tangent.y, tangent.x));
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < 2; col += 1) {
      ctx.fillStyle = (row + col) % 2 === 0 ? CREAM : INK;
      ctx.fillRect(-5 + col * 5, -hw + row * cell, 5, cell);
    }
  }
  ctx.restore();
}

function drawTrack(ctx: CanvasRenderingContext2D, track: TrackDef): void {
  const path = trackPath(track);
  const hw = track.halfWidth;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.setLineDash([]);
  ctx.strokeStyle = KERB;
  ctx.lineWidth = hw * 2 + 9;
  ctx.stroke(path);
  ctx.strokeStyle = ASPHALT;
  ctx.lineWidth = hw * 2;
  ctx.stroke(path);
  ctx.strokeStyle = CENTER;
  ctx.lineWidth = 2;
  ctx.setLineDash([14, 18]);
  ctx.stroke(path);
  ctx.restore();
  drawStartLine(ctx, track);
}

function drawNextMarker(ctx: CanvasRenderingContext2D, state: GameState, track: TrackDef): void {
  if (state.phase !== 'playing') return;
  const geom = getGeom(track.id);
  const cp = state.nextCp;
  const center = geom.points[geom.cpSample[cp] ?? 0];
  const tangent = geom.cpTangents[cp];
  if (!center || !tangent) return;
  const nx = -tangent.y;
  const ny = tangent.x;
  const len = track.halfWidth - 3;
  ctx.save();
  ctx.strokeStyle = MARK;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(center.x - nx * len, center.y - ny * len);
  ctx.lineTo(center.x + nx * len, center.y + ny * len);
  ctx.stroke();
  ctx.restore();
}

function drawTrail(ctx: CanvasRenderingContext2D, scene: Scene, now: number): void {
  for (const point of scene.trail) {
    const age = now - point.born;
    if (age < 0 || age > TRAIL_LIFE_MS) continue;
    const alpha = (1 - age / TRAIL_LIFE_MS) * 0.5;
    ctx.fillStyle = `rgb(7 6 5 / ${alpha.toFixed(2)})`;
    ctx.fillRect(point.x - 2, point.y - 2, 4, 4);
  }
}

function drawCar(ctx: CanvasRenderingContext2D, car: Car): void {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate((car.angle * Math.PI) / 180);
  ctx.fillStyle = 'rgb(0 0 0 / 0.35)';
  ctx.beginPath();
  ctx.ellipse(1, 2, 19, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0d0c0b';
  for (const wheel of WHEELS) ctx.fillRect(wheel[0] - 4, wheel[1] - 2.2, 8, 4.4);
  ctx.fillStyle = CAR_BODY;
  ctx.strokeStyle = CAR_EDGE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-17, -9, 34, 18, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgb(250 247 242 / 0.85)';
  ctx.fillRect(-13, -1.5, 9, 3);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(2, -6.5, 8, 13, 2.5);
  ctx.fill();
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(15, -7, 2, 4);
  ctx.fillRect(15, 3, 2, 4);
  ctx.restore();
}

// Menggambar satu bingkai. snap memaksa kamera langsung ke mobil (dipakai saat diam atau mode tenang).
export function drawFrame(
  canvas: HTMLCanvasElement,
  scene: Scene,
  state: GameState,
  calm: boolean,
  now: number,
  dt = 0,
  snap = false,
): void {
  if (scene.width <= 0 || scene.height <= 0) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const track = getTrack(state.trackId);
  updateCamera(scene, state.car, dt, snap || calm);
  const { width, height, dpr, scale } = scene;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = OUTSIDE;
  ctx.fillRect(0, 0, width, height);
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * (width / 2 - scene.camX * scale), dpr * (height / 2 - scene.camY * scale));
  ctx.fillStyle = GROUND;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  drawGrid(ctx);
  drawTrack(ctx, track);
  drawNextMarker(ctx, state, track);
  if (!calm) drawTrail(ctx, scene, now);
  drawCar(ctx, state.car);
}

interface CanvasHandlers {
  onPointerDown: (event: ReactPointerEvent<HTMLCanvasElement>) => void;
  onPointerMove: (event: ReactPointerEvent<HTMLCanvasElement>) => void;
  onPointerUp: (event: ReactPointerEvent<HTMLCanvasElement>) => void;
  onPointerCancel: (event: ReactPointerEvent<HTMLCanvasElement>) => void;
  onLostPointerCapture: (event: ReactPointerEvent<HTMLCanvasElement>) => void;
}

interface TrackCanvasProps extends CanvasHandlers {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  sceneRef: RefObject<Scene>;
  viewKey: string;
}

// Kanvas utama: ukuran mengikuti wadah, DPR dijepit 2, penunjuk ditangani di hook.
export function TrackCanvas({ canvasRef, sceneRef, viewKey, ...handlers }: TrackCanvasProps) {
  const onResize = useCallback(
    ({ width, height, dpr }: { width: number; height: number; dpr: number }) => {
      const scene = sceneRef.current;
      scene.width = width;
      scene.height = height;
      scene.dpr = Math.min(DPR_MAX, dpr);
      scene.scale = Math.max(0.45, Math.min(width, height) / VIEW_MIN);
    },
    [sceneRef],
  );
  useCanvas(canvasRef, onResize, { maxDpr: DPR_MAX, touchNone: true });

  return (
    <canvas
      ref={canvasRef}
      className="drift-canvas"
      role="img"
      aria-label="Sirkuit balap dilihat dari atas"
      data-track={viewKey}
      onPointerDown={handlers.onPointerDown}
      onPointerMove={handlers.onPointerMove}
      onPointerUp={handlers.onPointerUp}
      onPointerCancel={handlers.onPointerCancel}
      onLostPointerCapture={handlers.onLostPointerCapture}
      onContextMenu={(event) => event.preventDefault()}
    />
  );
}
