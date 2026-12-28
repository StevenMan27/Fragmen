import { describe, expect, it } from 'vitest';
import { packSave } from '../../src/engine/save';
import { writeStorageRaw } from '../../src/engine/storage';
import { crossedCheckpoint, getGeom, nearestOnTrack, normalizeDeg, startPose } from '../../src/games/micro-drift-circuit/geom';
import { clampInput, isOffroad, stepCar } from '../../src/games/micro-drift-circuit/physics';
import {
  LAPS, MAX_TIME_MS, SAVE_KEY, SAVE_VERSION, backToIdle, emptyBest, formatTime, freshState, loadGame, parseSave, resetStats,
  saveGame, selectTrack, startRace, step,
} from '../../src/games/micro-drift-circuit/logic';
import { TRACKS, WORLD_H, WORLD_W, getTrack } from '../../src/games/micro-drift-circuit/track';
import type { GameState, InputState, TrackId } from '../../src/games/micro-drift-circuit/types';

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

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

// Sopir otomatis sederhana: bidik titik lintasan beberapa sampel di depan dan putar setir ke arahnya.
function autopilot(state: GameState): InputState {
  const geom = getGeom(state.trackId);
  const near = nearestOnTrack(geom, state.car.x, state.car.y);
  const ahead = geom.points[(near.index + 8) % geom.points.length] ?? { x: 0, y: 0 };
  const want = (Math.atan2(ahead.y - state.car.y, ahead.x - state.car.x) * 180) / Math.PI;
  const diff = normalizeDeg(want - state.car.angle + 540) - 180;
  return { steer: clamp(diff / 18, -1, 1), gas: state.car.speed < 210, brake: false };
}

function race(state: GameState, maxSteps = 20000): GameState {
  let current = state;
  for (let i = 0; i < maxSteps && current.phase === 'playing'; i += 1) current = step(current, autopilot(current), 1 / 60);
  return current;
}

function placeBefore(state: GameState, cp: number, dist: number): GameState {
  const geom = getGeom(state.trackId);
  const center = geom.points[geom.cpSample[cp] ?? 0] ?? { x: 0, y: 0 };
  const t = geom.cpTangents[cp] ?? { x: 1, y: 0 };
  const angle = normalizeDeg((Math.atan2(t.y, t.x) * 180) / Math.PI);
  return { ...state, car: { x: center.x - t.x * dist, y: center.y - t.y * dist, angle, speed: 60 } };
}

describe('drift: sirkuit gokart', () => {
  it('konstanta, sirkuit, dan freshState bersih', () => {
    expect([SAVE_KEY, SAVE_VERSION, LAPS, WORLD_W, WORLD_H]).toEqual(['game.micro-drift-circuit.v1', 1, 3, 1000, 600]);
    expect(TRACKS.map((t) => t.id)).toEqual(['oval', 'snake', 'maze']);
    expect(TRACKS.every((t) => t.points.length >= 15 && t.path.startsWith('M '))).toBe(true);
    const idle = freshState();
    expect(idle.phase).toBe('idle');
    expect(idle.trackId).toBe('oval');
    expect(idle.car).toEqual({ ...startPose('oval'), speed: 0 });
    expect([idle.lap, idle.nextCp, idle.timeMs, idle.lastTimeMs, idle.record]).toEqual([0, 1, 0, 0, false]);
    expect(idle.best).toEqual(emptyBest());
  });

  it('formatTime menampilkan mm:ss.cc dan menahan nilai liar', () => {
    expect(formatTime(0)).toBe('0:00.00');
    expect(formatTime(59999)).toBe('0:59.99');
    expect(formatTime(61234)).toBe('1:01.23');
    expect(formatTime(600000)).toBe('10:00.00');
    expect(formatTime(-50)).toBe('0:00.00');
    expect(formatTime(Number.NaN)).toBe('0:00.00');
  });

  it('fisika: gas melaju, rem melambat, setir butuh kecepatan, input dijepit', () => {
    const track = getTrack('oval');
    const pose = startPose('oval');
    const still = { x: pose.x, y: pose.y, angle: pose.angle, speed: 0 };
    const steerOnly = stepCar(still, { steer: 1, gas: false, brake: false }, 0.05, track);
    expect(steerOnly.car.angle).toBe(pose.angle);
    expect(steerOnly.car.speed).toBe(0);

    const gas = { steer: 0, gas: true, brake: false };
    const a = stepCar(still, gas, 0.05, track);
    expect(a.car.speed).toBeGreaterThan(0);
    expect(a.car.x).toBeGreaterThan(still.x);
    expect(a.offroad).toBe(false);
    let car = a.car;
    for (let i = 0; i < 200; i += 1) car = stepCar(car, gas, 0.05, track).car;
    expect(car.speed).toBeLessThanOrEqual(300);
    const turned = stepCar(car, { steer: 1, gas: true, brake: false }, 0.05, track);
    expect(turned.car.angle).not.toBe(car.angle);
    const braked = stepCar(car, { steer: 0, gas: false, brake: true }, 0.05, track);
    expect(braked.car.speed).toBeLessThan(car.speed);
    expect(stepCar(car, gas, 0, track).car).toEqual(car);

    expect(clampInput({ steer: 7, gas: true, brake: false })).toEqual({ steer: 1, gas: true, brake: false });
    expect(clampInput({ steer: Number.NaN, gas: false, brake: true })).toEqual({ steer: 0, gas: false, brake: true });
  });

  it('keluar trek memperlambat tanpa menghentikan dan dinding menahan mobil di dunia', () => {
    const track = getTrack('maze');
    const far = { x: track.points[0]?.x ?? 0, y: (track.points[0]?.y ?? 0) + track.halfWidth + 14, angle: 90, speed: 260 };
    expect(isOffroad(track, far)).toBe(true);
    const next = stepCar(far, { steer: 0, gas: true, brake: false }, 0.05, track);
    expect(next.car.speed).toBeLessThan(260);
    expect(next.car.speed).toBeGreaterThan(0);
    expect(next.offroad).toBe(true);
    const wild = { x: 1, y: 1, angle: 225, speed: 280 };
    const hit = stepCar(wild, { steer: 0, gas: true, brake: false }, 0.05, track).car;
    expect(hit.x).toBeGreaterThanOrEqual(12);
    expect(hit.y).toBeGreaterThanOrEqual(12);
    expect(hit.x).toBeLessThanOrEqual(WORLD_W - 12);
    expect(hit.y).toBeLessThanOrEqual(WORLD_H - 12);
  });

  it('checkpoint hanya terhitung saat melintas searah maju di dekat gerbang', () => {
    for (const track of TRACKS) {
      const geom = getGeom(track.id);
      const center = geom.points[geom.cpSample[2] ?? 0] ?? { x: 0, y: 0 };
      const t = geom.cpTangents[2] ?? { x: 1, y: 0 };
      const before = { x: center.x - t.x * 4, y: center.y - t.y * 4 };
      const after = { x: center.x + t.x * 4, y: center.y + t.y * 4 };
      expect(crossedCheckpoint(geom, 2, before, after)).toBe(true);
      expect(crossedCheckpoint(geom, 2, after, before)).toBe(false);
      const side = { x: -t.y, y: t.x };
      expect(crossedCheckpoint(geom, 2, { x: before.x + side.x * 200, y: before.y + side.y * 200 }, { x: after.x + side.x * 200, y: after.y + side.y * 200 })).toBe(false);
      expect(crossedCheckpoint(geom, 99, before, after)).toBe(false);
    }
  });

  it('melintasi gerbang menaikkan nextCp lalu lap, 3 lap selesai dengan rekor waktu', () => {
    let state: GameState = startRace(freshState('oval'));
    const cpCount = getTrack('oval').points.length;
    const cross = (cp: number, from: GameState): GameState => {
      let current = placeBefore(from, cp, 3);
      for (let i = 0; i < 6; i += 1) current = step(current, { steer: 0, gas: true, brake: false }, 1 / 60);
      return current;
    };
    state = cross(1, state);
    expect(state.nextCp).toBe(2);
    expect(state.lap).toBe(0);

    for (let cp = 2; cp < cpCount; cp += 1) {
      state = cross(cp, state);
      expect(state.nextCp).toBe((cp + 1) % cpCount);
    }
    expect(state.lap).toBe(0);
    state = cross(0, state);
    expect(state.lap).toBe(1);
    expect(state.nextCp).toBe(1);
    expect(state.phase).toBe('playing');

    const finished = race(state);
    expect(finished.phase).toBe('done');
    expect(finished.lap).toBe(LAPS);
    expect(finished.nextCp).toBe(0);
    expect(finished.timeMs).toBeGreaterThan(0);
    expect(finished.lastTimeMs).toBe(finished.timeMs);
    expect(finished.best.oval).toBe(finished.timeMs);
    expect(finished.record).toBe(true);
    expect(step(finished, { steer: 0, gas: true, brake: false }, 1 / 60)).toBe(finished);
  });

  it('rekor per sirkuit hanya turun bila waktu lebih cepat', () => {
    const done: GameState = {
      phase: 'done', trackId: 'snake', car: { ...startPose('snake'), speed: 0 }, lap: LAPS, nextCp: 0, timeMs: 0,
      best: { oval: 0, snake: 0, maze: 0 }, lastTimeMs: 0, record: false,
    };
    const finish = (prev: number, extraMs: number): GameState => {
      let state: GameState = {
        ...startRace(done), trackId: 'snake', best: { oval: 0, snake: prev, maze: 0 }, lap: LAPS - 1, nextCp: 0, timeMs: extraMs,
      };
      state = step(state, { steer: 0, gas: true, brake: false }, 1 / 30);
      return state;
    };
    const slow = finish(0, 50000);
    expect(slow.record).toBe(true);
    expect(slow.best.snake).toBeGreaterThan(50000);
    const slower = finish(slow.best.snake, 60000);
    expect(slower.record).toBe(false);
    expect(slower.best.snake).toBe(slow.best.snake);
    const faster = finish(slow.best.snake, 10000);
    expect(faster.record).toBe(true);
    expect(faster.best.snake).toBeLessThan(slow.best.snake);
    expect(faster.best.oval).toBe(0);
  });

  it('pilih sirkuit, reset, dan kembali ke idle', () => {
    const idle = freshState('oval', { oval: 1234, snake: 0, maze: 0 });
    const snake = selectTrack(idle, 'snake');
    expect(snake.trackId).toBe('snake');
    expect(snake.car).toEqual({ ...startPose('snake'), speed: 0 });
    expect(snake.best.oval).toBe(1234);
    expect(selectTrack(snake, 'snake')).toBe(snake);
    const playing = startRace(snake);
    expect(playing.phase).toBe('playing');
    expect(startRace(playing)).toBe(playing);
    expect(selectTrack(playing, 'maze')).toBe(playing);
    expect(backToIdle(playing)).toEqual({ ...freshState('snake', { oval: 1234, snake: 0, maze: 0 }) });
    expect(resetStats(playing).best).toEqual(emptyBest());
  });

  it('parseSave menerima state sah dan menolak tipe, rentang, atau kombinasi mustahil tanpa menjepit', () => {
    const idle = freshState();
    expect(parseSave(idle)).toEqual(idle);
    const live = startRace(freshState('maze'));
    expect(parseSave(live)).toEqual(live);
    const done = race({ ...live, nextCp: 0 });
    expect(done.phase).toBe('done');
    expect(parseSave(done)).toEqual(done);

    expect(parseSave(null)).toBeNull();
    expect(parseSave([])).toBeNull();
    expect(parseSave({ ...idle, phase: 'paused' })).toBeNull();
    expect(parseSave({ ...idle, trackId: 'kota' })).toBeNull();
    expect(parseSave({ ...idle, car: { ...idle.car, x: 500 } })).toBeNull();
    expect(parseSave({ ...idle, car: { ...idle.car, speed: 10 } })).toBeNull();
    expect(parseSave({ ...idle, car: { ...idle.car, x: Number.NaN } })).toBeNull();
    expect(parseSave({ ...idle, lap: 1 })).toBeNull();
    expect(parseSave({ ...idle, nextCp: 0 })).toBeNull();
    expect(parseSave({ ...idle, timeMs: 10 })).toBeNull();
    expect(parseSave({ ...idle, record: true })).toBeNull();
    expect(parseSave({ ...idle, best: { oval: 0, snake: 0 } })).toBeNull();
    expect(parseSave({ ...idle, best: { oval: -5, snake: 0, maze: 0 } })).toBeNull();
    expect(parseSave({ ...idle, best: { oval: 1.5, snake: 0, maze: 0 } })).toBeNull();
    expect(parseSave({ ...idle, best: { oval: MAX_TIME_MS + 1, snake: 0, maze: 0 } })).toBeNull();
    expect(parseSave({ ...idle, best: { oval: 3210, snake: 0, maze: 0 } })).toEqual({ ...idle, best: { oval: 3210, snake: 0, maze: 0 } });

    const mid: GameState = { ...live, car: { x: 500, y: 300, angle: 45, speed: 120 }, timeMs: 2500 };
    expect(parseSave(mid)).toEqual(mid);
    expect(parseSave({ ...mid, lap: LAPS })).toBeNull();
    expect(parseSave({ ...mid, nextCp: 0 })).toBeNull();
    expect(parseSave({ ...mid, nextCp: 99 })).toBeNull();
    expect(parseSave({ ...mid, timeMs: 0 })).toBeNull();
    expect(parseSave({ ...mid, timeMs: MAX_TIME_MS + 1 })).toBeNull();
    expect(parseSave({ ...mid, lastTimeMs: 50 })).toBeNull();
    expect(parseSave({ ...mid, record: true })).toBeNull();
    expect(parseSave({ ...mid, car: { ...mid.car, angle: 361 } })).toBeNull();
    expect(parseSave({ ...mid, car: { ...mid.car, speed: -91 } })).toBeNull();

    expect(parseSave({ ...done, lap: LAPS - 1 })).toBeNull();
    expect(parseSave({ ...done, nextCp: 1 })).toBeNull();
    expect(parseSave({ ...done, timeMs: 0, lastTimeMs: 0 })).toBeNull();
    expect(parseSave({ ...done, lastTimeMs: done.timeMs + 1 })).toBeNull();
    expect(parseSave({ ...done, record: false })).toEqual({ ...done, record: false });
    expect(parseSave({ ...done, record: true, best: { ...done.best, maze: done.timeMs + 1 } })).toBeNull();
    expect(parseSave({ ...done, best: { ...done.best, maze: 0 } })).toBeNull();
    expect(parseSave({ ...done, best: { ...done.best, maze: done.timeMs - 1 } })).toBeNull();
    expect(parseSave({ ...done, record: false, best: { ...done.best, maze: done.timeMs - 1 } })).toEqual({
      ...done, record: false, best: { ...done.best, maze: done.timeMs - 1 },
    });
  });

  it('saveGame dan loadGame membawa rekor dan sirkuit, korup atau versi salah kembali fresh', () => {
    const store = memoryStorage();
    const done = race({ ...startRace(freshState('maze')), nextCp: 0 });
    expect(parseSave(parseSave(done))).toEqual(done);
    saveGame(done);
    expect(store.has(`fragmen.${SAVE_KEY}`)).toBe(true);
    const loaded = loadGame();
    expect(loaded).toEqual(freshState('maze', done.best));
    expect(loaded.best.maze).toBe(done.timeMs);

    saveGame({ ...startRace(freshState('snake', loaded.best)), car: { x: 300, y: 300, angle: 10, speed: 40 }, timeMs: 900 });
    expect(loadGame()).toEqual(freshState('snake', loaded.best));

    store.set(`fragmen.${SAVE_KEY}`, '{bukan json');
    expect(loadGame()).toEqual(freshState());
    store.set(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: 99, checksum: 'x', data: done }));
    expect(loadGame()).toEqual(freshState());
    writeStorageRaw(SAVE_KEY, packSave({ ...done, lap: 1 }, SAVE_VERSION));
    expect(loadGame()).toEqual(freshState());
    store.clear();
    expect(loadGame()).toEqual(freshState());
  });

  it('setiap sirkuit bisa diselesaikan sopir otomatis', () => {
    for (const id of ['oval', 'snake', 'maze'] as TrackId[]) {
      const done = race({ ...startRace(freshState(id)), nextCp: 0 });
      expect(done.phase, id).toBe('done');
      expect(done.lap, id).toBe(LAPS);
      expect(done.best[id], id).toBe(done.timeMs);
    }
  });
});
