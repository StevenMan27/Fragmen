import { describe, expect, it } from 'vitest';
import {
  CANVAS_H, CANVAS_W, KEY_START, KEY_STEP, KEY_TURN, MAX_ATTEMPTS, MAX_POINTS, MIN_POINTS, MIN_SPAN, P_RAISE,
  SAVE_KEY, SAVE_VERSION, beginTrace, clampToCanvas, clearTrace, evaluateTrace, extendTrace, finishTrace, freshState,
  gradeLabel, loadGame, parseSave, resetStats, saveGame, stepKeyboard, toSaved,
} from '../../src/games/draw-a-perfect-circle/logic';
import type { GameState, Point } from '../../src/games/draw-a-perfect-circle/logic';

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

const CX = CANVAS_W / 2;
const CY = CANVAS_H / 2;

function ring(count: number, rx: number, ry = rx, wobble = 0): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < count; i += 1) {
    const t = (i / count) * Math.PI * 2;
    const r = 1 + wobble * Math.sin(t * 5);
    out.push({ x: CX + Math.cos(t) * rx * r, y: CY + Math.sin(t) * ry * r });
  }
  return out;
}

function trace(points: readonly Point[]): GameState {
  let state = freshState();
  for (const point of points) {
    if (state.points.length === 0) state = beginTrace(state, point);
    else state = extendTrace(state, point, 0);
  }
  return state;
}

function raw(patch: Record<string, unknown> = {}): Record<string, unknown> {
  return { ...toSaved({ ...freshState(), attempts: 3, best: 80 }), ...patch };
}

const DONE: GameState = {
  points: ring(64, 90),
  score: 100,
  attempts: 1,
  best: 100,
  done: true,
  record: true,
};

describe('lingkar: penilaian lingkaran dan rekor', () => {
  it('konstanta dan label nilai', () => {
    expect([SAVE_KEY, SAVE_VERSION, MAX_POINTS, MIN_POINTS, P_RAISE]).toEqual(['game.draw-a-perfect-circle.v1', 1, 1000, 12, 95]);
    expect([gradeLabel(100), gradeLabel(95), gradeLabel(85), gradeLabel(70), gradeLabel(50), gradeLabel(0)]).toEqual([
      'Hampir sempurna', 'Hampir sempurna', 'Sangat bulat', 'Cukup bulat', 'Masih meleset', 'Belum lingkaran',
    ]);
  });

  it('lingkaran sempurna mendekati 100, elips dan garis jelas lebih rendah, terlalu pendek ditolak', () => {
    const perfect = evaluateTrace(ring(120, 100));
    expect(perfect).toBe(100);
    expect(evaluateTrace(ring(64, 100, 100, 0.02))).toBeGreaterThanOrEqual(85);
    const ellipse = evaluateTrace(ring(120, 140, 60));
    expect(ellipse).not.toBeNull();
    expect(ellipse ?? 100).toBeLessThan(75);
    expect(ellipse ?? 0).toBeLessThan(perfect ?? 0);
    const line: Point[] = Array.from({ length: 60 }, (_v, i) => ({ x: 40 + i * 8, y: CY + (i % 2) }));
    expect(evaluateTrace(line)).toBeLessThan(10);
    expect(evaluateTrace(ring(MIN_POINTS - 1, 80))).toBeNull();
    expect(evaluateTrace(ring(MIN_POINTS, 80))).not.toBeNull();
    expect(evaluateTrace(ring(40, 12))).toBeNull();
    expect(evaluateTrace(ring(40, MIN_SPAN / 2))).toBeNull();
    expect(evaluateTrace([...ring(20, 80), { x: Number.NaN, y: 0 }])).toBeNull();
    expect(evaluateTrace([])).toBeNull();
  });

  it('beginTrace dan extendTrace: sampling jarak minimum, dijepit di kanvas, dan berhenti di 1000 titik', () => {
    const clamped = clampToCanvas({ x: -20, y: 9999 });
    expect(clamped).toEqual({ x: 0, y: CANVAS_H });
    expect(clampToCanvas({ x: Number.NaN, y: CANVAS_H / 2 })).toEqual({ x: 0, y: CANVAS_H / 2 });
    let state = beginTrace({ ...freshState(), attempts: 4, best: 70 }, { x: 100, y: 100 });
    expect(state.points).toEqual([{ x: 100, y: 100 }]);
    expect([state.attempts, state.best, state.done, state.score]).toEqual([4, 70, false, 0]);
    const near = extendTrace(state, { x: 102, y: 101 });
    expect(near).toBe(state);
    const moved = extendTrace(state, { x: 110, y: 100 });
    expect(moved.points).toEqual([{ x: 100, y: 100 }, { x: 110, y: 100 }]);
    state = moved;
    for (let i = 0; i < 1500; i += 1) state = extendTrace(state, { x: 200 + (i % 100) * 3, y: 200 + Math.floor(i / 100) * 20 }, 0);
    expect(state.points).toHaveLength(MAX_POINTS);
    const capped = extendTrace(state, { x: 590, y: 390 });
    expect(capped).toBe(state);
    const doneState = { ...state, done: true };
    expect(extendTrace(doneState, { x: 590, y: 390 })).toBe(doneState);
  });

  it('finishTrace: terlalu pendek dibersihkan tanpa menambah percobaan, nilai sah mencatat rekor dan percobaan', () => {
    const shortTrace = trace(ring(6, 80));
    const short = finishTrace(shortTrace);
    expect(short.outcome).toBe('short');
    expect([short.state.points.length, short.state.attempts, short.state.best, short.state.done]).toEqual([0, 0, 0, false]);
    const perfect = finishTrace({ ...trace(ring(96, 90)), attempts: 2, best: 60 });
    expect(perfect.outcome).toBe('scored');
    expect([perfect.state.score, perfect.state.attempts, perfect.state.best, perfect.state.done, perfect.state.record]).toEqual([100, 3, 100, true, true]);
    const again = finishTrace(perfect.state);
    expect(again.state).toBe(perfect.state);
    const lower = finishTrace({ ...trace(ring(96, 140, 60)), attempts: 3, best: 95 });
    expect(lower.state.score).toBeLessThan(95);
    expect([lower.state.attempts, lower.state.best, lower.state.record, lower.state.done]).toEqual([4, 95, false, true]);
    const tied = finishTrace({ ...trace(ring(96, 90)), attempts: 1, best: 100 });
    expect([tied.state.record, tied.state.best, tied.state.score]).toEqual([false, 100, 100]);
  });

  it('clearTrace membersihkan kertas dan penanda hasil tanpa menyentuh statistik; resetStats menghapus semua', () => {
    const cleared = clearTrace(DONE);
    expect(cleared).toEqual({ points: [], score: 0, attempts: 1, best: 100, done: false, record: false });
    const fresh = freshState();
    expect(clearTrace(fresh)).toBe(fresh);
    expect(resetStats()).toEqual({ points: [], score: 0, attempts: 0, best: 0, done: false, record: false });
  });

  it('stepKeyboard: panah membelok lalu maju, titik awal dipakai saat segar, dan tepi kertas memblokir', () => {
    const start = stepKeyboard(freshState(), 0, 0);
    expect(start.blocked).toBe(false);
    expect(start.heading).toBe(0);
    expect(start.state.points[0]).toEqual(KEY_START);
    expect(start.state.points[1]?.x).toBeCloseTo(KEY_START.x + KEY_STEP, 5);
    const right = stepKeyboard(start.state, 0, 1);
    expect(right.heading).toBeCloseTo(KEY_TURN, 5);
    expect(right.state.points).toHaveLength(3);
    const left = stepKeyboard(right.state, right.heading, -1);
    expect(left.heading).toBeCloseTo(0, 5);
    const back = stepKeyboard(left.state, left.heading, 0, true);
    expect(back.state.points).toHaveLength(5);
    expect(back.state.points[4]?.x).toBeLessThan(back.state.points[3]?.x ?? 0);
    const edgeState: GameState = { ...freshState(), points: [{ x: CANVAS_W - 2, y: 50 }] };
    const blocked = stepKeyboard(edgeState, 0, 0);
    expect([blocked.blocked, blocked.heading]).toEqual([true, 0]);
    expect(blocked.state).toBe(edgeState);
    const doneTurn = stepKeyboard(DONE, 0, 1);
    expect(doneTurn.state.done).toBe(false);
    expect(doneTurn.state.points[0]).toEqual(KEY_START);
  });

  it('parseSave menerima state sah dan menolak tipe, rentang, serta kombinasi salah tanpa clamp', () => {
    expect(parseSave(raw())).toEqual({ ...freshState(), attempts: 3, best: 80 });
    const savedStats = parseSave(raw({ attempts: 5, best: 87 }));
    expect(savedStats).toEqual({ points: [], score: 0, attempts: 5, best: 87, done: false, record: false });
    const doneValid = parseSave(JSON.parse(JSON.stringify(DONE)) as unknown);
    expect(doneValid).toEqual(DONE);
    expect(parseSave(JSON.parse(JSON.stringify({ ...DONE, record: false })) as unknown)?.record).toBe(false);
    expect(parseSave(null)).toBeNull();
    expect(parseSave('x')).toBeNull();
    expect(parseSave([])).toBeNull();
    expect(parseSave(raw({ score: 101 }))).toBeNull();
    expect(parseSave(raw({ score: -1 }))).toBeNull();
    expect(parseSave(raw({ score: 1 }))).toBeNull();
    expect(parseSave(raw({ score: 5.5 }))).toBeNull();
    expect(parseSave(raw({ attempts: -1 }))).toBeNull();
    expect(parseSave(raw({ attempts: MAX_ATTEMPTS + 1 }))).toBeNull();
    expect(parseSave(raw({ attempts: 0, best: 50 }))).toBeNull();
    expect(parseSave(raw({ best: 101 }))).toBeNull();
    expect(parseSave(raw({ best: '80' }))).toBeNull();
    expect(parseSave(raw({ done: 'tidak' }))).toBeNull();
    expect(parseSave(raw({ done: true }))).toBeNull();
    expect(parseSave(raw({ record: true }))).toBeNull();
    expect(parseSave(raw({ points: [{ x: 1, y: 2 }] }))).toBeNull();
    expect(parseSave(raw({ points: 'x' }))).toBeNull();
    expect(parseSave({ ...DONE, attempts: 0 })).toBeNull();
    expect(parseSave({ ...DONE, points: DONE.points.slice(0, MIN_POINTS - 1) })).toBeNull();
    expect(parseSave({ ...DONE, score: 99 })).toBeNull();
    expect(parseSave({ ...DONE, score: 99, best: 99, record: true })).toEqual({ ...DONE, score: 99, best: 99, record: true });
    expect(parseSave({ ...DONE, score: 0, best: 0, record: true })).toBeNull();
    expect(parseSave({ ...DONE, score: 0, best: 40, record: false })?.score).toBe(0);
    expect(parseSave({ ...DONE, record: true, best: 100, score: 99 })).toBeNull();
    expect(parseSave({ ...DONE, done: false })).toBeNull();
    expect(parseSave({ ...DONE, points: [...DONE.points, { x: CANVAS_W + 1, y: 10 }] })).toBeNull();
    expect(parseSave({ ...DONE, points: [...DONE.points, { x: 10, y: -1 }] })).toBeNull();
    expect(parseSave({ ...DONE, points: [...DONE.points, { x: Number.NaN, y: 10 }] })).toBeNull();
    expect(parseSave({ ...DONE, points: [...DONE.points, { x: '10', y: 10 }] })).toBeNull();
    expect(parseSave({ ...DONE, points: [...DONE.points, null] })).toBeNull();
    expect(parseSave({ ...DONE, points: Array.from({ length: MAX_POINTS + 1 }, () => ({ x: 1, y: 1 })) })).toBeNull();
    expect(parseSave({ ...DONE, attempts: 2, record: false })).toEqual({ ...DONE, attempts: 2, record: false });
  });

  it('saveGame menulis statistik saja, loadGame memulihkan rekor, dan data rusak kembali segar', () => {
    const store = memoryStorage();
    saveGame(DONE);
    const rawSaved = store.get(`fragmen.${SAVE_KEY}`);
    expect(rawSaved).toBeTruthy();
    expect(JSON.parse(rawSaved ?? '{}')).toMatchObject({ v: SAVE_VERSION });
    expect(loadGame()).toEqual({ points: [], score: 0, attempts: 1, best: 100, done: false, record: false });
    store.set(`fragmen.${SAVE_KEY}`, 'rusak');
    expect(loadGame()).toEqual(freshState());
    store.set(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: SAVE_VERSION, checksum: 'salah', data: DONE }));
    expect(loadGame()).toEqual(freshState());
    store.set(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: 9, checksum: 'x', data: DONE }));
    expect(loadGame()).toEqual(freshState());
    store.set(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: SAVE_VERSION, checksum: 'x', data: { ...DONE, best: -1 } }));
    expect(loadGame()).toEqual(freshState());
    store.delete(`fragmen.${SAVE_KEY}`);
    expect(loadGame()).toEqual(freshState());
  });
});
