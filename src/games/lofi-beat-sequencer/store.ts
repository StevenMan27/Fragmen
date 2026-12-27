// Irama: pola bawaan, validasi simpanan, dan pembantu grid.
import { clampInt, isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';
import { BPM_MAX, BPM_MIN, DEFAULT_BPM, STEP_COUNT, TRACKS, TRACK_COUNT } from './types';
import type { Grid, IramaSave, Preset } from './types';

const SAVE_KEY = 'game.lofi-beat-sequencer.v1';
const SAVE_VERSION = 1;
export const MAX_PRESETS = 12;
export const NAME_MAX = 28;

type Row = string;

interface BuiltinDef {
  name: string;
  hint: string;
  bpm: number;
  rows: readonly Row[];
}

// Lima pola bawaan dalam urutan jalur: kick, snare, hat, bass, keys, pad, perc, fx.
const BUILTIN_DEFS: readonly BuiltinDef[] = [
  { name: 'Kosong', hint: 'Mulai dari kanvas bersih', bpm: DEFAULT_BPM, rows: ['................', '................', '................', '................', '................', '................', '................', '................'] },
  { name: 'Senja', hint: 'Kick malas, hat teratur', bpm: 76, rows: ['x.....x.x.......', '....x.......x...', 'x.x.x.x.x.x.x.x.', 'x.....x...x.....', '.......x...x....', 'x...............', '..............x.', '................'] },
  { name: 'Pagi', hint: 'Ringan dan bersemangat', bpm: 96, rows: ['x.......x.x.....', '....x.......x...', 'x.x.x.x.x.x.x.x.', 'x...x...x...x...', '....x.......x...', 'x...............', '..x...x...x...x.', '................'] },
  { name: 'Malam', hint: 'Lambat, lapang, hening', bpm: 64, rows: ['x.........x.....', '........x.......', '..x...x...x...x.', 'x...........x...', '........x.....x.', 'x...............', '................', '............x...'] },
  { name: 'Tape', hint: 'Groove kaset sedikit miring', bpm: 88, rows: ['x.....x.x.......', '....x.......x...', 'x.x.x.x.x.x.x.x.', 'x.....x.x.....x.', '..x...x...x...x.', 'x...............', '...x..x....x..x.', '..............x.'] },
];

export function emptyGrid(): Grid {
  return TRACKS.map(() => Array.from({ length: STEP_COUNT }, () => false));
}

export function cloneGrid(grid: Grid): Grid {
  return grid.map((row) => row.slice());
}

function gridFromRows(rows: readonly Row[]): Grid {
  return TRACKS.map((_, track) => {
    const row = rows[track] ?? '';
    return Array.from({ length: STEP_COUNT }, (_, step) => row.charAt(step) === 'x');
  });
}

export function countActive(grid: Grid): number {
  return grid.reduce((sum, row) => sum + row.filter(Boolean).length, 0);
}

export const BUILTINS: readonly Preset[] = BUILTIN_DEFS.map((def) => ({
  name: def.name,
  bpm: def.bpm,
  grid: gridFromRows(def.rows),
}));

export const BUILTIN_HINTS: Readonly<Record<string, string>> = Object.fromEntries(
  BUILTIN_DEFS.map((def) => [def.name, def.hint]),
);

const FALLBACK_META: GameMeta = {
  slug: 'lofi-beat-sequencer',
  name: 'Irama',
  tagline: 'Empat ketuk, satu suasana.',
  description: '',
  category: 'kreasi',
  shell: 'studio',
  priority: 'A',
  batch: 2,
  cover: 'images/covers/lofi-beat-sequencer.webp',
  hero: 'images/heroes/lofi-beat-sequencer.webp',
  controls: [{ action: 'Nyalakan langkah', keys: ['Klik', 'Spasi'] }],
  duration: 'long',
  hasAudio: true,
  supportsKeyboard: true,
  supportsTouch: true,
  addedAt: '2026-12-26',
  version: '2.0.0',
};

export const IRAMA_META: GameMeta =
  GAMES.find((game) => game.meta.slug === FALLBACK_META.slug)?.meta ?? FALLBACK_META;

export function defaultSave(): IramaSave {
  return { bpm: DEFAULT_BPM, grid: emptyGrid(), presets: [] };
}

function isBoolRow(value: unknown): value is boolean[] {
  return Array.isArray(value) && value.length === STEP_COUNT && value.every((item) => typeof item === 'boolean');
}

function isGrid(value: unknown): value is Grid {
  return Array.isArray(value) && value.length === TRACK_COUNT && value.every(isBoolRow);
}

function isPreset(value: unknown): value is Preset {
  if (!isRecord(value) || typeof value.name !== 'string') return false;
  const name = value.name.trim();
  return name.length > 0 && name.length <= NAME_MAX && typeof value.bpm === 'number' && Number.isFinite(value.bpm) && isGrid(value.grid);
}

function isIramaSave(value: unknown): value is IramaSave {
  if (!isRecord(value)) return false;
  return (
    typeof value.bpm === 'number' &&
    Number.isFinite(value.bpm) &&
    isGrid(value.grid) &&
    Array.isArray(value.presets) &&
    value.presets.length <= MAX_PRESETS &&
    value.presets.every(isPreset)
  );
}

// Simpanan rusak atau versi lama dianggap kosong, sesuai kontrak.
export function loadIrama(): IramaSave {
  const saved = unpackSave<IramaSave>(readStorageRaw(SAVE_KEY), SAVE_VERSION, isIramaSave);
  if (!saved) return defaultSave();
  return {
    bpm: clampInt(saved.bpm, BPM_MIN, BPM_MAX, DEFAULT_BPM),
    grid: cloneGrid(saved.grid),
    presets: saved.presets.map((preset) => ({
      name: preset.name.trim().slice(0, NAME_MAX),
      bpm: clampInt(preset.bpm, BPM_MIN, BPM_MAX, DEFAULT_BPM),
      grid: cloneGrid(preset.grid),
    })),
  };
}

export function saveIrama(state: IramaSave): boolean {
  return writeStorageRaw(SAVE_KEY, packSave(state, SAVE_VERSION));
}

// Membungkus pola, tempo, dan nama preset menjadi satu simpanan utuh.
export function buildSaved(bpm: number, grid: Grid, presets: readonly Preset[], name: string): IramaSave {
  const label = normalizeName(name, presets);
  const preset = { name: label, bpm: clampInt(bpm, BPM_MIN, BPM_MAX, DEFAULT_BPM), grid: cloneGrid(grid) };
  return { bpm, grid, presets: upsertPreset(presets, preset) };
}

export function toggleCell(grid: Grid, track: number, step: number): Grid {
  return grid.map((row, rowIndex) => {
    if (rowIndex !== track) return row;
    return row.map((active, stepIndex) => (stepIndex === step ? !active : active));
  });
}

export function clearGrid(grid: Grid): Grid {
  return grid.map((row) => row.map(() => false));
}

export function gridsEqual(a: Grid, b: Grid): boolean {
  return a.every((row, track) => {
    const other = b[track];
    return other !== undefined && row.length === other.length && row.every((cell, step) => other[step] === cell);
  });
}

export function normalizeName(raw: string, presets: readonly Preset[]): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ').slice(0, NAME_MAX);
  if (trimmed.length > 0) return trimmed;
  for (let index = 1; index <= 99; index += 1) {
    const candidate = `Preset ${index}`;
    const taken = presets.some((preset) => preset.name.toLowerCase() === candidate.toLowerCase());
    if (!taken) return candidate;
  }
  return 'Preset';
}

// Preset dengan nama yang sama diganti, sisanya dipertahankan, jumlah dibatasi.
export function upsertPreset(presets: readonly Preset[], preset: Preset): Preset[] {
  const others = presets.filter((item) => item.name.toLowerCase() !== preset.name.toLowerCase());
  return [preset, ...others].slice(0, MAX_PRESETS);
}
