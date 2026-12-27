import { describe, expect, it } from 'vitest';
import {
  HISTORY_LIMIT, LEVELS, LEVEL_COUNT, SAVE_KEY, SAVE_VERSION, boxCount, cloneGrid, freshGame,
  isSolved, isValidGrid, levelAt, levelIndexById, loadGame, nextLevel, onTargetCount, parseLevel,
  parseSave, resetLevel, saveGame, solveLevel, startLevel, targetCount, tryMove, undo,
} from '../../src/games/sokoban-warehouse/logic';

const DIR: Record<string, readonly [number, number]> = { U: [-1, 0], D: [1, 0], L: [0, -1], R: [0, 1] };

// Solusi terverifikasi oleh solver BFS (solve.ts) saat bank level disusun; urutan sama dengan LEVELS.
const SOLUTIONS: readonly string[] = [
  'URRD', 'ULRDDLLUUDDRULURDRULUR', 'LURULDDRRU', 'DLLURURD', 'LLUURDURRDDLULD',
  'LURULDDRRDLDR', 'LURULDDRRURULDDLLDLDRRR', 'LUUDDRRRUUULLLDDDRRUUDLLUURR', 'RULUDL', 'DLLLUURULURDRRDRUDDDLLLUUDRRUULLDLU',
  'LURULDDRRULURDDDDLUUU', 'LUULURDRRURDLDLL', 'UULDURRDLLDURRD', 'LUUDDRRRUUULLLDDDRRUURULDDDLD', 'LUUDDRRRUUULLLDDDRRUURULDDDLDDRUULURDRUU',
  'UULURRRDDDLLLUUDDRRUU', 'UULLDLUUDRRRUULLLDDDDDRRUULURDRUUDLLLUURRRDDDLLDLDRRR', 'UUUDDDLURULDLUUDDDRRRUUU', 'LUDRRUULLDDRULURRDDLLDDRUUUDRD', 'LLUURRURRDDLULURRDDLDLLUURULDDDRUUDRRRDDLDLLUURD',
  'LLUURRRRLLDDLUDRRURDD', 'RRURUULLDLLRDDLLUUDDRRRRUULLLDURRDLLDURRDLDR', 'RURUULLLRRRDDDLLLULUURDURRRDDLUULURRDDLLLDURDLDRURDLDLRRR', 'LUURULDDDRRRUULURDDDLLLDURRRDLDLLRRR', 'LLUURURURRRDDLULLLDDUURRRDDLLLDURRRDLLLLDRURRRRDL',
  'UUDRULLDURRRDLLLDURRRDLLLDURRRDLLLLDRURRRRDL', 'LUDRRUULLDDRUDRRUDLLLDURRDLLDURRRDLULLDLDR', 'LURULDDRRURULRRDDLLLLDURRDURRDLLLLDURRRDLULLDLDR', 'DLLLUURURULRRRRDDLULURDDDLLUUDDRUUDLLDDLDR', 'LUUUDDDRRURUUULLLDDRURRDDLULURDRULURDRDLLLDURRRDLLLDURRRD',
];

function memoryStorage(): Map<string, string> {
  const store = new Map<string, string>();
  const api = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, String(value)); },
    removeItem: (key: string) => { store.delete(key); },
    clear: () => store.clear(),
    key: (index: number) => [...store.keys()][index] ?? null,
    get length() { return store.size; },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: api, configurable: true });
  return store;
}

function rowsOf(grid: readonly string[][]): string {
  return grid.map((row) => row.join('')).join('/');
}

function play(levelIndex: number, moves: string) {
  let state = freshGame(levelIndex);
  for (const ch of moves) {
    const dir = DIR[ch];
    expect(dir, ch).toBeDefined();
    state = tryMove(state, dir?.[0] ?? 0, dir?.[1] ?? 0).state;
  }
  return state;
}

describe('gudang: sokoban 30 level', () => {
  it('bank 30 level dengan id unik dan nama Indonesia', () => {
    expect(LEVEL_COUNT).toBe(30);
    expect(LEVELS).toHaveLength(30);
    expect(new Set(LEVELS.map((level) => level.id)).size).toBe(30);
    expect(LEVELS.map((level) => level.id)).toContain('muatan-pertama');
    expect(levelIndexById('rak-tinggi')).toBe(3);
    expect(levelAt(99).id).toBe(LEVELS[29]?.id);
    expect(levelAt(-5).id).toBe('muatan-pertama');
  });

  it('setiap level punya papan rapi, 1 pemain, jumlah kotak sama dengan target, dan belum selesai di awal', () => {
    for (const level of LEVELS) {
      const grid = parseLevel(level.rows);
      expect(isValidGrid(grid), level.id).toBe(true);
      expect(boxCount(grid), level.id).toBeGreaterThanOrEqual(1);
      expect(boxCount(grid), level.id).toBe(targetCount(grid));
      expect(onTargetCount(grid), level.id).toBe(0);
      expect(isSolved(grid), level.id).toBe(false);
      expect(new Set(level.rows.map((row) => row.length)).size, level.id).toBe(1);
    }
  });

  it('semua solusi tersimpan menyelesaikan levelnya lewat tryMove dengan langkah sah', () => {
    expect(SOLUTIONS).toHaveLength(LEVEL_COUNT);
    for (let index = 0; index < LEVEL_COUNT; index += 1) {
      const level = LEVELS[index];
      const solution = SOLUTIONS[index] ?? '';
      expect(solution.length, level?.id).toBeGreaterThan(0);
      const final = play(index, solution);
      expect(isSolved(final.grid), level?.id).toBe(true);
      expect(onTargetCount(final.grid), level?.id).toBe(boxCount(final.grid));
      expect(final.moves, level?.id).toBe(solution.length);
      expect(final.pushes, level?.id).toBeGreaterThanOrEqual(1);
      expect(final.moves, level?.id).toBeLessThanOrEqual(120);
      expect(final.solvedIds, level?.id).toEqual([level?.id]);
    }
  });

  it('solver BFS mengembalikan barisan yang benar-benar menyelesaikan level kecil', () => {
    for (const index of [0, 1, 2, 3]) {
      const level = LEVELS[index];
      const rows = level?.rows ?? [];
      const solution = solveLevel(rows);
      expect(solution, level?.id).not.toBeNull();
      const final = play(index, solution ?? '');
      expect(isSolved(final.grid), level?.id).toBe(true);
      expect(final.moves, level?.id).toBe(solution?.length);
    }
    expect(solveLevel(['#####', '#@$ #', '#   #', '#####'])).toBeNull();
    const mini = ['#######', '#     #', '#@$   #', '#     #', '#    .#', '#######'];
    const miniSolution = solveLevel(mini);
    expect(miniSolution).not.toBeNull();
    let miniState = freshGame(0);
    miniState = { ...miniState, grid: parseLevel(mini) };
    for (const ch of miniSolution ?? '') {
      const dir = DIR[ch] ?? [0, 0];
      miniState = tryMove(miniState, dir[0], dir[1]).state;
    }
    expect(isSolved(miniState.grid)).toBe(true);
    expect(solveLevel(['#####', '#@* #', '#   #', '#####'])).toBe('');
  });

  it('level 1 Muatan Pertama: 4 langkah URRD mendorong kotak ke target', () => {
    const start = freshGame(0);
    expect(rowsOf(start.grid)).toBe('######/#    #/# @ $#/#   .#/#    #/######');
    expect(tryMove(start, -1, 0).outcome).toBe('move');
    const push = play(0, 'URRD');
    expect(rowsOf(push.grid)).toBe('######/#    #/#   @#/#   *#/#    #/######');
    expect(push.moves).toBe(4);
    expect(push.pushes).toBe(1);
    expect(isSolved(push.grid)).toBe(true);
  });

  it('tryMove: dinding, kotak buntu, arah diagonal, dan papan selesai semuanya blocked', () => {
    const start = freshGame(0);
    expect(tryMove(start, 0, 0).outcome).toBe('blocked');
    expect(tryMove(start, 1, 1).outcome).toBe('blocked');
    expect(tryMove(start, 0, 0).state).toBe(start);
    const atWall = play(0, 'RU');
    expect(rowsOf(atWall.grid)).toBe('######/#  @ #/#   $#/#   .#/#    #/######');
    expect(tryMove(atWall, -1, 0).outcome).toBe('blocked');
    expect(tryMove(atWall, -1, 0).state).toBe(atWall);
    const beforeBox = play(0, 'R');
    expect(rowsOf(beforeBox.grid)).toBe('######/#    #/#  @$#/#   .#/#    #/######');
    const stuck = tryMove(beforeBox, 0, 1);
    expect(stuck.outcome).toBe('blocked');
    expect(stuck.state).toBe(beforeBox);
    const pushing = play(0, 'UR');
    expect(pushing.moves).toBe(2);
    expect(pushing.pushes).toBe(0);
    const solved = play(0, 'URRD');
    expect(tryMove(solved, 0, -1).outcome).toBe('blocked');
    expect(tryMove(solved, 0, -1).state).toBe(solved);
  });

  it('dorongan pada level berkotak dua dihitung dan selesai dengan pushes <= moves', () => {
    const level = LEVELS[1];
    expect(level?.id).toBe('lorong-pendek');
    const start = freshGame(1);
    expect(boxCount(start.grid)).toBe(2);
    const solved = play(1, SOLUTIONS[1] ?? '');
    expect(solved.pushes).toBeGreaterThanOrEqual(2);
    expect(solved.pushes).toBeLessThanOrEqual(solved.moves);
    expect(solved.solvedIds).toEqual(['lorong-pendek']);
  });

  it('undo mengembalikan papan dan menurunkan dorongan hanya saat langkah terakhir mendorong', () => {
    const moved = play(0, 'R');
    expect(undo(moved).moves).toBe(0);
    expect(rowsOf(undo(moved).grid)).toBe(rowsOf(freshGame(0).grid));
    const walked = play(0, 'RUR');
    expect(walked.moves).toBe(3);
    expect(walked.pushes).toBe(0);
    expect(undo(walked).moves).toBe(2);
    expect(undo(walked).pushes).toBe(0);
    const pushed = play(0, 'URRD');
    expect(pushed.pushes).toBe(1);
    const back = undo(pushed);
    expect(back.moves).toBe(3);
    expect(back.pushes).toBe(0);
    expect(undo(freshGame(0))).toEqual(freshGame(0));
    expect(undo(undo(undo(undo(pushed)))).moves).toBe(0);
  });

  it('resetLevel mengosongkan langkah dan riwayat tapi mempertahankan level serta daftar selesai', () => {
    const solved = play(0, 'URRD');
    const atNext = nextLevel(solved);
    expect(atNext.levelIndex).toBe(1);
    expect(atNext.moves).toBe(0);
    expect(atNext.solvedIds).toEqual(['muatan-pertama']);
    const moved = tryMove(atNext, 0, -1).state;
    expect(moved.moves).toBe(1);
    expect(moved.pushes).toBe(1);
    const reset = resetLevel(moved);
    expect(reset.moves).toBe(0);
    expect(reset.pushes).toBe(0);
    expect(reset.history).toEqual([]);
    expect(rowsOf(reset.grid)).toBe(rowsOf(freshGame(1).grid));
    expect(reset.solvedIds).toEqual(['muatan-pertama']);
    expect(resetLevel(freshGame(1))).toEqual(freshGame(1));
  });

  it('startLevel dan nextLevel berpindah level, nextLevel membungkus ke level pertama', () => {
    const picked = startLevel(freshGame(0), 3);
    expect(picked.levelIndex).toBe(3);
    expect(picked.moves).toBe(0);
    expect(startLevel(picked, 3)).toBe(picked);
    const wrapped = nextLevel(freshGame(LEVEL_COUNT - 1));
    expect(wrapped.levelIndex).toBe(0);
    expect(nextLevel(freshGame(0)).levelIndex).toBe(1);
  });

  it('riwayat dibatasi HISTORY_LIMIT', () => {
    let state = freshGame(0);
    for (let i = 0; i < HISTORY_LIMIT + 20; i += 1) state = tryMove(state, 0, i % 2 === 0 ? 1 : -1).state;
    expect(state.history.length).toBe(HISTORY_LIMIT);
    expect(state.moves).toBe(HISTORY_LIMIT + 20);
  });

  it('parseSave menerima grid array karakter (bentuk runtime), menolak baris string lama dan data rusak', () => {
    const start = freshGame(0);
    const moved = play(0, 'URRD');
    expect(parseSave(start)).toEqual(start);
    const copy = JSON.parse(JSON.stringify(moved)) as unknown;
    const parsed = parseSave(copy);
    expect(parsed?.moves).toBe(4);
    expect(parsed?.pushes).toBe(1);
    expect(rowsOf(parsed?.grid ?? [])).toBe(rowsOf(moved.grid));
    expect(parsed?.solvedIds).toEqual(['muatan-pertama']);
    expect(Array.isArray(parsed?.grid?.[0])).toBe(true);
    const legacyRows = { ...moved, grid: moved.grid.map((row) => row.join('')) };
    expect(parseSave(JSON.parse(JSON.stringify(legacyRows)) as unknown)).toBeNull();
    expect(parseSave(null)).toBeNull();
    expect(parseSave('x')).toBeNull();
    expect(parseSave({ ...start, grid: [] })).toBeNull();
    expect(parseSave({ ...start, grid: start.grid.slice(0, 2) })).toBeNull();
    expect(parseSave({ ...start, pushes: 5 })).toBeNull();
    expect(parseSave({ ...start, levelIndex: 99 })).toBeNull();
    expect(parseSave({ ...start, grid: start.grid.map((row) => row.map(() => 'X')) })).toBeNull();
    expect(parseSave({ ...start, history: 'x' })).toBeNull();
    const brokenHistory = { ...moved, history: [moved.grid.map((row) => row.join(''))] };
    expect(parseSave(brokenHistory)).toBeNull();
    expect(parseSave({ ...start, levelIndex: 1 })).toBeNull();
  });

  it('parseSave menjepit angka, memotong riwayat ke 200, menyaring solvedIds, dan menandai level selesai', () => {
    const start = freshGame(0);
    expect(parseSave({ ...start, moves: -5 })?.moves).toBe(0);
    expect(parseSave({ ...start, moves: 12_000_000 })?.moves).toBe(9_999_999);
    let state = freshGame(0);
    for (let i = 0; i < 230; i += 1) state = tryMove(state, 0, i % 2 === 0 ? 1 : -1).state;
    const parsed = parseSave(JSON.parse(JSON.stringify(state)) as unknown);
    expect(parsed?.history.length).toBe(200);
    expect(parsed?.moves).toBe(230);
    const solved = play(0, 'URRD');
    const withJunk = parseSave(JSON.parse(JSON.stringify({ ...solved, solvedIds: ['hantu', 'muatan-pertama', 'muatan-pertama', 5] })) as unknown);
    expect(withJunk?.solvedIds).toEqual(['muatan-pertama']);
    const missingMark = parseSave(JSON.parse(JSON.stringify({ ...solved, solvedIds: [] })) as unknown);
    expect(missingMark?.solvedIds).toEqual(['muatan-pertama']);
    expect(cloneGrid(solved.grid)).not.toBe(solved.grid);
  });

  it('saveGame dan loadGame bolak-balik lewat localStorage, rusak kembali ke level 1 segar', () => {
    const store = memoryStorage();
    const moved = play(3, 'L');
    saveGame(moved);
    const raw = store.get(`fragmen.${SAVE_KEY}`);
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw ?? '{}')).toMatchObject({ v: SAVE_VERSION });
    const loaded = loadGame();
    expect(loaded.levelIndex).toBe(3);
    expect(loaded.moves).toBe(1);
    expect(rowsOf(loaded.grid)).toBe(rowsOf(moved.grid));
    store.set(`fragmen.${SAVE_KEY}`, 'rusak');
    expect(loadGame()).toEqual(freshGame(0));
    store.set(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: SAVE_VERSION, checksum: 'salah', data: moved }));
    expect(loadGame()).toEqual(freshGame(0));
    store.delete(`fragmen.${SAVE_KEY}`);
    expect(loadGame()).toEqual(freshGame(0));
  });
});
