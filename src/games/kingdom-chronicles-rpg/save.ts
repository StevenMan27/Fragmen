// Simpanan Kerajaan: seluruh pemerintahan, kronik, dan ahli waris disimpan utuh.
import { clampInt, isRecord, isStringArray, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';
import { SEASONS, TARGET_YEARS, TAX_LEVELS, drawEvent, freshGame, rngFor } from './dynasty';
import { eventById } from './events';
import type { EndingKind, GameState, Tone } from './types';

export const SAVE_KEY = 'game.kingdom-chronicles-rpg.v1';
export const SAVE_VERSION = 1;

const PHASES = ['keputusan', 'hasil', 'selesai'] as const;
const TONES = ['baik', 'buruk', 'netral'] as const;
const ENDINGS: readonly EndingKind[] = ['jaya', 'stabil', 'rapuh', 'rakyat', 'bangkrut', 'takhta'];
const NUM_KEYS = ['year', 'kas', 'rakyat', 'pangan', 'pasukan', 'iman', 'utang', 'pajak', 'decisions', 'nextId'] as const;

const isNum = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const isStr = (value: unknown): value is string => typeof value === 'string';
const oneOf = <T extends string>(value: unknown, list: readonly T[]): value is T =>
  typeof value === 'string' && (list as readonly string[]).includes(value);

function isMonarch(value: unknown): boolean {
  return isRecord(value) && isStr(value.name) && isNum(value.age) && isNum(value.reign);
}

function isHeir(value: unknown): boolean {
  return value === null || (isRecord(value) && isStr(value.name) && isNum(value.age) && isStr(value.trait));
}

function isLogEntry(value: unknown): boolean {
  return (
    isRecord(value) &&
    isNum(value.id) &&
    isNum(value.year) &&
    oneOf(value.season, SEASONS) &&
    isStr(value.text) &&
    oneOf(value.tone, TONES)
  );
}

function isOutcome(value: unknown): boolean {
  return value === null || (isRecord(value) && isStr(value.label) && isStr(value.text) && isRecord(value.effect));
}

function isGameState(value: unknown): value is GameState {
  if (!isRecord(value)) return false;
  return (
    isStr(value.house) &&
    NUM_KEYS.every((key) => isNum(value[key])) &&
    oneOf(value.season, SEASONS) &&
    oneOf(value.phase, PHASES) &&
    isMonarch(value.monarch) &&
    isHeir(value.heir) &&
    isStr(value.eventId) &&
    isStringArray(value.recent) &&
    isStringArray(value.notes) &&
    Array.isArray(value.log) &&
    value.log.length <= 120 &&
    value.log.every(isLogEntry) &&
    isOutcome(value.outcome) &&
    (value.phase !== 'hasil' || value.outcome !== null) &&
    (value.ending === null ? value.phase !== 'selesai' : oneOf(value.ending, ENDINGS) && value.phase === 'selesai') &&
    isStr(value.endingText)
  );
}

export function loadGame(): GameState {
  const data = unpackSave<GameState>(readStorageRaw(SAVE_KEY), SAVE_VERSION, isGameState);
  if (!data) return freshGame();
  const fixed: GameState = {
    ...data,
    kas: clampInt(data.kas, 0, 99999, 0),
    rakyat: clampInt(data.rakyat, 0, 100, 0),
    pangan: clampInt(data.pangan, 0, 150, 0),
    pasukan: clampInt(data.pasukan, 0, 100, 0),
    iman: clampInt(data.iman, 0, 100, 0),
    utang: clampInt(data.utang, 0, 99999, 0),
    pajak: TAX_LEVELS.includes(data.pajak) ? data.pajak : 30,
    year: clampInt(data.year, 1, TARGET_YEARS, 1),
  };
  if (fixed.phase !== 'selesai' && !eventById(fixed.eventId)) {
    const drawn = drawEvent(fixed, rngFor(fixed, 'muat'));
    if (drawn) return { ...fixed, ...drawn, phase: 'keputusan', outcome: null };
  }
  return fixed;
}

export function saveGame(state: GameState): void {
  writeStorageRaw(SAVE_KEY, packSave(state, SAVE_VERSION));
}

/* ---------- Kronik dan akhir pemerintahan ---------- */

export const ENDING_TITLE: Record<EndingKind, string> = {
  jaya: 'Zaman keemasan',
  stabil: 'Takhta yang tegak',
  rapuh: 'Bertahan dengan luka',
  rakyat: 'Rakyat meninggalkan takhta',
  bangkrut: 'Kas dan kepercayaan habis',
  takhta: 'Takhta tanpa pewaris',
};

export const ENDING_TEXT: Record<EndingKind, string> = {
  jaya: 'Seratus tahun berlalu. Wangsa Cendana dikenang sebagai zaman keemasan: lumbung penuh, kuil hidup, dan rakyat mencintai takhta.',
  stabil: 'Seratus tahun berlalu. Kerajaan berdiri tegak meski badai datang silih berganti. Dinasti ini layak dilanjutkan.',
  rapuh: 'Seratus tahun berlalu. Takhta masih berdiri, tetapi retakan terlihat di mana-mana. Generasi berikutnya harus berhati-hati.',
  rakyat: 'Rakyat kehilangan kepercayaan dan meninggalkan kerajaan. Tanpa mereka, takhta hanyalah batu dingin.',
  bangkrut: 'Utang menumpuk hingga tak seorang pun mau meminjamkan koin. Kas kerajaan kosong dan istana sepi.',
  takhta: 'Raja wafat tanpa pewaris yang cukup umur. Para bangsawan berebut takhta dan kerajaan terpecah.',
};

export function endingTone(ending: EndingKind): Tone {
  if (ending === 'jaya' || ending === 'stabil') return 'baik';
  if (ending === 'rapuh') return 'netral';
  return 'buruk';
}

export function gradeReign(state: GameState): EndingKind {
  const score =
    state.rakyat + state.iman + Math.round(state.pasukan / 2) +
    Math.round(state.kas / 10) - Math.round(state.utang / 10);
  if (state.rakyat >= 75 && state.iman >= 70 && state.utang <= 20 && score >= 190) return 'jaya';
  if (state.rakyat >= 50 && state.iman >= 45 && score >= 140) return 'stabil';
  return 'rapuh';
}

export function isDefeat(ending: EndingKind | null): boolean {
  return ending === 'rakyat' || ending === 'bangkrut' || ending === 'takhta';
}
