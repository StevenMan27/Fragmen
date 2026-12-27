// Irama: delapan suara synth Web Audio dengan penjadwal lookahead.
import { getAudioContext, unlockAudio } from '../../engine/audio';
import { BPM_MAX, BPM_MIN, STEP_COUNT } from './types';
import type { Grid } from './types';

const LOOKAHEAD = 0.12;
const TICK_MS = 25;
const MASTER = 0.6;

export interface StepEvent {
  step: number;
  tracks: number[];
}

export interface IramaAudio {
  start: () => boolean;
  stop: () => void;
  setBpm: (bpm: number) => void;
  setGrid: (grid: Grid) => void;
  setMuted: (muted: boolean) => void;
  preview: (track: number) => void;
  takeVisual: () => StepEvent | null;
  dispose: () => void;
}

interface ToneSpec {
  type: OscillatorType;
  freq: number;
  t: number;
  dur: number;
  peak: number;
  to?: number;
  attack?: number;
  cutoff?: number;
}

interface HissSpec {
  t: number;
  dur: number;
  peak: number;
  type: BiquadFilterType;
  freq: number;
  freqTo?: number;
  q?: number;
}

function tone(ctx: AudioContext, out: AudioNode, spec: ToneSpec): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = spec.type;
  osc.frequency.setValueAtTime(spec.freq, spec.t);
  if (spec.to !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, spec.to), spec.t + spec.dur);
  const attack = Math.min(spec.attack ?? 0.005, spec.dur * 0.5);
  gain.gain.setValueAtTime(0.0001, spec.t);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, spec.peak), spec.t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, spec.t + spec.dur);
  osc.connect(gain);
  let tail: AudioNode = gain;
  if (spec.cutoff !== undefined) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = spec.cutoff;
    gain.connect(filter);
    tail = filter;
  }
  tail.connect(out);
  osc.onended = () => {
    osc.disconnect();
    gain.disconnect();
    if (tail !== gain) tail.disconnect();
  };
  osc.start(spec.t);
  osc.stop(spec.t + spec.dur + 0.04);
}

function hiss(ctx: AudioContext, out: AudioNode, noise: AudioBuffer, spec: HissSpec): void {
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = spec.type;
  filter.frequency.setValueAtTime(spec.freq, spec.t);
  if (spec.freqTo !== undefined) filter.frequency.exponentialRampToValueAtTime(Math.max(40, spec.freqTo), spec.t + spec.dur);
  filter.Q.value = spec.q ?? 0.7;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, spec.t);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, spec.peak), spec.t + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, spec.t + spec.dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(out);
  src.onended = () => {
    src.disconnect();
    filter.disconnect();
    gain.disconnect();
  };
  src.start(spec.t, Math.random() * 0.4);
  src.stop(spec.t + spec.dur + 0.04);
}

// Akor setengah birama: Am7 lalu Fmaj7, bass mengikuti akarnya.
const CHORDS = [
  [220.0, 261.63, 329.63, 392.0],
  [174.61, 220.0, 261.63, 329.63],
] as const;

function playVoice(ctx: AudioContext, out: AudioNode, noise: AudioBuffer, track: number, step: number, t: number): void {
  const low = step < 8;
  if (track === 0) {
    tone(ctx, out, { type: 'sine', freq: 150, to: 44, t, dur: 0.34, peak: 0.95, attack: 0.004 });
  } else if (track === 1) {
    hiss(ctx, out, noise, { t, dur: 0.17, peak: 0.26, type: 'highpass', freq: 1500 });
    tone(ctx, out, { type: 'triangle', freq: 188, to: 132, t, dur: 0.12, peak: 0.2 });
  } else if (track === 2) {
    hiss(ctx, out, noise, { t, dur: 0.055, peak: 0.13, type: 'highpass', freq: 7600 });
  } else if (track === 3) {
    tone(ctx, out, { type: 'triangle', freq: low ? 55 : 43.65, t, dur: 0.44, peak: 0.46, attack: 0.014, cutoff: 460 });
  } else if (track === 4) {
    (low ? CHORDS[0] : CHORDS[1]).forEach((freq, index) => {
      tone(ctx, out, { type: 'triangle', freq, t: t + index * 0.012, dur: 0.6, peak: 0.075, attack: 0.01, cutoff: 1500 });
    });
  } else if (track === 5) {
    tone(ctx, out, { type: 'sawtooth', freq: low ? 110 : 87.31, t, dur: 1.15, peak: 0.05, attack: 0.2, cutoff: 720 });
    tone(ctx, out, { type: 'triangle', freq: low ? 164.81 : 130.81, t, dur: 1.15, peak: 0.065, attack: 0.24, cutoff: 820 });
  } else if (track === 6) {
    tone(ctx, out, { type: 'triangle', freq: 540, to: 820, t, dur: 0.09, peak: 0.18 });
    hiss(ctx, out, noise, { t, dur: 0.035, peak: 0.07, type: 'bandpass', freq: 1700, q: 2 });
  } else {
    hiss(ctx, out, noise, { t, dur: 0.55, peak: 0.14, type: 'bandpass', freq: 320, freqTo: 3200, q: 1.6 });
    tone(ctx, out, { type: 'sine', freq: 660, to: 1320, t, dur: 0.4, peak: 0.04, attack: 0.08 });
  }
}

interface QueuedStep { step: number; time: number; tracks: number[]; }

export function createIramaAudio(initialBpm: number, initialGrid: Grid): IramaAudio {
  let bpm = initialBpm;
  let grid = initialGrid;
  let muted = false;
  let running = false;
  let audioClock = false;
  let timer: number | null = null;
  let nextStep = 0;
  let nextTime = 0;
  let queue: QueuedStep[] = [];
  let ctx: AudioContext | null = null;
  let out: GainNode | null = null;
  let noise: AudioBuffer | null = null;

  function ensureGraph(): AudioContext | null {
    const context = getAudioContext();
    if (!context) return null;
    if (ctx !== context) {
      ctx = context;
      noise = context.createBuffer(1, Math.floor(context.sampleRate), context.sampleRate);
      const data = noise.getChannelData(0);
      for (let index = 0; index < data.length; index += 1) data[index] = Math.random() * 2 - 1;
    }
    return context;
  }

  // Jam audio dipakai bila konteks berjalan; selain itu jam halaman menjaga playhead tetap hidup.
  function now(): number {
    return audioClock && ctx ? ctx.currentTime : performance.now() / 1000;
  }

  function stepSeconds(): number {
    return 60 / bpm / 4;
  }

  function scheduleStep(step: number, time: number): void {
    const tracks: number[] = [];
    for (let track = 0; track < grid.length; track += 1) {
      if (grid[track]?.[step] === true) tracks.push(track);
    }
    queue.push({ step, time, tracks });
    if (queue.length > 64) queue.splice(0, queue.length - 64);
    if (audioClock && ctx && out && noise) {
      for (const track of tracks) playVoice(ctx, out, noise, track, step, time);
    }
  }

  function tick(): void {
    if (!running) return;
    const context = ctx;
    if (context) {
      if (context.state === 'suspended') void context.resume();
      const live = context.state === 'running';
      if (live !== audioClock) {
        audioClock = live;
        queue = [];
        nextTime = (live ? context.currentTime : performance.now() / 1000) + 0.02;
      }
    }
    const horizon = now() + LOOKAHEAD;
    while (nextTime < horizon) {
      scheduleStep(nextStep, Math.max(nextTime, now()));
      nextTime += stepSeconds();
      nextStep = (nextStep + 1) % STEP_COUNT;
    }
  }

  function stop(): void {
    running = false;
    if (timer !== null) {
      window.clearInterval(timer);
      timer = null;
    }
    queue = [];
    if (ctx && out) {
      // Redam singkat lalu lepas bus agar ekor suara tidak menggantung.
      out.gain.setTargetAtTime(0, ctx.currentTime, 0.012);
      const bus = out;
      out = null;
      window.setTimeout(() => bus.disconnect(), 120);
    } else if (out) {
      out.disconnect();
      out = null;
    }
  }

  function start(): boolean {
    if (running) return true;
    const context = ensureGraph();
    if (context && noise) {
      out = context.createGain();
      out.gain.value = muted ? 0 : MASTER;
      out.connect(context.destination);
      void unlockAudio();
      if (context.state === 'suspended') void context.resume();
    }
    audioClock = context !== null && context.state === 'running';
    running = true;
    nextStep = 0;
    nextTime = now() + 0.08;
    queue = [];
    tick();
    timer = window.setInterval(tick, TICK_MS);
    return true;
  }

  function setBpm(next: number): void {
    bpm = Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(next)));
    if (running) nextTime = Math.min(nextTime, now() + stepSeconds());
  }

  function setMuted(next: boolean): void {
    muted = next;
    if (out && ctx) out.gain.setTargetAtTime(muted ? 0 : MASTER, ctx.currentTime, 0.015);
  }

  function preview(track: number): void {
    const context = ensureGraph();
    if (!context || !noise || track < 0 || track >= 8) return;
    if (context.state === 'suspended') void context.resume();
    const temp = context.createGain();
    temp.gain.value = muted ? 0 : MASTER;
    temp.connect(context.destination);
    playVoice(context, temp, noise, track, 0, context.currentTime + 0.02);
    window.setTimeout(() => temp.disconnect(), 1600);
  }

  function takeVisual(): StepEvent | null {
    if (!running || queue.length === 0) return null;
    const current = now();
    const head = queue[0];
    if (!head || head.time > current) return null;
    let step = head.step;
    let tracks = head.tracks;
    while (queue.length > 0) {
      const item = queue[0];
      if (!item || item.time > current) break;
      queue.shift();
      step = item.step;
      tracks = item.tracks;
    }
    return { step, tracks };
  }

  function dispose(): void {
    stop();
    ctx = null;
    noise = null;
  }

  return { start, stop, setBpm, setGrid: (next: Grid) => { grid = next; }, setMuted, preview, takeVisual, dispose };
}
