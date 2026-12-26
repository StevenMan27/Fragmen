import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useGameLoop } from '../../engine/loop';
import { useKeyboard } from '../../engine/input';
import { useSound } from '../../engine/sound';
import {
  ANNOUNCE_KM,
  CHORD,
  KEY_MAP,
  LAYER_BOUNDS,
  MAX_KM,
  SYNC_SECONDS,
  announceText,
  climbRate,
  isButton,
  isTyping,
  layerAt,
  loadProgress,
  saveProgress,
  speedAt,
  stepAltitude,
} from './layers';
import { createScene, renderScene, updateScene, useLiftCanvas } from './LiftCanvas';
import type { Layer } from './types';

export interface LiftEngine {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  alt: number;
  speed: number;
  layer: Layer;
  complete: boolean;
  announce: string;
  factsOpen: boolean;
  guideOpen: boolean;
  setFactsOpen: (open: boolean) => void;
  setGuideOpen: (open: boolean) => void;
  jumpTo: (km: number) => void;
  reset: () => void;
  hold: (dir: -1 | 1) => void;
  release: () => void;
}

// Mesin Lift ke Langit: status ketinggian, input tahan, suara, simpan, dan loop gambar.
export function useLift(reducedMotion: boolean, sound: ReturnType<typeof useSound>): LiftEngine {
  const [saved] = useState(loadProgress);
  const sceneRef = useRef(createScene(saved.altitudeKm));
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const altRef = useRef(saved.altitudeKm);
  const dirRef = useRef<-1 | 0 | 1>(0);
  const upRef = useRef(false);
  const downRef = useRef(false);
  const shiftRef = useRef(false);
  const reduceRef = useRef(reducedMotion);
  const blockedRef = useRef(false);
  const completeRef = useRef(saved.altitudeKm >= MAX_KM);
  const layerRef = useRef(layerAt(saved.altitudeKm).id);
  const syncRef = useRef(0);
  const droneRef = useRef(0);
  const bucketRef = useRef(Math.floor(saved.altitudeKm / ANNOUNCE_KM));
  const toneRef = useRef(sound.tone);
  const noiseRef = useRef(sound.noise);
  const seqRef = useRef(sound.sequence);

  const [alt, setAlt] = useState(saved.altitudeKm);
  const [complete, setComplete] = useState(completeRef.current);
  const [announce, setAnnounce] = useState('');
  const [factsOpen, setFactsOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  reduceRef.current = reducedMotion;
  toneRef.current = sound.tone;
  noiseRef.current = sound.noise;
  seqRef.current = sound.sequence;

  useLiftCanvas(canvasRef, sceneRef);

  // Arah gerak selalu dihitung dari tombol yang sedang ditahan; Shift membalik arah naik.
  const recomputeDir = useCallback(() => {
    if (reduceRef.current || blockedRef.current) {
      dirRef.current = 0;
      return;
    }
    if (downRef.current) dirRef.current = -1;
    else if (upRef.current) dirRef.current = shiftRef.current ? -1 : 1;
    else dirRef.current = 0;
  }, []);

  // Titik masuk tunggal untuk lompatan, langkah, dan reset: memperbarui ref, state, dan suara.
  const commitAltitude = useCallback((next: number) => {
    const clamped = Math.min(MAX_KM, Math.max(0, next));
    const before = altRef.current;
    const done = clamped >= MAX_KM;
    const reached = done && !completeRef.current;
    const layerNow = layerAt(clamped);
    const layerChanged = layerNow.id !== layerRef.current;
    const bucket = Math.floor(clamped / ANNOUNCE_KM);
    altRef.current = clamped;
    layerRef.current = layerNow.id;
    bucketRef.current = bucket;
    completeRef.current = done;
    setAlt(clamped);
    if (reached) {
      setComplete(true);
      seqRef.current([...CHORD], { duration: 0.9, gain: 0.12, type: 'sine', gap: 0.12 });
    }
    if (reached || layerChanged || bucket !== Math.floor(before / ANNOUNCE_KM)) {
      setAnnounce(announceText(clamped));
    }
  }, []);

  const jumpTo = useCallback(
    (km: number) => {
      if (!blockedRef.current) commitAltitude(km);
    },
    [commitAltitude],
  );

  const reset = useCallback(() => {
    upRef.current = false;
    downRef.current = false;
    recomputeDir();
    commitAltitude(0);
    toneRef.current({ freq: 110, slideTo: 70, duration: 0.4, gain: 0.12, type: 'sine' });
  }, [commitAltitude, recomputeDir]);

  // Saat dialog terbuka, lift berhenti dan tidak menerima tombol tahan.
  useEffect(() => {
    blockedRef.current = factsOpen || guideOpen;
    if (blockedRef.current) {
      upRef.current = false;
      downRef.current = false;
      recomputeDir();
    }
  }, [factsOpen, guideOpen, recomputeDir]);

  useKeyboard(
    KEY_MAP,
    (action, pressed, event) => {
      if (action === 'shift') {
        shiftRef.current = pressed;
        recomputeDir();
        return;
      }
      if (blockedRef.current) return;
      if (action === 'up' || action === 'down') {
        // Spasi pada tombol yang fokus tetap milik tombol itu.
        if (isButton(event.target) && event.code === 'Space') return;
        event.preventDefault();
        if (reduceRef.current) {
          if (pressed && !event.repeat) commitAltitude(stepAltitude(altRef.current, action === 'up' ? 1 : -1));
          return;
        }
        if (action === 'up') upRef.current = pressed;
        else downRef.current = pressed;
        recomputeDir();
        return;
      }
      if (pressed && action === 'facts') setFactsOpen(true);
    },
    { preventDefault: false },
  );

  // Tombol 1 sampai 5 melompat ke awal lapisan, ? membuka panduan.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (isTyping(event.target) || blockedRef.current) return;
      const digit = Number(event.key);
      if (Number.isInteger(digit) && digit >= 1 && digit <= 5) {
        const start = LAYER_BOUNDS[digit - 1];
        if (start !== undefined) {
          event.preventDefault();
          commitAltitude(start);
        }
        return;
      }
      if (event.key === '?') {
        event.preventDefault();
        setGuideOpen((value) => !value);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [commitAltitude]);

  // Tab hidden menghentikan lift dan menyimpan posisi; komponen dilepas juga menyimpan.
  useEffect(() => {
    const write = () => saveProgress({ altitudeKm: Math.round(altRef.current) });
    const onHidden = () => {
      if (!document.hidden) return;
      upRef.current = false;
      downRef.current = false;
      dirRef.current = 0;
      write();
    };
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      write();
    };
  }, []);

  useGameLoop((dt, elapsed) => {
    const before = altRef.current;
    const dir = dirRef.current;
    let current = before;
    if (dir !== 0 && !completeRef.current) {
      current = Math.min(MAX_KM, Math.max(0, before + climbRate(dir, before) * dt));
      altRef.current = current;
      if (current <= 0 && dir < 0) {
        downRef.current = false;
        dirRef.current = 0;
      }
    }

    const reduced = reduceRef.current;
    updateScene(sceneRef.current, dt, current, dir, reduced);
    renderScene(
      canvasRef.current?.getContext('2d') ?? null,
      sceneRef.current,
      current,
      dir,
      reduced ? 0 : elapsed,
      reduced,
      completeRef.current,
    );

    const layerNow = layerAt(current);
    const layerChanged = layerNow.id !== layerRef.current;
    if (layerChanged) {
      layerRef.current = layerNow.id;
      if (!reduced && dir !== 0) noiseRef.current({ duration: 0.55, gain: 0.1, filterFreq: 1600 });
    }

    // Dron pelan selama lift bergerak, satu denyut panjang per detik.
    if (dir !== 0 && !reduced && elapsed - droneRef.current > 1) {
      droneRef.current = elapsed;
      toneRef.current({ freq: dir > 0 ? 80 : 70, duration: 1.1, type: 'sine', gain: 0.06, attack: 0.3 });
    }

    const done = current >= MAX_KM;
    const reached = done && !completeRef.current;
    if (reached) {
      completeRef.current = true;
      upRef.current = false;
      dirRef.current = 0;
      setComplete(true);
      seqRef.current([...CHORD], { duration: 0.9, gain: 0.12, type: 'sine', gap: 0.12 });
    }

    const bucket = Math.floor(current / ANNOUNCE_KM);
    if (layerChanged || reached || bucket !== bucketRef.current) {
      bucketRef.current = bucket;
      setAnnounce(announceText(current));
    }

    syncRef.current = Math.max(0, syncRef.current - dt);
    if (syncRef.current <= 0 && Math.abs(current - before) > 0.001) {
      syncRef.current = SYNC_SECONDS;
      setAlt(current);
    }
  });

  const hold = useCallback(
    (dir: -1 | 1) => {
      if (reduceRef.current) {
        commitAltitude(stepAltitude(altRef.current, dir));
        return;
      }
      if (dir === 1) upRef.current = true;
      else downRef.current = true;
      recomputeDir();
    },
    [commitAltitude, recomputeDir],
  );

  const release = useCallback(() => {
    upRef.current = false;
    downRef.current = false;
    recomputeDir();
  }, [recomputeDir]);

  return {
    canvasRef,
    alt,
    speed: useMemo(() => speedAt(alt), [alt]),
    layer: useMemo(() => layerAt(alt), [alt]),
    complete,
    announce,
    factsOpen,
    guideOpen,
    setFactsOpen,
    setGuideOpen,
    jumpTo,
    reset,
    hold,
    release,
  };
}
