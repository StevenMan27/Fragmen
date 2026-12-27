import { describe, expect, it } from 'vitest';
import {
  COLOR_COUNT, EMPTY_STATS, MAX_GUESSES, PALETTE, PEG_COUNT, SAVE_KEY,
  addColor, colorAt, colorLetter, colorName, feedbackText, freshGame, guessText, isColor,
  isValidGuess, loadGame, newGame, parseSave, randomSecret, removePeg, saveGame, scoreGuess,
  selectSlot, submitGuess,
} from '../../src/games/mastermind-codebreaker/logic';
import type { GameState } from '../../src/games/mastermind-codebreaker/logic';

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

const seq = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length] ?? 0;
};

function playWrong(state: GameState, secret: readonly number[]): GameState {
  let s = state;
  for (let i = 0; i < MAX_GUESSES; i += 1) {
    const guess = secret.map((c) => (c + 1) % COLOR_COUNT);
    s = submitGuess(s, guess);
  }
  return s;
}

describe('kode: mastermind empat warna', () => {
  it('konstanta, palet enam warna dengan huruf unik', () => {
    expect([PEG_COUNT, COLOR_COUNT, MAX_GUESSES]).toEqual([4, 6, 10]);
    expect(PALETTE).toHaveLength(6);
    expect(PALETTE.map((p) => p.id)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(new Set(PALETTE.map((p) => p.letter)).size).toBe(6);
    expect(colorName(2)).toBe('Kuning');
    expect(colorLetter(5)).toBe('O');
    expect(colorAt(9)).toBeUndefined();
    expect(colorName(9)).toBe('tidak dikenal');
    expect(colorLetter(9)).toBe('?');
    expect(isColor(0)).toBe(true);
    expect(isColor(5)).toBe(true);
    expect(isColor(6)).toBe(false);
    expect(isColor(1.5)).toBe(false);
    expect(isColor('1')).toBe(false);
    expect(isValidGuess([0, 1, 2, 3])).toBe(true);
    expect(isValidGuess([0, 1, 2])).toBe(false);
    expect(isValidGuess([0, 1, 2, 6])).toBe(false);
  });

  it('rahasia acak: empat warna valid dan mengikuti rng', () => {
    const secret = randomSecret(seq(0, 0.2, 0.5, 0.999));
    expect(secret).toEqual([0, 1, 3, 5]);
    expect(isValidGuess(randomSecret())).toBe(true);
  });

  it('skor: hitam lalu putih, duplikat dihitung jujur per warna', () => {
    expect(scoreGuess([0, 1, 2, 3], [0, 1, 2, 3])).toEqual({ black: 4, white: 0 });
    expect(scoreGuess([0, 1, 2, 3], [3, 2, 1, 0])).toEqual({ black: 0, white: 4 });
    expect(scoreGuess([0, 0, 1, 2], [0, 1, 1, 3])).toEqual({ black: 2, white: 0 });
    // Warna ada tetapi posisi salah ikut dihitung per warna.
    expect(scoreGuess([0, 0, 1, 2], [1, 0, 0, 3])).toEqual({ black: 1, white: 2 });
    // Dua merah di tebakan, satu merah di kode: hanya satu yang dihitung.
    expect(scoreGuess([0, 1, 2, 3], [0, 0, 0, 0])).toEqual({ black: 1, white: 0 });
    expect(scoreGuess([0, 1, 0, 1], [1, 0, 1, 0])).toEqual({ black: 0, white: 4 });
    expect(scoreGuess([0, 0, 0, 0], [1, 2, 3, 4])).toEqual({ black: 0, white: 0 });
    expect(scoreGuess([4, 4, 5, 5], [4, 5, 4, 5])).toEqual({ black: 2, white: 2 });
    expect(scoreGuess([0, 1, 2, 3], [0, 4, 4, 4])).toEqual({ black: 1, white: 0 });
    expect(() => scoreGuess([0, 1, 2], [0, 1, 2, 3])).toThrow(RangeError);
    expect(() => scoreGuess([0, 1, 2, 3], [0, 1, 2, 9])).toThrow(RangeError);
  });

  it('papan: tambah warna mengisi slot kiri, ganti slot terpilih, hapus, pilih', () => {
    let s = freshGame([0, 1, 2, 3]);
    expect(s.status).toBe('playing');
    expect(s.selected).toBe(-1);
    s = addColor(s, 4);
    s = addColor(s, 5);
    expect(s.current).toEqual([4, 5]);
    expect(addColor(s, 9)).toBe(s);
    s = selectSlot(s, 0);
    expect(s.selected).toBe(0);
    const replaced = addColor(s, 2);
    expect(replaced.current).toEqual([2, 5]);
    expect(replaced.selected).toBe(-1);
    expect(addColor(replaced, 2).current).toEqual([2, 5, 2]);
    expect(selectSlot(freshGame([0, 1, 2, 3]), 5).selected).toBe(-1);
    const full = addColor(addColor(addColor(addColor(replaced, 0), 0), 0), 0);
    expect(full.current).toEqual([2, 5, 0, 0]);
    expect(addColor(full, 1)).toBe(full);
    expect(removePeg(selectSlot(full, 1)).current).toEqual([2, 0, 0]);
    expect(removePeg(full).current).toEqual([2, 5, 0]);
    const empty = removePeg(freshGame([0, 1, 2, 3]));
    expect(empty.current).toEqual([]);
  });

  it('kirim: salah mencatat petunjuk dan mengosongkan baris aktif', () => {
    let s = freshGame([0, 1, 2, 3]);
    s = submitGuess(s, [0, 1, 4, 4]);
    expect(s.status).toBe('playing');
    expect(s.guesses).toEqual([{ colors: [0, 1, 4, 4], black: 2, white: 0 }]);
    expect(s.current).toEqual([]);
    expect(s.stats).toEqual({ played: 0, won: 0, lost: 0, best: 0 });
    expect(submitGuess(s, [0, 1])).toBe(s);
  });

  it('menang: empat hitam, statistik bertambah, best mengecil ke tebakan paling sedikit', () => {
    let s = freshGame([0, 1, 2, 3]);
    s = submitGuess(s, [0, 1, 4, 4]);
    s = submitGuess(s, [0, 1, 2, 3]);
    expect(s.status).toBe('won');
    expect(s.guesses).toHaveLength(2);
    expect(s.guesses[1]).toEqual({ colors: [0, 1, 2, 3], black: 4, white: 0 });
    expect(s.stats).toEqual({ played: 1, won: 1, lost: 0, best: 2 });
    const again = submitGuess(newGame({ ...s, secret: [1, 1, 1, 1], guesses: [], current: [], selected: -1, status: 'won' }, seq(0.1, 0.1, 0.1, 0.1)), [0, 0, 0, 0]);
    expect(again.status).toBe('won');
    expect(again.stats.best).toBe(1);
    expect(submitGuess(s, [0, 1, 2, 3])).toBe(s);
    expect(addColor(s, 0)).toBe(s);
    expect(removePeg(s)).toBe(s);
    expect(selectSlot(s, 0)).toBe(s);
  });

  it('kalah: tebakan ke-10 salah menutup permainan dan menghitung statistik', () => {
    const secret = [0, 1, 2, 3];
    let s = freshGame(secret);
    s = addColor(addColor(addColor(addColor(s, 4), 4), 4), 4);
    for (let i = 0; i < MAX_GUESSES - 1; i += 1) s = submitGuess(s, [4, 4, 4, 4]);
    expect(s.status).toBe('playing');
    expect(s.guesses).toHaveLength(9);
    s = submitGuess(s, [4, 4, 4, 4]);
    expect(s.status).toBe('lost');
    expect(s.guesses).toHaveLength(10);
    expect(s.guesses[MAX_GUESSES - 1]).toEqual({ colors: [4, 4, 4, 4], black: 0, white: 0 });
    expect(s.stats).toEqual({ played: 1, won: 0, lost: 1, best: 0 });
    expect(addColor(s, 0)).toBe(s);
  });

  it('teks petunjuk dan tebakan memakai nama warna', () => {
    expect(feedbackText({ black: 2, white: 1 })).toBe('2 hitam, 1 putih');
    expect(guessText([0, 5])).toBe('Merah, Oranye');
    expect(guessText([])).toBe('');
  });

  it('parseSave: valid, menolak skor palsu, status tidak konsisten, dan bentuk rusak', () => {
    let s = freshGame([0, 1, 2, 3]);
    s = addColor(s, 4);
    s = submitGuess(s, [1, 2, 3, 0]);
    const ok = parseSave(JSON.parse(JSON.stringify(s)));
    expect(ok).not.toBeNull();
    expect(ok?.guesses).toEqual(s.guesses);
    expect(ok?.current).toEqual([]);
    expect(ok?.status).toBe('playing');
    const won = parseSave(JSON.parse(JSON.stringify(submitGuess(s, [0, 1, 2, 3]))));
    expect(won?.status).toBe('won');
    const lostState = playWrong(freshGame([0, 1, 2, 3]), [0, 1, 2, 3]);
    expect(parseSave(JSON.parse(JSON.stringify(lostState)))?.status).toBe('lost');
    expect(parseSave(null)).toBeNull();
    expect(parseSave({ secret: [0, 1, 2], guesses: [], current: [], selected: -1, status: 'playing', stats: EMPTY_STATS })).toBeNull();
    expect(parseSave({ secret: [0, 1, 2, 3], guesses: [{ colors: [0, 1, 2, 3], black: 1, white: 1 }], current: [], selected: -1, status: 'playing', stats: EMPTY_STATS })).toBeNull();
    expect(parseSave({ ...JSON.parse(JSON.stringify(submitGuess(s, [0, 1, 2, 3]))), current: [0] })).toBeNull();
    expect(parseSave({ secret: [0, 1, 2, 3], guesses: [], current: [9], selected: -1, status: 'playing', stats: EMPTY_STATS })).toBeNull();
    expect(parseSave({ secret: [0, 1, 2, 3], guesses: [], current: [], selected: -1, status: 'playing', stats: EMPTY_STATS })?.stats).toEqual(EMPTY_STATS);
  });

  it('simpan dan muat: pulih dari localStorage, rusak kembali ke permainan segar', () => {
    memoryStorage();
    let s = freshGame([5, 4, 3, 2]);
    s = addColor(addColor(s, 1), 1);
    s = submitGuess(s, [1, 1, 1, 1]);
    s = addColor(s, 2);
    saveGame(s);
    expect(localStorage.getItem(`fragmen.${SAVE_KEY}`)).toBeTruthy();
    const loaded = loadGame();
    expect(loaded.secret).toEqual([5, 4, 3, 2]);
    expect(loaded.guesses).toEqual(s.guesses);
    expect(loaded.current).toEqual([2]);
    expect(loaded.status).toBe('playing');
    localStorage.setItem(`fragmen.${SAVE_KEY}`, 'rusak');
    const fresh = loadGame();
    expect(fresh.guesses).toEqual([]);
    expect(fresh.status).toBe('playing');
    expect(isValidGuess(fresh.secret)).toBe(true);
    localStorage.setItem(`fragmen.${SAVE_KEY}`, JSON.stringify({ v: 1, checksum: 'salah', data: s }));
    expect(loadGame().guesses).toEqual([]);
  });
});
