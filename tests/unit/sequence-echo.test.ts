import { describe, expect, it } from 'vitest';
import {
  GAP_MS, PAD_COUNT, SAVE_KEY, SAVE_VERSION, SHOW_MS, freqFor, freshState, initialAnnounce, loadGame, parseSave,
  patternAnnounce, pressPad, resetStats, restartGame, restoreState, saveGame, showDone, startGame,
} from '../../src/games/sequence-echo/logic';
import type { GameState } from '../../src/games/sequence-echo/logic';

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

const zero = () => 0;
const seq = (...pads: number[]) => pads;

function raw(over: Record<string, unknown> = {}): Record<string, unknown> {
  return { ...freshState(), ...over };
}

describe('gema: ulangi pola cahaya empat tombol', () => {
  it('konstanta dan state segar', () => {
    expect([SAVE_KEY, SAVE_VERSION, PAD_COUNT, SHOW_MS, GAP_MS]).toEqual(['game.sequence-echo.v1', 1, 4, 550, 220]);
    expect(freshState()).toEqual({ sequence: [], input: [], round: 0, phase: 'show', started: false, best: 0, record: false, wrongPad: null });
  });

  it('startGame membuat ronde 1 dengan satu tombol dari rng, dan tidak mengulang bila sudah mulai', () => {
    const started = startGame(freshState(), () => 0.99);
    expect(started).toMatchObject({ sequence: [3], input: [], round: 1, phase: 'show', started: true, record: false, wrongPad: null });
    expect(startGame(started, () => 0)).toBe(started);
    expect(startGame(freshState(), () => Number.NaN).sequence).toEqual([0]);
    expect(startGame(freshState(), () => -5).sequence).toEqual([0]);
    expect(startGame(freshState(), () => 1).sequence).toEqual([3]);
    expect(startGame(freshState(), zero).sequence).toEqual([0]);
  });

  it('showDone hanya mengubah fase show menjadi input dan membersihkan input', () => {
    const shown: GameState = { sequence: [1, 2], input: [], round: 2, phase: 'show', started: true, best: 0, record: false, wrongPad: null };
    expect(showDone(shown)).toEqual({ ...shown, phase: 'input', input: [] });
    const idle = freshState();
    expect(showDone(idle)).toBe(idle);
    const done: GameState = { ...shown, phase: 'done' };
    expect(showDone(done)).toBe(done);
  });

  it('pressPad salah: kalah, menandai tombol salah, rekor naik hanya bila ronde sebelumnya lebih tinggi', () => {
    const base: GameState = { sequence: [0, 1, 2], input: [], round: 3, phase: 'input', started: true, best: 1, record: false, wrongPad: null };
    const lost = pressPad(base, 2);
    expect(lost).toMatchObject({ phase: 'done', wrongPad: 2, input: [], best: 2, record: true });
    expect(lost.sequence).toEqual([0, 1, 2]);
    const tie = pressPad({ ...base, best: 2 }, 2);
    expect([tie.record, tie.best]).toEqual([false, 2]);
    const below = pressPad({ ...base, round: 2, sequence: [0, 1], best: 5 }, 1);
    expect([below.record, below.best, below.wrongPad]).toEqual([false, 5, 1]);
    const first = pressPad({ sequence: [0], input: [], round: 1, phase: 'input', started: true, best: 0, record: false, wrongPad: null }, 1);
    expect([first.record, first.best, first.phase]).toEqual([false, 0, 'done']);
  });

  it('pressPad benar: menambah input sebagai awalan, lalu ronde berikutnya menambah satu langkah', () => {
    const base: GameState = { sequence: [0, 1], input: [], round: 2, phase: 'input', started: true, best: 0, record: false, wrongPad: null };
    const one = pressPad(base, 0, zero);
    expect([one.phase, one.round]).toEqual(['input', 2]);
    expect(one.input).toEqual([0]);
    expect(one.sequence).toEqual([0, 1]);
    const two = pressPad(one, 1, () => 0.6);
    expect([two.phase, two.round, two.input, two.wrongPad]).toEqual(['show', 3, [], null]);
    expect(two.sequence).toEqual([0, 1, 2]);
    expect(base.input).toEqual([]);
  });

  it('pressPad mengabaikan pad tidak sah, fase salah, atau belum mulai', () => {
    const input: GameState = { sequence: [0], input: [], round: 1, phase: 'input', started: true, best: 0, record: false, wrongPad: null };
    expect(pressPad(input, 4)).toBe(input);
    expect(pressPad(input, -1)).toBe(input);
    expect(pressPad(input, 1.5)).toBe(input);
    expect(pressPad({ ...input, phase: 'show' }, 0)).toEqual({ ...input, phase: 'show' });
    const stopped: GameState = { ...input, started: false };
    expect(pressPad(stopped, 0)).toBe(stopped);
    const noExpected: GameState = { ...input, sequence: [] };
    expect(pressPad(noExpected, 0)).toBe(noExpected);
  });

  it('ronde puncak 99 mengulang pola yang sama tanpa memanjang', () => {
    const pattern = Array.from({ length: 99 }, (_, i) => i % 4);
    let state: GameState = { sequence: pattern, input: [], round: 99, phase: 'input', started: true, best: 98, record: false, wrongPad: null };
    for (let i = 0; i < pattern.length; i += 1) state = pressPad(state, pattern[i] ?? 0, zero);
    expect([state.round, state.phase, state.sequence.length, state.input]).toEqual([99, 'show', 99, []]);
    expect(state.sequence).toEqual(pattern);
  });

  it('restartGame memulai ronde 1 baru dengan rekor dipertahankan, resetStats mengosongkan semuanya', () => {
    const done: GameState = { sequence: [0, 1], input: [0], round: 2, phase: 'done', started: true, best: 1, record: true, wrongPad: 2 };
    const again = restartGame(done, () => 0.5);
    expect(again).toMatchObject({ sequence: [2], input: [], round: 1, phase: 'show', started: true, best: 1, record: false, wrongPad: null });
    expect(resetStats(done)).toEqual(freshState());
  });

  it('restoreState mengulang ronde berjalan dari fase show, state selesai atau segar dibiarkan', () => {
    const input: GameState = { sequence: [0, 1], input: [0], round: 2, phase: 'input', started: true, best: 1, record: false, wrongPad: null };
    expect(restoreState(input)).toEqual({ ...input, phase: 'show', input: [], wrongPad: null });
    const show: GameState = { ...input, phase: 'show', input: [] };
    expect(restoreState(show)).toEqual(show);
    const done: GameState = { sequence: [0], input: [], round: 1, phase: 'done', started: true, best: 0, record: false, wrongPad: 1 };
    expect(restoreState(done)).toBe(done);
    const idle = freshState();
    expect(restoreState(idle)).toBe(idle);
  });

  it('freqFor memberi empat nada naik dan fallback 330', () => {
    const freqs = [0, 1, 2, 3].map(freqFor);
    expect(freqs).toEqual([330, 392, 494, 587]);
    expect(freqFor(4)).toBe(330);
    expect(freqFor(-1)).toBe(330);
  });

  it('pengumuman pola dan keadaan awal', () => {
    const running: GameState = { sequence: [0, 1, 2], input: [], round: 3, phase: 'show', started: true, best: 1, record: false, wrongPad: null };
    expect(patternAnnounce(running)).toBe('Ronde 3. Perhatikan pola 3 langkah.');
    expect(initialAnnounce(freshState())).toBe('Gema siap. Tekan mulai untuk melihat pola.');
    expect(initialAnnounce({ ...freshState(), best: 2 })).toBe('Gema siap. Rekor ronde 2. Tekan mulai untuk melihat pola.');
    expect(initialAnnounce(running)).toBe('Ronde 3. Perhatikan pola 3 langkah.');
    expect(initialAnnounce({ ...running, phase: 'done', record: true, best: 2, wrongPad: 1 })).toBe('Rekor baru: ronde 2.');
    expect(initialAnnounce({ ...running, phase: 'done', record: false, best: 1, wrongPad: 1 })).toBe('Kalah di ronde 3. Rekor ronde 1.');
  });

  it('parseSave menerima state sah: segar, show, input awalan, kalah, dan rekor baru', () => {
    expect(parseSave(raw())).toEqual(freshState());
    expect(parseSave(raw({ best: 4 }))).toMatchObject({ best: 4, started: false });
    const show = raw({ sequence: [1], input: [], round: 1, phase: 'show', started: true, best: 0, record: false, wrongPad: null });
    expect(parseSave(show)).toMatchObject({ sequence: [1], phase: 'show', started: true });
    expect(parseSave({ ...show, best: 7 })).toMatchObject({ round: 1, best: 7, phase: 'show' });
    const input = raw({ sequence: [0, 1], input: [0], round: 2, phase: 'input', started: true, best: 0, record: false, wrongPad: null });
    expect(parseSave(input)).toMatchObject({ input: [0], round: 2, phase: 'input' });
    expect(parseSave({ ...input, input: [], best: 5 })).toMatchObject({ input: [], best: 5 });
    const lost = raw({ sequence: [1, 1, 1], input: [1], round: 3, phase: 'done', started: true, best: 2, record: false, wrongPad: 2 });
    expect(parseSave(lost)).toMatchObject({ phase: 'done', record: false, best: 2, wrongPad: 2 });
    const rec = raw({ sequence: [2, 2, 1], input: [2, 2], round: 3, phase: 'done', started: true, best: 2, record: true, wrongPad: 0 });
    expect(parseSave(rec)).toMatchObject({ phase: 'done', record: true, best: 2, wrongPad: 0 });
  });

  it('parseSave menolak tipe, rentang, panjang, dan kombinasi tidak sah tanpa clamp', () => {
    const idle = raw();
    const show = raw({ sequence: [0], input: [], round: 1, phase: 'show', started: true, best: 0, record: false, wrongPad: null });
    const input = raw({ sequence: [0, 1], input: [0], round: 2, phase: 'input', started: true, best: 0, record: false, wrongPad: null });
    const lost = raw({ sequence: [1, 1, 1], input: [1], round: 3, phase: 'done', started: true, best: 2, record: false, wrongPad: 2 });
    const invalid: Record<string, unknown>[] = [
      { ...idle, best: -1 }, { ...idle, best: 1.5 }, { ...idle, best: '3' }, { ...idle, best: 100 },
      { ...idle, round: 1 }, { ...idle, record: true }, { ...idle, wrongPad: 0 }, { ...idle, sequence: [0] }, { ...idle, input: [0] },
      { ...idle, phase: 'done' }, { ...idle, started: 'true' }, { ...show, phase: 'run' }, { ...show, started: true, record: true },
      { ...show, started: true, sequence: [4] }, { ...show, started: true, sequence: [-1] }, { ...show, started: true, sequence: [1.5] },
      { ...show, started: true, sequence: [0, 1] }, { ...show, started: true, sequence: [] },
      { ...show, started: true, round: 0 }, { ...show, started: true, round: 100 },
      { ...show, started: true, input: [0] }, { ...show, started: true, wrongPad: 0 },
      { ...show, started: true, sequence: 'x' }, { ...show, started: true, input: 'x' },
      { ...input, input: [1] }, { ...input, input: [0, 1] }, { ...input, input: [0, 0] }, { ...input, sequence: [0, 4] },
      { ...input, wrongPad: 0 }, { ...input, record: true }, { ...input, round: 1 }, { ...input, best: -1 },
      { ...lost, wrongPad: null }, { ...lost, wrongPad: 4 }, { ...lost, wrongPad: 1 }, { ...lost, input: [1, 1, 1] },
      { ...lost, input: [2] }, { ...lost, best: 1 }, { ...lost, sequence: [1, 1] },
      { ...lost, record: true, best: 1 }, { ...lost, record: 'ya' },
      { ...lost, input: [1, 1], wrongPad: 1, record: false, best: 2, phase: 'done' },
      raw({ sequence: [0], input: [], round: 1, phase: 'done', started: true, best: 0, record: true, wrongPad: 1 }),
    ];
    for (const value of invalid) expect(parseSave(value), JSON.stringify(value)).toBeNull();
    expect(parseSave(null)).toBeNull();
    expect(parseSave('x')).toBeNull();
    expect(parseSave([])).toBeNull();
  });

  it('saveGame dan loadGame bolak-balik, rusak atau versi salah kembali segar', () => {
    const store = memoryStorage();
    const played: GameState = { sequence: [3, 1], input: [3], round: 2, phase: 'input', started: true, best: 1, record: false, wrongPad: null };
    saveGame(played);
    const stored = store.get(`fragmen.${SAVE_KEY}`);
    expect(stored).toBeTruthy();
    expect(JSON.parse(stored ?? '{}')).toMatchObject({ v: SAVE_VERSION });
    expect(loadGame()).toEqual(played);
    const fresh = freshState();
    store.set(`fragmen.${SAVE_KEY}`, 'rusak');
    expect(loadGame()).toEqual(fresh);
    store.set(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: SAVE_VERSION, checksum: 'salah', data: played }));
    expect(loadGame()).toEqual(fresh);
    store.set(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: 9, checksum: 'x', data: played }));
    expect(loadGame()).toEqual(fresh);
    store.delete(`fragmen.${SAVE_KEY}`);
    expect(loadGame()).toEqual(fresh);
  });

  it('pola terbentuk dari rng dan tidak berbagi array dengan state lama', () => {
    const values = seq(0.1, 0.9, 0.5, 0.0);
    let i = 0;
    const rng = () => values[i++ % values.length] ?? 0;
    const s1 = startGame(freshState(), rng);
    expect(s1.sequence).toEqual([0]);
    const s2 = pressPad({ ...s1, phase: 'input' }, 0, rng);
    expect(s2.sequence).toEqual([0, 3]);
    const s3 = pressPad({ ...s2, phase: 'input' }, 0, rng);
    expect(s3.input).toEqual([0]);
    const s4 = pressPad(s3, 3, rng);
    expect(s4.sequence).toEqual([0, 3, 2]);
    expect(s1.sequence).toEqual([0]);
  });
});
