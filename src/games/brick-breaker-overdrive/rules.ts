// Pecah: tipe, aturan main, tata letak level, dan simpan skor terbaik.
import { clampFinite, clampInt, isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';
import { seededRandom, randomInt, shuffle } from '../../engine/random';
import { formatNumber } from '../../engine/format';
import type { SoundApi } from '../../engine/sound';

export type Phase = 'jalan' | 'jeda' | 'lengkap' | 'tamat' | 'juara';
export type PowerKind = 'lebar' | 'multi' | 'lambat';
export interface Brick { x: number; y: number; w: number; h: number; hp: number; maxHp: number; color: string; alive: boolean; }
export interface Ball { x: number; y: number; vx: number; vy: number; r: number; stuck: boolean; }
export interface Paddle { x: number; w: number; targetW: number; }
export interface PowerUp { x: number; y: number; kind: PowerKind; }
export interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number; active: boolean; }
export interface Events {
  paddleHit: boolean; brickHit: boolean; brickBreak: boolean; brickColor: string; brickX: number; brickY: number;
  lost: boolean; cleared: boolean; over: boolean; power: PowerKind | '';
}
export interface GameState {
  paddle: Paddle; balls: Ball[]; bricks: Brick[]; powerUps: PowerUp[]; particles: Particle[];
  score: number; lives: number; level: number; bricksLeft: number; targetX: number;
  hitStop: number; shake: number; paddleFlash: number; wideTimer: number; slowTimer: number; events: Events;
}
export interface Best { score: number; level: number; }
export interface HudState {
  score: number; lives: number; level: number; bricksLeft: number; wideSec: number; slowSec: number; balls: number; stuck: boolean;
}
export interface StepInput { left: boolean; right: boolean; }
export interface StepOptions { reduced: boolean; lowPower: boolean; slowMode: boolean; }
export interface Scene { width: number; height: number; dpr: number; scale: number; ox: number; oy: number; lowPower: boolean; }

export const WORLD_W = 600;
export const WORLD_H = 800;
export const PADDLE_Y = 750;
export const PADDLE_H = 14;
export const PADDLE_BASE = 96;
export const PADDLE_WIDE = 156;
export const BALL_R = 7;
export const BASE_SPEED = 340;
export const SPEED_STEP = 22;
export const MAX_SPEED = 560;
export const START_LIVES = 3;
export const MAX_BALLS = 3;
export const LEVELS = 5;
export const POWER_CHANCE = 0.16;
export const POWER_FALL = 150;
export const POWER_DURATION = 8;
export const BRICK_COLS = 11;
export const BRICK_W = 48;
export const BRICK_H = 20;
export const BRICK_GAP = 4;
export const BRICK_X = (WORLD_W - (BRICK_COLS * BRICK_W + (BRICK_COLS - 1) * BRICK_GAP)) / 2;
export const BRICK_Y = 110;
export const PADDLE_SPEED = 720;
export const PADDLE_DAMP = 18;
export const PADDLE_TOP = PADDLE_Y - PADDLE_H / 2;
export const PADDLE_BOTTOM = PADDLE_Y + PADDLE_H / 2;
export const SIDE_W = 10;
export const SIDE_Y = 74;
export const HITSTOP = 0.03;

export const COLORS: readonly string[] = ['#ef4444', '#f97316', '#facc15', '#4ade80', '#38bdf8'];
export const BG = '#0b0a09';
export const PADDLE_COLOR = '#f97316';
export const BALL_COLOR = '#f5f1ea';

export const POWER_LABEL: Readonly<Record<PowerKind, string>> = {
  lebar: 'Papan lebar',
  multi: 'Bola tambahan',
  lambat: 'Bola melambat',
};

export const POWER_KINDS: readonly PowerKind[] = ['lebar', 'multi', 'lambat'];

export function speedFor(level: number): number {
  return Math.min(MAX_SPEED, BASE_SPEED + (level - 1) * SPEED_STEP);
}

// Lima pola: bata penuh, berlian, lengkung, pilar, lalu pola bergaris dengan hp berlapis.
export function levelPattern(level: number): number[] {
  const rows = Math.min(5, level + 1);
  const hpBase = level >= 3 ? 2 : 1;
  const out: number[] = [];
  for (let r = 0; r < rows; r += 1) {
    const deep = level >= 4 && (r === 0 || (r === 2 && level === 5));
    for (let c = 0; c < BRICK_COLS; c += 1) {
      let on = true;
      if (level === 2) on = c + r >= 5 && c - r <= 5;
      else if (level === 3) on = r + 1 >= Math.abs(c - 5);
      else if (level === 4) on = c % 4 === 0 || c % 4 === 3;
      else if (level === 5) on = (r + c) % 4 !== 3;
      out.push(on ? (deep ? hpBase + 1 : hpBase) : 0);
    }
  }
  return out;
}

export function makeBricks(level: number): Brick[] {
  const hp = levelPattern(level);
  const bricks: Brick[] = [];
  for (let i = 0; i < hp.length; i += 1) {
    const value = hp[i] ?? 0;
    if (value <= 0) continue;
    const row = Math.floor(i / BRICK_COLS);
    const col = i % BRICK_COLS;
    bricks.push({
      x: BRICK_X + col * (BRICK_W + BRICK_GAP),
      y: BRICK_Y + row * (BRICK_H + BRICK_GAP),
      w: BRICK_W,
      h: BRICK_H,
      hp: value,
      maxHp: value,
      color: COLORS[clampInt(row, 0, COLORS.length - 1, 0)] ?? '#ef4444',
      alive: true,
    });
  }
  return bricks;
}

export function rollPower(seed: number, level: number): PowerKind | null {
  const rng = seededRandom(seed * 31 + level * 7 + 13);
  if (rng() > POWER_CHANCE) return null;
  const order = shuffle(rng, POWER_KINDS);
  return order[randomInt(rng, 0, order.length - 1)] ?? 'lebar';
}
// Peluang 16% berlaku sekali saja, di dalam rollPower.

export function clampLevel(level: number): number {
  return clampInt(clampFinite(level, 1, LEVELS, 1), 1, LEVELS, 1);
}

const SAVE_KEY = 'game.brick-breaker-overdrive.v1';
const SAVE_VERSION = 1;

function isBest(value: unknown): value is Best {
  return isRecord(value) && typeof value.score === 'number' && Number.isFinite(value.score) &&
    typeof value.level === 'number' && Number.isFinite(value.level);
}

// Simpan korup atau kosong: mulai dari nol.
export function loadBest(): Best {
  const data = unpackSave<Best>(readStorageRaw(SAVE_KEY), SAVE_VERSION, isBest);
  if (!data) return { score: 0, level: 0 };
  return { score: clampInt(data.score, 0, 99_999_999, 0), level: clampInt(data.level, 0, LEVELS, 0) };
}

export function saveBest(best: Best): void {
  writeStorageRaw(SAVE_KEY, packSave(best, SAVE_VERSION));
}

export function betterBest(previous: Best, score: number, level: number): Best {
  return { score: Math.max(previous.score, score), level: Math.max(previous.level, clampLevel(level)) };
}

export function isNewBest(previous: Best, score: number): boolean {
  return score > 0 && score > previous.score;
}

export const KEY_MAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Space: 'launch', Enter: 'launch', KeyP: 'pause', Escape: 'pause', KeyR: 'restart',
} as const;

// Teks live region: skor, nyawa, level, sisa bata.
export function announceText(score: number, lives: number, level: number, bricksLeft: number): string {
  return `Skor ${formatNumber(score)}, ${formatNumber(lives)} nyawa, level ${formatNumber(level)}, sisa ${formatNumber(bricksLeft)} bata.`;
}

/* Suara sintetis singkat lewat Web Audio bersama (tanpa aset). */

export const AUDIO = {
  paddle: { freq: 440, duration: 0.04, type: 'triangle', gain: 0.16 },
  brick: { freq: 660, duration: 0.06, type: 'square', gain: 0.1 },
  break: { duration: 0.12, gain: 0.16, filterFreq: 2400 },
  drop: { freq: 880, duration: 0.08, type: 'sine', gain: 0.14 },
  level: [523.25, 659.25, 783.99, 1046.5],
  clear: [392, 523.25, 659.25],
  over: [392, 329.63, 261.63],
  win: [523.25, 659.25, 783.99, 1046.5, 1318.5],
} as const;

export function playEvents(sound: SoundApi, ev: Events): void {
  if (ev.paddleHit) sound.tone({ ...AUDIO.paddle });
  if (ev.brickHit) sound.tone({ ...AUDIO.brick });
  if (ev.brickBreak) sound.noise({ ...AUDIO.break });
  if (ev.power) sound.tone({ ...AUDIO.drop });
  if (ev.lost) sound.sequence([330, 247], { duration: 0.16, gain: 0.12, type: 'sine', gap: 0.11 });
  if (ev.cleared) sound.sequence([...AUDIO.clear], { duration: 0.16, gain: 0.12, type: 'sine', gap: 0.1 });
  if (ev.over) sound.sequence([...AUDIO.over], { duration: 0.26, gain: 0.14, type: 'triangle', gap: 0.14 });
}

export function playPower(sound: SoundApi, kind: PowerKind): void {
  const notes = kind === 'lebar' ? [440, 660] : kind === 'multi' ? [660, 880, 1100] : [330, 440];
  sound.sequence(notes, { duration: 0.1, gain: 0.12, type: 'sine', gap: 0.06 });
}

export function playLaunch(sound: SoundApi): void {
  sound.tone({ freq: 520, duration: 0.06, type: 'sine', gain: 0.14 });
}

export function playLevel(sound: SoundApi): void {
  sound.sequence([...AUDIO.level], { duration: 0.14, gain: 0.12, type: 'sine', gap: 0.08 });
}

export function playWin(sound: SoundApi): void {
  sound.sequence([...AUDIO.win], { duration: 0.2, gain: 0.13, type: 'sine', gap: 0.11 });
}

