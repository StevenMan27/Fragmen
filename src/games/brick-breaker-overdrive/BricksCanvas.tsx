// Pecah: gambar panggung di kanvas. Semua koordinat dunia 600 x 800, diskalakan agar pas.
import type { RefObject } from 'react';
import { useCanvas } from '../../engine/canvas';
import { clamp } from '../../engine/math';
import {
  BALL_COLOR, BG, PADDLE_COLOR, PADDLE_H, PADDLE_Y, SIDE_W, SIDE_Y, WORLD_H, WORLD_W,
} from './rules';
import type { GameState, PowerKind, Scene } from './rules';

const POWER_FILL: Readonly<Record<PowerKind, string>> = { lebar: '#0e7490', multi: '#15803d', lambat: '#a16207' };
const DOTS: readonly number[] = [-8, 0, 0, -6, 8, 4];
const AIM_DASH: number[] = [4, 7];

export function createScene(): Scene {
  return { width: 0, height: 0, dpr: 1, scale: 1, ox: 0, oy: 0, lowPower: false };
}

export function fitScene(scene: Scene, width: number, height: number, dpr: number): void {
  scene.width = width;
  scene.height = height;
  scene.dpr = dpr;
  const scale = Math.max(0.2, Math.min(width / WORLD_W, height / WORLD_H));
  scene.scale = scale;
  scene.ox = (width - WORLD_W * scale) / 2;
  scene.oy = (height - WORLD_H * scale) / 2;
  scene.lowPower = width < 480;
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

// Latar gelap dengan grid jingga tipis di luar lapangan; bukan efek glow.
function drawBackdrop(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, width, height);
  const step = 48;
  ctx.strokeStyle = 'rgb(249 115 22 / 0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= width; x += step) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
  }
  for (let y = 0; y <= height; y += step) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
  }
  ctx.stroke();
}

function drawField(ctx: CanvasRenderingContext2D, slowMode: boolean): void {
  ctx.fillStyle = '#100e0c';
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  ctx.strokeStyle = 'rgb(245 241 234 / 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 50; x < WORLD_W; x += 50) {
    ctx.moveTo(x + 0.5, SIDE_Y);
    ctx.lineTo(x + 0.5, WORLD_H);
  }
  for (let y = SIDE_Y + 50; y < WORLD_H; y += 50) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(WORLD_W, y + 0.5);
  }
  ctx.stroke();

  ctx.fillStyle = '#17140f';
  ctx.fillRect(0, SIDE_Y, SIDE_W, WORLD_H - SIDE_Y);
  ctx.fillRect(WORLD_W - SIDE_W, SIDE_Y, SIDE_W, WORLD_H - SIDE_Y);
  ctx.fillStyle = slowMode ? '#38bdf8' : '#3a332c';
  ctx.fillRect(SIDE_W - 2, SIDE_Y, 2, WORLD_H - SIDE_Y);
  ctx.fillRect(WORLD_W - SIDE_W, SIDE_Y, 2, WORLD_H - SIDE_Y);
  ctx.fillRect(0, SIDE_Y - 3, WORLD_W, 3);
  ctx.fillStyle = '#7f1d1d';
  ctx.fillRect(SIDE_W, WORLD_H - 2, WORLD_W - SIDE_W * 2, 2);
}

// Bata berlapis memakai garis dalam putih; bata yang sudah rusak meredup dan bergaris tepi.
function drawBricks(ctx: CanvasRenderingContext2D, state: GameState): void {
  const bricks = state.bricks;
  for (let i = 0; i < bricks.length; i += 1) {
    const b = bricks[i];
    if (!b || !b.alive) continue;
    const damaged = b.hp < b.maxHp;
    roundRectPath(ctx, b.x, b.y, b.w, b.h, 5);
    ctx.globalAlpha = damaged ? 0.5 : 1;
    ctx.fillStyle = b.color;
    ctx.fill();
    ctx.globalAlpha = 1;
    if (damaged) {
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = 'rgb(255 255 255 / 0.3)';
    ctx.fillRect(b.x + 5, b.y + 3, b.w - 10, 2);
    ctx.fillStyle = 'rgb(0 0 0 / 0.28)';
    ctx.fillRect(b.x + 5, b.y + b.h - 5, b.w - 10, 2);
    for (let l = 1; l < b.maxHp; l += 1) {
      roundRectPath(ctx, b.x + 3 * l, b.y + 3 * l, b.w - 6 * l, b.h - 6 * l, 3);
      ctx.strokeStyle = l < b.hp ? 'rgb(255 255 255 / 0.8)' : 'rgb(0 0 0 / 0.35)';
      ctx.lineWidth = l < b.hp ? 1.5 : 1;
      ctx.stroke();
    }
  }
}

function drawPowerIcon(ctx: CanvasRenderingContext2D, x: number, y: number, kind: PowerKind): void {
  ctx.strokeStyle = '#f5f1ea';
  ctx.fillStyle = '#f5f1ea';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  if (kind === 'lebar') {
    ctx.beginPath();
    ctx.moveTo(x - 9, y);
    ctx.lineTo(x + 9, y);
    ctx.moveTo(x - 5, y - 4);
    ctx.lineTo(x - 9, y);
    ctx.lineTo(x - 5, y + 4);
    ctx.moveTo(x + 5, y - 4);
    ctx.lineTo(x + 9, y);
    ctx.lineTo(x + 5, y + 4);
    ctx.stroke();
  } else if (kind === 'multi') {
    for (let d = 0; d < 3; d += 1) {
      ctx.beginPath();
      ctx.arc(x + (DOTS[d * 2] ?? 0), y + (DOTS[d * 2 + 1] ?? 0), 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y - 4.5);
    ctx.lineTo(x, y);
    ctx.lineTo(x + 4, y + 2);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
}

function drawPowerUps(ctx: CanvasRenderingContext2D, state: GameState): void {
  const list = state.powerUps;
  for (let i = 0; i < list.length; i += 1) {
    const p = list[i];
    if (!p) continue;
    roundRectPath(ctx, p.x - 17, p.y - 17, 34, 34, 8);
    ctx.fillStyle = POWER_FILL[p.kind];
    ctx.fill();
    ctx.strokeStyle = 'rgb(245 241 234 / 0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
    drawPowerIcon(ctx, p.x, p.y, p.kind);
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, state: GameState): void {
  const list = state.particles;
  for (let i = 0; i < list.length; i += 1) {
    const p = list[i];
    if (!p || !p.active) continue;
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawPaddle(ctx: CanvasRenderingContext2D, state: GameState): void {
  const paddle = state.paddle;
  const x = paddle.x - paddle.w / 2;
  const y = PADDLE_Y - PADDLE_H / 2;
  roundRectPath(ctx, x, y, paddle.w, PADDLE_H, 7);
  ctx.fillStyle = PADDLE_COLOR;
  ctx.fill();
  ctx.fillStyle = 'rgb(11 10 9 / 0.45)';
  ctx.fillRect(paddle.x - 14, y + 4, 2, PADDLE_H - 8);
  ctx.fillRect(paddle.x + 12, y + 4, 2, PADDLE_H - 8);
  ctx.fillStyle = 'rgb(255 255 255 / 0.32)';
  ctx.fillRect(x + 8, y + 3, paddle.w - 16, 2);
  if (state.paddleFlash > 0.02) {
    ctx.globalAlpha = Math.min(0.7, state.paddleFlash * 0.6);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawBalls(ctx: CanvasRenderingContext2D, state: GameState): void {
  const balls = state.balls;
  for (let i = 0; i < balls.length; i += 1) {
    const ball = balls[i];
    if (!ball) continue;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    ctx.fillStyle = BALL_COLOR;
    ctx.fill();
    if (ball.stuck) {
      const angle = i === 0 ? 0.4 : -0.4;
      ctx.save();
      ctx.strokeStyle = 'rgb(245 241 234 / 0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash(AIM_DASH);
      ctx.beginPath();
      ctx.moveTo(ball.x + Math.sin(angle) * 16, ball.y - Math.cos(angle) * 16);
      ctx.lineTo(ball.x + Math.sin(angle) * 92, ball.y - Math.cos(angle) * 92);
      ctx.stroke();
      ctx.restore();
    }
  }
}

export function renderScene(
  ctx: CanvasRenderingContext2D | null,
  scene: Scene,
  state: GameState,
  reduced: boolean,
  slowMode: boolean,
): void {
  if (!ctx || scene.width < 2 || scene.height < 2) return;
  const { dpr, width, height } = scene;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawBackdrop(ctx, width, height);
  ctx.save();
  let sx = 0;
  let sy = 0;
  if (!reduced && state.shake > 0.01) {
    sx = (Math.random() * 2 - 1) * state.shake * 3;
    sy = (Math.random() * 2 - 1) * state.shake * 3;
  }
  ctx.translate(scene.ox + sx, scene.oy + sy);
  ctx.scale(scene.scale, scene.scale);
  drawField(ctx, slowMode);
  drawBricks(ctx, state);
  drawPowerUps(ctx, state);
  drawParticles(ctx, state);
  drawPaddle(ctx, state);
  drawBalls(ctx, state);
  ctx.restore();
}

export function BricksCanvas({
  canvasRef,
  sceneRef,
}: {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  sceneRef: RefObject<Scene>;
}) {
  useCanvas(canvasRef, ({ width, height, dpr }) => fitScene(sceneRef.current, width, height, dpr), {
    maxDpr: 2,
    touchNone: true,
  });
  return <canvas ref={canvasRef} className="pecah-canvas" aria-hidden="true" />;
}
