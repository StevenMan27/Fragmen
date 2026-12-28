// State, suara, simpan tunda, jeda host, dan papan ketik Ingat: transisi fase dihitung fungsi murni di logic.ts.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useApp } from '../../app/providers/AppProvider';
import { useSound } from '../../engine/sound';
import {
  MAX_LEVEL,
  SHOW_MS,
  countWord,
  loadGame,
  moveCursor,
  resetStats as resetStatsPure,
  restartRound,
  revealDone,
  saveGame,
  startRound,
  tapCell,
} from './logic';
import type { GameState } from './logic';

const SAVE_DELAY_MS = 400;
const ARROWS: Record<string, readonly [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

// Level yang tersimpan di tengah fase input atau saat angka masih tampil diulang dari fase show.
function restoreState(loaded: GameState): GameState {
  if (loaded.started && loaded.phase !== 'done') {
    return { ...loaded, phase: 'show', progress: 0, wrongCell: null, cursor: { r: 0, c: 0 } };
  }
  if (loaded.phase === 'done' && !loaded.started) return loaded;
  return loaded;
}

function initialAnnounce(state: GameState): string {
  if (state.phase === 'done') {
    if (state.won) return `Semua level selesai. Rekor level ${MAX_LEVEL}.`;
    return state.record ? `Rekor baru: level ${state.best}.` : `Level tertinggi ${state.best}.`;
  }
  if (state.started) return `Level ${state.level}. ${countWord(state.positions.length)} angka muncul sebentar.`;
  if (state.best > 0) return `Ingat siap. Rekor level ${state.best}. Tekan mulai untuk melihat angka.`;
  return 'Ingat siap. Tekan mulai untuk melihat angka.';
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

export function useIngat(rootRef: RefObject<HTMLDivElement | null>) {
  const { reducedMotion, muted, toggleMute } = useApp();
  const sound = useSound();
  const [state, setState] = useState<GameState>(() => restoreState(loadGame()));
  const [helpOpen, setHelpOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [hidden, setHidden] = useState(() => document.hidden);
  const [announce, setAnnounce] = useState(() => initialAnnounce(state));
  const stateRef = useRef(state);
  const toneRef = useRef(sound.tone);
  const seqRef = useRef(sound.sequence);
  const modalRef = useRef(false);
  const pausedRef = useRef(false);
  const prevPausedRef = useRef(false);
  const dirtyRef = useRef(false);
  const saveTimer = useRef(0);
  const revealTimer = useRef(0);
  stateRef.current = state;
  toneRef.current = sound.tone;
  seqRef.current = sound.sequence;
  modalRef.current = helpOpen || confirmOpen;
  const hostPaused = useHostPaused(rootRef);
  const paused = hostPaused || hidden;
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
      setHidden(document.hidden);
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearTimeout(saveTimer.current);
      window.clearTimeout(revealTimer.current);
      flush();
    };
  }, []);

  // Fase show: angka tampil SHOW_MS lalu ditutup. Saat dijeda, tab tersembunyi, atau dialog terbuka, timer dibersihkan
  // sehingga angka tetap terlihat dan hitungan mundur dimulai ulang penuh setelah lanjut.
  useEffect(() => {
    window.clearTimeout(revealTimer.current);
    if (state.phase !== 'show' || !state.started || paused || helpOpen || confirmOpen) return;
    revealTimer.current = window.setTimeout(() => {
      const prev = stateRef.current;
      if (prev.phase !== 'show' || !prev.started || pausedRef.current || modalRef.current) return;
      const next = revealDone(prev);
      if (next === prev) return;
      commit(next);
      toneRef.current({ freq: 520, duration: 0.05, type: 'sine', gain: 0.05 });
      setAnnounce(`Angka disembunyikan. Klik 1 sampai ${next.positions.length} berurutan.`);
    }, SHOW_MS);
    return () => window.clearTimeout(revealTimer.current);
  }, [state.phase, state.started, state.level, paused, helpOpen, confirmOpen, commit]);

  // Pengumuman jeda dan lanjut hanya saat status jeda berubah.
  useEffect(() => {
    if (paused === prevPausedRef.current) return;
    prevPausedRef.current = paused;
    if (paused) {
      setAnnounce('Dijeda.');
      return;
    }
    const cur = stateRef.current;
    if (cur.phase === 'show' && cur.started) setAnnounce('Lanjut. Angka masih terlihat.');
    else if (cur.phase === 'input') setAnnounce(`Lanjut. Klik angka ${cur.order[cur.progress] ?? 1}.`);
    else setAnnounce('Lanjut.');
  }, [paused]);

  const onStart = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current) return;
    const next = startRound(prev);
    if (next === prev) return;
    commit(next);
    toneRef.current({ freq: 620, duration: 0.07, type: 'sine', gain: 0.08 });
    setAnnounce(`Level ${next.level}. ${countWord(next.positions.length)} angka muncul sebentar.`);
  }, [commit]);

  const onRestart = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current || prev.phase !== 'done') return;
    const next = restartRound(prev);
    commit(next);
    toneRef.current({ freq: 620, duration: 0.07, type: 'sine', gain: 0.08 });
    setAnnounce(`Level 1. ${countWord(next.positions.length)} angka muncul sebentar.`);
  }, [commit]);

  const onTap = useCallback(
    (r: number, c: number) => {
      const prev = stateRef.current;
      if (pausedRef.current || modalRef.current) return;
      if (prev.phase !== 'input' || !prev.started) return;
      const expected = prev.order[prev.progress];
      if (expected === undefined) return;
      const next = tapCell(prev, r, c);
      if (next === prev) return;
      commit(next);
      if (next.phase === 'input') {
        const upcoming = next.order[next.progress] ?? 1;
        toneRef.current({ freq: 420 + next.progress * 70, duration: 0.06, type: 'sine', gain: 0.08 });
        setAnnounce(`Benar. Klik angka ${upcoming}.`);
        return;
      }
      if (next.phase === 'show') {
        seqRef.current([523, 659, 784], { duration: 0.14, type: 'triangle', gain: 0.11, gap: 0.08 });
        setAnnounce(next.record ? `Benar. Rekor baru: level ${next.level}.` : `Benar. Level ${next.level}.`);
        return;
      }
      if (next.won) {
        seqRef.current([523, 659, 784, 1047], { duration: 0.18, type: 'triangle', gain: 0.12, gap: 0.1 });
        setAnnounce(`Semua level selesai. Rekor level ${MAX_LEVEL}.`);
        return;
      }
      toneRef.current({ freq: 200, slideTo: 120, duration: 0.16, type: 'square', gain: 0.05 });
      const base = `Salah. Angka berikutnya seharusnya ${expected}.`;
      setAnnounce(next.record ? `${base} Rekor baru: level ${next.best}.` : base);
    },
    [commit],
  );

  const applyReset = useCallback(
    (message: string) => {
      window.clearTimeout(revealTimer.current);
      setConfirmOpen(false);
      commit(resetStatsPure());
      setAnnounce(message);
    },
    [commit],
  );

  const resetNow = useCallback(() => applyReset('Statistik direset.'), [applyReset]);

  const requestReset = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current) return;
    if (prev.best > 0 || prev.started) {
      setConfirmOpen(true);
      return;
    }
    resetNow();
  }, [resetNow]);

  const cancelConfirm = useCallback(() => setConfirmOpen(false), []);
  const openHelp = useCallback(() => setHelpOpen(true), []);
  const closeHelp = useCallback(() => setHelpOpen(false), []);

  // Papan ketik: panah menggeser kursor, Enter atau Spasi memilih, R mereset statistik, ? membuka panduan.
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
      const delta = ARROWS[key];
      if (delta) {
        event.preventDefault();
        const prev = stateRef.current;
        const next = moveCursor(prev, delta[0], delta[1]);
        if (next !== prev) commit(next);
        return;
      }
      const primary = key === ' ' || key === 'Enter' || key === 'Spacebar';
      if (!primary) return;
      // Tombol atau tautan yang sedang fokus memakai aktivasi bawaannya sendiri.
      if (target instanceof HTMLElement && target.closest('button, a')) return;
      if (event.repeat) return;
      event.preventDefault();
      const cur = stateRef.current;
      if (cur.phase === 'done') onRestart();
      else if (!cur.started) onStart();
      else if (cur.phase === 'input') onTap(cur.cursor.r, cur.cursor.c);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [commit, onTap, onStart, onRestart, requestReset]);

  return {
    state,
    paused,
    calm: reducedMotion,
    muted,
    toggleMute,
    helpOpen,
    confirmOpen,
    announce,
    onStart,
    onTap,
    onRestart,
    requestReset,
    resetNow,
    cancelConfirm,
    openHelp,
    closeHelp,
  };
}
