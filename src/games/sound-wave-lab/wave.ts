import { formatNumber } from '../../engine/format';
import { clampFinite, clampInt, isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';

// Getar: matematika gelombang murni. Tidak menyentuh React atau DOM saat diimpor.

export type WaveKind = 'sine' | 'square' | 'saw';

export type VoiceState = 'diam' | 'berbunyi' | 'dijeda';

export interface WaveParams {
  freq: number;
  amp: number;
  wave: WaveKind;
}

export interface LoadedWave extends WaveParams {
  fresh: boolean;
}

interface WaveSave {
  freq: number;
  amp: number;
  wave: WaveKind;
}

export const MIN_FREQ = 40;
export const MAX_FREQ = 1000;
export const FREQ_STEP = 5;
export const MIN_AMP = 0;
export const MAX_AMP = 1;
export const DEFAULT_PARAMS: WaveParams = { freq: 220, amp: 0.5, wave: 'sine' };

// Gelombang kedua hanya digambar: 1,5 kali frekuensi, 60 persen amplitudo gelombang pertama.
export const SECOND_RATIO = 1.5;
export const SECOND_GAIN = 0.6;
export const DISPLAY_SCALE = 1 / (1 + SECOND_GAIN);

// Osiloskop menampilkan jendela waktu tetap, jadi frekuensi tinggi tampak lebih rapat.
export const TIME_WINDOW = 0.03;
export const DRIFT = 0.5;

export const SPECTRUM_BINS = 32;
export const SPECTRUM_MAX_HZ = 2400;

const SAVE_KEY = 'game.sound-wave-lab.v1';
const SAVE_VERSION = 1;

export const WAVES: readonly { id: WaveKind; label: string; note: string }[] = [
  { id: 'sine', label: 'Sinus', note: 'Nada murni tanpa harmonik' },
  { id: 'square', label: 'Kotak', note: 'Rongga, hanya harmonik ganjil' },
  { id: 'saw', label: 'Gergaji', note: 'Terang, semua harmonik ikut' },
];

export const WAVE_NAME: Readonly<Record<WaveKind, string>> = { sine: 'Sinus', square: 'Kotak', saw: 'Gergaji' };

export function isWaveKind(value: unknown): value is WaveKind {
  return value === 'sine' || value === 'square' || value === 'saw';
}

// Nilai satu siklus penuh dalam satuan -1 sampai 1; `cycles` boleh pecahan dan negatif.
export function oscillate(kind: WaveKind, cycles: number): number {
  const frac = cycles - Math.floor(cycles);
  if (kind === 'square') return frac < 0.5 ? 1 : -1;
  if (kind === 'saw') return 2 * frac - 1;
  return Math.sin(2 * Math.PI * cycles);
}

export function samplePrimary(params: WaveParams, seconds: number): number {
  return params.amp * oscillate(params.wave, params.freq * seconds);
}

export function sampleSecondary(params: WaveParams, seconds: number): number {
  return SECOND_GAIN * params.amp * oscillate(params.wave, params.freq * SECOND_RATIO * seconds);
}

// Superposisi: jumlah kedua gelombang di titik waktu yang sama.
export function sampleSum(params: WaveParams, seconds: number): number {
  return samplePrimary(params, seconds) + sampleSecondary(params, seconds);
}

const HARMONICS: Readonly<Record<WaveKind, (n: number) => number>> = {
  sine: (n) => (n === 1 ? 1 : 0),
  square: (n) => (n % 2 === 1 ? 1 / n : 0),
  saw: (n) => 1 / n,
};

// Spektrum harmonik dari jumlah kedua gelombang, dinormalkan 0 sampai 1 per bin.
export function spectrumBars(kind: WaveKind, freq: number, amp: number): number[] {
  const bars: number[] = new Array<number>(SPECTRUM_BINS).fill(0);
  if (!Number.isFinite(freq) || freq <= 0 || !Number.isFinite(amp) || amp <= 0) return bars;
  const weightOf = HARMONICS[kind];
  const binOf = (hz: number) => Math.min(SPECTRUM_BINS - 1, Math.floor((hz / SPECTRUM_MAX_HZ) * SPECTRUM_BINS));
  const raise = (hz: number, level: number) => {
    if (hz > SPECTRUM_MAX_HZ) return;
    const index = binOf(hz);
    bars[index] = Math.max(bars[index] ?? 0, level);
  };
  const top = Math.min(256, Math.max(1, Math.ceil(SPECTRUM_MAX_HZ / (freq * SECOND_RATIO))));
  for (let n = 1; n <= top; n += 1) {
    const weight = weightOf(n);
    if (weight <= 0) continue;
    raise(n * freq, amp * weight);
    raise(n * freq * SECOND_RATIO, amp * SECOND_GAIN * weight);
  }
  return bars.map((value) => Math.min(1, value));
}

export type KeyIntent =
  | { kind: 'toggle' }
  | { kind: 'reset' }
  | { kind: 'guide' }
  | { kind: 'wave'; wave: WaveKind }
  | { kind: 'freq'; dir: number }
  | { kind: 'amp'; dir: number };

export interface KeyContext {
  dialog: boolean;
  typing: boolean;
  slider: boolean;
  control: boolean;
  repeat: boolean;
  shift: boolean;
}

// Membaca tombol global tanpa menyentuh state: Spasi putar atau jeda, 1 2 3 bentuk gelombang,
// R reset, ? panduan, panah mengatur frekuensi, Shift dan panah mengatur amplitudo.
export function keyIntent(key: string, ctx: KeyContext): KeyIntent | null {
  if (ctx.dialog || ctx.typing) return null;
  if (key === '?') return ctx.repeat ? null : { kind: 'guide' };
  if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown') {
    if (ctx.slider) return null;
    const dir = key === 'ArrowRight' || key === 'ArrowUp' ? 1 : -1;
    return ctx.shift ? { kind: 'amp', dir } : { kind: 'freq', dir };
  }
  if (ctx.repeat) return null;
  if (key === ' ' || key === 'Spacebar') return ctx.control ? null : { kind: 'toggle' };
  if (key === 'r' || key === 'R') return { kind: 'reset' };
  if (key === '1' || key === '2' || key === '3') {
    const kind = WAVES[Number(key) - 1]?.id;
    return kind ? { kind: 'wave', wave: kind } : null;
  }
  return null;
}

export function keyContext(target: EventTarget | null, shift: boolean, repeat: boolean): KeyContext {
  const el = target instanceof HTMLElement ? target : null;
  const tag = el?.tagName ?? '';
  const input = el instanceof HTMLInputElement ? el : null;
  return {
    dialog: el !== null && el.closest('dialog') !== null,
    typing: el !== null && (el.isContentEditable || tag === 'TEXTAREA' || tag === 'SELECT' || (input !== null && input.type !== 'range')),
    slider: input !== null && input.type === 'range',
    control: el !== null && el.closest('button, a, input, select, textarea, summary') !== null,
    repeat,
    shift,
  };
}

// Pengumum aria-live: teks sama tetap dibaca ulang lewat spasi ekor, perubahan beruntun ditahan.
export interface Announcer {
  say: (text: string, now: boolean) => void;
  dispose: () => void;
}

export function createAnnouncer(emit: (text: string) => void, delayMs = 900): Announcer {
  let lastAt = 0;
  let timer = 0;
  let next = '';
  const say = (text: string, now: boolean): void => {
    next = text;
    if (now) {
      window.clearTimeout(timer);
      timer = 0;
      // Spasi bergantian membuat teks yang sama diumumkan lagi.
      lastAt = performance.now();
      emit(next);
      return;
    }
    if (timer) return;
    const wait = Math.max(0, delayMs - (performance.now() - lastAt));
    timer = window.setTimeout(() => {
      timer = 0;
      lastAt = performance.now();
      emit(next);
    }, wait);
  };
  const dispose = (): void => {
    window.clearTimeout(timer);
    timer = 0;
  };
  return { say, dispose };
}

// Level dalam desibel, dengan lantai -60 dB supaya amplitudo nol tetap terbaca.
export function decibel(amp: number): number {
  return 20 * Math.log10(Math.max(Math.abs(amp), 1e-3));
}

export function normalizeFreq(value: number): number {
  const rounded = Math.round(value / FREQ_STEP) * FREQ_STEP;
  return clampInt(rounded, MIN_FREQ, MAX_FREQ, DEFAULT_PARAMS.freq);
}

export function normalizeAmp(value: number): number {
  return Math.round(clampFinite(value, MIN_AMP, MAX_AMP, DEFAULT_PARAMS.amp) * 100) / 100;
}

export function formatHz(freq: number): string {
  return `${formatNumber(freq)} Hz`;
}

export function formatAmpPercent(amp: number): string {
  return `${formatNumber(Math.round(amp * 100))}%`;
}

// Satu kalimat untuk pembaca layar dan pengumuman status.
export function paramLine(params: WaveParams): string {
  const percent = formatNumber(Math.round(params.amp * 100));
  return `Frekuensi ${formatNumber(params.freq)} Hz, amplitudo ${percent} persen, gelombang ${WAVE_NAME[params.wave].toLowerCase()}.`;
}

function isWaveSave(value: unknown): value is WaveSave {
  if (!isRecord(value)) return false;
  if (typeof value.freq !== 'number' || !Number.isFinite(value.freq)) return false;
  if (typeof value.amp !== 'number' || !Number.isFinite(value.amp)) return false;
  return isWaveKind(value.wave);
}

// Hanya parameter yang disimpan; status putar tidak pernah ikut tersimpan.
export function loadWave(): LoadedWave {
  const raw = readStorageRaw(SAVE_KEY);
  const saved = unpackSave<WaveSave>(raw, SAVE_VERSION, isWaveSave);
  if (!saved) return { ...DEFAULT_PARAMS, fresh: true };
  return { freq: normalizeFreq(saved.freq), amp: normalizeAmp(saved.amp), wave: saved.wave, fresh: false };
}

export function saveWave(params: WaveParams): void {
  const data: WaveSave = {
    freq: normalizeFreq(params.freq),
    amp: normalizeAmp(params.amp),
    wave: isWaveKind(params.wave) ? params.wave : DEFAULT_PARAMS.wave,
  };
  writeStorageRaw(SAVE_KEY, packSave(data, SAVE_VERSION));
}
