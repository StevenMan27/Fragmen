// State, suara, simpan tunda, jeda host, resize, dan papan ketik Pinggir: transisi dihitung fungsi murni di logic.ts.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useApp } from '../../app/providers/AppProvider';
import { useSound } from '../../engine/sound';
import {
  HIT_FREQ,
  ROUNDS,
  hitTarget,
  loadGame,
  missTarget,
  resetStats as resetStatsPure,
  restartGame,
  saveGame,
  startGame,
} from './logic';
import type { GameState } from './types';

const SAVE_DELAY_MS = 400;

// Bilah atas shell menulis data-paused pada pembungkus; akar permainan membaca atributnya lewat MutationObserver.
function useHostPaused(rootRef: RefObject<HTMLDivElement | null>): boolean {
  const [hostPaused, setHostPaused] = useState(false);
  useEffect(() => {
    const host = rootRef.current?.closest('.game-canvas-host');
    if (!host) return;
    const sync = () => setHostPaused(host.getAttribute('data-paused') === 'true');
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(host, { attributes: true, attributeFilter: ['data-paused'] });
    return () => observer.disconnect();
  }, [rootRef]);
  return hostPaused;
}

function initialAnnounce(state: GameState): string {
  return state.best > 0
    ? `Pinggir siap. Rekor ${state.best} dari ${ROUNDS}. Tekan mulai.`
    : 'Pinggir siap. Pandangan di titik tengah, lalu tekan mulai.';
}

export function useRadar(rootRef: RefObject<HTMLDivElement | null>) {
  const { reducedMotion, muted, toggleMute } = useApp();
  const sound = useSound();
  const [state, setState] = useState<GameState>(() => loadGame());
  const [helpOpen, setHelpOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [hidden, setHidden] = useState(() => document.hidden);
  const [announce, setAnnounce] = useState(() => initialAnnounce(state));
  const [size, setSize] = useState({ w: 0, h: 0 });
  const stateRef = useRef(state);
  const toneRef = useRef(sound.tone);
  const modalRef = useRef(false);
  const pausedRef = useRef(false);
  const dirtyRef = useRef(false);
  const saveTimer = useRef(0);
  const prevPausedRef = useRef(false);
  stateRef.current = state;
  toneRef.current = sound.tone;
  modalRef.current = helpOpen || confirmOpen;
  const hostPaused = useHostPaused(rootRef);
  const paused = hostPaused || hidden;
  pausedRef.current = paused;

  const commit = useCallback((next: GameState) => {
    stateRef.current = next;
    setState(next);
    dirtyRef.current = true;
  }, []);

  // Ukuran bidang diukur ulang saat resize supaya titik selalu berada di dalam area aman.
  useEffect(() => {
    const field = rootRef.current?.querySelector('.pinggir-field');
    if (!(field instanceof HTMLElement)) return;
    const measure = () => setSize({ w: field.clientWidth, h: field.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(field);
    return () => observer.disconnect();
  }, [rootRef]);

  // Simpan tunda 400 ms; sisa yang belum tertulis diflush saat tab tersembunyi, pagehide, atau unmount.
  useEffect(() => {
    dirtyRef.current = true;
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      saveGame(stateRef.current);
      dirtyRef.current = false;
    }, SAVE_DELAY_MS);
  }, [state]);

  useEffect(() => {
    const flush = () => {
      if (!dirtyRef.current) return;
      saveGame(stateRef.current);
      dirtyRef.current = false;
    };
    const onVisibility = () => {
      if (document.hidden) flush();
      setHidden(document.hidden);
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearTimeout(saveTimer.current);
      flush();
    };
  }, []);

  useEffect(() => {
    if (paused === prevPausedRef.current) return;
    prevPausedRef.current = paused;
    if (paused && stateRef.current.phase === 'playing') setAnnounce('Dijeda.');
    else if (!paused) setAnnounce('Lanjut.');
  }, [paused]);

  const onStart = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current) return;
    const next = prev.phase === 'done' ? restartGame(prev) : startGame(prev);
    if (next === prev) return;
    commit(next);
    toneRef.current({ freq: 560, duration: 0.07, type: 'sine', gain: 0.07 });
    setAnnounce(`Ronde 1 dari ${ROUNDS}. Cari titik di tepi layar tanpa menoleh.`);
  }, [commit]);

  const onHit = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current || prev.phase !== 'playing') return;
    const next = hitTarget(prev);
    if (next === prev) return;
    commit(next);
    if (next.phase === 'done') {
      toneRef.current({ freq: HIT_FREQ + 140, duration: 0.12, type: 'triangle', gain: 0.09 });
      setAnnounce(next.record ? `Selesai. Skor ${next.score}. Rekor baru.` : `Selesai. Skor ${next.score} dari ${ROUNDS}.`);
      return;
    }
    toneRef.current({ freq: HIT_FREQ, duration: 0.06, type: 'triangle', gain: 0.08 });
    setAnnounce(`Kena. Ronde ${next.round} dari ${ROUNDS}.`);
  }, [commit]);

  const onMiss = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current || prev.phase !== 'playing') return;
    const next = missTarget(prev);
    if (next === prev) return;
    commit(next);
    toneRef.current({ freq: 200, slideTo: 130, duration: 0.14, type: 'square', gain: 0.05 });
    const base = `Meleset. Skor ${next.score} dari ${ROUNDS}.`;
    setAnnounce(next.record ? `${base} Rekor baru.` : base);
  }, [commit]);

  const resetNow = useCallback(() => {
    setConfirmOpen(false);
    commit(resetStatsPure());
    setAnnounce('Statistik direset.');
  }, [commit]);

  const requestReset = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current) return;
    if (prev.best > 0 || prev.phase !== 'idle' || prev.score > 0) {
      setConfirmOpen(true);
      return;
    }
    resetNow();
  }, [resetNow]);

  const cancelConfirm = useCallback(() => setConfirmOpen(false), []);
  const openHelp = useCallback(() => setHelpOpen(true), []);
  const closeHelp = useCallback(() => setHelpOpen(false), []);

  // Papan ketik: R reset statistik setelah konfirmasi, ? membuka panduan.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && target.closest('dialog, input, textarea, select, [contenteditable]')) return;
      const key = event.key;
      if (key === '?') {
        if (modalRef.current) return;
        event.preventDefault();
        setHelpOpen(true);
        return;
      }
      if (modalRef.current || pausedRef.current || event.repeat) return;
      if (key === 'r' || key === 'R') {
        event.preventDefault();
        requestReset();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [requestReset]);

  return {
    state,
    paused,
    calm: reducedMotion,
    muted,
    toggleMute,
    helpOpen,
    confirmOpen,
    announce,
    size,
    onStart,
    onHit,
    onMiss,
    requestReset,
    resetNow,
    cancelConfirm,
    openHelp,
    closeHelp,
  };
}
