// Bagian murni hook Gudang: reducer, peta tombol, nama arah, dan sel yang berubah untuk animasi langkah.
import { isSolved, nextLevel, resetLevel, startLevel, tryMove, undo } from './logic';
import type { GameState, Grid } from './logic';

export type Action =
  | { type: 'move'; dr: number; dc: number }
  | { type: 'undo' }
  | { type: 'reset' }
  | { type: 'next' }
  | { type: 'pick'; index: number };

export function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'move':
      return tryMove(state, action.dr, action.dc).state;
    case 'undo':
      return undo(state);
    case 'reset':
      return resetLevel(state);
    case 'next':
      return nextLevel(state);
    case 'pick':
      return startLevel(state, action.index);
    default:
      return state;
  }
}

export const SAVE_MS = 350;
export const STEP_MS = 170;
export const SWIPE_MIN = 24;

export const MOVE_KEYS: Record<string, readonly [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
  w: [-1, 0],
  W: [-1, 0],
  s: [1, 0],
  S: [1, 0],
  a: [0, -1],
  A: [0, -1],
  d: [0, 1],
  D: [0, 1],
};

export function directionName(dr: number, dc: number): string {
  if (dr < 0) return 'atas';
  if (dr > 0) return 'bawah';
  if (dc < 0) return 'kiri';
  return 'kanan';
}

export function changedKeys(before: Grid, after: Grid): Set<string> {
  const keys = new Set<string>();
  for (let r = 0; r < after.length; r += 1) {
    const a = before[r] ?? [];
    const b = after[r] ?? [];
    for (let c = 0; c < b.length; c += 1) if (a[c] !== b[c]) keys.add(`${r}-${c}`);
  }
  return keys;
}

// Pesan awal untuk pembaca layar saat level dilanjutkan dari simpanan.
export function describeLevel(state: GameState, name: string, boxes: number, targets: number, onTarget: number): string {
  if (isSolved(state.grid)) return `Level ${name} sudah selesai dalam ${state.moves} langkah.`;
  if (state.moves > 0) return `Melanjutkan level ${name}. ${onTarget} dari ${targets} kotak di target.`;
  return `Level baru: ${name}, ${boxes} kotak`;
}
