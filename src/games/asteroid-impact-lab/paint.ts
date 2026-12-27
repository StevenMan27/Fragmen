// Cat untuk kanvas Hantaman: latar prosedural, garis asteroid, kawah, cincin, dan percikan.
import { clamp01, TAU } from '../../engine/math';
import { hashString, seededRandom } from '../../engine/random';
import type { Rng } from '../../engine/random';
import type { City } from './cities';

const NIGHT = '#020617';
const WARM = '#fdba74';
const RING_COLORS: readonly string[] = ['#fef3c7', '#fdba74', '#fb923c', '#f87171'];
const RING_FRAC: readonly number[] = [0.45, 0.66, 0.85, 1];
const RING_DASH: readonly (readonly number[])[] = [[], [14, 10], [4, 8], [22, 8, 4, 8]];
const TICKS: readonly (readonly [number, number])[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export const FALL_TIME = 0.62;
export const RING_TIME = 3 * 0.17 + 1.2;

export interface Spark { angle: number; speed: number; life: number; size: number; color: string; }

export function rgba(hex: string, alpha: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${clamp01(alpha).toFixed(3)})`;
}

export function buildSparks(seed: number): Spark[] {
  const rng = seededRandom(seed);
  const out: Spark[] = [];
  for (let i = 0; i < 28; i += 1) {
    const roll = rng();
    out.push({
      angle: rng() * TAU, speed: 0.9 + rng() * 2.4, life: 0.45 + rng() * 0.55, size: 0.7 + rng() * 1.3,
      color: roll < 0.45 ? '#fde68a' : roll < 0.8 ? WARM : '#f87171',
    });
  }
  return out;
}

function drawRow(ctx: CanvasRenderingContext2D, w: number, h: number, baseY: number, rng: Rng, count: number, lo: number, hi: number, color: string): void {
  const slot = w / count;
  ctx.fillStyle = color;
  for (let i = 0; i < count; i += 1) {
    const bw = slot * (0.52 + rng() * 0.38);
    const bh = (lo + rng() * (hi - lo)) * h;
    const x = i * slot + (slot - bw) / 2;
    ctx.fillRect(x, baseY - bh, bw, bh);
    if (rng() < 0.22) ctx.fillRect(x + bw * 0.45, baseY - bh - h * 0.028, 2, h * 0.03);
  }
}

// Siluet ikon kota, digambar dari sisi belakang deretan gedung.
function drawLandmark(ctx: CanvasRenderingContext2D, w: number, h: number, baseY: number, city: City, color: string): void {
  const s = h;
  const x = w * 0.34;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.5, s * 0.007);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (city.landmark === 'spire') {
    ctx.moveTo(x - 0.02 * s, baseY); ctx.lineTo(x - 0.008 * s, baseY - 0.3 * s);
    ctx.lineTo(x - 0.002 * s, baseY - 0.46 * s); ctx.lineTo(x + 0.002 * s, baseY - 0.46 * s);
    ctx.lineTo(x + 0.008 * s, baseY - 0.3 * s); ctx.lineTo(x + 0.02 * s, baseY);
    ctx.closePath(); ctx.fill();
  } else if (city.landmark === 'twin') {
    const bw = 0.038 * s;
    const th = 0.34 * s;
    ctx.fillRect(x - 0.054 * s, baseY - th, bw, th);
    ctx.fillRect(x + 0.016 * s, baseY - th * 0.9, bw, th * 0.9);
    ctx.fillRect(x - 0.038 * s, baseY - th - 0.09 * s, 2.5, 0.09 * s);
    ctx.fillRect(x + 0.032 * s, baseY - th * 0.9 - 0.07 * s, 2.5, 0.07 * s);
  } else if (city.landmark === 'dome') {
    const dw = 0.11 * s;
    const dh = 0.1 * s;
    ctx.fillRect(x - dw / 2, baseY - dh, dw, dh);
    ctx.arc(x, baseY - dh, dw * 0.44, Math.PI, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(x - 2, baseY - dh - dw * 0.44 - 0.05 * s, 4, 0.05 * s);
    ctx.fillRect(x - 0.09 * s, baseY - 0.24 * s, 0.013 * s, 0.24 * s);
    ctx.fillRect(x + 0.077 * s, baseY - 0.24 * s, 0.013 * s, 0.24 * s);
  } else if (city.landmark === 'sails') {
    for (let k = 0; k < 3; k += 1) {
      const r = (0.1 - k * 0.022) * s;
      const cx = x - 0.09 * s + k * 0.075 * s;
      ctx.moveTo(cx - r, baseY);
      ctx.quadraticCurveTo(cx - r * 0.25, baseY - r * 1.45, cx + r, baseY - r * 0.25);
      ctx.lineTo(cx + r, baseY); ctx.closePath();
    }
    ctx.fill();
  } else if (city.landmark === 'peak') {
    ctx.moveTo(x - 0.3 * s, baseY);
    ctx.quadraticCurveTo(x - 0.2 * s, baseY - 0.22 * s, x - 0.08 * s, baseY - 0.27 * s);
    ctx.lineTo(x + 0.07 * s, baseY - 0.27 * s);
    ctx.quadraticCurveTo(x + 0.2 * s, baseY - 0.23 * s, x + 0.3 * s, baseY);
    ctx.closePath(); ctx.fill();
  } else if (city.landmark === 'eye') {
    const cy = baseY - 0.24 * s;
    const r = 0.15 * s;
    ctx.arc(x, cy, r, 0, TAU); ctx.stroke();
    ctx.lineWidth = Math.max(1, s * 0.004);
    for (let k = 0; k < 8; k += 1) {
      const a = (k / 8) * Math.PI;
      ctx.moveTo(x - Math.cos(a) * r, cy - Math.sin(a) * r);
      ctx.lineTo(x + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    ctx.stroke();
    ctx.lineWidth = Math.max(2, s * 0.008);
    ctx.beginPath(); ctx.moveTo(x - 0.09 * s, baseY); ctx.lineTo(x, cy); ctx.lineTo(x + 0.09 * s, baseY); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, cy, Math.max(2.5, s * 0.012), 0, TAU); ctx.fill();
  } else {
    ctx.fillRect(x - 0.085 * s, baseY - 0.25 * s, 0.032 * s, 0.25 * s);
    ctx.fillRect(x + 0.053 * s, baseY - 0.25 * s, 0.032 * s, 0.25 * s);
    ctx.fillRect(x - 0.085 * s, baseY - 0.25 * s, 0.17 * s, 0.07 * s);
    ctx.arc(x, baseY - 0.25 * s, 0.042 * s, 0, TAU); ctx.fill();
    ctx.fillRect(x - 0.012 * s, baseY - 0.25 * s, 0.024 * s, 0.034 * s);
  }
}

// Latar cadangan saat foto kota belum ada atau gagal dimuat: langit, matahari, bintang, dan siluet kota.
const STAR_COUNT = 46;
export function drawBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, city: City): void {
  const groundY = Math.round(h * 0.82);
  ctx.fillStyle = city.sky;
  ctx.fillRect(0, 0, w, h);
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, rgba(NIGHT, 0.5)); sky.addColorStop(0.55, rgba(NIGHT, 0.05));
  sky.addColorStop(0.82, rgba(city.haze, 0.34)); sky.addColorStop(1, rgba(city.haze, 0.58));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, groundY);
  const sunX = w * 0.72;
  const sunY = h * 0.62;
  const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, h * 0.44);
  glow.addColorStop(0, rgba(city.haze, 0.72)); glow.addColorStop(0.35, rgba(city.haze, 0.26)); glow.addColorStop(1, rgba(city.haze, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, groundY);
  ctx.fillStyle = rgba('#fff7ed', 0.85);
  ctx.beginPath(); ctx.arc(sunX, sunY, h * 0.046, 0, TAU); ctx.fill();
  const stars = seededRandom(hashString(`${city.id}:stars`));
  ctx.fillStyle = '#f8fafc';
  for (let i = 0; i < STAR_COUNT; i += 1) {
    const sx = stars() * w;
    const sy = stars() * h * 0.5;
    const alpha = 0.25 + stars() * 0.55;
    const size = stars() < 0.15 ? 2 : 1.4;
    ctx.globalAlpha = clamp01(alpha * (1 - sy / (h * 0.56)));
    ctx.fillRect(sx, sy, size, size);
  }
  ctx.globalAlpha = 1;
  const rng = seededRandom(hashString(city.id));
  drawRow(ctx, w, h, groundY, rng, 22, 0.03, 0.1, rgba(city.ink, 0.62));
  drawLandmark(ctx, w, h, groundY, city, rgba(city.ink, 0.96));
  drawRow(ctx, w, h, groundY, rng, 13, 0.06, 0.17, city.ink);
  ctx.fillStyle = rgba(NIGHT, 0.92);
  ctx.fillRect(0, groundY, w, h - groundY);
  ctx.fillStyle = rgba(city.haze, 0.5);
  ctx.fillRect(0, groundY - 1, w, 1.5);
}

// Selubung gelap di tepi atas dan bawah agar teks dan kredit tetap terbaca di atas foto apa pun.
export function drawScrim(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const topH = Math.min(104, h * 0.3);
  const top = ctx.createLinearGradient(0, 0, 0, topH);
  top.addColorStop(0, rgba(NIGHT, 0.62)); top.addColorStop(1, rgba(NIGHT, 0));
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, w, topH);
  const botH = Math.min(132, h * 0.36);
  const bot = ctx.createLinearGradient(0, h - botH, 0, h);
  bot.addColorStop(0, rgba(NIGHT, 0)); bot.addColorStop(1, rgba(NIGHT, 0.78));
  ctx.fillStyle = bot;
  ctx.fillRect(0, h - botH, w, botH);
}

export function drawReticle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.save();
  ctx.strokeStyle = rgba('#f8fafc', 0.85); ctx.lineWidth = 1.5; ctx.setLineDash([4, 5]);
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  for (const [dx, dy] of TICKS) {
    ctx.moveTo(x + dx * (r - 5), y + dy * (r - 5));
    ctx.lineTo(x + dx * (r + 6), y + dy * (r + 6));
  }
  ctx.stroke();
  ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, TAU); ctx.fill();
  ctx.restore();
}

export function drawStreak(ctx: CanvasRenderingContext2D, tx: number, ty: number, hx: number, hy: number, rockR: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  const passes: readonly (readonly [number, number, string])[] = [
    [rockR * 3.6, 0.1, WARM], [rockR * 1.7, 0.26, WARM], [Math.max(1.6, rockR * 0.5), 0.92, '#fff7ed'],
  ];
  for (const [width, alpha, color] of passes) {
    ctx.strokeStyle = rgba(color, alpha);
    ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke();
  }
  const halo = ctx.createRadialGradient(hx, hy, 0, hx, hy, rockR * 4.4);
  halo.addColorStop(0, rgba('#fde68a', 0.8)); halo.addColorStop(0.4, rgba(WARM, 0.3)); halo.addColorStop(1, rgba(WARM, 0));
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(hx, hy, rockR * 4.4, 0, TAU); ctx.fill();
  ctx.fillStyle = '#44403c'; ctx.beginPath(); ctx.arc(hx, hy, rockR, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba('#fed7aa', 0.9); ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(hx, hy, rockR, 0, TAU); ctx.stroke();
  ctx.restore();
}

export function drawFlash(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, f: number): void {
  const a = clamp01(1 - f);
  if (a <= 0) return;
  const rr = r * (1.15 + f);
  const g = ctx.createRadialGradient(x, y, 0, x, y, rr);
  g.addColorStop(0, rgba('#ffffff', 0.95 * a)); g.addColorStop(0.3, rgba('#fde68a', 0.8 * a));
  g.addColorStop(0.65, rgba(WARM, 0.34 * a)); g.addColorStop(1, rgba(WARM, 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.fill();
}

export function drawCrater(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, seed: number, alpha: number): void {
  if (r <= 0.5 || alpha <= 0) return;
  const rng = seededRandom(seed);
  ctx.save();
  ctx.globalAlpha = alpha;
  const scorch = ctx.createRadialGradient(x, y, r * 0.9, x, y, r * 1.75);
  scorch.addColorStop(0, rgba('#1c1917', 0.55)); scorch.addColorStop(1, rgba('#1c1917', 0));
  ctx.fillStyle = scorch;
  ctx.beginPath(); ctx.arc(x, y, r * 1.75, 0, TAU); ctx.fill();

  ctx.beginPath();
  for (let i = 0; i < 22; i += 1) {
    const a = (i / 22) * TAU;
    const rr = r * (0.9 + rng() * 0.18);
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr * 0.92;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const body = ctx.createRadialGradient(x - r * 0.2, y - r * 0.25, r * 0.1, x, y, r * 1.1);
  body.addColorStop(0, '#292524'); body.addColorStop(0.55, '#44403c'); body.addColorStop(0.85, '#57534e'); body.addColorStop(1, '#78716c');
  ctx.fillStyle = body;
  ctx.fill();
  ctx.lineWidth = Math.max(1.2, r * 0.07);
  ctx.strokeStyle = rgba('#d6d3d1', 0.75); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.78, Math.PI * 1.05, Math.PI * 1.75);
  ctx.strokeStyle = rgba('#e7e5e4', 0.35);
  ctx.lineWidth = Math.max(1, r * 0.05); ctx.stroke();
  ctx.restore();
}

// Empat cincin dengan pola garis putus-putus berbeda supaya tidak dibedakan lewat warna saja.
export function drawRings(ctx: CanvasRenderingContext2D, x: number, y: number, r0: number, rMax: number, t: number, calm: boolean): void {
  ctx.save();
  RING_COLORS.forEach((color, i) => {
    const frac = RING_FRAC[i] ?? 1;
    const dash = RING_DASH[i] ?? [];
    const reach = r0 + (rMax - r0) * frac;
    ctx.setLineDash([...dash]);
    if (calm) {
      ctx.strokeStyle = rgba(color, 0.42);
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(x, y, reach * 0.94, 0, TAU); ctx.stroke();
      return;
    }
    const delay = i * 0.17;
    if (t < delay) return;
    const p = clamp01((t - delay) / 1.2);
    const radius = r0 * 0.8 + (reach - r0 * 0.8) * (1 - Math.pow(1 - p, 3));
    const fade = Math.pow(1 - p, 1.6);
    ctx.strokeStyle = rgba(color, 0.88 * fade);
    ctx.lineWidth = Math.max(1, 4.6 * fade + 0.8);
    ctx.beginPath(); ctx.arc(x, y, radius, 0, TAU); ctx.stroke();
  });
  ctx.setLineDash([]);
  ctx.restore();
}

export function drawSparks(ctx: CanvasRenderingContext2D, x: number, y: number, sparks: readonly Spark[], t: number, unit: number): void {
  ctx.save();
  ctx.lineCap = 'round';
  const gravity = 1.5 * unit;
  for (const s of sparks) {
    if (t > s.life) continue;
    const k = 1 - t / s.life;
    const vx = Math.cos(s.angle) * s.speed * unit;
    const vy = Math.sin(s.angle) * s.speed * unit + gravity * t;
    const px = x + vx * t;
    const py = y + vy * t;
    const vlen = Math.hypot(vx, vy) || 1;
    const len = s.size * 6 * k + 2;
    ctx.strokeStyle = rgba(s.color, 0.9 * k);
    ctx.lineWidth = Math.max(1, s.size * 2 * k);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px - (vx / vlen) * len, py - (vy / vlen) * len);
    ctx.stroke();
  }
  ctx.restore();
}
