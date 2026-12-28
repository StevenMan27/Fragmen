// Logika murni Gema: pola cahaya, giliran input, rekor, dan simpan-muat tervalidasi.
import { isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';

export const SAVE_KEY = 'game.sequence-echo.v1';
export const SAVE_VERSION = 1;
export const PAD_COUNT = 4;
export const SHOW_MS = 550;
export const GAP_MS = 220;
// Satu nada per tombol: tombol 1 paling rendah, tombol 4 paling tinggi.
const PAD_FREQS: readonly number[] = [330, 392, 494, 587];
const MAX_ROUND = 99;

export type Phase = 'show' | 'input' | 'done';

export interface GameState {
  // sequence dan input memakai indeks tombol 0 sampai 3 (tombol 1 sampai 4 bagi pemain).
  sequence: number[];
  input: number[];
  round: number;
  phase: Phase;
  started: boolean;
  best: number;
  record: boolean;
  wrongPad: number | null;
}

const PHASES: readonly Phase[] = ['show', 'input', 'done'];

export function freshState(): GameState {
  return { sequence: [], input: [], round: 0, phase: 'show', started: false, best: 0, record: false, wrongPad: null };
}

function rollPad(rng: () => number): number {
  const raw = rng();
  const roll = Number.isFinite(raw) ? Math.min(0.999999, Math.max(0, raw)) : 0;
  return Math.floor(roll * PAD_COUNT);
}

function patternFor(round: number, rng: () => number): number[] {
  return Array.from({ length: round }, () => rollPad(rng));
}

// Ronde 1 mulai dengan satu langkah; ronde berikutnya mengulang pola lama lalu menambah satu langkah di ujung.
export function startGame(state: GameState, rng: () => number = Math.random): GameState {
  if (state.started) return state;
  const round = 1;
  return {
    ...state,
    sequence: patternFor(round, rng),
    input: [],
    round,
    phase: 'show',
    started: true,
    record: false,
    wrongPad: null,
  };
}

// Pola selesai ditampilkan: pemain mendapat giliran mengulang dari langkah pertama.
export function showDone(state: GameState): GameState {
  if (state.phase !== 'show' || !state.started) return state;
  return { ...state, phase: 'input', input: [] };
}

function isPad(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value < PAD_COUNT;
}

// Satu tekanan tombol saat fase input. Selama langkah masih cocok, input tetap prefix sequence.
export function pressPad(state: GameState, pad: number, rng: () => number = Math.random): GameState {
  if (state.phase !== 'input' || !state.started || !isPad(pad)) return state;
  const expected = state.sequence[state.input.length];
  if (expected === undefined) return state;
  if (pad !== expected) {
    const record = state.round - 1 > state.best;
    // Tombol yang salah tidak masuk input agar input selalu awalan sah dari sequence.
    return {
      ...state,
      phase: 'done',
      best: record ? state.round - 1 : state.best,
      record,
      wrongPad: pad,
    };
  }
  const input = [...state.input, pad];
  if (input.length < state.sequence.length) return { ...state, input };
  // Di ronde puncak pola diulang tanpa memanjang agar panjang sequence selalu sama dengan nomor ronde.
  if (state.round >= MAX_ROUND) return { ...state, input: [], phase: 'show', wrongPad: null };
  return {
    ...state,
    sequence: [...state.sequence, rollPad(rng)],
    input: [],
    round: state.round + 1,
    phase: 'show',
    wrongPad: null,
  };
}

// Main lagi setelah kalah: ronde 1 dengan pola baru, rekor dan penanda rekor lama dibersihkan.
export function restartGame(state: GameState, rng: () => number = Math.random): GameState {
  return startGame({ ...state, started: false, phase: 'show', input: [], record: false, wrongPad: null }, rng);
}

export function resetStats(_state: GameState): GameState {
  return freshState();
}

// State yang tersimpan di tengah ronde (show atau input) diulang dari awal ronde itu: pola tetap, input dikosongkan.
export function restoreState(state: GameState): GameState {
  if (!state.started || state.phase === 'done') return state;
  return { ...state, phase: 'show', input: [], wrongPad: null };
}

export function freqFor(pad: number): number {
  return PAD_FREQS[pad] ?? 330;
}

export function patternAnnounce(state: GameState): string {
  return `Ronde ${state.round}. Perhatikan pola ${state.sequence.length} langkah.`;
}

// Pengumuman awal saat papan baru dimuat: siap, lanjut ronde tersimpan, atau hasil kalah terakhir.
export function initialAnnounce(state: GameState): string {
  if (state.phase === 'done' && state.started) {
    return state.record ? `Rekor baru: ronde ${state.best}.` : `Kalah di ronde ${state.round}. Rekor ronde ${state.best}.`;
  }
  if (state.started) return patternAnnounce(state);
  if (state.best > 0) return `Gema siap. Rekor ronde ${state.best}. Tekan mulai untuk melihat pola.`;
  return 'Gema siap. Tekan mulai untuk melihat pola.';
}

function parsePad(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value >= PAD_COUNT) return null;
  return value;
}

function parsePattern(value: unknown): number[] | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_ROUND) return null;
  const out: number[] = [];
  for (const item of value) {
    const pad = parsePad(item);
    if (pad === null) return null;
    out.push(pad);
  }
  return out;
}

// Semua tipe, rentang, dan kecocokan antar-bidang divalidasi sebelum ada yang dipakai; tidak ada clamp diam-diam.
export function parseSave(value: unknown): GameState | null {
  if (!isRecord(value)) return null;
  const phase = value.phase;
  if (typeof phase !== 'string' || !PHASES.includes(phase as Phase)) return null;
  const best = value.best;
  if (typeof best !== 'number' || !Number.isInteger(best) || best < 0 || best > MAX_ROUND) return null;
  const started = value.started;
  const record = value.record;
  if (typeof started !== 'boolean' || typeof record !== 'boolean') return null;
  const round = value.round;
  const rawSequence = value.sequence;
  const rawInput = value.input;
  if (!Array.isArray(rawSequence) || !Array.isArray(rawInput)) return null;
  let wrongPad: number | null = null;
  if (value.wrongPad !== null) {
    wrongPad = parsePad(value.wrongPad);
    if (wrongPad === null) return null;
  }
  // State idle yang tersimpan (misalnya sesudah reset) hanya sah bila kosong: ronde 0, belum mulai, tanpa penanda kalah atau rekor.
  if (!started) {
    if (phase !== 'show' || record || wrongPad !== null || round !== 0) return null;
    if (rawSequence.length !== 0 || rawInput.length !== 0) return null;
    return { sequence: [], input: [], round: 0, phase: 'show', started: false, best, record: false, wrongPad: null };
  }
  if (typeof round !== 'number' || !Number.isInteger(round) || round < 1 || round > MAX_ROUND) return null;
  const sequence = parsePattern(rawSequence);
  if (sequence === null || sequence.length !== round) return null;
  if (rawInput.length > sequence.length) return null;
  const input: number[] = [];
  for (let index = 0; index < rawInput.length; index += 1) {
    const pad = parsePad(rawInput[index]);
    if (pad === null || pad !== sequence[index]) return null;
    input.push(pad);
  }
  if (phase === 'show' && (input.length !== 0 || wrongPad !== null)) return null;
  // Rekor lama boleh lebih tinggi dari ronde yang sedang dimainkan setelah Main lagi.
  if (phase === 'input' && (input.length >= sequence.length || wrongPad !== null)) return null;
  if (phase === 'done') {
    if (wrongPad === null || input.length >= sequence.length) return null;
    if (best < round - 1) return null;
    // Tombol yang disebut salah tidak boleh sama dengan langkah berikutnya.
    if (sequence[input.length] === wrongPad) return null;
    // Rekor baru hanya terjadi bila ronde sebelumnya mengalahkan rekor lama yang minimal 0.
    if (record && (best !== round - 1 || best < 1)) return null;
  }
  if (phase !== 'done' && record) return null;
  return { sequence, input, round, phase: phase as Phase, started: true, best, record, wrongPad };
}

function isSavedState(value: unknown): value is GameState {
  return parseSave(value) !== null;
}

export function loadGame(): GameState {
  const data = unpackSave<GameState>(readStorageRaw(SAVE_KEY), SAVE_VERSION, isSavedState);
  return (data ? parseSave(data) : null) ?? freshState();
}

export function saveGame(state: GameState): void {
  writeStorageRaw(SAVE_KEY, packSave(state, SAVE_VERSION));
}
