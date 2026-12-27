// Logika murni Kode: palet, penilaian pin hitam/putih, state, dan simpan-muat tervalidasi.
import { clampInt, isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';

export const PEG_COUNT = 4;
export const COLOR_COUNT = 6;
export const MAX_GUESSES = 10;

export type GameStatus = 'playing' | 'won' | 'lost';

export interface GuessRow {
  colors: number[];
  black: number;
  white: number;
}

export interface Stats {
  played: number;
  won: number;
  lost: number;
  best: number; // tebakan paling sedikit saat menang, 0 bila belum pernah menang
}

export interface GameState {
  secret: number[];
  guesses: GuessRow[];
  current: number[];
  selected: number; // indeks slot terpilih, -1 bila menambah di ujung atau tanpa pilihan
  status: GameStatus;
  stats: Stats;
}

export interface PegColor {
  id: number;
  name: string;
  letter: string;
  bg: string;
  ink: string;
}

export const EMPTY_STATS: Stats = { played: 0, won: 0, lost: 0, best: 0 };

export const SAVE_KEY = 'game.mastermind-codebreaker.v1';
export const SAVE_VERSION = 1;

// Enam warna dengan kontras tinggi dan huruf inisial agar tidak bergantung pada warna saja.
export const PALETTE: readonly PegColor[] = [
  { id: 0, name: 'Merah', letter: 'M', bg: '#c81e1e', ink: '#ffffff' },
  { id: 1, name: 'Biru', letter: 'B', bg: '#1d4ed8', ink: '#ffffff' },
  { id: 2, name: 'Kuning', letter: 'K', bg: '#f5c400', ink: '#1c1917' },
  { id: 3, name: 'Hijau', letter: 'H', bg: '#15803d', ink: '#ffffff' },
  { id: 4, name: 'Ungu', letter: 'U', bg: '#7e22ce', ink: '#ffffff' },
  { id: 5, name: 'Oranye', letter: 'O', bg: '#ea580c', ink: '#1c1917' },
];

export function colorAt(id: number): PegColor | undefined {
  return PALETTE[id];
}

export function colorName(id: number): string {
  return colorAt(id)?.name ?? 'tidak dikenal';
}

export function colorLetter(id: number): string {
  return colorAt(id)?.letter ?? '?';
}

export function isColor(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < COLOR_COUNT;
}

export function isValidGuess(colors: readonly number[]): boolean {
  return colors.length === PEG_COUNT && colors.every(isColor);
}

export function randomSecret(rng: () => number = Math.random): number[] {
  return Array.from({ length: PEG_COUNT }, () => Math.min(COLOR_COUNT - 1, Math.max(0, Math.floor(rng() * COLOR_COUNT))));
}

// Hitam: warna dan posisi tepat. Putih: warna ada tetapi posisi salah, dihitung per warna
// setelah pin hitam dicabut sehingga duplikat tidak dihitung dua kali.
export function scoreGuess(secret: readonly number[], guess: readonly number[]): { black: number; white: number } {
  if (!isValidGuess(secret) || !isValidGuess(guess)) {
    throw new RangeError('Kode butuh empat warna yang valid (0 sampai 5).');
  }
  const secretLeft: number[] = new Array<number>(COLOR_COUNT).fill(0);
  const guessLeft: number[] = new Array<number>(COLOR_COUNT).fill(0);
  let black = 0;
  for (let i = 0; i < PEG_COUNT; i += 1) {
    const s = secret[i] ?? 0;
    const g = guess[i] ?? 0;
    if (s === g) black += 1;
    else {
      secretLeft[s] = (secretLeft[s] ?? 0) + 1;
      guessLeft[g] = (guessLeft[g] ?? 0) + 1;
    }
  }
  let white = 0;
  for (let c = 0; c < COLOR_COUNT; c += 1) {
    white += Math.min(secretLeft[c] ?? 0, guessLeft[c] ?? 0);
  }
  return { black, white };
}

export function freshGame(secret: number[], stats: Stats = EMPTY_STATS): GameState {
  return { secret: secret.slice(0, PEG_COUNT), guesses: [], current: [], selected: -1, status: 'playing', stats: { ...stats } };
}

export function newGame(state: GameState, rng: () => number = Math.random): GameState {
  return freshGame(randomSecret(rng), state.stats);
}

export function addColor(state: GameState, color: number): GameState {
  if (state.status !== 'playing' || !isColor(color)) return state;
  if (state.selected >= 0 && state.selected < state.current.length) {
    if (state.current[state.selected] === color) return state;
    const next = state.current.slice();
    next[state.selected] = color;
    return { ...state, current: next, selected: -1 };
  }
  if (state.current.length >= PEG_COUNT) return state;
  return { ...state, current: [...state.current, color], selected: -1 };
}

export function removePeg(state: GameState): GameState {
  if (state.status !== 'playing') return state;
  if (state.selected >= 0 && state.selected < state.current.length) {
    const next = state.current.filter((_, index) => index !== state.selected);
    return { ...state, current: next, selected: -1 };
  }
  if (state.current.length === 0) return state;
  return { ...state, current: state.current.slice(0, -1), selected: -1 };
}

export function selectSlot(state: GameState, index: number): GameState {
  if (state.status !== 'playing') return state;
  const slot = clampInt(index, -1, Math.max(-1, state.current.length - 1), -1);
  if (slot === state.selected) return state;
  return { ...state, selected: slot };
}

export function submitGuess(state: GameState, colors: readonly number[]): GameState {
  if (state.status !== 'playing' || !isValidGuess(colors)) return state;
  const { black, white } = scoreGuess(state.secret, colors);
  const guesses: GuessRow[] = [...state.guesses, { colors: colors.slice(), black, white }];
  const won = black === PEG_COUNT;
  const lost = !won && guesses.length >= MAX_GUESSES;
  const status: GameStatus = won ? 'won' : lost ? 'lost' : 'playing';
  const used = guesses.length;
  const stats: Stats = {
    played: state.stats.played + (won || lost ? 1 : 0),
    won: state.stats.won + (won ? 1 : 0),
    lost: state.stats.lost + (lost ? 1 : 0),
    best: won ? (state.stats.best > 0 ? Math.min(state.stats.best, used) : used) : state.stats.best,
  };
  return { ...state, guesses, current: [], selected: -1, status, stats };
}

export function feedbackText(row: { black: number; white: number }): string {
  return `${row.black} hitam, ${row.white} putih`;
}

export function guessText(colors: readonly number[]): string {
  return colors.map(colorName).join(', ');
}

/* ---------- Validasi simpan ---------- */

function toColors(value: unknown, exact: boolean): number[] | null {
  if (!Array.isArray(value) || value.length > PEG_COUNT) return null;
  if (exact && value.length !== PEG_COUNT) return null;
  const out: number[] = [];
  for (const item of value) {
    if (!isColor(item)) return null;
    out.push(item);
  }
  return out;
}

function toGuesses(value: unknown): GuessRow[] | null {
  if (!Array.isArray(value) || value.length > MAX_GUESSES) return null;
  const out: GuessRow[] = [];
  for (const item of value) {
    if (!isRecord(item)) return null;
    const colors = toColors(item.colors, true);
    if (!colors) return null;
    const black = clampInt(item.black, 0, PEG_COUNT, -1);
    const white = clampInt(item.white, 0, PEG_COUNT, -1);
    if (black < 0 || white < 0 || black + white > PEG_COUNT) return null;
    out.push({ colors, black, white });
  }
  return out;
}

function toStats(value: unknown): Stats {
  if (!isRecord(value)) return { ...EMPTY_STATS };
  const played = clampInt(value.played, 0, 1_000_000, 0);
  const won = Math.min(played, clampInt(value.won, 0, 1_000_000, 0));
  const lost = Math.min(played - won, clampInt(value.lost, 0, 1_000_000, 0));
  return { played, won, lost, best: clampInt(value.best, 0, MAX_GUESSES, 0) };
}

export function parseSave(value: unknown): GameState | null {
  if (!isRecord(value)) return null;
  const secret = toColors(value.secret, true);
  const guesses = toGuesses(value.guesses);
  const current = toColors(value.current, false);
  if (!secret || !guesses || !current) return null;
  const solvedIndex = guesses.findIndex((row) => row.black === PEG_COUNT);
  for (let i = 0; i < guesses.length; i += 1) {
    const row = guesses[i];
    if (!row) continue;
    const real = scoreGuess(secret, row.colors);
    if (real.black !== row.black || real.white !== row.white) return null;
    if (solvedIndex >= 0 && i > solvedIndex) return null;
  }
  const status: GameStatus = solvedIndex >= 0 ? 'won' : guesses.length >= MAX_GUESSES ? 'lost' : 'playing';
  if (status !== 'playing' && current.length > 0) return null;
  return {
    secret,
    guesses,
    current: status === 'playing' ? current : [],
    selected: status === 'playing' ? clampInt(value.selected, -1, Math.max(-1, current.length - 1), -1) : -1,
    status,
    stats: toStats(value.stats),
  };
}

function isSavedState(value: unknown): value is GameState {
  return parseSave(value) !== null;
}

export function loadGame(): GameState {
  const data = unpackSave<GameState>(readStorageRaw(SAVE_KEY), SAVE_VERSION, isSavedState);
  const safe = data ? parseSave(data) : null;
  return safe ?? freshGame(randomSecret(), EMPTY_STATS);
}

export function saveGame(state: GameState): void {
  writeStorageRaw(SAVE_KEY, packSave(state, SAVE_VERSION));
}
