// State, validasi simpan, dan aturan main Museum Gelap.
import { clampInt, isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';
import { EXHIBITS, TOTAL_ROOMS, exhibitAt, wingAt } from './exhibits';
import type { MuseumSave, MuseumView } from './types';

export const SAVE_KEY = 'game.dark-patterns-museum.v1';
export const SAVE_VERSION = 1;

const IDS = new Set<string>(EXHIBITS.map((item) => item.id));

export function freshSave(): MuseumSave {
  return { view: 'gallery', index: 0, visited: [], quizAnswer: {}, picks: {} };
}

function isView(value: unknown): value is MuseumView {
  return value === 'gallery' || value === 'room' || value === 'done';
}

function isMuseumSave(value: unknown): value is MuseumSave {
  if (!isRecord(value) || !isView(value.view)) return false;
  if (typeof value.index !== 'number' || !Number.isInteger(value.index) || value.index < 0 || value.index >= TOTAL_ROOMS) return false;
  if (!Array.isArray(value.visited) || value.visited.length > TOTAL_ROOMS) return false;
  if (!value.visited.every((id): id is string => typeof id === 'string' && IDS.has(id))) return false;
  if (!isRecord(value.quizAnswer)) return false;
  for (const key of Object.keys(value.quizAnswer)) {
    if (!IDS.has(key) || typeof value.quizAnswer[key] !== 'boolean') return false;
  }
  if (!isRecord(value.picks)) return false;
  for (const key of Object.keys(value.picks)) {
    const pick = value.picks[key];
    if (!IDS.has(key) || typeof pick !== 'number' || !Number.isInteger(pick) || pick < 0 || pick > 2) return false;
  }
  return true;
}

export function loadMuseum(): MuseumSave {
  const raw = readStorageRaw(SAVE_KEY);
  const data = unpackSave<MuseumSave>(raw, SAVE_VERSION, isMuseumSave);
  if (!data) return freshSave();
  const safe: MuseumSave = {
    view: data.view,
    index: clampInt(data.index, 0, TOTAL_ROOMS - 1, 0),
    visited: Array.from(new Set(data.visited)),
    quizAnswer: { ...data.quizAnswer },
    picks: { ...data.picks },
  };
  if (safe.view === 'done' && safe.visited.length < TOTAL_ROOMS) safe.view = 'gallery';
  return safe;
}

export function saveMuseum(state: MuseumSave): void {
  writeStorageRaw(SAVE_KEY, packSave(state, SAVE_VERSION));
}

export type MuseumAction =
  | { type: 'open'; index: number }
  | { type: 'next' }
  | { type: 'prev' }
  | { type: 'gallery' }
  | { type: 'done' }
  | { type: 'answer'; id: string; pick: number; correct: boolean }
  | { type: 'reset' };

export function museumReducer(state: MuseumSave, action: MuseumAction): MuseumSave {
  if (action.type === 'open') {
    const index = clampInt(action.index, 0, TOTAL_ROOMS - 1, 0);
    const exhibit = exhibitAt(index);
    const visited = state.visited.includes(exhibit.id) ? state.visited : [...state.visited, exhibit.id];
    return { ...state, view: 'room', index, visited };
  }
  if (action.type === 'next') {
    if (state.index >= TOTAL_ROOMS - 1) return { ...state, view: 'done' };
    const index = state.index + 1;
    const exhibit = exhibitAt(index);
    const visited = state.visited.includes(exhibit.id) ? state.visited : [...state.visited, exhibit.id];
    return { ...state, view: 'room', index, visited };
  }
  if (action.type === 'prev') {
    const index = Math.max(0, state.index - 1);
    const exhibit = exhibitAt(index);
    const visited = state.visited.includes(exhibit.id) ? state.visited : [...state.visited, exhibit.id];
    return { ...state, view: 'room', index, visited };
  }
  if (action.type === 'gallery') return { ...state, view: 'gallery' };
  if (action.type === 'done') return { ...state, view: 'done' };
  if (action.type === 'answer') {
    if (state.quizAnswer[action.id] !== undefined || action.pick < 0 || action.pick > 2) return state;
    return {
      ...state,
      quizAnswer: { ...state.quizAnswer, [action.id]: action.correct },
      picks: { ...state.picks, [action.id]: action.pick },
    };
  }
  return freshSave();
}

export interface MuseumStats {
  visited: number;
  answered: number;
  correct: number;
  percent: number;
}

export function museumStats(state: MuseumSave): MuseumStats {
  const values = Object.values(state.quizAnswer);
  const answered = values.length;
  const correct = values.filter(Boolean).length;
  return {
    visited: state.visited.length,
    answered,
    correct,
    percent: answered > 0 ? Math.round((correct / answered) * 100) : 0,
  };
}

export function roomCountLabel(index: number): string {
  return `Ruang ${index + 1} dari ${TOTAL_ROOMS}: ${exhibitAt(index).name}`;
}

export interface WingGroup { name: string; rooms: number[] }

// Sayap dikelompokkan berurutan dari wingAt agar galeri tampil sebagai tiga dinding.
export function wingGroups(): WingGroup[] {
  const groups: WingGroup[] = [];
  for (let index = 0; index < TOTAL_ROOMS; index += 1) {
    const name = wingAt(index);
    const last = groups[groups.length - 1];
    if (last && last.name === name) last.rooms.push(index);
    else groups.push({ name, rooms: [index] });
  }
  return groups;
}

export function doneMark(correct: boolean | undefined): string {
  if (correct === true) return 'Benar';
  if (correct === false) return 'Belum tepat';
  return 'Belum dijawab';
}
