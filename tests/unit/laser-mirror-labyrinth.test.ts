import { describe, expect, it } from 'vitest';
import {
  LEVELS, LEVEL_COUNT, SAVE_KEY, SAVE_VERSION, applyOrientations, emitterOf, freshOrientations,
  freshState, isSolved, levelAt, loadGame, mirrorCount, mirrorsOf, nextLevel, orientationAt, parseLevel,
  parseSave, resetLevel, rotateTone, saveGame, startLevel, toggleMirror, traceBeam,
} from '../../src/games/laser-mirror-labyrinth/logic';
import type { Level, Orientation } from '../../src/games/laser-mirror-labyrinth/logic';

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

// Cari susunan cermin mana pun yang membuat laser mengenai target (maksimal 2^12 putaran).
function solveLevel(level: Level): Orientation[] | null {
  const count = mirrorCount(level);
  for (let mask = 0; mask < 1 << count; mask += 1) {
    const orientations: Orientation[] = [];
    for (let i = 0; i < count; i += 1) orientations.push(((mask >> i) & 1) === 1 ? '/' : '\\');
    if (isSolved(level, orientations)) return orientations;
  }
  return null;
}

describe('pantul: laser dan cermin 20 level', () => {
  it('bank 20 level unik, tidak selesai di posisi awal, semuanya punya solusi', () => {
    expect(LEVEL_COUNT).toBe(20);
    expect(new Set(LEVELS.map((l) => l.id)).size).toBe(20);
    expect(levelAt(0).id).toBe('berkas-pertama');
    expect(levelAt(19).id).toBe('cahaya-terakhir');
    expect(levelAt(-5).id).toBe('berkas-pertama');
    expect(levelAt(99).id).toBe('cahaya-terakhir');
    expect(levelAt(0).name).toBe('Berkas Pertama');
    expect(levelAt(19).rows.length).toBe(9);
    for (const level of LEVELS) {
      expect(mirrorCount(level), level.id).toBeGreaterThanOrEqual(2);
      expect(mirrorCount(level), level.id).toBeLessThanOrEqual(12);
      expect(emitterOf(parseLevel(level.rows), level.dir), level.id).not.toBeNull();
      expect(isSolved(level, freshOrientations(level)), level.id).toBe(false);
      const solution = solveLevel(level);
      expect(solution, level.id).not.toBeNull();
      expect(isSolved(level, solution ?? []), level.id).toBe(true);
    }
  });

  it('parseLevel, emitterOf, mirrorsOf, freshOrientations, mirrorCount', () => {
    const grid = parseLevel(['#L\\.#', '#.T/#']);
    expect(grid[0]?.[0]).toBe('#');
    expect(grid[0]?.[1]).toBe('L');
    expect(grid[0]?.[2]).toBe('\\');
    expect(grid[0]?.[3]).toBe('.');
    expect(grid[1]?.[2]).toBe('T');
    expect(grid[1]?.[3]).toBe('/');
    expect(emitterOf(grid, 'S')).toEqual({ r: 0, c: 1, dir: 'S' });
    expect(emitterOf(parseLevel(['###', '#.#', '###']))).toBeNull();
    expect(mirrorsOf(['#L\\.#', '#.T/#'])).toEqual([{ r: 0, c: 2 }, { r: 1, c: 3 }]);
    expect(mirrorsOf(['....'])).toEqual([]);
    const level = levelAt(0);
    expect(freshOrientations(level)).toEqual(['\\', '\\']);
    expect(mirrorCount(level)).toBe(2);
    const placed = applyOrientations(level, ['/', '\\']);
    expect(placed[1]).toEqual(['#', '.', '.', '/', '.', 'T', '#']);
  });

  it('traceBeam lurus, memantul backslash dan slash, serta berhenti di dinding', () => {
    const straight = parseLevel(['#####', '#L.T#', '#####']);
    const emitter = emitterOf(straight, 'E');
    const hit = emitter ? traceBeam(straight, emitter) : null;
    expect(hit?.hitTarget).toBe(true);
    expect(hit?.points).toEqual([{ r: 1, c: 1 }, { r: 1, c: 2 }, { r: 1, c: 3 }]);
    expect(hit?.points.map((p) => `${p.r},${p.c}`).join(' ')).toBe('1,1 1,2 1,3');
    expect(hit?.hitMirror).toBeNull();

    // E ke kanan mengenai backslash di (1,2), berbelok ke bawah lalu memantul lagi ke kanan di (3,2).
    const back = parseLevel(['#######', '#L\\...#', '#.....#', '#.\\T..#', '#######']);
    const backEmitter = emitterOf(back, 'E');
    const backHit = backEmitter ? traceBeam(back, backEmitter) : null;
    expect(backHit?.hitTarget).toBe(true);
    expect(backHit?.hitMirror).toEqual({ r: 3, c: 2 });

    // E ke kanan mengenai slash di (3,2), berbelok ke atas menuju target di (1,2).
    const slash = parseLevel(['#######', '#.T....#', '#.....#', '#L/...#', '#######']);
    const slashEmitter = emitterOf(slash, 'E');
    const slashHit = slashEmitter ? traceBeam(slash, slashEmitter) : null;
    expect(slashHit?.hitTarget).toBe(true);
    expect(slashHit?.hitMirror).toEqual({ r: 3, c: 2 });

    // Cermin tetap '*' memantul tapi tidak dicatat sebagai cermin yang bisa diputar.
    const fixed = parseLevel(['####', '#L*#', '#.T#', '####']);
    const fixedEmitter = emitterOf(fixed, 'E');
    const fixedTrace = fixedEmitter ? traceBeam(fixed, fixedEmitter) : null;
    expect(fixedTrace?.hitTarget).toBe(true);
    expect(fixedTrace?.hitMirror).toBeNull();

    // Dinding langsung di depan pemancar.
    const wall = parseLevel(['###', '#L#', '###']);
    const wallEmitter = emitterOf(wall, 'E');
    const wallTrace = wallEmitter ? traceBeam(wall, wallEmitter) : null;
    expect(wallTrace?.hitTarget).toBe(false);
    expect(wallTrace?.points).toEqual([{ r: 1, c: 1 }]);

    // Sinar di luar papan berhenti di tepi.
    const edge = traceBeam(parseLevel(['###', '#L#', '###']), { r: 1, c: 1, dir: 'W' });
    expect(edge.points).toEqual([{ r: 1, c: 1 }]);
    expect(edge.hitTarget).toBe(false);
  });

  it('traceBeam berhenti saat sinar masuk ke lintasan berulang', () => {
    const loop = parseLevel(['######', '#/L.\\#', '#....#', '#\\../#', '######']);
    const emitter = emitterOf(loop, 'E');
    const trace = emitter ? traceBeam(loop, emitter) : null;
    expect(trace).not.toBeNull();
    expect(trace?.hitTarget).toBe(false);
    expect(trace?.points.length).toBeLessThan(60);
    expect(trace?.points.length).toBeGreaterThan(8);
    const last = trace?.points[trace.points.length - 1];
    expect(last).toEqual({ r: 1, c: 2 });
  });

  it('toggleMirror: cermin 1 level 1 sekali putar langsung selesai', () => {
    const level = levelAt(0);
    const start = freshState();
    expect(start).toEqual({ levelIndex: 0, orientations: ['\\', '\\'], moves: 0, solvedIds: [] });
    const first = toggleMirror(start, level, 0);
    expect(first.solved).toBe(true);
    expect(first.state.moves).toBe(1);
    expect(first.state.orientations).toEqual(['/', '\\']);
    expect(first.state.solvedIds).toEqual(['berkas-pertama']);
    expect(isSolved(level, first.state.orientations)).toBe(true);
    const again = toggleMirror(first.state, level, 1);
    expect(again.state).toBe(first.state);
    expect(again.solved).toBe(true);
    const invalid = toggleMirror(start, level, -1);
    expect(invalid.state).toBe(start);
    expect(invalid.solved).toBe(false);
    expect(toggleMirror(start, level, 5).state).toBe(start);
    expect(toggleMirror(start, level, 1.5).state).toBe(start);
    expect(toggleMirror(start, level, Number.NaN).state).toBe(start);
    const double = toggleMirror(toggleMirror(start, level, 1).state, level, 1);
    expect(double.state.orientations).toEqual(['\\', '\\']);
    expect(double.state.moves).toBe(2);
    expect(double.state.solvedIds).toEqual([]);
  });

  it('resetLevel, startLevel, nextLevel mempertahankan daftar selesai', () => {
    const level = levelAt(0);
    const won = toggleMirror(freshState(), level, 0).state;
    const reset = resetLevel({ ...won, moves: 9 });
    expect(reset.orientations).toEqual(['\\', '\\']);
    expect(reset.moves).toBe(0);
    expect(reset.solvedIds).toEqual(['berkas-pertama']);
    expect(resetLevel(won).levelIndex).toBe(0);
    const same = startLevel(won, 0);
    expect(same).toBe(won);
    const picked = startLevel(won, 4);
    expect(picked.levelIndex).toBe(4);
    expect(picked.moves).toBe(0);
    expect(picked.orientations).toEqual(freshOrientations(levelAt(4)));
    expect(picked.solvedIds).toEqual(['berkas-pertama']);
    expect(startLevel(won, 99).levelIndex).toBe(19);
    expect(startLevel(won, -3).levelIndex).toBe(0);
    const last = startLevel(won, 19);
    const wrapped = nextLevel(last);
    expect(wrapped.levelIndex).toBe(0);
    expect(nextLevel(wrapped).levelIndex).toBe(1);
  });

  it('orientasi dan nada putar', () => {
    expect(orientationAt('/')).toBe(135);
    expect(orientationAt('\\')).toBe(45);
    expect(rotateTone('/')).toBe(660);
    expect(rotateTone('\\')).toBe(520);
  });

  it('parseSave menolak data rusak dan menerima state sah', () => {
    const start = freshState();
    expect(parseSave(JSON.parse(JSON.stringify(start)) as unknown)).toEqual(start);
    expect(parseSave(null)).toBeNull();
    expect(parseSave('x')).toBeNull();
    expect(parseSave([])).toBeNull();
    expect(parseSave({ ...start, levelIndex: -1 })).toBeNull();
    expect(parseSave({ ...start, levelIndex: 20 })).toBeNull();
    expect(parseSave({ ...start, levelIndex: 1.5 })).toBeNull();
    expect(parseSave({ ...start, levelIndex: '0' })).toBeNull();
    expect(parseSave({ ...start, orientations: ['/'] })).toBeNull();
    expect(parseSave({ ...start, orientations: ['/', '|'] })).toBeNull();
    expect(parseSave({ ...start, orientations: '//' })).toBeNull();
    expect(parseSave({ ...start, moves: -1 })).toBeNull();
    expect(parseSave({ ...start, moves: '3' })).toBeNull();
    expect(parseSave({ ...start, moves: Number.NaN })).toBeNull();
    expect(parseSave({ ...start, moves: Number.POSITIVE_INFINITY })).toBeNull();
    expect(parseSave({ ...start, moves: 50_000_000 })?.moves).toBe(9_999_999);
    const junk = { ...start, solvedIds: ['hantu', 'berkas-pertama', 'berkas-pertama', 7] };
    expect(parseSave(junk)?.solvedIds).toEqual(['berkas-pertama']);
    const solvedSave = parseSave({ ...start, orientations: ['/', '\\'], moves: 1, solvedIds: [] });
    expect(solvedSave?.solvedIds).toEqual(['berkas-pertama']);
    expect(solvedSave?.moves).toBe(1);
    const noSolved = parseSave({ ...start, solvedIds: 'x' });
    expect(noSolved?.solvedIds).toEqual([]);
  });

  it('saveGame dan loadGame bolak-balik lewat localStorage, rusak kembali ke state segar', () => {
    const store = memoryStorage();
    const level = levelAt(0);
    const moved = toggleMirror(freshState(), level, 1).state;
    saveGame(moved);
    const raw = store.get(`fragmen.${SAVE_KEY}`);
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw ?? '{}')).toMatchObject({ v: SAVE_VERSION });
    const loaded = loadGame();
    expect(loaded.levelIndex).toBe(0);
    expect(loaded.orientations).toEqual(moved.orientations);
    expect(loaded.moves).toBe(1);
    store.set(`fragmen.${SAVE_KEY}`, 'rusak');
    expect(loadGame()).toEqual(freshState());
    store.set(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: SAVE_VERSION, checksum: 'salah', data: moved }));
    expect(loadGame()).toEqual(freshState());
    store.set(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: 99, checksum: 'x', data: moved }));
    expect(loadGame()).toEqual(freshState());
    store.delete(`fragmen.${SAVE_KEY}`);
    expect(loadGame()).toEqual(freshState());
  });
});
