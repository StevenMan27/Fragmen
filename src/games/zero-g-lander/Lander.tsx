// Pendarat: panggung kanvas. Dunia logis setinggi 600 satuan, lebar mengikuti rasio layar.
import { useCallback } from 'react';
import type { RefObject } from 'react';
import { useCanvas } from '../../engine/canvas';
import { seededRandom } from '../../engine/random';
import { WORLD_H, padInfos, padWidth, terrainAt } from './physics';
import type { Phase, Scene, State } from './types';

const INK = '#f8fafc';
const MUTE = '#cbd5e1';
const ACCENT = '#fdba74';
const CRASH = '#f87171';
const LEGS: readonly (readonly [number, number])[] = [[-11, 0], [11, 0]];
const BLINK_X: readonly number[] = [0.11, 0.3, 0.62, 0.83];

export function createScene(): Scene {
  return {
    width: 0, height: 0, dpr: 1, scale: 1, worldW: WORLD_H * 1.8,
    tilt: 0, flash: 0, shake: 0, emit: 0, particles: [], stars: [],
  };
}

function fitScene(scene: Scene, width: number, height: number, dpr: number): void {
  scene.width = width;
  scene.height = height;
  scene.dpr = dpr;
  scene.scale = Math.max(0.2, height / WORLD_H);
  scene.worldW = width / scene.scale;
  const rng = seededRandom(7741);
  scene.stars = Array.from({ length: 110 }, () => ({
    x: rng() * scene.worldW, y: rng() * WORLD_H * 0.74, r: 0.5 + rng() * 1.3, phase: rng() * 6.28,
  }));
}

export function useLanderCanvas(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  sceneRef: RefObject<Scene | null>,
): void {
  const onResize = useCallback(({ width, height, dpr }: { width: number; height: number; dpr: number }) => {
    if (sceneRef.current) fitScene(sceneRef.current, width, height, dpr);
  }, [sceneRef]);
  useCanvas(canvasRef, onResize, { maxDpr: 2, touchNone: true });
}

// Api dan partikel dimajukan per bingkai lewat ref, tanpa setState.
export function updateScene(scene: Scene, dt: number, thrust: boolean, side: number, reduced: boolean): void {
  scene.tilt += (side * 0.14 - scene.tilt) * (1 - Math.exp(-dt * 8));
  scene.flash = Math.max(0, scene.flash - dt * 1.4);
  scene.shake = Math.max(0, scene.shake - dt * 2.2);
  if (reduced) {
    scene.particles.length = 0;
    scene.emit = 0;
    return;
  }
  for (let i = scene.particles.length - 1; i >= 0; i -= 1) {
    const p = scene.particles[i];
    if (!p) continue;
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life >= p.max) scene.particles.splice(i, 1);
  }
  if (!thrust) {
    scene.emit = 0;
    return;
  }
  scene.emit += dt * 60;
  while (scene.emit >= 1 && scene.particles.length < 90) {
    scene.emit -= 1;
    const j = Math.random() * 2 - 1;
    scene.particles.push({
      x: j * 3, y: 12, vx: j * 46, vy: 90 + Math.random() * 110, life: 0, max: 0.3 + Math.random() * 0.35,
      size: 1 + Math.random() * 2.2, color: Math.random() > 0.45 ? ACCENT : '#fbbf24',
    });
  }
}

function bumpY(x: number): number {
  return 34 + Math.sin(x * 0.07 + 1) * 7 + Math.sin(x * 0.021) * 9;
}

function drawSky(ctx: CanvasRenderingContext2D, scene: Scene, reduced: boolean, time: number): void {
  const worldW = scene.worldW;
  ctx.setTransform(scene.dpr, 0, 0, scene.dpr, 0, 0);
  ctx.fillStyle = '#0b0a09';
  ctx.fillRect(0, 0, scene.width, scene.height);
  ctx.setTransform(scene.dpr * scene.scale, 0, 0, scene.dpr * scene.scale, 0, 0);
  const base = reduced ? 0.9 : 0.7;
  for (const star of scene.stars) {
    const wave = reduced ? 0 : 0.35 * Math.sin(time * 0.8 + star.phase);
    ctx.fillStyle = `rgb(248 250 252 / ${(base + wave).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgb(248 250 252 / 0.07)';
  ctx.beginPath();
  ctx.arc(worldW * 0.84, 96, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, WORLD_H);
  for (let x = 0; x <= worldW + 6; x += 6) ctx.lineTo(x, bumpY(x));
  ctx.lineTo(worldW, WORLD_H);
  ctx.closePath();
  ctx.fillStyle = '#14120f';
  ctx.fill();
  ctx.strokeStyle = 'rgb(248 250 252 / 0.09)';
  ctx.lineWidth = 1;
  ctx.stroke();
  if (reduced) return;
  ctx.fillStyle = `rgb(248 250 252 / ${Math.sin(time * 1.6) > 0 ? '0.85' : '0.25'})`;
  for (const f of BLINK_X) {
    ctx.beginPath();
    ctx.arc(worldW * f, bumpY(worldW * f) + 7, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSurface(ctx: CanvasRenderingContext2D, worldW: number): void {
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(0, WORLD_H);
    for (let x = 0; x <= worldW + 8; x += 8) ctx.lineTo(x, terrainAt(x, worldW));
    ctx.lineTo(worldW, WORLD_H);
    ctx.closePath();
  };
  path();
  ctx.fillStyle = '#2b2721';
  ctx.fill();
  ctx.strokeStyle = MUTE;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.save();
  path();
  ctx.clip();
  for (let i = 0; i < 9; i += 1) {
    const x = ((i * 173 + 41) % Math.max(1, Math.floor(worldW))) + 20;
    const ground = terrainAt(x, worldW);
    if (ground > WORLD_H - 10) continue;
    const w = 12 + ((i * 37) % 26);
    ctx.beginPath();
    ctx.ellipse(x, ground + 5, w, w * 0.22, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgb(0 0 0 / 0.32)';
    ctx.fill();
    ctx.strokeStyle = 'rgb(248 250 252 / 0.08)';
    ctx.stroke();
  }
  ctx.restore();
  const half = padWidth(worldW) / 2;
  for (const pad of padInfos(worldW)) {
    const left = pad.x - half;
    ctx.fillStyle = ACCENT;
    ctx.fillRect(left, pad.top - 3, half * 2, 3);
    ctx.fillStyle = 'rgb(0 0 0 / 0.3)';
    for (let x = left + 4; x < left + half * 2 - 2; x += 12) ctx.fillRect(x, pad.top - 3, 5, 3);
    const tip = pad.top - 22;
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pad.x - 2, pad.top - 3);
    ctx.lineTo(pad.x - 2, tip);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(pad.x - 1, tip);
    ctx.lineTo(pad.x + 10, tip + 4);
    ctx.lineTo(pad.x - 1, tip + 8);
    ctx.closePath();
    ctx.fillStyle = ACCENT;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(pad.x - 1, tip + 3);
    ctx.lineTo(pad.x + 7, tip + 4);
    ctx.lineTo(pad.x - 1, tip + 5);
    ctx.fillStyle = '#0b0a09';
    ctx.fill();
  }
}

function drawLander(
  ctx: CanvasRenderingContext2D, s: State, scene: Scene, thrusting: boolean, reduced: boolean, time: number,
): void {
  const crashed = s.status === 'crashed';
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(scene.tilt);
  ctx.fillStyle = crashed ? CRASH : '#e2e8f0';
  for (const [lx, ly] of LEGS) {
    ctx.fillRect(lx - 1, ly, 2, 12);
    ctx.fillRect(lx - 4, 11, 8, 1.6);
  }
  ctx.fillStyle = crashed ? '#7f1d1d' : INK;
  ctx.fillRect(-7, -8, 14, 7);
  ctx.fillRect(-3.5, -12, 7, 4);
  ctx.fillStyle = crashed ? '#7f1d1d' : '#0ea5e9';
  ctx.fillRect(-5, -7, 3.5, 3);
  ctx.fillStyle = crashed ? CRASH : '#f59e0b';
  ctx.fillRect(2, -11, 1.2, 2.5);
  if (thrusting && s.fuel > 0) {
    const flick = reduced ? 1 : 0.78 + 0.22 * Math.sin(time * 44);
    ctx.fillStyle = ACCENT;
    ctx.beginPath();
    ctx.moveTo(-3, -2);
    ctx.lineTo(0, 12 * flick);
    ctx.lineTo(3, -2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-1, -2, 2, 5 * flick);
  }
  ctx.restore();
  if (reduced) return;
  for (const p of scene.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(s.x + p.x, s.y + p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export interface RenderInput {
  state: State;
  scene: Scene;
  phase: Phase;
  thrusting: boolean;
  reduced: boolean;
  time: number;
}

export function renderScene(ctx: CanvasRenderingContext2D | null, view: RenderInput): void {
  if (!ctx || view.scene.width <= 0) return;
  const { scene, phase, reduced, time, state } = view;
  drawSky(ctx, scene, reduced, time);
  ctx.save();
  const shake = reduced ? 0 : scene.shake * 4;
  if (shake > 0) ctx.translate((Math.random() * 2 - 1) * shake, (Math.random() * 2 - 1) * shake);
  drawSurface(ctx, scene.worldW);
  drawLander(ctx, state, scene, view.thrusting, reduced, time);
  ctx.restore();
  if (scene.flash > 0) {
    ctx.fillStyle = `rgb(248 113 113 / ${(scene.flash * 0.4).toFixed(2)})`;
    ctx.fillRect(0, 0, scene.worldW, WORLD_H);
  }
  if (phase === 'landed') {
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(state.x, state.y - 12, reduced ? 22 : 18 + (time * 14) % 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
