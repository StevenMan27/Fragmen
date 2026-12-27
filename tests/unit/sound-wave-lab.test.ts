import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PARAMS, DISPLAY_SCALE, DRIFT, FREQ_STEP, MAX_AMP, MAX_FREQ, MIN_AMP, MIN_FREQ,
  SECOND_GAIN, SECOND_RATIO, SPECTRUM_BINS, SPECTRUM_MAX_HZ, TIME_WINDOW, WAVES, WAVE_NAME,
  createAnnouncer, decibel, formatAmpPercent, formatHz, isWaveKind, keyIntent,
  loadWave, normalizeAmp, normalizeFreq, oscillate, paramLine, samplePrimary, sampleSecondary,
  sampleSum, saveWave, spectrumBars,
} from '../../src/games/sound-wave-lab/wave';

function memoryStorage(): void {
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
}

describe('getar: gelombang suara', () => {
  it('konstanta dan default sesuai rancangan', () => {
    expect(DEFAULT_PARAMS).toEqual({ freq: 220, amp: 0.5, wave: 'sine' });
    expect([MIN_FREQ, MAX_FREQ, FREQ_STEP]).toEqual([40, 1000, 5]);
    expect([MIN_AMP, MAX_AMP]).toEqual([0, 1]);
    expect(SECOND_RATIO).toBe(1.5);
    expect(SECOND_GAIN).toBe(0.6);
    expect(DISPLAY_SCALE).toBeCloseTo(1 / 1.6, 12);
    expect(TIME_WINDOW).toBe(0.03);
    expect(DRIFT).toBe(0.5);
    expect(WAVES.map((w) => w.id)).toEqual(['sine', 'square', 'saw']);
    expect(WAVES.map((w) => w.label)).toEqual(['Sinus', 'Kotak', 'Gergaji']);
    expect(WAVE_NAME.square).toBe('Kotak');
  });

  it('osilasi satu siklus: sinus, kotak, gergaji di titik kunci', () => {
    expect(oscillate('sine', 0)).toBeCloseTo(0, 12);
    expect(oscillate('sine', 0.25)).toBeCloseTo(1, 12);
    expect(oscillate('sine', 0.5)).toBeCloseTo(0, 12);
    expect(oscillate('sine', 0.75)).toBeCloseTo(-1, 12);
    expect(oscillate('square', 0)).toBe(1);
    expect(oscillate('square', 0.49)).toBe(1);
    expect(oscillate('square', 0.5)).toBe(-1);
    expect(oscillate('square', 0.99)).toBe(-1);
    expect(oscillate('saw', 0)).toBe(-1);
    expect(oscillate('saw', 0.5)).toBeCloseTo(0, 12);
    expect(oscillate('saw', 0.25)).toBeCloseTo(-0.5, 12);
    expect(oscillate('saw', 0.75)).toBeCloseTo(0.5, 12);
    expect(oscillate('sine', -0.25)).toBeCloseTo(-1, 12);
    expect(oscillate('sine', 2.25)).toBeCloseTo(1, 12);
  });

  it('sampel utama, kedua, dan jumlah: frekuensi kedua 1,5x dan gain 0,6', () => {
    const p = { freq: 200, amp: 0.8, wave: 'sine' as const };
    for (const t of [0, 0.001, 0.0025, 0.01]) {
      expect(samplePrimary(p, t)).toBeCloseTo(0.8 * Math.sin(2 * Math.PI * 200 * t), 12);
      expect(sampleSecondary(p, t)).toBeCloseTo(0.6 * 0.8 * Math.sin(2 * Math.PI * 300 * t), 12);
      expect(sampleSum(p, t)).toBeCloseTo(samplePrimary(p, t) + sampleSecondary(p, t), 12);
    }
    expect(samplePrimary(p, 0)).toBe(0);
    const zero = { ...p, amp: 0 };
    expect(sampleSum(zero, 0.001)).toBe(0);
  });

  it('spektrum harmonik: sinus satu pita, kotak tanpa harmonik genap, gergaji semua', () => {
    const bins = spectrumBars('sine', 200, 0.5);
    expect(bins).toHaveLength(SPECTRUM_BINS);
    const binOf = (hz: number) => Math.min(SPECTRUM_BINS - 1, Math.floor((hz / SPECTRUM_MAX_HZ) * SPECTRUM_BINS));
    const nonzero = (arr: number[]) => arr.map((v, i) => (v > 0 ? i : -1)).filter((i) => i >= 0);
    expect(nonzero(bins)).toEqual([binOf(200), binOf(300)]);
    expect(bins[binOf(200)]).toBeCloseTo(0.5, 12);
    expect(bins[binOf(300)]).toBeCloseTo(0.3, 12);
    const sq = spectrumBars('square', 200, 0.5);
    expect(sq[binOf(600)]).toBeCloseTo(0.5 / 3, 12);
    expect(sq[binOf(200)]).toBeCloseTo(0.5, 12);
    expect(sq[binOf(400)]).toBe(0);
    expect(sq[binOf(500)]).toBe(0);
    const sw = spectrumBars('saw', 200, 0.5);
    expect(sw[binOf(400)]).toBeGreaterThan(0);
    expect(sw.some((v) => v > 1)).toBe(false);
    expect(spectrumBars('sine', 0, 0.5).every((v) => v === 0)).toBe(true);
    expect(spectrumBars('sine', -100, 0.5).every((v) => v === 0)).toBe(true);
    expect(spectrumBars('sine', Number.NaN, 0.5).every((v) => v === 0)).toBe(true);
    expect(spectrumBars('sine', 1, 0.5).every((v) => v >= 0 && v <= 1)).toBe(true);
    expect(spectrumBars('sine', 1000, 0).every((v) => v === 0)).toBe(true);
  });

  it('normalisasi dan format: frekuensi dibulatkan ke langkah 5, amplitudo 2 desimal', () => {
    expect(normalizeFreq(222)).toBe(220);
    expect(normalizeFreq(223)).toBe(225);
    expect(normalizeFreq(-50)).toBe(MIN_FREQ);
    expect(normalizeFreq(5000)).toBe(MAX_FREQ);
    expect(normalizeFreq(Number.NaN)).toBe(DEFAULT_PARAMS.freq);
    expect(normalizeAmp(0.555)).toBe(0.56);
    expect(normalizeAmp(-1)).toBe(0);
    expect(normalizeAmp(9)).toBe(1);
    expect(normalizeAmp(Number.NaN)).toBe(DEFAULT_PARAMS.amp);
    expect(formatHz(220)).toBe('220 Hz');
    expect(formatHz(1000)).toBe('1.000 Hz');
    expect(formatAmpPercent(0.5)).toBe('50%');
    expect(formatAmpPercent(0.555)).toBe('56%');
    expect(isWaveKind('saw')).toBe(true);
    expect(isWaveKind('tri')).toBe(false);
    expect(paramLine({ freq: 220, amp: 0.5, wave: 'sine' })).toBe('Frekuensi 220 Hz, amplitudo 50 persen, gelombang sinus.');
    expect(decibel(1)).toBeCloseTo(0, 12);
    expect(decibel(0.5)).toBeCloseTo(-6.0206, 3);
    expect(decibel(0)).toBeCloseTo(-60, 12);
  });

  it('keyIntent: spasi, angka, panah, shift, reset, panduan, dan konteks yang diblokir', () => {
    const base = { dialog: false, typing: false, slider: false, control: false, repeat: false, shift: false };
    expect(keyIntent(' ', base)).toEqual({ kind: 'toggle' });
    expect(keyIntent(' ', { ...base, control: true })).toBeNull();
    expect(keyIntent('2', base)).toEqual({ kind: 'wave', wave: 'square' });
    expect(keyIntent('3', base)).toEqual({ kind: 'wave', wave: 'saw' });
    expect(keyIntent('4', base)).toBeNull();
    expect(keyIntent('ArrowRight', base)).toEqual({ kind: 'freq', dir: 1 });
    expect(keyIntent('ArrowLeft', base)).toEqual({ kind: 'freq', dir: -1 });
    expect(keyIntent('ArrowUp', { ...base, shift: true })).toEqual({ kind: 'amp', dir: 1 });
    expect(keyIntent('ArrowDown', { ...base, shift: true })).toEqual({ kind: 'amp', dir: -1 });
    expect(keyIntent('ArrowRight', { ...base, slider: true })).toBeNull();
    expect(keyIntent('r', base)).toEqual({ kind: 'reset' });
    expect(keyIntent('?', base)).toEqual({ kind: 'guide' });
    expect(keyIntent('?', { ...base, repeat: true })).toBeNull();
    expect(keyIntent(' ', { ...base, repeat: true })).toBeNull();
    expect(keyIntent(' ', { ...base, dialog: true })).toBeNull();
    expect(keyIntent(' ', { ...base, typing: true })).toBeNull();
    expect(keyIntent('x', base)).toBeNull();
  });

  it('announcer menahan perubahan beruntun dan membungkam timer saat dispose', async () => {
    const hadWindow = 'window' in globalThis;
    if (!hadWindow) Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true });
    let now = 1000;
    const originalNow = performance.now.bind(performance);
    Object.defineProperty(performance, 'now', { value: () => now, configurable: true });
    const emitted: string[] = [];
    const announcer = createAnnouncer((text) => emitted.push(text), 100);
    try {
      announcer.say('pertama', true);
      expect(emitted).toEqual(['pertama']);
      announcer.say('kedua', false);
      announcer.say('ketiga', false);
      now += 50;
      await new Promise((resolve) => setTimeout(resolve, 130));
      expect(emitted).toEqual(['pertama', 'ketiga']);
      announcer.say('keempat', false);
      announcer.dispose();
      await new Promise((resolve) => setTimeout(resolve, 130));
      expect(emitted).toEqual(['pertama', 'ketiga']);
    } finally {
      Object.defineProperty(performance, 'now', { value: originalNow, configurable: true });
      if (!hadWindow) Reflect.deleteProperty(globalThis, 'window');
    }
  });

  it('simpan dan muat parameter: pulih setelah reload, simpanan rusak kembali ke default', () => {
    memoryStorage();
    expect(loadWave()).toEqual({ ...DEFAULT_PARAMS, fresh: true });
    saveWave({ freq: 330, amp: 0.6, wave: 'square' });
    expect(localStorage.getItem('fragmen.game.sound-wave-lab.v1')).toBeTruthy();
    expect(loadWave()).toEqual({ freq: 330, amp: 0.6, wave: 'square', fresh: false });
    saveWave({ freq: 9999, amp: 5, wave: 'saw' });
    expect(loadWave()).toEqual({ freq: MAX_FREQ, amp: MAX_AMP, wave: 'saw', fresh: false });
    localStorage.setItem('fragmen.game.sound-wave-lab.v1', 'bukan json');
    expect(loadWave()).toEqual({ ...DEFAULT_PARAMS, fresh: true });
    localStorage.setItem('fragmen.game.sound-wave-lab.v1', JSON.stringify({ v: 1, checksum: 'salah', data: { freq: 300, amp: 0.5, wave: 'sine' } }));
    expect(loadWave()).toEqual({ ...DEFAULT_PARAMS, fresh: true });
  });
});
