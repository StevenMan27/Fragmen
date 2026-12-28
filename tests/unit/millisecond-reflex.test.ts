import { describe, expect, it } from 'vitest';
import {
  DELAY_MAX_MS, DELAY_MIN_MS, HISTORY_MAX, SAVE_KEY, SAVE_VERSION, average, bestOf, clickDuringGo,
  clickDuringWaiting, formatMs, freshState, loadGame, markGo, nextDelay, parseSave, resetStats, saveGame,
  startAttempt,
} from '../../src/games/millisecond-reflex/logic';
import type { GameState } from '../../src/games/millisecond-reflex/logic';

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

describe('milidetik: waktu reaksi', () => {
  it('freshState: idle bersih dengan angka nol dan riwayat kosong', () => {
    const start = freshState();
    expect(start).toEqual({ phase: 'idle', startedAt: 0, result: null, history: [], attempts: 0, best: null, earlyCount: 0 });
    expect(resetStats({ ...start, attempts: 4, earlyCount: 2 })).toEqual(start);
    expect(resetStats(start)).not.toBe(start);
  });

  it('startAttempt hanya dari idle, done, atau early; waiting dan go mengembalikan state sama', () => {
    const start = freshState();
    const waiting = startAttempt(start);
    expect([waiting.phase, waiting.startedAt, waiting.result]).toEqual(['waiting', 0, null]);
    expect(start.phase).toBe('idle');
    expect(startAttempt(waiting)).toBe(waiting);
    const go = markGo(waiting, 1000);
    expect(startAttempt(go)).toBe(go);
    const done = clickDuringGo(go, 1250);
    const doneAgain = startAttempt({ ...done, result: 999 });
    expect([doneAgain.phase, doneAgain.result, doneAgain.history]).toEqual(['waiting', null, done.history]);
    const early = clickDuringWaiting(waiting);
    const earlyAgain = startAttempt({ ...early, result: 5 });
    expect([earlyAgain.phase, earlyAgain.result]).toEqual(['waiting', null]);
  });

  it('markGo hanya dari waiting dan menjepit waktu negatif atau tidak terhingga', () => {
    const start = freshState();
    expect(markGo(start, 1000)).toBe(start);
    const waiting = startAttempt(start);
    expect(markGo(waiting, 1234)).toMatchObject({ phase: 'go', startedAt: 1234 });
    expect(markGo(waiting, -50)).toMatchObject({ phase: 'go', startedAt: 0 });
    expect(markGo(waiting, Number.NaN)).toMatchObject({ phase: 'go', startedAt: 0 });
    expect(markGo(waiting, Number.POSITIVE_INFINITY)).toMatchObject({ phase: 'go', startedAt: 0 });
    const done = clickDuringGo(markGo(waiting, 100), 400);
    expect(markGo(done, 2000)).toBe(done);
  });

  it('klik saat merah: terlalu cepat, tidak masuk riwayat, earlyCount naik', () => {
    const start = freshState();
    expect(clickDuringWaiting(start)).toBe(start);
    const waiting = startAttempt(start);
    const early = clickDuringWaiting(waiting);
    expect(early).toMatchObject({ phase: 'early', earlyCount: 1, attempts: 0, history: [], result: null });
    expect(clickDuringWaiting(early)).toBe(early);
    expect(clickDuringWaiting({ ...waiting, earlyCount: 5 })).toMatchObject({ phase: 'early', earlyCount: 6 });
  });

  it('klik saat hijau: hasil dibulatkan, riwayat dibatasi HISTORY_MAX, rekor turun, percobaan naik', () => {
    const start = freshState();
    expect(clickDuringGo(start, 500)).toBe(start);
    const go = markGo(startAttempt(start), 1000);
    const first = clickDuringGo(go, 1210.6);
    expect(first).toMatchObject({ phase: 'done', result: 211, history: [211], attempts: 1, best: 211, earlyCount: 0 });
    expect(first.startedAt).toBe(1000);
    expect(go.phase).toBe('go');
    const slower = clickDuringGo(markGo(startAttempt(first), 2000), 2450);
    expect(slower).toMatchObject({ result: 450, history: [211, 450], attempts: 2, best: 211 });
    const faster = clickDuringGo(markGo(startAttempt(slower), 3000), 3120);
    expect(faster).toMatchObject({ result: 120, history: [211, 450, 120], attempts: 3, best: 120 });
    const negative = clickDuringGo(markGo(startAttempt(faster), 5000), 4000);
    expect(negative.result).toBe(0);
    const broken = clickDuringGo(markGo(startAttempt(negative), 5000), Number.NaN);
    expect(broken.result).toBe(0);
    const full: GameState = {
      ...freshState(),
      phase: 'go',
      startedAt: 1000,
      history: Array.from({ length: HISTORY_MAX }, (_v, i) => 200 + i),
      attempts: HISTORY_MAX,
      best: 200,
    };
    const capped = clickDuringGo(full, 1500);
    expect(capped.history).toHaveLength(HISTORY_MAX);
    expect(capped.history[0]).toBe(201);
    expect(capped.history[HISTORY_MAX - 1]).toBe(500);
    expect([capped.attempts, capped.best, capped.result]).toEqual([HISTORY_MAX + 1, 200, 500]);
  });

  it('average, bestOf, dan formatMs menangani kosong, pembulatan, serta angka tidak sah', () => {
    expect(average([])).toBeNull();
    expect([average([200]), average([200, 301]), average([100, 201]), average([1, 2, 2])]).toEqual([200, 251, 151, 2]);
    expect(bestOf([])).toBeNull();
    expect(bestOf([300, 180, 240])).toBe(180);
    expect(bestOf([300, Number.NaN, Number.POSITIVE_INFINITY, 250])).toBe(250);
    expect(bestOf([Number.NaN, Number.NEGATIVE_INFINITY])).toBeNull();
    expect(formatMs(0)).toBe('0 ms');
    expect(formatMs(180)).toBe('180 ms');
    expect(formatMs(1250.4)).toBe('1.250 ms');
    expect(formatMs(999.6)).toBe('1.000 ms');
    expect(formatMs(-50)).toBe('-50 ms');
    expect(formatMs(Number.NaN)).toBe('0 ms');
    expect(formatMs(Number.POSITIVE_INFINITY)).toBe('0 ms');
  });

  it('nextDelay selalu di rentang 1800 sampai 4200 ms dan menjepit rng liar', () => {
    expect([DELAY_MIN_MS, DELAY_MAX_MS]).toEqual([1800, 4200]);
    expect(nextDelay(() => 0)).toBe(DELAY_MIN_MS);
    expect(nextDelay(() => 0.5)).toBe(3000);
    expect(nextDelay(() => 0.999999)).toBe(DELAY_MAX_MS);
    expect(nextDelay(() => 1)).toBe(DELAY_MAX_MS);
    expect(nextDelay(() => 7)).toBe(DELAY_MAX_MS);
    expect(nextDelay(() => -3)).toBe(DELAY_MIN_MS);
    expect(nextDelay(() => Number.NaN)).toBe(DELAY_MIN_MS);
    for (let i = 0; i <= 100; i += 1) {
      const ms = nextDelay(() => i / 100);
      expect(Number.isInteger(ms)).toBe(true);
      expect(ms).toBeGreaterThanOrEqual(DELAY_MIN_MS);
      expect(ms).toBeLessThanOrEqual(DELAY_MAX_MS);
    }
  });

  it('parseSave menerima state sah, membulatkan hasil, dan menurunkan rekor dari riwayat', () => {
    const raw = { phase: 'done', startedAt: 12.5, result: 210.4, history: [210.4, 333], attempts: 2, best: null, earlyCount: 1 };
    expect(parseSave(raw)).toEqual({
      phase: 'done', startedAt: 12.5, result: 210, history: [210, 333], attempts: 2, best: 210, earlyCount: 1,
    });
    const explicit = { ...raw, best: 500 };
    expect(parseSave(explicit)?.best).toBe(500);
    const empty = { phase: 'idle', startedAt: 0, result: null, history: [], attempts: 0, best: null, earlyCount: 0 };
    expect(parseSave(empty)).toEqual(freshState());
    const waiting = { ...empty, phase: 'waiting', startedAt: 5 };
    expect(parseSave(waiting)).toMatchObject({ phase: 'waiting', startedAt: 5 });
    const clamped = parseSave({
      phase: 'early', startedAt: 1e20, result: 1e9, history: Array.from({ length: HISTORY_MAX }, () => 700000.2),
      attempts: 5e9, best: 700000.2, earlyCount: 5e9,
    });
    expect(clamped?.startedAt).toBe(1_000_000_000_000_000);
    expect(clamped?.result).toBe(600_000);
    expect(clamped?.history).toHaveLength(HISTORY_MAX);
    expect(clamped?.history.every((ms) => ms === 600_000)).toBe(true);
    expect([clamped?.attempts, clamped?.best, clamped?.earlyCount]).toEqual([1_000_000_000, 600_000, 1_000_000_000]);
  });

  it('parseSave menolak fase, angka, riwayat, dan bentuk tidak sah', () => {
    const valid = { phase: 'done', startedAt: 12, result: 210, history: [210], attempts: 1, best: 210, earlyCount: 0 };
    expect(parseSave(valid)).not.toBeNull();
    expect(parseSave(null)).toBeNull();
    expect(parseSave('x')).toBeNull();
    expect(parseSave(7)).toBeNull();
    expect(parseSave([])).toBeNull();
    expect(parseSave({ ...valid, phase: 'paused' })).toBeNull();
    expect(parseSave({ ...valid, phase: 5 })).toBeNull();
    expect(parseSave({ ...valid, startedAt: -1 })).toBeNull();
    expect(parseSave({ ...valid, startedAt: '12' })).toBeNull();
    expect(parseSave({ ...valid, startedAt: Number.NaN })).toBeNull();
    expect(parseSave({ ...valid, startedAt: Number.POSITIVE_INFINITY })).toBeNull();
    expect(parseSave({ ...valid, result: -1 })).toBeNull();
    expect(parseSave({ ...valid, result: '210' })).toBeNull();
    expect(parseSave({ ...valid, result: Number.NaN })).toBeNull();
    expect(parseSave({ ...valid, result: undefined })).toBeNull();
    expect(parseSave({ ...valid, history: 'x' })).toBeNull();
    expect(parseSave({ ...valid, history: Array.from({ length: HISTORY_MAX + 1 }, () => 100) })).toBeNull();
    expect(parseSave({ ...valid, history: [210, -5] })).toBeNull();
    expect(parseSave({ ...valid, history: [210, '5'] })).toBeNull();
    expect(parseSave({ ...valid, history: [210, Number.NaN] })).toBeNull();
    expect(parseSave({ ...valid, attempts: -1 })).toBeNull();
    expect(parseSave({ ...valid, attempts: 1.5 })).toBeNull();
    expect(parseSave({ ...valid, attempts: '1' })).toBeNull();
    expect(parseSave({ ...valid, earlyCount: -1 })).toBeNull();
    expect(parseSave({ ...valid, earlyCount: 2.5 })).toBeNull();
    expect(parseSave({ ...valid, best: -5 })).toBeNull();
    expect(parseSave({ ...valid, best: '210' })).toBeNull();
    expect(parseSave({ ...valid, best: undefined })).toBeNull();
  });

  it('saveGame dan loadGame bolak-balik lewat localStorage, rusak atau versi salah kembali segar', () => {
    const store = memoryStorage();
    const played: GameState = {
      phase: 'done', startedAt: 0, result: 211, history: [211, 450], attempts: 2, best: 211, earlyCount: 1,
    };
    saveGame(played);
    const raw = store.get(`fragmen.${SAVE_KEY}`);
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw ?? '{}')).toMatchObject({ v: SAVE_VERSION });
    expect(loadGame()).toEqual(played);
    store.set(`fragmen.${SAVE_KEY}`, 'rusak');
    expect(loadGame()).toEqual(freshState());
    store.set(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: SAVE_VERSION, checksum: 'salah', data: played }));
    expect(loadGame()).toEqual(freshState());
    store.set(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: 9, checksum: 'x', data: played }));
    expect(loadGame()).toEqual(freshState());
    store.delete(`fragmen.${SAVE_KEY}`);
    expect(loadGame()).toEqual(freshState());
  });
});
