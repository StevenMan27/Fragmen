// State, suara, simpan tunda, jeda host, dan papan ketik Milidetik: transisi fase dihitung fungsi murni di logic.ts.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useApp } from '../../app/providers/AppProvider';
import { useSound } from '../../engine/sound';
import {
  average,
  clickDuringGo,
  clickDuringWaiting,
  formatMs,
  loadGame,
  markGo,
  nextDelay,
  resetStats as resetStatsPure,
  saveGame,
  startAttempt,
} from './logic';
import type { GameState } from './logic';

const SAVE_DELAY_MS = 400;

function loadInitial(): GameState {
  const loaded = loadGame();
  // Fase berjalan (waiting/go) tidak pernah dipulihkan; statistik tetap dibawa dan pemain mulai dari idle.
  if (loaded.phase === 'waiting' || loaded.phase === 'go') {
    return { ...loaded, phase: 'idle', startedAt: 0 };
  }
  return loaded;
}

function initialAnnounce(state: GameState): string {
  if (state.history.length > 0 && state.best !== null) {
    return `Milidetik siap. Rekor terbaik ${formatMs(state.best)}.`;
  }
  return 'Milidetik siap. Tekan mulai lalu tunggu lampu hijau.';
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

export function useMilidetik(rootRef: RefObject<HTMLDivElement | null>) {
  const { reducedMotion, muted, toggleMute } = useApp();
  const sound = useSound();
  const [state, setState] = useState<GameState>(loadInitial);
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
  const goTimer = useRef(0);
  stateRef.current = state;
  toneRef.current = sound.tone;
  seqRef.current = sound.sequence;
  modalRef.current = helpOpen || confirmOpen;
  const paused = useHostPaused(rootRef);
  pausedRef.current = paused;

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

  useEffect(() => {
    const flush = () => {
      if (!dirtyRef.current) return;
      saveGame(stateRef.current);
      dirtyRef.current = false;
    };
    const onVisibility = () => {
      if (document.hidden) flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearTimeout(saveTimer.current);
      window.clearTimeout(goTimer.current);
      flush();
    };
  }, []);

  // Tab tersembunyi saat menunggu atau lampu hijau membatalkan percobaan berjalan; statistik tetap disimpan.
  useEffect(() => {
    const onHidden = () => {
      if (!document.hidden) return;
      const prev = stateRef.current;
      if (prev.phase !== 'waiting' && prev.phase !== 'go') return;
      window.clearTimeout(goTimer.current);
      commit({ ...prev, phase: 'idle', startedAt: 0, result: null });
      setAnnounce('Tab tersembunyi. Percobaan diulang.');
    };
    document.addEventListener('visibilitychange', onHidden);
    return () => document.removeEventListener('visibilitychange', onHidden);
  }, [commit]);

  // Jeda saat lampu hijau sudah menyala membatalkan percobaan itu agar waktu reaksi tidak ikut menghitung masa jeda;
  // saat dilanjutkan, efek di bawah menjadwalkan jeda hijau baru dari fase waiting.
  useEffect(() => {
    if (!paused) return;
    const prev = stateRef.current;
    if (prev.phase !== 'go') return;
    window.clearTimeout(goTimer.current);
    commit({ ...prev, phase: 'waiting', startedAt: 0 });
    setAnnounce('Dijeda saat lampu hijau. Percobaan diulang.');
  }, [paused, commit]);

  // Lampu hijau: jadwalkan jeda acak hanya saat fase waiting dan tidak dijeda. Saat dijeda, efek dibersihkan dan
  // timer dibatalkan; begitu jeda dilepas dengan fase masih waiting, efek menyusun ulang jeda baru dari nextDelay().
  useEffect(() => {
    window.clearTimeout(goTimer.current);
    if (state.phase !== 'waiting' || paused || helpOpen || confirmOpen) return;
    goTimer.current = window.setTimeout(() => {
      const prev = stateRef.current;
      if (prev.phase !== 'waiting' || pausedRef.current || modalRef.current) return;
      const next = markGo(prev, performance.now());
      if (next === prev) return;
      commit(next);
      toneRef.current({ freq: 760, duration: 0.06, type: 'sine', gain: 0.08 });
      setAnnounce('Lampu hijau. Klik sekarang.');
    }, nextDelay());
    return () => window.clearTimeout(goTimer.current);
  }, [state.phase, paused, helpOpen, confirmOpen, commit]);

  const onPrimary = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current) return;
    if (prev.phase === 'waiting') {
      const next = clickDuringWaiting(prev);
      commit(next);
      toneRef.current({ freq: 180, slideTo: 120, duration: 0.1, type: 'square', gain: 0.05 });
      setAnnounce('Terlalu cepat. Tunggu lampu hijau dulu.');
      return;
    }
    if (prev.phase === 'go') {
      const next = clickDuringGo(prev, performance.now());
      if (next === prev) return;
      const isBest = next.best !== null && next.result === next.best && prev.attempts > 0;
      const isFirst = prev.best === null;
      commit(next);
      toneRef.current({ freq: 660, duration: 0.08, type: 'triangle', gain: 0.09 });
      if (isBest && !isFirst) {
        seqRef.current([523, 659, 784], { duration: 0.16, type: 'triangle', gain: 0.12, gap: 0.09 });
      }
      setAnnounce(`Waktu reaksi ${formatMs(next.result ?? 0)}.`);
      return;
    }
    const next = startAttempt(prev);
    if (next === prev) return;
    commit(next);
    setAnnounce('Tunggu lampu hijau. Jangan klik dulu.');
  }, [commit]);

  const applyReset = useCallback(
    (message: string) => {
      window.clearTimeout(goTimer.current);
      setConfirmOpen(false);
      commit(resetStatsPure(stateRef.current));
      setAnnounce(message);
    },
    [commit],
  );

  const resetNow = useCallback(() => applyReset('Statistik direset.'), [applyReset]);
  const resetStats = useCallback(
    () => applyReset('Statistik direset. Tunggu lampu hijau lalu klik.'),
    [applyReset],
  );

  const requestReset = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current) return;
    if (prev.attempts > 0 || prev.history.length > 0) {
      setConfirmOpen(true);
      return;
    }
    resetNow();
  }, [resetNow]);

  const cancelConfirm = useCallback(() => setConfirmOpen(false), []);
  const openHelp = useCallback(() => setHelpOpen(true), []);
  const closeHelp = useCallback(() => setHelpOpen(false), []);

  // Papan ketik: Spasi atau Enter bereaksi, R mereset statistik, ? membuka panduan.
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
      if (event.repeat) return;
      if (key === ' ' || key === 'Enter' || key === 'Spacebar') {
        // Tombol atau tautan yang sedang fokus memakai aktivasi bawaannya sendiri; panggung dan area lain memanggil reaksi.
        if (target instanceof HTMLElement && target.closest('button, a')) return;
        event.preventDefault();
        onPrimary();
        return;
      }
      if (key === 'r' || key === 'R') {
        event.preventDefault();
        requestReset();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onPrimary, requestReset]);

  return {
    state,
    paused,
    calm: reducedMotion,
    muted,
    toggleMute,
    helpOpen,
    confirmOpen,
    announce,
    onPrimary,
    requestReset,
    resetNow,
    resetStats,
    cancelConfirm,
    openHelp,
    closeHelp,
    average: average(state.history),
    best: state.best,
  };
}
