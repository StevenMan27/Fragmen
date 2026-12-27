// Ayun: fisika bandul ganda planar (m1 = m2 = 1, l1 = l2 = 1, g = 9,81) dengan RK4 tetap.
// Modul ini murni logika tanpa React supaya bisa diuji unit.
import { formatNumber } from '../../engine/format';
import { wrap } from '../../engine/math';

export interface Vec {
  x: number;
  y: number;
}

export interface PendulumState {
  a1: number;
  a2: number;
  v1: number;
  v2: number;
}

// ready dan drag sama-sama diam; swing sedang berayun; paused berhenti di tengah ayunan.
export type Phase = 'ready' | 'drag' | 'swing' | 'paused';
export type StatusKey = 'ready' | 'swing' | 'dijeda';

export interface View {
  w: number;
  h: number;
  dpr: number;
  cx: number;
  cy: number;
  scale: number;
}

export interface HudReadout {
  a1: number;
  a2: number;
  energy: number;
  sep: number | null;
}

const G = 9.81;
const L1 = 1;
const L2 = 1;
const M1 = 1;
const M2 = 1;
export const STEP = 1 / 240;
export const MAX_STEPS = 8;
const TRAIL_MAX = 1200;
export const SAMPLE_EVERY = 4;
const GHOST_OFFSET = (0.5 * Math.PI) / 180;
const DEG = 180 / Math.PI;
export const DEFAULT_A1 = (120 * Math.PI) / 180;
export const DEFAULT_A2 = (120 * Math.PI) / 180;
export const KEY_STEP = (2 * Math.PI) / 180;
const FIT = 0.36;

// Turunan keadaan: [a1', a2', v1', v2'] dengan sudut diukur dari vertikal bawah.
export function derivative(s: PendulumState): PendulumState {
  const d = s.a1 - s.a2;
  const den = 2 * M1 + M2 - M2 * Math.cos(2 * d);
  const sd = Math.sin(d);
  const cd = Math.cos(d);
  const v1sq = s.v1 * s.v1;
  const v2sq = s.v2 * s.v2;
  const acc1 =
    (-G * (2 * M1 + M2) * Math.sin(s.a1) - M2 * G * Math.sin(s.a1 - 2 * s.a2) - 2 * sd * M2 * (v2sq * L2 + v1sq * L1 * cd)) /
    (L1 * den);
  const acc2 =
    (2 * sd * (v1sq * L1 * (M1 + M2) + G * (M1 + M2) * Math.cos(s.a1) + v2sq * L2 * M2 * cd)) /
    (L2 * den);
  return { a1: s.v1, a2: s.v2, v1: acc1, v2: acc2 };
}

function add(a: PendulumState, b: PendulumState, k: number): PendulumState {
  return { a1: a.a1 + b.a1 * k, a2: a.a2 + b.a2 * k, v1: a.v1 + b.v1 * k, v2: a.v2 + b.v2 * k };
}

// Satu langkah RK4 klasik pada dt tetap 1/240 detik.
export function rk4Step(s: PendulumState, dt: number): PendulumState {
  const k1 = derivative(s);
  const k2 = derivative(add(s, k1, dt / 2));
  const k3 = derivative(add(s, k2, dt / 2));
  const k4 = derivative(add(s, k3, dt));
  return {
    a1: s.a1 + (dt / 6) * (k1.a1 + 2 * k2.a1 + 2 * k3.a1 + k4.a1),
    a2: s.a2 + (dt / 6) * (k1.a2 + 2 * k2.a2 + 2 * k3.a2 + k4.a2),
    v1: s.v1 + (dt / 6) * (k1.v1 + 2 * k2.v1 + 2 * k3.v1 + k4.v1),
    v2: s.v2 + (dt / 6) * (k1.v2 + 2 * k2.v2 + 2 * k3.v2 + k4.v2),
  };
}

export function createState(a1: number, a2: number): PendulumState {
  return { a1, a2, v1: 0, v2: 0 };
}

// Kembaran untuk demo kekacauan: sudut 1 digeser 0,5 derajat, sisanya sama.
export function createGhost(s: PendulumState): PendulumState {
  return { a1: s.a1 + GHOST_OFFSET, a2: s.a2, v1: 0, v2: 0 };
}

// Energi mekanik total: kinetik dua titik massa ditambah potensial terhadap pivot.
// Dari keadaan lepas 120 dan 120 derajat, drift RK4 sekitar 3e-5 J pada 10 detik pertama.
// Dengan selisih awal 0,001 rad, posisi bandul 2 mulai jelas berbeda setelah sekitar 15 detik.
export function totalEnergy(s: PendulumState): number {
  const v1sq = s.v1 * s.v1;
  const v2sq = s.v2 * s.v2;
  const cross = s.v1 * s.v2 * Math.cos(s.a1 - s.a2);
  const kinetic = 0.5 * M1 * L1 * L1 * v1sq + 0.5 * M2 * (L1 * L1 * v1sq + L2 * L2 * v2sq + 2 * L1 * L2 * cross);
  const potential = -(M1 + M2) * G * L1 * Math.cos(s.a1) - M2 * G * L2 * Math.cos(s.a2);
  return kinetic + potential;
}

export function bob1Pos(s: PendulumState): Vec {
  return { x: L1 * Math.sin(s.a1), y: L1 * Math.cos(s.a1) };
}

export function bob2Pos(s: PendulumState): Vec {
  return { x: L1 * Math.sin(s.a1) + L2 * Math.sin(s.a2), y: L1 * Math.cos(s.a1) + L2 * Math.cos(s.a2) };
}

// Arah dari pivot ke sebuah titik, diubah menjadi sudut dari sumbu bawah.
function angleFromPivot(p: Vec): number {
  if (Math.hypot(p.x, p.y) < 0.0001) return 0;
  return Math.atan2(p.x, p.y);
}

// Tarik salah satu bandul: sudut dihitung dari arah pivot, panjang lengan tetap.
export function dragTo(state: PendulumState, which: 1 | 2, pointer: Vec): PendulumState {
  if (which === 1) return { ...state, a1: angleFromPivot(pointer), v1: 0, v2: 0 };
  const b1 = bob1Pos(state);
  return { ...state, a2: angleFromPivot({ x: pointer.x - b1.x, y: pointer.y - b1.y }), v1: 0, v2: 0 };
}

// Panah keyboard: putar sudut awal satu bandul tanpa kecepatan.
export function nudge(state: PendulumState, which: 1 | 2, delta: number): PendulumState {
  if (which === 1) return { ...state, a1: wrap(state.a1 + delta, -Math.PI, Math.PI), v1: 0, v2: 0 };
  return { ...state, a2: wrap(state.a2 + delta, -Math.PI, Math.PI), v1: 0, v2: 0 };
}

// Sudut tampil dan diucapkan dibungkus ke rentang -180 sampai 180 derajat.
function degrees(rad: number): number {
  const value = wrap(rad, -Math.PI, Math.PI) * DEG;
  const rounded = Math.round(value);
  return rounded === 0 ? 0 : rounded;
}

export function liveSpeech(a1: number, a2: number): string {
  return `Sudut 1 ${formatNumber(degrees(a1))} derajat, sudut 2 ${formatNumber(degrees(a2))} derajat.`;
}

export function releaseHint(a1: number, a2: number): string {
  return `${liveSpeech(a1, a2)} Siap dilepas.`;
}

export function pushTrail(list: Vec[], p: Vec): void {
  list.push(p);
  if (list.length > TRAIL_MAX) list.splice(0, list.length - TRAIL_MAX);
}

// Bangun ulang kembaran dari keadaan lepas sejauh sejumlah langkah fisika, supaya Bandingkan
// bisa dinyalakan di tengah ayunan. Dibatasi 300 detik pertama agar tetap ringan.
export function replayGhost(from: PendulumState, steps: number): { state: PendulumState; trail: Vec[] } {
  let g = createGhost(from);
  const trail: Vec[] = [bob2Pos(g)];
  const total = Math.min(Math.max(0, Math.floor(steps)), 240 * 300);
  for (let i = 1; i <= total; i += 1) {
    g = rk4Step(g, STEP);
    if (i % SAMPLE_EVERY === 0) pushTrail(trail, bob2Pos(g));
  }
  return { state: g, trail };
}

// Angka HUD dibulatkan di sini supaya perbandingan kesamaan murah dan render jarang terpicu.
export function readoutOf(sim: PendulumState, ghost: PendulumState | null): HudReadout {
  let sep: number | null = null;
  if (ghost) {
    const p = bob2Pos(sim);
    const q = bob2Pos(ghost);
    sep = Math.round(Math.hypot(p.x - q.x, p.y - q.y) * 100) / 100;
  }
  const energy = Math.round(totalEnergy(sim) * 10) / 10;
  return { a1: degrees(sim.a1), a2: degrees(sim.a2), energy: energy === 0 ? 0 : energy, sep };
}

export function sameReadout(a: HudReadout, b: HudReadout): boolean {
  return a.a1 === b.a1 && a.a2 === b.a2 && a.energy === b.energy && a.sep === b.sep;
}

// Pivot di atas tengah. Jangkauan bandul 2 satuan ke segala arah, jadi ruang vertikal 4 kali
// skala disisakan; skala dibatasi min(w, h) * 0,36, lebar, dan sisa ruang untuk HUD, legenda, bilah.
export function fitView(view: View, w: number, h: number, dpr: number): void {
  view.w = w;
  view.h = h;
  view.dpr = dpr;
  const bar = h < 460 ? 64 : 72;
  const legend = 62;
  const top = 12;
  const gap = 8;
  const room = h - top - gap - legend - bar;
  const byWidth = (w / 2 - 16) / 2;
  view.scale = Math.max(18, Math.min(Math.min(w, h) * FIT, room / 4, byWidth));
  view.cx = w / 2;
  const slack = Math.max(0, room - 4 * view.scale);
  view.cy = top + gap + 2 * view.scale + slack * 0.4;
}

export function toWorld(view: View, x: number, y: number): Vec {
  const s = Math.max(0.0001, view.scale);
  return { x: (x - view.cx) / s, y: (y - view.cy) / s };
}
