// Logika murni Wilayah: papan heksagon 7 x 7, sambungan kiri-kanan dan atas-bawah, undo, serta simpan-muat tervalidasi.
import { clampInt, isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';

export const SAVE_KEY = 'game.hex-territory-capture.v1';
export const SAVE_VERSION = 1;
export const SIZE = 7;
export const CELL_COUNT = SIZE * SIZE;
export const CENTRE = 24;
const HISTORY_CAP = 200;
const MAX_COUNT = 1_000_000;

export type Player = 1 | 2;
export type Winner = 0 | 1 | 2 | 3;
export type Difficulty = 'pemula' | 'tangguh' | 'ahli';

export interface Wins { human: number; ai: number; draws: number }
export interface Snapshot { board: number[]; turn: 0 | 1; winner: Winner; moves: number; wins: Wins }

export interface GameState { board: number[]; turn: 0 | 1; winner: Winner; difficulty: Difficulty; moves: number; history: Snapshot[]; wins: Wins }

export const DIFFICULTIES: readonly Difficulty[] = ['pemula', 'tangguh', 'ahli'];

export const DIFFICULTY_LABELS: Record<Difficulty, string> = { pemula: 'Pemula', tangguh: 'Tangguh', ahli: 'Ahli' };

export const DIFFICULTY_NOTES: Record<Difficulty, string> = {
  pemula: 'Komputer lebih sering menaruh batu secara acak, tetapi tetap merebut kemenangan dan memblokir ancaman langsung.',
  tangguh: 'Komputer memblokir sambunganmu dan menumpuk batu di sekitar tengah papan.',
  ahli: 'Komputer mencoba banyak kemungkinan langkah sebelum memilih yang paling sering menang.',
};

// Selisih baris dan kolom tetangga menurut aturan odd-r: baris genap dan ganjil punya sisi miring berbeda.
const EVEN_STEPS: readonly (readonly [number, number])[] = [[0, -1], [0, 1], [-1, -1], [-1, 0], [1, -1], [1, 0]];
const ODD_STEPS: readonly (readonly [number, number])[] = [[0, -1], [0, 1], [-1, 0], [-1, 1], [1, 0], [1, 1]];

export function emptyBoard(): number[] {
  return new Array<number>(CELL_COUNT).fill(0);
}

export function indexOf(row: number, col: number): number {
  return row * SIZE + col;
}

export function rowOf(index: number): number {
  return Math.floor(index / SIZE);
}

export function colOf(index: number): number {
  return index % SIZE;
}

function inside(row: number, col: number): boolean {
  return row >= 0 && row < SIZE && col >= 0 && col < SIZE;
}

export function neighbours(index: number): number[] {
  if (!Number.isInteger(index) || index < 0 || index >= CELL_COUNT) return [];
  const row = rowOf(index);
  const col = colOf(index);
  const steps = row % 2 === 0 ? EVEN_STEPS : ODD_STEPS;
  const out: number[] = [];
  for (const [dr, dc] of steps) {
    const nr = row + dr;
    const nc = col + dc;
    if (inside(nr, nc)) out.push(indexOf(nr, nc));
  }
  return out;
}

export function legalMoves(board: readonly number[]): number[] {
  const out: number[] = [];
  for (let index = 0; index < CELL_COUNT; index += 1) {
    if ((board[index] ?? 0) === 0) out.push(index);
  }
  return out;
}

export function placeStone(board: readonly number[], index: number, player: Player): number[] | null {
  if (!Number.isInteger(index) || index < 0 || index >= CELL_COUNT) return null;
  if ((board[index] ?? 0) !== 0) return null;
  const next = emptyBoard();
  for (let i = 0; i < CELL_COUNT; i += 1) next[i] = board[i] ?? 0;
  next[index] = player;
  return next;
}

// Rantai batu milik satu pemain dari tepi mulainya ke tepi tujuannya: kiri ke kanan untuk pemain 1, atas ke bawah untuk pemain 2.
function findPath(board: readonly number[], player: Player): number[] {
  const parent = new Array<number>(CELL_COUNT).fill(-1);
  const seen = new Array<boolean>(CELL_COUNT).fill(false);
  const queue: number[] = [];
  for (let index = 0; index < CELL_COUNT; index += 1) {
    if ((board[index] ?? 0) !== player) continue;
    const edge = player === 1 ? colOf(index) === 0 : rowOf(index) === 0;
    if (!edge) continue;
    seen[index] = true;
    queue.push(index);
  }
  for (let head = 0; head < queue.length; head += 1) {
    const index = queue[head] ?? 0;
    const done = player === 1 ? colOf(index) === SIZE - 1 : rowOf(index) === SIZE - 1;
    if (done) {
      const path: number[] = [];
      let cursor = index;
      while (cursor >= 0) {
        path.push(cursor);
        cursor = parent[cursor] ?? -1;
      }
      return path.reverse();
    }
    for (const next of neighbours(index)) {
      if (seen[next] === true || (board[next] ?? 0) !== player) continue;
      seen[next] = true;
      parent[next] = index;
      queue.push(next);
    }
  }
  return [];
}

export function findWinner(board: readonly number[]): Winner {
  if (findPath(board, 1).length > 0) return 1;
  if (findPath(board, 2).length > 0) return 2;
  for (let index = 0; index < CELL_COUNT; index += 1) {
    if ((board[index] ?? 0) === 0) return 0;
  }
  return 3;
}

export function winningPath(board: readonly number[]): number[] {
  const human = findPath(board, 1);
  if (human.length > 0) return human;
  return findPath(board, 2);
}

export function freshState(): GameState {
  return { board: emptyBoard(), turn: 0, winner: 0, difficulty: 'tangguh', moves: 0, history: [], wins: { human: 0, ai: 0, draws: 0 } };
}

export function resultText(state: GameState): string {
  if (state.winner === 1) return `Kamu menyambungkan sisi kiri ke kanan dalam ${state.moves} langkah.`;
  if (state.winner === 2) return `Komputer menyambungkan sisi atas ke bawah dalam ${state.moves} langkah.`;
  if (state.winner === 3) return 'Papan penuh, hasil seri.';
  return '';
}

export function initialAnnounce(state: GameState): string {
  if (state.winner !== 0) return resultText(state);
  if (state.moves > 0) return `Melanjutkan pertandingan, ${state.moves} langkah.`;
  return 'Wilayah siap. Kamu bermain lebih dulu.';
}

export function hasUndo(state: GameState): boolean {
  return state.history.some((snap) => snap.turn === 0 && snap.winner === 0);
}

function nextTurn(turn: 0 | 1): 0 | 1 {
  return turn === 0 ? 1 : 0;
}

function bump(count: number): number {
  return Math.min(MAX_COUNT, count + 1);
}

export function applyMove(state: GameState, index: number): GameState {
  if (state.winner !== 0) return state;
  const player: Player = state.turn === 0 ? 1 : 2;
  const board = placeStone(state.board, index, player);
  if (!board) return state;
  const winner = findWinner(board);
  const wins: Wins =
    winner === 1 ? { ...state.wins, human: bump(state.wins.human) }
      : winner === 2 ? { ...state.wins, ai: bump(state.wins.ai) }
        : winner === 3 ? { ...state.wins, draws: bump(state.wins.draws) }
          : state.wins;
  const snapshot: Snapshot = { board: state.board.slice(), turn: state.turn, winner: state.winner, moves: state.moves, wins: state.wins };
  const history = [...state.history, snapshot].slice(-HISTORY_CAP);
  return {
    ...state,
    board,
    turn: winner === 0 ? nextTurn(state.turn) : state.turn,
    winner,
    moves: state.moves + 1,
    history,
    wins,
  };
}

// Mundur sampai keadaan sebelum langkah manusia terakhir: balasan komputer dan langkah manusia ikut ditarik.
export function undoMove(state: GameState): GameState {
  for (let i = state.history.length - 1; i >= 0; i -= 1) {
    const snap = state.history[i];
    if (!snap || snap.turn !== 0 || snap.winner !== 0) continue;
    return {
      ...state,
      board: snap.board.slice(),
      turn: 0,
      winner: 0,
      moves: snap.moves,
      history: state.history.slice(0, i),
      wins: snap.wins,
    };
  }
  return state;
}

export function lastMoveIndex(state: GameState): number {
  const snap = state.history[state.history.length - 1];
  if (!snap) return -1;
  for (let index = 0; index < CELL_COUNT; index += 1) {
    if ((snap.board[index] ?? 0) === 0 && (state.board[index] ?? 0) !== 0) return index;
  }
  return -1;
}

export function resetMatch(state: GameState): GameState {
  return { board: emptyBoard(), turn: 0, winner: 0, difficulty: state.difficulty, moves: 0, history: [], wins: state.wins };
}

export function setDifficulty(state: GameState, difficulty: Difficulty): GameState {
  return { ...resetMatch(state), difficulty };
}

/* ---------- Validasi simpan ---------- */
function isWinner(value: unknown): value is Winner {
  return value === 0 || value === 1 || value === 2 || value === 3;
}

function countOf(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) return null;
  return clampInt(value, 0, MAX_COUNT, 0);
}

function parseBoard(raw: unknown): number[] | null {
  if (!Array.isArray(raw) || raw.length !== CELL_COUNT) return null;
  const board: number[] = [];
  for (let index = 0; index < CELL_COUNT; index += 1) {
    const cell: unknown = raw[index];
    if (typeof cell !== 'number' || !Number.isInteger(cell) || cell < 0 || cell > 2) return null;
    board.push(cell);
  }
  return board;
}
function parseWins(raw: unknown): Wins | null {
  if (!isRecord(raw)) return null;
  const human = countOf(raw.human);
  const ai = countOf(raw.ai);
  const draws = countOf(raw.draws);
  return human === null || ai === null || draws === null ? null : { human, ai, draws };
}
function parseSnapshot(raw: unknown): Snapshot | null {
  if (!isRecord(raw)) return null;
  const board = parseBoard(raw.board);
  const turn = raw.turn;
  const winner = raw.winner;
  const moves = countOf(raw.moves);
  const wins = parseWins(raw.wins);
  if (!board || (turn !== 0 && turn !== 1) || !isWinner(winner) || findWinner(board) !== winner || moves === null || wins === null) return null;
  return { board, turn, winner, moves, wins };
}
export function parseSave(value: unknown): GameState | null {
  if (!isRecord(value)) return null;
  const board = parseBoard(value.board);
  const turn = value.turn;
  const winner = value.winner;
  const difficulty = value.difficulty;
  const moves = countOf(value.moves);
  const wins = parseWins(value.wins);
  if (!board || (turn !== 0 && turn !== 1) || !isWinner(winner) || findWinner(board) !== winner) return null;
  if (difficulty !== 'pemula' && difficulty !== 'tangguh' && difficulty !== 'ahli') return null;
  if (moves === null || wins === null || !Array.isArray(value.history)) return null;
  const history: Snapshot[] = [];
  for (const item of value.history) {
    const snap = parseSnapshot(item);
    if (!snap) return null;
    history.push(snap);
  }
  return { board, turn, winner, difficulty, moves, history: history.slice(-HISTORY_CAP), wins };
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
