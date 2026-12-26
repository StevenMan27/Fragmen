import type { RefObject } from 'react';
import { useCanvas } from '../../engine/canvas';
import { clamp, easeOutCubic, TAU } from '../../engine/math';
import { altToView, LAYER_BOUNDS, skyAt } from './layers';
import type { Scene } from './types';

const STAR_MAX = 280;
const STAR_LOW = 120;
const CLOUD_COUNT = 14;
const STREAK_COUNT = 28;
const METEOR_COUNT = 6;
const CABLE = '#f97316';
const CABIN = '#c2410c';
const WINDOW = '#fde68a';
const TICK_BOUNDS: readonly number[] = LAYER_BOUNDS.slice(1);

export function createScene(initialAlt: number): Scene {
  const stars = [];
  for (let i = 0; i < STAR_MAX; i += 1) {
    stars.push({
      x: Math.random(),
      y: Math.random(),
      r: 0.5 + Math.random() * 1.3,
      a: 0.25 + Math.random() * 0.65,
      phase: Math.random() * TAU,
      speed: 0.5 + Math.random() * 1.5,
    });
  }
  const clouds = [];
  for (let i = 0; i < CLOUD_COUNT; i += 1) {
    const t = altToView(1 + Math.random() * 9);
    clouds.push({ x: Math.random(), t, w: 0.1 + Math.random() * 0.22, a: 0.2 + Math.random() * 0.32 });
  }
  const streaks = [];
  for (let i = 0; i < STREAK_COUNT; i += 1) {
    streaks.push({ x: Math.random(), y: Math.random(), len: 16 + Math.random() * 54, speed: 0.5 + Math.random(), a: 0.1 + Math.random() * 0.22 });
  }
  const meteors = [];
  for (let i = 0; i < METEOR_COUNT; i += 1) {
    meteors.push({ x: Math.random(), t: Math.random(), len: 26 + Math.random() * 40, phase: Math.random() * 3 });
  }
  const [r, g, b] = skyAt(initialAlt);
  return {
    width: 1,
    height: 1,
    dpr: 1,
    altView: altToView(initialAlt),
    color: [r, g, b],
    colorCss: `rgb(${r} ${g} ${b})`,
    stars,
    clouds,
    streaks,
    meteors,
    lowPower: false,
  };
}

// Damping kamera dan warna langit. Semua nilai tinggal di ref, tanpa alokasi per frame.
export function updateScene(scene: Scene, dt: number, altKm: number, dir: number, reduced: boolean): void {
  const target = altToView(altKm);
  scene.altView = reduced ? target : scene.altView + (target - scene.altView) * (1 - Math.exp(-8 * dt));
  const [tr, tg, tb] = skyAt(altKm);
  const k = reduced ? 1 : 1 - Math.exp(-5 * dt);
  const r = Math.round(scene.color[0] + (tr - scene.color[0]) * k);
  const g = Math.round(scene.color[1] + (tg - scene.color[1]) * k);
  const b = Math.round(scene.color[2] + (tb - scene.color[2]) * k);
  if (r !== scene.color[0] || g !== scene.color[1] || b !== scene.color[2]) {
    scene.color[0] = r;
    scene.color[1] = g;
    scene.color[2] = b;
    scene.colorCss = `rgb(${r} ${g} ${b})`;
  }
  if (!reduced && dir !== 0) {
    for (let i = 0; i < STREAK_COUNT; i += 1) {
      const s = scene.streaks[i];
      if (!s) continue;
      s.y = (s.y + s.speed * dt * 0.35) % 1;
    }
  }
}

function worldY(scene: Scene, km: number): number {
  return scene.height * 0.58 + (scene.altView - altToView(km)) * scene.height * 1.7;
}

function drawSky(ctx: CanvasRenderingContext2D, scene: Scene, time: number, altKm: number, reduced: boolean): void {
  const { width, height } = scene;
  ctx.fillStyle = scene.colorCss;
  ctx.fillRect(0, 0, width, height);

  // Matahari: satu lingkaran cahaya tipis di kanan atas, memudar saat langit menggelap.
  const sunA = clamp(1 - altKm / 400, 0.1, 1);
  const sunX = width * 0.8;
  const sunY = height * 0.17;
  ctx.fillStyle = '#fef9c3';
  ctx.globalAlpha = 0.09 * sunA;
  ctx.beginPath();
  ctx.arc(sunX, sunY, Math.min(width, height) * 0.32, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 0.65 * sunA;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 3.2, 0, TAU);
  ctx.fill();

  const starA = clamp((altKm - 100) / 50, 0, 1);
  if (starA > 0.01) {
    ctx.fillStyle = '#f8fafc';
    const count = scene.lowPower ? STAR_LOW : STAR_MAX;
    for (let i = 0; i < count; i += 1) {
      const star = scene.stars[i];
      if (!star) continue;
      const twinkle = reduced ? 1 : 0.62 + 0.38 * Math.sin(time * star.speed + star.phase);
      ctx.globalAlpha = star.a * twinkle * starA;
      ctx.beginPath();
      ctx.arc(star.x * width, star.y * height * 0.82, star.r, 0, TAU);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawEarth(ctx: CanvasRenderingContext2D, scene: Scene, altKm: number): void {
  const { width, height } = scene;
  const ease = easeOutCubic(scene.altView);
  const limbY = Math.min(worldY(scene, 0), height * 0.9);
  const rx = width * (1.25 - 0.42 * ease);
  const ry = height * (1.6 - 1.1 * ease);
  const cy = limbY + ry;

  ctx.fillStyle = '#0b2545';
  ctx.beginPath();
  ctx.ellipse(width / 2, cy, rx, ry, 0, 0, TAU);
  ctx.fill();

  // Daratan samar, lalu garis atmosfer di tepi atas Bumi.
  ctx.fillStyle = '#143a5f';
  ctx.beginPath();
  ctx.ellipse(width * 0.44, cy - ry * 0.16, rx * 0.34, ry * 0.2, -0.2, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(width * 0.66, cy - ry * 0.05, rx * 0.2, ry * 0.13, 0.3, 0, TAU);
  ctx.fill();

  const rim = clamp(1 - altKm / 2500, 0.16, 1);
  ctx.strokeStyle = '#7dd3fc';
  ctx.globalAlpha = 0.85 * rim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(width / 2, cy, rx, ry, 0, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawClouds(ctx: CanvasRenderingContext2D, scene: Scene, time: number, reduced: boolean): void {
  if (scene.altView > 0.17) return;
  ctx.fillStyle = '#f8fafc';
  for (const cloud of scene.clouds) {
    const y = worldY(scene, cloud.t * 22);
    if (y < -60 || y > scene.height + 60) continue;
    const drift = reduced ? 0 : Math.sin(time * 0.12 + cloud.x * 6) * 9;
    const w = cloud.w * scene.width;
    ctx.globalAlpha = cloud.a * clamp(1 - scene.altView / 0.17, 0, 1);
    ctx.beginPath();
    ctx.ellipse(cloud.x * scene.width + drift, y, w * 0.5, w * 0.11, 0, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function cableX(scene: Scene): number {
  return scene.width * (scene.width < 768 ? 0.46 : 0.38);
}

function drawCable(ctx: CanvasRenderingContext2D, scene: Scene): void {
  const x = cableX(scene);
  const cabinY = scene.height * 0.58;
  ctx.strokeStyle = CABLE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x, scene.height);
  ctx.stroke();

  // Penanda batas lapisan pada kabel.
  ctx.fillStyle = '#fed7aa';
  for (let i = 0; i < TICK_BOUNDS.length; i += 1) {
    const y = worldY(scene, TICK_BOUNDS[i] ?? 0);
    if (y < 0 || y > scene.height) continue;
    ctx.fillRect(x - 7, y - 1, 14, 2);
  }

  // Kabin: bodi jingga, jendela hangat, pintu cokelat, dan atap pengait kabel.
  ctx.fillStyle = CABIN;
  ctx.fillRect(x - 11, cabinY - 17, 22, 34);
  ctx.fillStyle = WINDOW;
  ctx.fillRect(x - 6, cabinY - 12, 12, 9);
  ctx.fillStyle = '#7c2d12';
  ctx.fillRect(x - 4, cabinY + 2, 8, 12);
  ctx.fillStyle = CABLE;
  ctx.fillRect(x - 7, cabinY - 24, 14, 7);
}

function drawStreaks(ctx: CanvasRenderingContext2D, scene: Scene, dir: number): void {
  const x = cableX(scene);
  const cabinY = scene.height * 0.58;
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  for (let i = 0; i < STREAK_COUNT; i += 1) {
    const s = scene.streaks[i];
    if (!s) continue;
    const dx = (s.x - 0.5) * scene.width * 0.7;
    const py = cabinY + (s.y - 0.5) * scene.height * 0.9;
    ctx.globalAlpha = s.a * clamp(Math.abs(dx) / (scene.width * 0.35), 0, 1) * clamp((scene.altView - 0.12) * 5, 0, 1);
    ctx.beginPath();
    ctx.moveTo(x + dx, py);
    ctx.lineTo(x + dx, py - s.len * dir);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawMeteors(ctx: CanvasRenderingContext2D, scene: Scene, time: number): void {
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < METEOR_COUNT; i += 1) {
    const m = scene.meteors[i];
    if (!m) continue;
    const p = (m.t + time * 0.12 * (1 + m.phase)) % 1;
    const x = m.x * scene.width + p * scene.width * 0.5;
    const y = scene.height * (0.15 + p * 0.35);
    ctx.globalAlpha = 0.5 * Math.sin(p * Math.PI);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - m.len, y - m.len * 0.55);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawIss(ctx: CanvasRenderingContext2D, scene: Scene): void {
  const y = worldY(scene, 400);
  if (y < -30 || y > scene.height + 30) return;
  const x = scene.width * 0.74;
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(x - 5, y - 4, 10, 8);
  ctx.fillStyle = '#93c5fd';
  ctx.fillRect(x - 24, y - 3, 15, 6);
  ctx.fillRect(x + 9, y - 3, 15, 6);
}

function drawFinish(ctx: CanvasRenderingContext2D, scene: Scene, time: number): void {
  const x = cableX(scene);
  const y = scene.height * 0.58;
  const pulse = 0.5 + 0.5 * Math.sin(time * 2.2);
  ctx.strokeStyle = '#fed7aa';
  ctx.globalAlpha = 0.35 + pulse * 0.35;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 32 + pulse * 4, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

export function renderScene(
  ctx: CanvasRenderingContext2D | null,
  scene: Scene,
  altKm: number,
  dir: number,
  time: number,
  reduced: boolean,
  complete: boolean,
): void {
  if (!ctx) return;
  const { dpr } = scene;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawSky(ctx, scene, time, altKm, reduced);
  drawEarth(ctx, scene, altKm);
  drawIss(ctx, scene);
  drawClouds(ctx, scene, time, reduced);
  if (!reduced && altKm >= 50 && altKm < 85) drawMeteors(ctx, scene, time);
  drawCable(ctx, scene);
  if (!reduced && dir !== 0) drawStreaks(ctx, scene, dir);
  if (complete) drawFinish(ctx, scene, time);
}

export function useLiftCanvas(canvasRef: RefObject<HTMLCanvasElement | null>, sceneRef: RefObject<Scene>): void {
  useCanvas(canvasRef, ({ width, height, dpr }) => {
    Object.assign(sceneRef.current, { width, height, dpr, lowPower: width < 420 });
  });
}
