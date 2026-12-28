// Mesin suara Drift dan simpan tunda 400 ms yang diflush saat tab tersembunyi, pagehide, atau unmount.
import { useEffect, useMemo, useRef } from 'react';
import type { RefObject } from 'react';
import type { ToneOptions } from '../../engine/audio';
import { saveGame } from './logic';
import { MAX_SPEED } from './physics';
import type { GameState, InputState } from './types';

const SAVE_DELAY_MS = 400;
const ENGINE_TICK_MS = 170;

// Getaran mesin: nada rendah saat melaju pelan, naik saat gas ditekan dan kecepatan tinggi.
export function useEngine(tone: (options: ToneOptions) => void) {
  const toneRef = useRef(tone);
  const lastRef = useRef(0);
  toneRef.current = tone;
  return useMemo(
    () => ({
      tick(now: number, cur: GameState, held: InputState) {
        if (now - lastRef.current < ENGINE_TICK_MS) return;
        lastRef.current = now;
        const ratio = Math.min(1, Math.abs(cur.car.speed) / MAX_SPEED);
        const base = 58 + ratio * 86;
        const freq = held.gas ? base + 16 : base;
        toneRef.current({ freq, slideTo: freq + (held.gas ? 22 : 8), duration: 0.15, type: 'sawtooth', gain: held.gas ? 0.03 : 0.014 });
      },
      reset() {
        lastRef.current = 0;
      },
    }),
    [],
  );
}

// Simpan tunda: state berubah menandai kotor, timer 400 ms menulis, flush menulis sisa saat tab tersembunyi, pagehide, atau unmount.
export function useSaveGame(state: GameState, stateRef: RefObject<GameState>) {
  const dirtyRef = useRef(false);
  const timerRef = useRef(0);
  const api = useMemo(
    () => ({
      markDirty() {
        dirtyRef.current = true;
      },
      cancelPending() {
        window.clearTimeout(timerRef.current);
        dirtyRef.current = false;
      },
      writeNow(next: GameState) {
        window.clearTimeout(timerRef.current);
        dirtyRef.current = false;
        saveGame(next);
      },
    }),
    [],
  );
  useEffect(() => {
    dirtyRef.current = true;
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      saveGame(stateRef.current);
      dirtyRef.current = false;
    }, SAVE_DELAY_MS);
  }, [state, stateRef]);
  useEffect(() => {
    const flush = () => {
      if (!dirtyRef.current) return;
      saveGame(stateRef.current);
      dirtyRef.current = false;
    };
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      window.clearTimeout(timerRef.current);
      flush();
    };
  }, [stateRef]);
  return api;
}
