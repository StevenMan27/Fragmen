import { isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';
import { clamp, lerp } from '../../engine/math';
import { formatNumber } from '../../engine/format';
import type { Layer, LayerId, SpaceElevatorSave } from './types';

export const MAX_KM = 35786;
export const TOTAL_KM = 36000;
export const EARTH_RADIUS_KM = 6371;
// Laju rotasi Bumi dalam radian per detik, dipakai untuk kecepatan putar di tiap ketinggian.
const EARTH_OMEGA = 7.2921159e-5;

export const LAYERS: readonly Layer[] = [
  {
    id: 'troposfer',
    name: 'Troposfer',
    short: 'Awan',
    start: 0,
    end: 12,
    fact: 'Hampir semua cuaca terjadi di sini. Setiap naik 1 km, suhu turun sekitar 6,5 derajat Celsius.',
    color: '#0EA5E9',
  },
  {
    id: 'stratosfer',
    name: 'Stratosfer',
    short: 'Ozon',
    start: 12,
    end: 50,
    fact: 'Lapisan ozon menyerap sinar ultraviolet Matahari. Pesawat jet terbang di bagian bawahnya.',
    color: '#2563EB',
  },
  {
    id: 'mesosfer',
    name: 'Mesosfer',
    short: 'Meteor',
    start: 50,
    end: 85,
    fact: 'Sebagian besar meteor terbakar di sini, sekitar 80 sampai 120 km di atas permukaan laut.',
    color: '#1E3A8A',
  },
  {
    id: 'termosfer',
    name: 'Termosfer',
    short: 'Termosfer',
    start: 85,
    end: 600,
    fact: 'Stasiun Luar Angkasa Internasional mengorbit di ketinggian sekitar 400 km, masih di termosfer.',
    color: '#0B1B4D',
  },
  {
    id: 'sabuk',
    name: 'Sabuk radiasi',
    short: 'Sabuk',
    start: 600,
    end: TOTAL_KM,
    fact: 'Sabuk Van Allen menjebak partikel bermuatan dari Matahari. Orbit geostasioner ada di 35.786 km.',
    color: '#020617',
  },
];

const FALLBACK_LAYER: Layer = {
  id: 'troposfer',
  name: 'Troposfer',
  short: 'Awan',
  start: 0,
  end: TOTAL_KM,
  fact: '',
  color: '#0EA5E9',
};

// Batas lapisan dalam km: awal tiap lapisan, ditutup MAX_KM.
export const LAYER_BOUNDS: readonly number[] = [0, 12, 50, 85, 600, MAX_KM];

export function layerIndexAt(altKm: number): number {
  const alt = clamp(altKm, 0, TOTAL_KM);
  for (let i = 0; i < LAYERS.length; i += 1) {
    const layer = LAYERS[i];
    if (layer && alt < layer.end) return i;
  }
  return LAYERS.length - 1;
}

export function layerAt(altKm: number): Layer {
  if (altKm >= MAX_KM) return LAYERS[4] ?? FALLBACK_LAYER;
  return LAYERS[layerIndexAt(altKm)] ?? FALLBACK_LAYER;
}

export function layerIdAt(altKm: number): LayerId {
  return layerAt(altKm).id;
}

export function layerEndKm(layer: Layer): number {
  return Math.min(layer.end, MAX_KM);
}

// Kalimat live region: ketinggian dan lapisan, atau kabar tiba di orbit.
export function announceText(altKm: number): string {
  const km = formatNumber(Math.round(altKm));
  if (altKm >= MAX_KM) return `Orbit geostasioner tercapai di ${km} km.`;
  return `Ketinggian ${km} km. Lapisan: ${layerAt(altKm).name.toLowerCase()}.`;
}

// Pemetaan tombol fisik ke aksi lift.
export const KEY_MAP = {
  Space: 'up',
  ArrowUp: 'up',
  ArrowDown: 'down',
  ShiftLeft: 'shift',
  ShiftRight: 'shift',
  KeyF: 'facts',
};

// Tampilan disinkronkan tiap ~120 ms selama mendaki; pengumuman tiap 1.000 km atau ganti lapisan.
export const SYNC_SECONDS = 0.12;
export const ANNOUNCE_KM = 1000;
export const CHORD: readonly number[] = [261.63, 329.63, 392, 523.25];

// Target input teks dibiarkan memakai tombolnya sendiri.
export function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

// Spasi pada tombol atau tautan yang sedang fokus tetap milik elemen itu.
export function isButton(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest('button, a') !== null;
}

// Ketinggian ke posisi kamera (0..1), tidak linear agar lapisan rendah dan orbit dapat ruang lebih.
const VIEW_STOPS: readonly { km: number; t: number }[] = [
  { km: 0, t: 0 },
  { km: 12, t: 0.1 },
  { km: 50, t: 0.24 },
  { km: 85, t: 0.34 },
  { km: 600, t: 0.66 },
  { km: MAX_KM, t: 1 },
];

export function altToView(altKm: number): number {
  const alt = clamp(altKm, 0, MAX_KM);
  for (let i = 0; i < VIEW_STOPS.length - 1; i += 1) {
    const a = VIEW_STOPS[i];
    const b = VIEW_STOPS[i + 1];
    if (!a || !b) continue;
    if (alt <= b.km) return lerp(a.t, b.t, (alt - a.km) / Math.max(1, b.km - a.km));
  }
  return 1;
}

// Laju naik dalam km per detik. Perjalanan penuh dengan tombol ditahan sekitar 3,5 menit.
const RATE_STOPS: readonly { km: number; kms: number }[] = [
  { km: 0, kms: 4 },
  { km: 12, kms: 5 },
  { km: 50, kms: 7 },
  { km: 85, kms: 18 },
  { km: 600, kms: 90 },
  { km: MAX_KM, kms: 280 },
];

export function climbKms(altKm: number): number {
  const alt = clamp(altKm, 0, MAX_KM);
  for (let i = 0; i < RATE_STOPS.length - 1; i += 1) {
    const a = RATE_STOPS[i];
    const b = RATE_STOPS[i + 1];
    if (!a || !b) continue;
    if (alt <= b.km) return lerp(a.kms, b.kms, (alt - a.km) / Math.max(1, b.km - a.km));
  }
  return 280;
}

export function climbRate(held: -1 | 0 | 1, altKm: number): number {
  return held === 0 ? 0 : held * climbKms(altKm);
}

// Kecepatan tampil: laju putar mengelilingi poros Bumi di ketinggian itu, dari 1.674 ke 11.069 km/jam.
export function speedAt(altKm: number): number {
  return Math.round(EARTH_OMEGA * (EARTH_RADIUS_KM + clamp(altKm, 0, MAX_KM)) * 3600);
}

// Mode gerak dikurangi: satu lompatan 100 km, tetapi selalu berhenti di batas lapisan terdekat.
export function stepAltitude(altKm: number, dir: 1 | -1): number {
  const alt = clamp(altKm, 0, MAX_KM);
  if (dir > 0) {
    if (alt >= MAX_KM) return MAX_KM;
    let nextBound = MAX_KM;
    for (const bound of LAYER_BOUNDS) {
      if (bound > alt + 0.001) {
        nextBound = bound;
        break;
      }
    }
    if (nextBound - alt <= 100) return nextBound;
    return Math.min(nextBound, (Math.floor(alt / 100 + 1e-9) + 1) * 100);
  }
  if (alt <= 0) return 0;
  let prevBound = 0;
  for (const bound of LAYER_BOUNDS) {
    if (bound < alt - 0.001) prevBound = bound;
  }
  if (alt - prevBound <= 100) return prevBound;
  return Math.max(prevBound, (Math.ceil(alt / 100 - 1e-9) - 1) * 100);
}

type Rgb = readonly [number, number, number];

// Warna langit per ketinggian: biru cerah, biru tua, lalu hitam angkasa.
const SKY_STOPS: readonly { km: number; rgb: Rgb }[] = [
  { km: 0, rgb: [14, 165, 233] },
  { km: 12, rgb: [37, 99, 235] },
  { km: 50, rgb: [30, 58, 138] },
  { km: 85, rgb: [11, 27, 77] },
  { km: 600, rgb: [2, 6, 23] },
  { km: MAX_KM, rgb: [2, 6, 23] },
];

export function skyAt(altKm: number): [number, number, number] {
  const alt = clamp(altKm, 0, MAX_KM);
  for (let i = 0; i < SKY_STOPS.length - 1; i += 1) {
    const a = SKY_STOPS[i];
    const b = SKY_STOPS[i + 1];
    if (!a || !b || alt > b.km) continue;
    const t = (alt - a.km) / Math.max(1, b.km - a.km);
    return [
      Math.round(lerp(a.rgb[0], b.rgb[0], t)),
      Math.round(lerp(a.rgb[1], b.rgb[1], t)),
      Math.round(lerp(a.rgb[2], b.rgb[2], t)),
    ];
  }
  return [2, 6, 23];
}

function isSpaceElevatorSave(value: unknown): value is SpaceElevatorSave {
  return isRecord(value) && typeof value.altitudeKm === 'number' && Number.isFinite(value.altitudeKm);
}

const SAVE_KEY = 'game.space-elevator.v1';
const SAVE_VERSION = 1;

// Save korup atau tidak ada: mulai dari tanah.
export function loadProgress(): SpaceElevatorSave {
  const data = unpackSave<SpaceElevatorSave>(readStorageRaw(SAVE_KEY), SAVE_VERSION, isSpaceElevatorSave);
  if (!data) return { altitudeKm: 0 };
  return { altitudeKm: clamp(data.altitudeKm, 0, MAX_KM) };
}

export function saveProgress(state: SpaceElevatorSave): void {
  writeStorageRaw(SAVE_KEY, packSave(state, SAVE_VERSION));
}
