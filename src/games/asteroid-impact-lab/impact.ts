// Model hantaman: energi kinetik, skala kawah Collins dkk. (2005), dan magnitudo momen.
import { formatCompact, formatDecimal, formatNumber } from '../../engine/format';
import { clamp, clamp01, degToRad } from '../../engine/math';

export const DIAMETER_MIN = 10;
export const DIAMETER_MAX = 1000;
export const VELOCITY_MIN = 11;
export const VELOCITY_MAX = 72;
export const ANGLE_MIN = 15;
export const ANGLE_MAX = 90;

export const DEFAULT_DIAMETER = 150;
export const DEFAULT_VELOCITY = 20;
export const DEFAULT_ANGLE = 45;

export type ImpactScale = 'lokal' | 'kota' | 'regional' | 'global';

export interface ImpactInput {
  diameterM: number;
  velocityKms: number;
  angleDeg: number;
}

export interface ImpactResult {
  diameterM: number;
  velocityKms: number;
  angleDeg: number;
  energyJ: number;
  megatons: number;
  craterKm: number;
  transientM: number;
  complex: boolean;
  magnitude: number;
  fireballKm: number;
  blastKm: number;
  hiroshima: number;
  scale: ImpactScale;
}

const IMPACTOR_DENSITY = 3000; // kg/m3, batu
const TARGET_DENSITY = 2700; // kg/m3, batuan dasar
const GRAVITY = 9.81;
const J_PER_MT = 4.184e15;
const KT_HIROSHIMA = 15;
const SIMPLE_COMPLEX_M = 3200; // transisi kawah sederhana ke kompleks
const CRATER_MAX_KM = 45;
const FIREBALL_MAX_KM = 80;
const BLAST_MAX_KM = 350;

export const SCALE_LABEL: Record<ImpactScale, string> = {
  lokal: 'Kerusakan lokal',
  kota: 'Skala kota',
  regional: 'Skala regional',
  global: 'Skala global',
};

export const SCALE_TEXT: Record<ImpactScale, string> = {
  lokal: 'Kerusakan terbatas di beberapa blok di sekitar titik jatuh.',
  kota: 'Pusat kota hancur dan gelombang kejut terasa sampai ke pinggiran.',
  regional: 'Seluruh kota lumpuh dan gelombang kejut menyebar ke wilayah sekitarnya.',
  global: 'Bencana skala global: debu dan gas dapat mengubah iklim selama bertahun-tahun.',
};

export function computeImpact(input: ImpactInput): ImpactResult {
  const diameterM = clamp(input.diameterM, DIAMETER_MIN, DIAMETER_MAX);
  const velocityKms = clamp(input.velocityKms, VELOCITY_MIN, VELOCITY_MAX);
  const angleDeg = clamp(input.angleDeg, ANGLE_MIN, ANGLE_MAX);

  // Massa bola batu, lalu energi kinetik 1/2 m v^2.
  const massKg = IMPACTOR_DENSITY * (Math.PI / 6) * diameterM ** 3;
  const speedMs = velocityKms * 1000;
  const energyJ = 0.5 * massKg * speedMs * speedMs;
  const megatons = clamp(energyJ / J_PER_MT, 1e-6, 2_000_000);

  // Diameter kawah transien (meter), persamaan batuan padat Collins dkk. (2005).
  const sinTheta = Math.max(0.05, Math.sin(degToRad(angleDeg)));
  const transientM =
    1.161 *
    Math.cbrt(IMPACTOR_DENSITY / TARGET_DENSITY) *
    diameterM ** 0.78 *
    speedMs ** 0.44 *
    GRAVITY ** -0.22 *
    sinTheta ** (1 / 3);
  const complex = transientM >= SIMPLE_COMPLEX_M;
  const finalM = complex
    ? (1.17 * transientM ** 1.13) / SIMPLE_COMPLEX_M ** 0.13
    : 1.25 * transientM;
  const craterKm = clamp(finalM / 1000, 0.05, CRATER_MAX_KM);

  // Magnitudo momen dari energi: Mw = 2/3 log10(E) - 6,07 (E dalam joule).
  const magnitude = clamp((2 / 3) * Math.log10(energyJ) - 6.07, 1.5, 10.5);

  // Perkiraan skala akar pangkat tiga Glasstone untuk radius bola api dan tekanan 5 psi.
  const fireballKm = clamp(megatons ** (1 / 3), 0.05, FIREBALL_MAX_KM);
  const blastKm = clamp(6.5 * megatons ** (1 / 3), 0.1, BLAST_MAX_KM);
  const hiroshima = energyJ / (KT_HIROSHIMA * 4.184e12);

  const scale: ImpactScale = craterKm < 0.6 ? 'lokal' : craterKm < 3 ? 'kota' : craterKm < 12 ? 'regional' : 'global';

  return {
    diameterM,
    velocityKms,
    angleDeg,
    energyJ,
    megatons,
    craterKm,
    transientM,
    complex,
    magnitude,
    fireballKm,
    blastKm,
    hiroshima,
    scale,
  };
}

export function formatYield(megatons: number): string {
  if (megatons < 1) return `${formatNumber(Math.round(megatons * 1000))} kt`;
  if (megatons < 10) return `${formatDecimal(megatons, 1)} Mt`;
  return `${formatNumber(Math.round(megatons))} Mt`;
}

export function formatCrater(craterKm: number): string {
  return craterKm < 10 ? `${formatDecimal(craterKm, 1)} km` : `${formatDecimal(craterKm, 0)} km`;
}

export function formatMagnitude(mw: number): string {
  return `Mw ${formatDecimal(mw, 1)}`;
}

export function formatHiroshima(times: number): string {
  if (times < 10) return `${formatDecimal(times, 1)} kali`;
  return `${formatCompact(times)} kali`;
}

export function announceImpact(cityName: string, result: ImpactResult): string {
  return `Dampak di ${cityName}: kawah ${formatCrater(result.craterKm)}, gempa ${formatMagnitude(result.magnitude)}, energi ${formatYield(result.megatons)} TNT.`;
}

// Radius kawah di kanvas (piksel CSS) dari diameter kawah dalam km, skala logaritmik agar ekstrem tetap muat.
export function craterRadiusPx(craterKm: number, minDim: number): number {
  const scale = 0.055 + 0.07 * Math.max(0.05, craterKm) ** 0.55;
  return Math.min(0.42, scale) * minDim;
}

// Bobot 0..1 dari energi untuk volume suara.
export function heftOf(megatons: number): number {
  return clamp01((Math.log10(Math.max(megatons, 1e-6)) + 2) / 7);
}

export type ShotStatus = 'falling' | 'impacted';

// Satu tembakan: parameter dibekukan saat tombol Jatuhkan ditekan, lalu hasilnya tiba di ImpactCanvas.
export interface Shot {
  id: number;
  cityId: string;
  angleDeg: number;
  result: ImpactResult;
  status: ShotStatus;
  calm: boolean;
}
