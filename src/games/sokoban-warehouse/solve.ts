// Solver BFS berbasis dorongan untuk memeriksa bank level Gudang. Tidak dipanggil saat modul dimuat.
export const SOLVE_CAP = 200_000;

const DIRS: readonly (readonly [string, number, number])[] = [['U', -1, 0], ['D', 1, 0], ['L', 0, -1], ['R', 0, 1]];
interface SolveNode { key: string; boxes: number[]; player: number }
interface SolveEdge { prev: string; from: number; dr: number; dc: number }
interface Board {
  h: number;
  w: number;
  walls: Set<number>;
  targets: Set<number>;
  boxes: number[];
  player: number;
}

function readBoard(rows: readonly string[]): Board {
  const w = rows.reduce((max, row) => Math.max(max, row.length), 0);
  const board: Board = { h: rows.length, w, walls: new Set(), targets: new Set(), boxes: [], player: -1 };
  rows.forEach((row, r) => {
    [...row].forEach((ch, c) => {
      const cell = r * w + c;
      if (ch === '#') board.walls.add(cell);
      else if (ch === '.') board.targets.add(cell);
      else if (ch === '$') board.boxes.push(cell);
      else if (ch === '*') {
        board.boxes.push(cell);
        board.targets.add(cell);
      } else if (ch === '@') board.player = cell;
      else if (ch === '+') {
        board.player = cell;
        board.targets.add(cell);
      }
    });
  });
  board.boxes.sort((a, b) => a - b);
  return board;
}

// Menyusuri semua sel yang bisa dijangkau pemain tanpa menembus dinding atau kotak.
function flood(board: Board, start: number, blocked: ReadonlySet<number>): number[] {
  const { h, w } = board;
  const seen = new Set<number>([start]);
  const list = [start];
  for (let i = 0; i < list.length; i += 1) {
    const cur = list[i] ?? 0;
    const r = Math.floor(cur / w);
    const c = cur % w;
    for (const [, dr, dc] of DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nc < 0 || nr >= h || nc >= w) continue;
      const next = nr * w + nc;
      if (board.walls.has(next) || blocked.has(next) || seen.has(next)) continue;
      seen.add(next);
      list.push(next);
    }
  }
  return list;
}

// Jalur terpendek dari satu sel ke sel lain, dipakai untuk menyusun langkah pemain sebelum mendorong.
function route(board: Board, from: number, to: number, blocked: ReadonlySet<number>): string | null {
  if (from === to) return '';
  const { h, w } = board;
  const came = new Map<number, readonly [number, string]>([[from, [-1, '']]]);
  const list = [from];
  for (let i = 0; i < list.length && !came.has(to); i += 1) {
    const cur = list[i] ?? 0;
    const r = Math.floor(cur / w);
    const c = cur % w;
    for (const [step, dr, dc] of DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nc < 0 || nr >= h || nc >= w) continue;
      const next = nr * w + nc;
      if (board.walls.has(next) || blocked.has(next) || came.has(next)) continue;
      came.set(next, [cur, step]);
      list.push(next);
    }
  }
  if (!came.has(to)) return null;
  const steps: string[] = [];
  let at = to;
  while (at !== from) {
    const rec = came.get(at);
    if (!rec) return null;
    steps.push(rec[1]);
    at = rec[0];
  }
  return steps.reverse().join('');
}

function cornerOf(board: Board, cell: number): boolean {
  if (board.targets.has(cell)) return false;
  const r = Math.floor(cell / board.w);
  const c = cell % board.w;
  const vertical = r === 0 || r === board.h - 1 || board.walls.has(cell - board.w) || board.walls.has(cell + board.w);
  const horizontal = c === 0 || c === board.w - 1 || board.walls.has(cell - 1) || board.walls.has(cell + 1);
  return vertical && horizontal;
}

// Mencari barisan langkah terpendek (U, D, L, R) atau null bila buntu atau melewati batas ekspansi.
// Papan yang sudah selesai mengembalikan string kosong.
export function solveLevel(rows: readonly string[], cap: number = SOLVE_CAP): string | null {
  const board = readBoard(rows);
  const { w } = board;
  if (board.player < 0 || board.targets.size === 0 || board.boxes.length !== board.targets.size) return null;
  const done = (list: readonly number[]): boolean => list.every((cell) => board.targets.has(cell));
  if (done(board.boxes)) return '';
  const keyOf = (player: number, list: readonly number[]): string =>
    `${Math.min(...flood(board, player, new Set(list)))}|${list.join(',')}`;
  const startKey = keyOf(board.player, board.boxes);
  const parents = new Map<string, SolveEdge | null>([[startKey, null]]);
  const queue: SolveNode[] = [{ key: startKey, boxes: board.boxes, player: board.player }];
  let head = 0;
  let expansions = 0;
  let goal: SolveNode | null = null;
  while (head < queue.length && expansions < cap && !goal) {
    const cur = queue[head];
    head += 1;
    expansions += 1;
    if (!cur) break;
    const boxSet = new Set<number>(cur.boxes);
    const reach = new Set(flood(board, cur.player, boxSet));
    for (let bi = 0; bi < cur.boxes.length && !goal; bi += 1) {
      const box = cur.boxes[bi] ?? 0;
      const br = Math.floor(box / w);
      const bc = box % w;
      for (const [, dr, dc] of DIRS) {
        if (goal) break;
        const r0 = br - dr;
        const c0 = bc - dc;
        const r1 = br + dr;
        const c1 = bc + dc;
        if (r0 < 0 || c0 < 0 || r0 >= board.h || c0 >= w || r1 < 0 || c1 < 0 || r1 >= board.h || c1 >= w) continue;
        const from = r0 * w + c0;
        const to = r1 * w + c1;
        if (!reach.has(from) || board.walls.has(to) || boxSet.has(to) || cornerOf(board, to)) continue;
        const nextBoxes = cur.boxes.slice();
        nextBoxes[bi] = to;
        nextBoxes.sort((a, b) => a - b);
        const nextKey = keyOf(box, nextBoxes);
        if (parents.has(nextKey)) continue;
        parents.set(nextKey, { prev: cur.key, from, dr, dc });
        const node: SolveNode = { key: nextKey, boxes: nextBoxes, player: box };
        if (done(nextBoxes)) goal = node;
        else queue.push(node);
      }
    }
  }
  if (!goal) return null;
  const chain: SolveEdge[] = [];
  let at: string | null = goal.key;
  while (at) {
    const edge = parents.get(at);
    if (!edge) break;
    chain.push(edge);
    at = edge.prev;
  }
  chain.reverse();
  let pos = board.player;
  const simulated = board.boxes.slice();
  const moves: string[] = [];
  for (const edge of chain) {
    const path = route(board, pos, edge.from, new Set(simulated));
    if (path === null) return null;
    const boxBefore = edge.from + edge.dr * w + edge.dc;
    const idx = simulated.indexOf(boxBefore);
    if (idx < 0) return null;
    moves.push(path, edge.dr === -1 ? 'U' : edge.dr === 1 ? 'D' : edge.dc === -1 ? 'L' : 'R');
    simulated[idx] = boxBefore + edge.dr * w + edge.dc;
    simulated.sort((a, b) => a - b);
    pos = boxBefore;
  }
  return moves.join('');
}
