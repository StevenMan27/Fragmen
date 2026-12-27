import { useCallback, useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { useCanvas } from '../../engine/canvas';
import { useGameLoop } from '../../engine/loop';
import {
  DISPLAY_SCALE,
  DRIFT,
  SPECTRUM_BINS,
  TIME_WINDOW,
  WAVE_NAME,
  formatAmpPercent,
  formatHz,
  samplePrimary,
  sampleSecondary,
  sampleSum,
  spectrumBars,
} from './wave';
import type { WaveParams } from './wave';

interface OscilloscopeProps {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  params: WaveParams;
  playing: boolean;
  calm: boolean;
}

interface Size {
  width: number;
  height: number;
  dpr: number;
}

interface Palette {
  key: string;
  cat: string;
  ink1: string;
  ink3: string;
  line1: string;
  line2: string;
}

const SCOPE_SPLIT = 0.66;
const GRID_COLS = 16;
const BAR_COUNT = SPECTRUM_BINS;
const PAD_X = 12;

function themeKey(): string {
  const root = document.documentElement;
  return `${root.dataset.theme ?? ''}|${root.dataset.cat ?? ''}`;
}

function readPalette(canvas: HTMLCanvasElement): Palette {
  const style = getComputedStyle(canvas);
  const pick = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  return {
    key: themeKey(),
    cat: pick('--cat', '#15803d'),
    ink1: pick('--ink-1', '#1c1917'),
    ink3: pick('--ink-3', '#766f6a'),
    line1: pick('--line-1', '#e7e0d4'),
    line2: pick('--line-2', '#d6ccbb'),
  };
}

// Osiloskop: gelombang utama (warna alam), gelombang kedua (redup putus-putus),
// hasil jumlahnya (tinta utama), lalu spektrum harmonik di bagian bawah.
export function Oscilloscope({ canvasRef, params, playing, calm }: OscilloscopeProps) {
  const sizeRef = useRef<Size>({ width: 0, height: 0, dpr: 1 });
  const phaseRef = useRef(0);
  const paletteRef = useRef<Palette | null>(null);
  const paramsRef = useRef(params);
  const playingRef = useRef(playing);
  const calmRef = useRef(calm);
  const dirtyRef = useRef(true);

  paramsRef.current = params;
  playingRef.current = playing;
  calmRef.current = calm;

  const onResize = useCallback((size: Size) => {
    sizeRef.current = size;
    dirtyRef.current = true;
  }, []);

  useCanvas(canvasRef, onResize, { maxDpr: 2, touchNone: false });

  useEffect(() => {
    dirtyRef.current = true;
  }, [params, playing, calm]);

  // Gerak dikurangi: fase kembali ke awal dan gelombang membeku.
  useEffect(() => {
    if (!calm) return;
    phaseRef.current = 0;
    dirtyRef.current = true;
  }, [calm]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const { width, height, dpr } = sizeRef.current;
    if (width < 2 || height < 2) return;
    if (!paletteRef.current || paletteRef.current.key !== themeKey()) paletteRef.current = readPalette(canvas);
    const p = paletteRef.current;
    const current = paramsRef.current;
    const phase = phaseRef.current;
    const moving = playingRef.current && !calmRef.current;
    const split = Math.round(height * SCOPE_SPLIT);
    const mid = split / 2;
    const left = PAD_X;
    const right = Math.max(left + 1, width - PAD_X);
    const span = right - left;
    const reach = Math.max(8, mid - 12);
    const startSec = phase / current.freq;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // Kisi osiloskop: garis vertikal halus, garis tengah dan garis bantu horizontal.
    ctx.lineWidth = 1;
    ctx.strokeStyle = p.line2;
    ctx.beginPath();
    for (let i = 0; i <= GRID_COLS; i += 1) {
      const x = Math.round(left + (span * i) / GRID_COLS) + 0.5;
      ctx.moveTo(x, 10);
      ctx.lineTo(x, split - 8);
    }
    ctx.stroke();
    ctx.strokeStyle = p.line1;
    ctx.beginPath();
    ctx.moveTo(left, Math.round(mid) + 0.5);
    ctx.lineTo(right, Math.round(mid) + 0.5);
    for (let i = 1; i < 4; i += 2) {
      const y = Math.round((split * i) / 4) + 0.5;
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
    }
    ctx.stroke();

    const steps = Math.max(160, Math.ceil(span));
    const drawWave = (value: (seconds: number) => number): void => {
      ctx.beginPath();
      for (let i = 0; i <= steps; i += 1) {
        const seconds = startSec + (i / steps) * TIME_WINDOW;
        const y = mid - value(seconds) * reach;
        const x = left + (span * i) / steps;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Gelombang utama dan gelombang kedua.
    ctx.strokeStyle = p.cat;
    ctx.lineWidth = 2;
    drawWave((seconds) => samplePrimary(current, seconds) * DISPLAY_SCALE);
    ctx.save();
    ctx.strokeStyle = p.ink3;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    drawWave((seconds) => sampleSecondary(current, seconds) * DISPLAY_SCALE);
    ctx.restore();

    // Hasil superposisi kedua gelombang.
    ctx.strokeStyle = p.ink1;
    ctx.lineWidth = 2.25;
    drawWave((seconds) => sampleSum(current, seconds) * DISPLAY_SCALE);

    // Spektrum harmonik: batang tetap saat diam, berdenyut pelan saat berbunyi.
    const specTop = split + 6;
    const specH = Math.max(16, height - specTop - 10);
    const floor = Math.round(specTop + specH) + 0.5;
    const spectrum = spectrumBars(current.wave, current.freq, current.amp);
    const slot = span / BAR_COUNT;
    const barW = Math.max(2, slot * 0.62);
    ctx.strokeStyle = p.line2;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left, floor);
    ctx.lineTo(right, floor);
    ctx.stroke();
    const clock = phase * Math.PI * 4;
    for (let i = 0; i < BAR_COUNT; i += 1) {
      const level = spectrum[i] ?? 0;
      const pulse = moving ? 0.84 + 0.16 * Math.sin(clock + i * 0.55) : 1;
      const hgt = level <= 0.004 ? 2 : Math.max(3, level * pulse * specH);
      const x = left + slot * i + (slot - barW) / 2;
      ctx.fillStyle = level <= 0.004 ? p.line2 : p.cat;
      ctx.fillRect(x, floor - 1 - hgt, barW, hgt);
    }
  }, [canvasRef]);

  // Fase hanya maju saat berbunyi dan gerak tidak dikurangi; selain itu gambar diam.
  useGameLoop((dt) => {
    const moving = playingRef.current && !calmRef.current;
    if (moving) phaseRef.current = (phaseRef.current + dt * DRIFT) % 1;
    if (paletteRef.current && paletteRef.current.key !== themeKey()) dirtyRef.current = true;
    if (!moving && !dirtyRef.current) return;
    dirtyRef.current = false;
    draw();
  });

  const motionText = playing && !calm ? 'gelombang berjalan' : 'gelombang diam';
  const label = `Osiloskop gelombang ${WAVE_NAME[params.wave].toLowerCase()}, ${formatHz(params.freq)}, amplitudo ${formatAmpPercent(params.amp)}, ${motionText}.`;

  return <canvas ref={canvasRef} className="getar-canvas" role="img" aria-label={label} />;
}
