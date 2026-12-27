// Aturan lipat kertas, satuan adaptif, tangga landmark, dan simpanan Lipat ke Bulan.
import { formatDecimal, formatNumber } from '../../engine/format';
import { clampInt, isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';
import type { FoldSave, FoldView, Landmark, LandmarkId, MeasureText, MoveKind } from './types';

const PAPER_M = 0.0001;
export const MAX_FOLDS = 42;
const MOON_M = 384_400_000;
const LOG_MIN = -4;
const LOG_MAX = 8.6;

function foldsFor(meters: number): number {
  return Math.max(0, Math.ceil(Math.log2(meters / PAPER_M)));
}

function mark(id: LandmarkId, name: string, sub: string, meters: number, reach: string): Landmark {
  return { id, name, sub, meters, folds: foldsFor(meters), reach };
}

// Enam anak tangga: kertas, manusia, gedung tertinggi, Everest, tepi atmosfer, Bulan.
export const LANDMARKS: readonly Landmark[] = [
  mark('kertas', 'Kertas', '0,1 mm', PAPER_M, ''),
  mark('manusia', 'Manusia', '1,7 m', 1.7, 'Melewati tinggi manusia.'),
  mark('gedung', 'Gedung', '828 m', 828, 'Melewati gedung tertinggi, 828 meter.'),
  mark('everest', 'Everest', '8.849 m', 8849, 'Melewati puncak Everest.'),
  mark('atmosfer', 'Atmosfer', '100 km', 100_000, 'Melewati tepi atmosfer, 100 kilometer.'),
  mark('bulan', 'Bulan', '384.400 km', MOON_M, 'Kertas menyentuh Bulan.'),
];

export function thicknessAt(folds: number): number {
  return PAPER_M * Math.pow(2, clampInt(folds, 0, MAX_FOLDS, 0));
}

// Satuan menyesuaikan besaran: mm, cm, m, lalu km. Desimal memakai koma Indonesia.
function formatMeasure(meters: number): MeasureText {
  const m = Number.isFinite(meters) && meters > 0 ? meters : 0;
  if (m < 0.01) {
    const mm = m * 1000;
    return { value: mm < 10 ? formatDecimal(mm, 1) : formatNumber(Math.round(mm)), unit: 'mm', long: 'milimeter' };
  }
  if (m < 1) {
    const cm = m * 100;
    return { value: cm < 10 ? formatDecimal(cm, 2) : formatDecimal(cm, 1), unit: 'cm', long: 'sentimeter' };
  }
  if (m < 1000) {
    const value = m < 10 ? formatDecimal(m, 2) : m < 100 ? formatDecimal(m, 1) : formatNumber(Math.round(m));
    return { value, unit: 'm', long: 'meter' };
  }
  const km = m / 1000;
  const value = km < 10 ? formatDecimal(km, 2) : km < 100 ? formatDecimal(km, 1) : formatNumber(Math.round(km));
  return { value, unit: 'km', long: 'kilometer' };
}

// Posisi pada penggaris log dari 0,1 mm sampai 384.400 km.
export function logPosition(meters: number): number {
  const safe = Math.log10(Math.max(meters, PAPER_M));
  const clamped = Math.min(LOG_MAX, Math.max(LOG_MIN, safe));
  return (clamped - LOG_MIN) / (LOG_MAX - LOG_MIN);
}

export function describeFolds(input: number): FoldView {
  const folds = clampInt(input, 0, MAX_FOLDS, 0);
  const thick = thicknessAt(folds);
  const complete = folds >= MAX_FOLDS;
  const next = LANDMARKS.find((item) => item.folds > folds) ?? null;
  const crossed = folds > 0 ? LANDMARKS.find((item) => item.folds === folds) ?? null : null;
  return {
    folds,
    complete,
    size: formatMeasure(thick),
    next,
    remainingFolds: next ? next.folds - folds : 0,
    gap: next ? formatMeasure(next.meters - thick) : null,
    beyond: complete ? formatMeasure(thick - MOON_M) : null,
    crossed,
  };
}

export function announceFor(view: FoldView, kind: MoveKind): string {
  const { value, long } = view.size;
  if (kind === 'reset') return `Mulai lagi dari 0 lipatan: ${value} ${long}.`;
  if (kind === 'undo') {
    if (view.folds === 0) return `Semua lipatan dibuka. Kertas kembali setebal ${value} ${long}.`;
    return `Buka satu lipatan: ${view.folds} lipatan, tebal ${value} ${long}.`;
  }
  const extra = view.crossed ? ` ${view.crossed.reach}` : '';
  return `Lipat ${view.folds}: ${value} ${long}.${extra}`;
}

const SAVE_KEY = 'game.paper-fold-to-moon.v1';
const SAVE_VERSION = 1;

function isFoldSave(value: unknown): value is FoldSave {
  return (
    isRecord(value) &&
    typeof value.folds === 'number' &&
    Number.isInteger(value.folds) &&
    value.folds >= 0 &&
    value.folds <= MAX_FOLDS
  );
}

// Simpanan korup, rusak, atau tidak ada: mulai dari kertas datar.
export function loadFolds(): number {
  const saved = unpackSave<FoldSave>(readStorageRaw(SAVE_KEY), SAVE_VERSION, isFoldSave);
  return saved ? clampInt(saved.folds, 0, MAX_FOLDS, 0) : 0;
}

export function saveFolds(folds: number): void {
  const safe = clampInt(folds, 0, MAX_FOLDS, 0);
  writeStorageRaw(SAVE_KEY, packSave<FoldSave>({ folds: safe }, SAVE_VERSION));
}
