// Data empat lintasan, konversi satuan, dan simpanan Seberapa Cepat Kita.
import { formatDecimal, formatNumber } from '../../engine/format';
import { packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';
import { DEFAULT_STATE, SAVE_KEY, SAVE_VERSION, TRACK_IDS, UNIT_IDS, isSaveState } from './types';
import type { SaveState, TrackId, Unit } from './types';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';

const FALLBACK_META: GameMeta = {
  slug: 'earth-speed',
  name: 'Seberapa Cepat Kita',
  tagline: 'Bumi bergerak. Kamu juga, diam-diam.',
  description: '',
  category: 'ruang',
  shell: 'studio',
  priority: 'B',
  batch: 3,
  cover: 'images/covers/earth-speed.webp',
  hero: 'images/heroes/earth-speed.webp',
  controls: [{ action: 'Ubah tempat', keys: ['Klik', 'Ketuk'] }],
  duration: 'medium',
  hasAudio: false,
  supportsKeyboard: true,
  supportsTouch: true,
  addedAt: '2026-12-27',
  version: '1.0.0',
};

export const META: GameMeta = GAMES.find((game) => game.meta.slug === 'earth-speed')?.meta ?? FALLBACK_META;

export interface Track {
  id: TrackId;
  name: string;
  short: string;
  frame: string;
  kms: number;
  kmsDigits: number;
  desc: string;
  compare: string;
  basis: string;
}

export interface UnitInfo {
  short: string;
  long: string;
}

export const UNITS: Record<Unit, UnitInfo> = {
  kmh: { short: 'km/jam', long: 'kilometer per jam' },
  kms: { short: 'km/s', long: 'kilometer per detik' },
  mph: { short: 'mph', long: 'mil per jam' },
};

const KMH_PER_KMS = 3600;
const KM_PER_MILE = 1.609344;

const TRACK_MAP: Record<TrackId, Track> = {
  rotation: {
    id: 'rotation',
    name: 'Rotasi Bumi',
    short: 'Rotasi',
    frame: 'terhadap pusat Bumi',
    kms: 0.4651,
    kmsDigits: 3,
    desc: 'Permukaan Bumi berputar ke timur. Di khatulistiwa kamu melaju 1.674 km/jam; makin dekat kutub, makin lambat.',
    compare: 'Hampir dua kali lebih cepat dari pesawat jet komersial yang terbang sekitar 900 km/jam.',
    basis: 'Nilai di khatulistiwa, lintang 0 derajat.',
  },
  orbit: {
    id: 'orbit',
    name: 'Orbit Bumi',
    short: 'Orbit',
    frame: 'terhadap Matahari',
    kms: 29.78,
    kmsDigits: 2,
    desc: 'Bumi melaju mengelilingi Matahari hampir 30 km setiap detik, atau sekitar 107.000 km setiap jam.',
    compare: 'Lebih cepat dari peluru senapan paling cepat (1.200 m/s), sekitar 25 kali lipat.',
    basis: 'Kecepatan orbit rata-rata Bumi terhadap Matahari.',
  },
  solar: {
    id: 'solar',
    name: 'Putaran Tata Surya',
    short: 'Tata Surya',
    frame: 'terhadap pusat Bima Sakti',
    kms: 230,
    kmsDigits: 0,
    desc: 'Matahari dan seluruh planet mengorbit pusat Bima Sakti dengan kecepatan sekitar 230 km/s.',
    compare: 'Hampir 8 kali lebih cepat dari Bumi saat mengelilingi Matahari.',
    basis: 'Perkiraan kecepatan Tata Surya mengelilingi pusat galaksi.',
  },
  galaxy: {
    id: 'galaxy',
    name: 'Bima Sakti',
    short: 'Bima Sakti',
    frame: 'terhadap latar kosmik (CMB)',
    kms: 600,
    kmsDigits: 0,
    desc: 'Tata Surya melaju terhadap latar radiasi kosmik (CMB) sekitar 600 km/s, ke arah rasi Leo.',
    compare: 'Sekitar 20 kali lebih cepat dari Bumi mengelilingi Matahari.',
    basis: 'Perkiraan kecepatan Tata Surya terhadap CMB.',
  },
};

export const TRACKS: readonly Track[] = TRACK_IDS.map((id) => TRACK_MAP[id]);

export function trackById(id: TrackId): Track {
  return TRACK_MAP[id];
}

export function speedIn(track: Track, unit: Unit): number {
  if (unit === 'kms') return track.kms;
  const kmh = track.kms * KMH_PER_KMS;
  return unit === 'kmh' ? kmh : kmh / KM_PER_MILE;
}

export function formatValue(track: Track, unit: Unit): string {
  const value = speedIn(track, unit);
  return unit === 'kms' ? formatDecimal(value, track.kmsDigits) : formatNumber(Math.round(value));
}

export function formatSpeed(track: Track, unit: Unit): string {
  return `${formatValue(track, unit)} ${UNITS[unit].short}`;
}

export function otherUnits(track: Track, unit: Unit): string {
  return UNIT_IDS.filter((id) => id !== unit)
    .map((id) => formatSpeed(track, id))
    .join(' · ');
}

export function announceText(id: TrackId, unit: Unit): string {
  return `${TRACK_MAP[id].name}: ${formatSpeed(TRACK_MAP[id], unit)}.`;
}

export function loadSave(): SaveState {
  const saved = unpackSave<SaveState>(readStorageRaw(SAVE_KEY), SAVE_VERSION, isSaveState);
  if (!saved) return { track: DEFAULT_STATE.track, unit: DEFAULT_STATE.unit };
  return { track: saved.track, unit: saved.unit };
}

export function writeSave(state: SaveState): void {
  writeStorageRaw(SAVE_KEY, packSave(state, SAVE_VERSION));
}
