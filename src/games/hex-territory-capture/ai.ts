// Kecerdasan buatan Wilayah: tiga tingkat kesulitan, dari langkah acak sampai simulasi Monte Carlo.
import { CELL_COUNT, SIZE, colOf, indexOf, legalMoves, neighbours, rowOf } from './logic';
import type { Difficulty, Player } from './logic';

const CENTRE = indexOf(3, 3);
const AH_LIMIT = 10;
const PLAYOUTS = 40;
const HEURISTIC_SHARE = 0.4;
const PLY_CAP = 2400;

function other(player: Player): Player {
  return player === 2 ? 1 : 2;
}

// Batu baru di index menyambungkan kedua tepi pemiliknya? Ditelusuri hanya dari komponen batu itu.
function reachesBothEdges(board: readonly number[], index: number, player: Player): boolean {
  const seen = new Array<boolean>(CELL_COUNT).fill(false);
  const queue: number[] = [index];
  seen[index] = true;
  let near = false;
  let far = false;
  for (let head = 0; head < queue.length; head += 1) {
    const current = queue[head] ?? 0;
    const row = rowOf(current);
    const col = colOf(current);
    if (player === 1) {
      if (col === 0) near = true;
      if (col === SIZE - 1) far = true;
    } else {
      if (row === 0) near = true;
      if (row === SIZE - 1) far = true;
    }
    for (const next of neighbours(current)) {
      if (seen[next] === true || (board[next] ?? 0) !== player) continue;
      seen[next] = true;
      queue.push(next);
    }
  }
  return near && far;
}

function pickIndex(rng: () => number, count: number): number {
  const raw = Math.floor(rng() * count);
  if (!Number.isFinite(raw) || raw < 0) return 0;
  return Math.min(count - 1, raw);
}

function immediateWin(board: readonly number[], player: Player): number {
  const moves = legalMoves(board);
  const probe = board.slice();
  for (const index of moves) {
    probe[index] = player;
    const wins = reachesBothEdges(probe, index, player);
    probe[index] = 0;
    if (wins) return index;
  }
  return -1;
}

// Nilai heuristik satu sel untuk pemain: kedekatan dengan batu sendiri dan lawan, tengah papan, serta tepi sasaran.
function heuristic(board: readonly number[], index: number, player: Player): number {
  let score = 0;
  for (const next of neighbours(index)) {
    const owner = board[next] ?? 0;
    if (owner === player) score += 4;
    else if (owner === other(player)) score += 3;
  }
  const row = rowOf(index);
  const col = colOf(index);
  const centre = Math.abs(row - 3) + Math.abs(col - 3);
  score += (6 - centre) * 0.5;
  const primary = player === 2 ? row : col;
  const secondary = player === 2 ? col : row;
  const edge = Math.min(primary, SIZE - 1 - primary);
  if (edge === 0) score += 2;
  else if (edge === 1) score += 0.6;
  score += (3 - Math.abs(secondary - 3)) * 0.1;
  return score;
}

function bestHeuristicMove(board: readonly number[], moves: readonly number[], player: Player): number {
  let best = -1;
  let top = -Infinity;
  for (const index of moves) {
    const score = heuristic(board, index, player);
    if (score > top || (score === top && (best < 0 || index < best))) {
      top = score;
      best = index;
    }
  }
  return best;
}

// Satu simulasi acak dari papan sekarang; pemain 2 memakai heuristik pada 40 persen giliran.
function playout(base: readonly number[], next: Player, rng: () => number, budget: { plies: number }): Player | 3 {
  const board = base.slice();
  const free = legalMoves(board);
  let turn = next;
  while (free.length > 0 && budget.plies > 0) {
    budget.plies -= 1;
    let at = pickIndex(rng, free.length);
    if (turn === 2 && rng() < HEURISTIC_SHARE) {
      const best = bestHeuristicMove(board, free, 2);
      const found = free.indexOf(best);
      at = found >= 0 ? found : at;
    }
    const index = free[at] ?? 0;
    const last = free.pop();
    if (last !== undefined && at < free.length) free[at] = last;
    board[index] = turn;
    if (reachesBothEdges(board, index, turn)) return turn;
    turn = other(turn);
  }
  return 3;
}

function choosePemula(board: readonly number[], rng: () => number): number {
  const moves = legalMoves(board);
  if (moves.length === 0) return -1;
  const win = immediateWin(board, 2);
  if (win >= 0) return win;
  // Tingkat pemula pun tidak membiarkan sambungan manusia selesai di depan mata.
  const block = immediateWin(board, 1);
  if (block >= 0) return block;
  if (rng() < 0.7) return moves[pickIndex(rng, moves.length)] ?? moves[0] ?? -1;
  const near = moves.filter((index) => neighbours(index).some((next) => (board[next] ?? 0) !== 0));
  if (near.length > 0) return near[pickIndex(rng, near.length)] ?? near[0] ?? -1;
  return (board[CENTRE] ?? 0) === 0 ? CENTRE : (moves[0] ?? -1);
}

function chooseTangguh(board: readonly number[]): number {
  const moves = legalMoves(board);
  if (moves.length === 0) return -1;
  const win = immediateWin(board, 2);
  if (win >= 0) return win;
  const block = immediateWin(board, 1);
  if (block >= 0) return block;
  return bestHeuristicMove(board, moves, 2);
}

function chooseAhli(board: readonly number[], rng: () => number): number {
  const moves = legalMoves(board);
  if (moves.length === 0) return -1;
  const win = immediateWin(board, 2);
  if (win >= 0) return win;
  const block = immediateWin(board, 1);
  if (block >= 0) return block;
  const scored = moves
    .map((index) => ({ index, score: heuristic(board, index, 2) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, AH_LIMIT);
  let bestIndex = scored[0]?.index ?? moves[0] ?? -1;
  let bestRate = -1;
  let bestScore = -Infinity;
  let budget = { plies: PLY_CAP };
  for (const candidate of scored) {
    if (budget.plies <= 0) break;
    const after = board.slice();
    after[candidate.index] = 2;
    let wins = 0;
    let losses = 0;
    for (let run = 0; run < PLAYOUTS; run += 1) {
      if (budget.plies <= 0) break;
      const result = playout(after, 1, rng, budget);
      if (result === 2) wins += 1;
      else if (result === 1) losses += 1;
    }
    const rate = (wins + 0.5 * (PLAYOUTS - wins - losses)) / PLAYOUTS;
    if (rate > bestRate || (rate === bestRate && candidate.score > bestScore)) {
      bestRate = rate;
      bestScore = candidate.score;
      bestIndex = candidate.index;
    }
  }
  return bestIndex;
}

export function chooseMove(board: readonly number[], difficulty: Difficulty, rng: () => number = Math.random): number {
  const safe = Array.from({ length: CELL_COUNT }, (_, index) => {
    const value = board[index] ?? 0;
    return value === 1 || value === 2 ? value : 0;
  });
  if (difficulty === 'pemula') return choosePemula(safe, rng);
  if (difficulty === 'ahli') return chooseAhli(safe, rng);
  return chooseTangguh(safe);
}
