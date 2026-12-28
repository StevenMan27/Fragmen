// State, bunyi tik, simpan tunda, jeda host, dan papan ketik Sepuluh Detik: transisi dihitung fungsi murni di logic.ts.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useApp } from '../../app/providers/AppProvider';
import { useSound } from '../../engine/sound';
import {
  abortCount,
  finishCount,
  freshState,
  loadGame,
  saveGame,
  startCount,
} from './logic';
import type { GameState } from './logic';

const SAVE_DELAY_MS = 400;
const TICK_MS = 1000;

function initialAnnounce(state: GameState): string {
  if (state.phase === 'done' && state.result !== null) {
    return `Selesai. ${state.result.toFixed(2)} detik. Selisih ${(state.best ?? 0).toFixed(2)} detik.`;
  }
  if (state.best !== null) return `Sepuluh Detik siap. Selisih terbaik ${state.best.toFixed(2)} detik.`;
  return 'Sepuluh Detik siap. Tekan mulai, lalu tekan selesai saat kamu yakin sepuluh detik lewat.';
}

// Bilah atas shell menulis data-paused pada pembungkus; akar permainan membaca atribut itu lewat MutationObserver.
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

export function useSepuluh(rootRef: RefObject<HTMLDivElement | null>) {
  const { reducedMotion, muted, toggleMute } = useApp();
  const sound = useSound();
  const [state, setState] = useState<GameState>(() => loadGame());
  const [helpOpen, setHelpOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [announce, setAnnounce] = useState(() => initialAnnounce(state));
  const stateRef = useRef(state);
  const toneRef = useRef(sound.tone);
  const seqRef = useRef(sound.sequence);
  const modalRef = useRef(false);
  const pausedRef = useRef(false);
  const dirtyRef = useRef(false);
  const saveTimer = useRef(0);
  stateRef.current = state;
  toneRef.current = sound.tone;
  seqRef.current = sound.sequence;
  modalRef.current = helpOpen || confirmOpen;
  const hostPaused = useHostPaused(rootRef);
  pausedRef.current = hostPaused;

  const commit = useCallback((next: GameState) => {
    stateRef.current = next;
    setState(next);
    dirtyRef.current = true;
  }, []);

  // Simpan tunda: perubahan ditulis setelah tenang 400 ms; sisa yang belum tertulis diflush saat tab tersembunyi, pagehide, atau unmount.
  useEffect(() => {
    dirtyRef.current = true;
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      saveGame(stateRef.current);
      dirtyRef.current = false;
    }, SAVE_DELAY_MS);
  }, [state]);

  // Tab tersembunyi saat menghitung: hitungan dibatalkan dan permainan kembali ke idle, rekor tetap.
  useEffect(() => {
    const flush = () => {
      if (!dirtyRef.current) return;
      saveGame(stateRef.current);
      dirtyRef.current = false;
    };
    const onVisibility = () => {
      if (document.hidden) {
        const next = abortCount(stateRef.current);
        if (next !== stateRef.current) {
          commit(next);
          setAnnounce('Tab tersembunyi, hitungan direset. Tekan mulai untuk mencoba lagi.');
        }
        flush();
      }
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearTimeout(saveTimer.current);
      flush();
    };
  }, [commit]);

  // Bunyi tik 1 Hz selama menghitung; berhenti saat dijeda atau dialog terbuka.
  useEffect(() => {
    if (state.phase !== 'counting' || hostPaused || helpOpen || confirmOpen) return;
    const timer = window.setInterval(() => {
      if (pausedRef.current || modalRef.current) return;
      toneRef.current({ freq: 880, duration: 0.05, type: 'sine', gain: 0.06 });
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [state.phase, hostPaused, helpOpen, confirmOpen]);

  const onStart = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current) return;
    const next = startCount(prev, Date.now());
    if (next === prev) return;
    commit(next);
    toneRef.current({ freq: 520, duration: 0.07, type: 'sine', gain: 0.08 });
    setAnnounce('Hitungan dimulai. Layar hitam. Tekan selesai saat kamu yakin sepuluh detik lewat.');
  }, [commit]);

  const onFinish = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current || prev.phase !== 'counting') return;
    const next = finishCount(prev, Date.now());
    if (next === prev || next.result === null) return;
    commit(next);
    const error = next.best ?? 0;
    seqRef.current([523, 659, 784], { duration: 0.12, type: 'triangle', gain: 0.1, gap: 0.08 });
    const base = `${next.result.toFixed(2)} detik. Selisih ${error.toFixed(2)} detik.`;
    setAnnounce(next.record ? `Rekor baru. ${base}` : base);
  }, [commit]);

  const resetNow = useCallback(() => {
    setConfirmOpen(false);
    commit(freshState());
    setAnnounce('Statistik direset.');
  }, [commit]);

  const requestReset = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current) return;
    if (prev.best !== null || prev.started) {
      setConfirmOpen(true);
      return;
    }
    resetNow();
  }, [resetNow]);

  const cancelConfirm = useCallback(() => setConfirmOpen(false), []);
  const openHelp = useCallback(() => setHelpOpen(true), []);
  const closeHelp = useCallback(() => setHelpOpen(false), []);

  // Papan ketik: Spasi atau Enter memulai lalu menghentikan, R mereset statistik, ? membuka panduan.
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
      if (modalRef.current || pausedRef.current) return;
      if (key === 'r' || key === 'R') {
        if (event.repeat) return;
        event.preventDefault();
        requestReset();
        return;
      }
      const primary = key === ' ' || key === 'Enter' || key === 'Spacebar';
      if (!primary || event.repeat) return;
      if (target instanceof HTMLElement && target.closest('button, a')) return;
      event.preventDefault();
      if (stateRef.current.phase === 'counting') onFinish();
      else onStart();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStart, onFinish, requestReset]);

  return {
    state,
    paused: hostPaused,
    calm: reducedMotion,
    muted,
    toggleMute,
    helpOpen,
    confirmOpen,
    announce,
    onStart,
    onFinish,
    requestReset,
    resetNow,
    cancelConfirm,
    openHelp,
    closeHelp,
  };
}
