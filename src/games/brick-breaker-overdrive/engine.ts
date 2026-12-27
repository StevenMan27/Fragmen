// Pecah: keadaan dunia, fisika papan dan bola, power-up, serta partikel. Tanpa alokasi di loop.
import { clamp, damp } from '../../engine/math';
import {
  BALL_R, COLORS, HITSTOP, MAX_BALLS, PADDLE_BASE, PADDLE_BOTTOM, PADDLE_DAMP, PADDLE_SPEED, PADDLE_TOP,
  PADDLE_WIDE, POWER_DURATION, POWER_FALL, SIDE_W, SIDE_Y, START_LIVES, WORLD_H,
  WORLD_W, clampLevel, makeBricks, rollPower, speedFor,
} from './rules';
import type { Ball, Brick, Events, GameState, HudState, Particle, PowerKind, StepInput, StepOptions } from './rules';

const PARTICLE_MAX = 280;
const MAX_POWERUPS = 4;
const MAX_BOUNCE = 1.05;

// Idle HUD lives here; the hook only reads it.
export const IDLE_HUD: HudState = { score: 0, lives: START_LIVES, level: 1, bricksLeft: 0, wideSec: 0, slowSec: 0, balls: 1, stuck: true };

export function readHud(s: GameState): HudState {
  const ball = s.balls[0];
  return {
    score: s.score, lives: s.lives, level: s.level, bricksLeft: s.bricksLeft, wideSec: Math.ceil(s.wideTimer),
    slowSec: Math.ceil(s.slowTimer), balls: s.balls.length, stuck: ball ? ball.stuck : false,
  };
}

export function sameHud(a: HudState, b: HudState): boolean {
  return a.score === b.score && a.lives === b.lives && a.level === b.level && a.bricksLeft === b.bricksLeft &&
    a.wideSec === b.wideSec && a.slowSec === b.slowSec && a.balls === b.balls && a.stuck === b.stuck;
}

function emptyEvents(): Events {
  return {
    paddleHit: false, brickHit: false, brickBreak: false, brickColor: COLORS[0] ?? '#ef4444',
    brickX: 0, brickY: 0, lost: false, cleared: false, over: false, power: '',
  };
}
function createParticles(): Particle[] {
  const list: Particle[] = [];
  for (let i = 0; i < PARTICLE_MAX; i += 1) {
    list.push({ x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 0.3, color: '#ffffff', size: 2, active: false });
  }
  return list;
}

// Enam partikel per bata pecah, 300 ms; perangkat lemah separuh, gerak dikurangi nol.
function spawnBurst(s: GameState, x: number, y: number, color: string, reduced: boolean, lowPower: boolean): void {
  if (reduced) return;
  const count = lowPower ? 3 : 6;
  let placed = 0;
  for (let i = 0; i < s.particles.length && placed < count; i += 1) {
    const p = s.particles[i];
    if (!p || p.active) continue;
    const angle = (Math.PI * 2 * placed) / count + Math.random() * 0.6;
    const speed = 70 + Math.random() * 150;
    p.x = x; p.y = y; p.vx = Math.cos(angle) * speed; p.vy = Math.sin(angle) * speed - 50;
    p.life = 0.3; p.max = 0.3; p.color = color; p.size = 2 + Math.random() * 2; p.active = true;
    placed += 1;
  }
}
function resetBall(s: GameState): void {
  s.balls.length = 0;
  s.balls.push({ x: s.paddle.x, y: PADDLE_TOP - BALL_R, vx: 0, vy: 0, r: BALL_R, stuck: true });
}
export function createState(): GameState {
  const s: GameState = {
    paddle: { x: WORLD_W / 2, w: PADDLE_BASE, targetW: PADDLE_BASE },
    balls: [], bricks: makeBricks(1), powerUps: [], particles: createParticles(),
    score: 0, lives: START_LIVES, level: 1, bricksLeft: 0, targetX: WORLD_W / 2,
    hitStop: 0, shake: 0, paddleFlash: 0, wideTimer: 0, slowTimer: 0, events: emptyEvents(),
  };
  resetBall(s);
  s.bricksLeft = s.bricks.length;
  return s;
}
export function startLevel(s: GameState, level: number): void {
  s.level = clampLevel(level);
  s.bricks = makeBricks(s.level);
  s.bricksLeft = s.bricks.length;
  s.powerUps.length = 0;
  for (let i = 0; i < s.particles.length; i += 1) {
    const p = s.particles[i];
    if (p) p.active = false;
  }
  const p = s.paddle;
  p.w = PADDLE_BASE; p.targetW = PADDLE_BASE; p.x = WORLD_W / 2;
  s.targetX = WORLD_W / 2;
  s.wideTimer = 0; s.slowTimer = 0; s.hitStop = 0; s.shake = 0; s.paddleFlash = 0;
  resetBall(s);
  s.events.cleared = false; s.events.over = false; s.events.lost = false; s.events.power = '';
}
export function resetGame(s: GameState): void {
  s.score = 0;
  s.lives = START_LIVES;
  startLevel(s, 1);
}
export function aimPaddle(s: GameState, worldX: number): void {
  const margin = s.paddle.w / 2;
  s.targetX = clamp(worldX, margin, WORLD_W - margin);
}
// Luncurkan semua bola yang menempel di papan.
export function launch(s: GameState): boolean {
  let launched = false;
  let index = 0;
  for (let i = 0; i < s.balls.length; i += 1) {
    const ball = s.balls[i];
    if (!ball || !ball.stuck) continue;
    index += 1;
    const speed = speedFor(s.level);
    const angle = (index % 2 === 1 ? 1 : -1) * 0.4;
    ball.stuck = false;
    ball.vx = Math.sin(angle) * speed;
    ball.vy = -Math.cos(angle) * speed;
    launched = true;
  }
  return launched;
}
function applyPower(s: GameState, kind: PowerKind, ev: Events): void {
  ev.power = kind;
  s.score += 25;
  if (kind === 'lebar') { s.wideTimer = POWER_DURATION; s.paddle.targetW = PADDLE_WIDE; return; }
  if (kind === 'lambat') { s.slowTimer = POWER_DURATION; return; }
  const source = s.balls[0];
  if (!source) return;
  while (s.balls.length < MAX_BALLS) {
    const turn = (s.balls.length % 2 === 1 ? 1 : -1) * (0.45 + s.balls.length * 0.14);
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    s.balls.push({
      x: source.x, y: source.y, vx: source.vx * cos - source.vy * sin, vy: source.vx * sin + source.vy * cos,
      r: BALL_R, stuck: source.stuck,
    });
  }
}
function rollDrop(s: GameState): PowerKind | null {
  if (s.powerUps.length >= MAX_POWERUPS) return null;
  return rollPower(Math.floor(Math.random() * 1_000_000), s.level);
}
function updatePowerUps(s: GameState, dt: number): void {
  const paddle = s.paddle;
  for (let i = s.powerUps.length - 1; i >= 0; i -= 1) {
    const power = s.powerUps[i];
    if (!power) continue;
    power.y += POWER_FALL * dt;
    const half = paddle.w / 2 + 14;
    const caught = power.y >= PADDLE_TOP - 6 && power.y <= PADDLE_BOTTOM + 10 && Math.abs(power.x - paddle.x) <= half;
    if (caught) {
      applyPower(s, power.kind, s.events);
      s.powerUps.splice(i, 1);
    } else if (power.y > WORLD_H + 20) {
      s.powerUps.splice(i, 1);
    }
  }
}
function updateParticles(s: GameState, dt: number): void {
  for (let i = 0; i < s.particles.length; i += 1) {
    const p = s.particles[i];
    if (!p || !p.active) continue;
    p.life -= dt;
    if (p.life <= 0) { p.active = false; continue; }
    p.vy += 520 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
  }
}
function hitBrick(s: GameState, brick: Brick, opts: StepOptions): void {
  const ev = s.events;
  brick.hp -= 1;
  ev.brickHit = true; ev.brickColor = brick.color;
  ev.brickX = brick.x + brick.w / 2; ev.brickY = brick.y + brick.h / 2;
  if (brick.hp > 0) { s.score += 5; return; }
  brick.alive = false;
  s.bricksLeft = Math.max(0, s.bricksLeft - 1);
  s.score += 10 * brick.maxHp;
  ev.brickBreak = true;
  s.hitStop = HITSTOP;
  if (!opts.reduced) s.shake = Math.min(1, s.shake + (opts.lowPower ? 0.25 : 0.5));
  spawnBurst(s, ev.brickX, ev.brickY, brick.color, opts.reduced, opts.lowPower);
  const drop = rollDrop(s);
  if (drop) s.powerUps.push({ x: ev.brickX, y: ev.brickY, kind: drop });
  if (s.bricksLeft <= 0) { s.score += 100 * s.level; ev.cleared = true; }
}
function bounceBall(ball: Ball, brick: Brick): void {
  const cx = brick.x + brick.w / 2;
  const cy = brick.y + brick.h / 2;
  const overlapX = brick.w / 2 + ball.r - Math.abs(ball.x - cx);
  const overlapY = brick.h / 2 + ball.r - Math.abs(ball.y - cy);
  if (overlapX < overlapY) {
    const side = ball.x < cx ? -1 : 1;
    ball.vx = side * Math.abs(ball.vx);
    ball.x += side * overlapX;
  } else {
    const side = ball.y < cy ? -1 : 1;
    ball.vy = side * Math.abs(ball.vy);
    ball.y += side * overlapY;
  }
}
// Jaga arah bola pada kecepatan level dan cegah lintasan yang terlalu mendatar.
function steer(ball: Ball, speed: number): void {
  const current = Math.hypot(ball.vx, ball.vy);
  if (current < 1) { ball.vx = 0; ball.vy = -speed; return; }
  let vx = (ball.vx / current) * speed;
  let vy = (ball.vy / current) * speed;
  if (Math.abs(vy) < speed * 0.16) {
    vy = (vy >= 0 ? 1 : -1) * speed * 0.24;
    vx = (vx >= 0 ? 1 : -1) * Math.sqrt(Math.max(0, speed * speed - vy * vy));
  }
  ball.vx = vx; ball.vy = vy;
}
function moveBall(s: GameState, ball: Ball, dt: number, speed: number, opts: StepOptions): void {
  const paddle = s.paddle;
  const ev = s.events;
  if (ball.stuck) { ball.x = paddle.x; ball.y = PADDLE_TOP - ball.r; return; }
  steer(ball, speed);
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const minX = SIDE_W + ball.r;
  const maxX = WORLD_W - SIDE_W - ball.r;
  if (ball.x < minX) { ball.x = minX; ball.vx = Math.abs(ball.vx); }
  else if (ball.x > maxX) { ball.x = maxX; ball.vx = -Math.abs(ball.vx); }
  if (ball.y < SIDE_Y + ball.r) { ball.y = SIDE_Y + ball.r; ball.vy = Math.abs(ball.vy); }
  if (ball.vy > 0 && ball.y + ball.r >= PADDLE_TOP && ball.y - ball.r <= PADDLE_BOTTOM) {
    const offset = (ball.x - paddle.x) / (paddle.w / 2 + ball.r);
    if (Math.abs(offset) <= 1) {
      const angle = clamp(offset, -1, 1) * MAX_BOUNCE;
      ball.vx = Math.sin(angle) * speed;
      ball.vy = -Math.abs(Math.cos(angle) * speed);
      ball.y = PADDLE_TOP - ball.r;
      s.paddleFlash = 1;
      ev.paddleHit = true;
    }
  }
  for (let b = 0; b < s.bricks.length; b += 1) {
    const brick = s.bricks[b];
    if (!brick || !brick.alive) continue;
    const nx = clamp(ball.x, brick.x, brick.x + brick.w);
    const ny = clamp(ball.y, brick.y, brick.y + brick.h);
    const dx = ball.x - nx;
    const dy = ball.y - ny;
    if (dx * dx + dy * dy > ball.r * ball.r) continue;
    bounceBall(ball, brick);
    hitBrick(s, brick, opts);
    break;
  }
}
export function step(s: GameState, dt: number, input: StepInput, opts: StepOptions): void {
  const ev = s.events;
  ev.paddleHit = false; ev.brickHit = false; ev.brickBreak = false;
  ev.lost = false; ev.cleared = false; ev.over = false; ev.power = '';
  s.paddleFlash = Math.max(0, s.paddleFlash - dt * 5);
  s.shake = Math.max(0, s.shake - dt * 4);
  if (s.hitStop > 0) { s.hitStop = Math.max(0, s.hitStop - dt); return; }
  const paddle = s.paddle;
  if (s.wideTimer > 0) {
    s.wideTimer = Math.max(0, s.wideTimer - dt);
    if (s.wideTimer === 0) paddle.targetW = PADDLE_BASE;
  }
  if (s.slowTimer > 0) s.slowTimer = Math.max(0, s.slowTimer - dt);
  paddle.w = damp(paddle.w, paddle.targetW, 12, dt);
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (dir !== 0) s.targetX += dir * PADDLE_SPEED * dt;
  s.targetX = clamp(s.targetX, paddle.w / 2, WORLD_W - paddle.w / 2);
  paddle.x = damp(paddle.x, s.targetX, PADDLE_DAMP, dt);
  paddle.x = clamp(paddle.x, paddle.w / 2, WORLD_W - paddle.w / 2);
  const speed = speedFor(s.level) * (s.slowTimer > 0 || opts.slowMode ? 0.7 : 1);
  for (let i = s.balls.length - 1; i >= 0; i -= 1) {
    const ball = s.balls[i];
    if (!ball) continue;
    moveBall(s, ball, dt, speed, opts);
    if (ball.y - ball.r > WORLD_H) { s.balls.splice(i, 1); ev.lost = true; }
  }
  if (s.balls.length === 0) {
    s.lives = Math.max(0, s.lives - 1);
    s.wideTimer = 0; s.slowTimer = 0; paddle.targetW = PADDLE_BASE;
    s.targetX = WORLD_W / 2;
    resetBall(s);
    if (s.lives <= 0) ev.over = true;
  }
  updatePowerUps(s, dt);
  updateParticles(s, dt);
}
