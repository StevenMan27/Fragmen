import type { WaveKind } from './wave';

// Getar: satu suara osilator Web Audio. AudioContext baru dibuat pada gestur pengguna pertama.

export interface VoiceParams {
  freq: number;
  amp: number;
  wave: WaveKind;
}

export interface Voice {
  readonly supported: boolean;
  start(): void;
  stop(): void;
  update(params: VoiceParams): void;
  setMuted(muted: boolean): void;
  suspend(): void;
  resume(): void;
  dispose(): void;
}

type Ctor = typeof AudioContext;

const OSC_TYPE: Readonly<Record<WaveKind, OscillatorType>> = { sine: 'sine', square: 'square', saw: 'sawtooth' };
const MASTER = 0.25;
const ATTACK = 0.04;
const RELEASE = 0.06;
const SMOOTH = 0.02;
const MIN_HZ = 20;
const MAX_HZ = 12000;

function contextCtor(): Ctor | null {
  if (typeof window === 'undefined') return null;
  const extended = window as Window & { webkitAudioContext?: Ctor };
  return window.AudioContext ?? extended.webkitAudioContext ?? null;
}

function clampHz(freq: number): number {
  if (!Number.isFinite(freq)) return 220;
  return Math.min(MAX_HZ, Math.max(MIN_HZ, freq));
}

export function createVoice(initial: VoiceParams): Voice {
  const params: VoiceParams = { freq: initial.freq, amp: initial.amp, wave: initial.wave };
  let ctx: AudioContext | null = null;
  let osc: OscillatorNode | null = null;
  let gain: GainNode | null = null;
  let muted = false;
  let running = false;

  // Amplitudo maksimal 1 x 0,25, jadi suara tidak pernah keras.
  const level = (): number => (muted ? 0 : Math.min(1, Math.max(0, params.amp)) * MASTER);

  // Osilator dan gain dibuat sekali lalu dipakai ulang; gain yang dinaikkan dan diturunkan, bukan node baru.
  const ensureNodes = (audio: AudioContext): boolean => {
    if (osc && gain) return true;
    try {
      const nextOsc = audio.createOscillator();
      const nextGain = audio.createGain();
      nextOsc.type = OSC_TYPE[params.wave];
      nextOsc.frequency.setValueAtTime(clampHz(params.freq), audio.currentTime);
      nextGain.gain.setValueAtTime(0, audio.currentTime);
      nextOsc.connect(nextGain);
      nextGain.connect(audio.destination);
      nextOsc.start();
      osc = nextOsc;
      gain = nextGain;
      return true;
    } catch {
      return false;
    }
  };

  const start = (): void => {
    if (running) return;
    if (!ctx) {
      const Ctor = contextCtor();
      if (!Ctor) return;
      try {
        ctx = new Ctor();
      } catch {
        ctx = null;
        return;
      }
    }
    const audio = ctx;
    if (audio.state === 'suspended') void audio.resume().catch(() => undefined);
    if (!ensureNodes(audio) || !osc || !gain) return;
    const now = audio.currentTime;
    try {
      osc.type = OSC_TYPE[params.wave];
      osc.frequency.setTargetAtTime(clampHz(params.freq), now, SMOOTH);
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(level(), now + ATTACK);
      running = true;
    } catch {
      // Graf audio menolak: tetap diam tanpa membuat game berhenti.
    }
  };

  const stop = (): void => {
    if (!running) return;
    running = false;
    if (!ctx || !gain) return;
    const now = ctx.currentTime;
    try {
      gain.gain.cancelScheduledValues(now);
      if (ctx.state !== 'running') {
        gain.gain.setValueAtTime(0, now);
        return;
      }
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0, now + RELEASE);
    } catch {
      // Node sudah dilepas.
    }
  };

  const update = (next: VoiceParams): void => {
    params.freq = next.freq;
    params.amp = next.amp;
    params.wave = next.wave;
    if (!running || !ctx || !osc || !gain) return;
    const now = ctx.currentTime;
    try {
      osc.type = OSC_TYPE[params.wave];
      osc.frequency.setTargetAtTime(clampHz(params.freq), now, SMOOTH);
      gain.gain.setTargetAtTime(level(), now, SMOOTH);
    } catch {
      // Node sudah dilepas.
    }
  };

  const setMuted = (next: boolean): void => {
    muted = next;
    if (!running || !ctx || !gain) return;
    try {
      gain.gain.setTargetAtTime(level(), ctx.currentTime, SMOOTH);
    } catch {
      // Node sudah dilepas.
    }
  };

  // Saat ditangguhkan, gain dipaksa nol supaya sisa nada tidak bocor ketika konteks dilanjutkan.
  const suspend = (): void => {
    if (!ctx) return;
    if (!running && gain) {
      try {
        gain.gain.cancelScheduledValues(ctx.currentTime);
        gain.gain.setValueAtTime(0, ctx.currentTime);
      } catch {
        // Node sudah dilepas.
      }
    }
    if (ctx.state === 'running') void ctx.suspend().catch(() => undefined);
  };

  const resume = (): void => {
    if (ctx && ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  };

  const dispose = (): void => {
    const audio = ctx;
    try {
      osc?.stop();
    } catch {
      // Osilator mungkin belum mulai.
    }
    try {
      osc?.disconnect();
      gain?.disconnect();
    } catch {
      // Sudah terlepas.
    }
    osc = null;
    gain = null;
    ctx = null;
    running = false;
    if (!audio) return;
    try {
      void audio.close().catch(() => undefined);
    } catch {
      // Konteks sudah tertutup.
    }
  };

  return {
    get supported(): boolean {
      return contextCtor() !== null;
    },
    start,
    stop,
    update,
    setMuted,
    suspend,
    resume,
    dispose,
  };
}
