import { clampInt, isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';
import type { Level, LoseReason, Status } from './types';

// Lima level tangan: roket selalu di kiri, cincin target di kanan, planet jadi pembelok.
// Semua lintasan juara sudah diuji dengan integrator yang sama seperti physics.ts.
export const LEVELS: readonly [Level, Level, Level, Level, Level] = [
  {
    name: 'Ayunan Pertama',
    hint: 'Sudut landai membuat planet oranye membelokkan roket ke cincin. Sudut tengah menabraknya.',
    ship: { x: 112, y: 566 },
    target: { x: 1076, y: 182, r: 58 },
    planets: [
      { x: 643, y: 356, r: 68, mu: 2_300_000, color: 0 },
      { x: 940, y: 544, r: 44, mu: 1_300_000, color: 1 },
    ],
  },
  {
    name: 'Gerbang Ganda',
    hint: 'Planet ungu menarik ke atas, planet emas menjaga bawah. Tembakan landai atau tinggi, hindari sudut tengah.',
    ship: { x: 146, y: 600 },
    target: { x: 1108, y: 148, r: 56 },
    planets: [
      { x: 620, y: 358, r: 62, mu: 4_800_000, color: 2 },
      { x: 1042, y: 500, r: 66, mu: 5_000_000, color: 3 },
    ],
  },
  {
    name: 'Tiga Bulan',
    hint: 'Planet kecil di kiri atas menahan laju. Coba sudut curam ke celah atas.',
    ship: { x: 126, y: 570 },
    target: { x: 1114, y: 190, r: 54 },
    planets: [
      { x: 582, y: 370, r: 74, mu: 7_000_000, color: 1 },
      { x: 402, y: 326, r: 42, mu: 1_500_000, color: 0 },
      { x: 616, y: 206, r: 52, mu: 2_900_000, color: 2 },
    ],
  },
  {
    name: 'Empat Penjaga',
    hint: 'Empat planet mengapit jalur. Tembakan rendah atau curam lebih aman daripada sudut tengah.',
    ship: { x: 114, y: 582 },
    target: { x: 1054, y: 126, r: 54 },
    planets: [
      { x: 696, y: 326, r: 74, mu: 5_000_000, color: 0 },
      { x: 506, y: 384, r: 50, mu: 3_100_000, color: 1 },
      { x: 942, y: 276, r: 40, mu: 1_000_000, color: 2 },
      { x: 340, y: 610, r: 40, mu: 1_100_000, color: 3 },
    ],
  },
  {
    name: 'Kunci Terakhir',
    hint: 'Planet raksasa menghadang di tengah. Sudut tinggi atau tembakan nyaris datar bisa melewatinya.',
    ship: { x: 108, y: 608 },
    target: { x: 1040, y: 78, r: 52 },
    planets: [
      { x: 620, y: 322, r: 82, mu: 11_500_000, color: 0 },
      { x: 786, y: 284, r: 36, mu: 1_900_000, color: 1 },
      { x: 1064, y: 372, r: 66, mu: 9_000_000, color: 2 },
      { x: 886, y: 204, r: 68, mu: 7_200_000, color: 3 },
    ],
  },
];

// Simpan progres: hanya nomor level (1 sampai 5). Data rusak kembali ke level 1.
const SAVE_KEY = 'gravity-slingshot';
const SAVE_VERSION = 1;

interface Progress {
  level: number;
}

function isProgress(value: unknown): value is Progress {
  return isRecord(value) && typeof value.level === 'number' && Number.isFinite(value.level);
}

export function loadProgress(): number {
  const saved = unpackSave<Progress>(readStorageRaw(SAVE_KEY), SAVE_VERSION, isProgress);
  return clampInt(saved?.level, 1, LEVELS.length, 1) - 1;
}

export function saveProgress(index: number): void {
  writeStorageRaw(SAVE_KEY, packSave({ level: clampInt(index + 1, 1, LEVELS.length, 1) }, SAVE_VERSION));
}

export const WIN_NOTES: readonly number[] = [523.25, 659.25, 783.99, 1046.5];

export const LOSE_TITLE: Readonly<Record<LoseReason, string>> = {
  crash: 'Roket menabrak planet.',
  bounds: 'Roket keluar medan.',
  timeout: 'Roket melayang terlalu lama.',
};

export const LOSE_TEXT: Readonly<Record<LoseReason, string>> = {
  crash: 'Manfaatkan belokan gravitasi planet dari jarak aman, jangan sampai bersentuhan.',
  bounds: 'Jaga lintasan tetap di dalam bingkai bintang. Roket yang keluar dianggap hilang.',
  timeout: 'Batas terbang 16 detik habis. Coba daya lebih besar atau sudut lain.',
};

// Teks status untuk HUD dan live region.
export function statusText(status: Status, held: boolean, reason: LoseReason | null): string {
  if (held && (status === 'aim' || status === 'fly')) return 'Dijeda';
  if (status === 'intro') return 'Siap mulai';
  if (status === 'aim') return 'Siap diluncurkan';
  if (status === 'fly') return 'Meluncur';
  if (status === 'won') return 'Target tercapai';
  if (reason === 'bounds') return 'Keluar medan';
  if (reason === 'timeout') return 'Waktu habis';
  return 'Menabrak planet';
}
