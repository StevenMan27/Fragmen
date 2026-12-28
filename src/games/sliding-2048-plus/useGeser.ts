// State, suara, simpan tunda, jeda host, dan papan ketik Geser: semua aksi papan dihitung fungsi murni di logic.ts.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useApp } from '../../app/providers/AppProvider';
import { formatNumber } from '../../engine/format';
import { useSound } from '../../engine/sound';
import { applyMove, continueAfterWin, loadGame, newGame, saveGame, undoMove } from './logic';
import type { Dir, GameState } from './logic';

const SAVE_DELAY_MS = 400;

function initialAnnounce(state: GameState): string {
  if (state.over) return 'Papan penuh. Tidak ada langkah lagi.';
  if (state.won && !state.keepPlaying) return `Kamu mencapai 2048 dalam ${state.moves} langkah.`;
  if (state.moves > 0) return `Melanjutkan geser, skor ${formatNumber(state.score)}.`;
  return 'Geser siap. Dua ubin menunggu digeser.';
}

// Bilah atas shell menulis data-paused pada pembungkus; papan membaca atribut itu lewat MutationObserver.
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

export function useGeser(rootRef: RefObject<HTMLDivElement | null>) {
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
      flush();
    };
  }, []);

  const onMove = useCallback(
    (dir: Dir) => {
      const prev = stateRef.current;
      if (pausedRef.current || modalRef.current) return;
      if (prev.over || (prev.won && !prev.keepPlaying)) return;
      const next = applyMove(prev, dir);
      if (next === prev) {
        toneRef.current({ freq: 150, slideTo: 110, duration: 0.09, type: 'square', gain: 0.05 });
        setAnnounce('Tidak ada ubin yang bergeser.');
        return;
      }
      commit(next);
      toneRef.current({ freq: 240, slideTo: 420, duration: 0.12, type: 'triangle', gain: 0.07 });
      if (next.lastMerged.length > 0) {
        toneRef.current({ freq: 520, slideTo: 780, duration: 0.09, type: 'sine', gain: 0.09 });
      }
      if (next.won && !prev.won) {
        seqRef.current([523, 659, 784, 1047], { duration: 0.2, type: 'triangle', gain: 0.14, gap: 0.11 });
        setAnnounce(`Kamu mencapai 2048 dalam ${next.moves} langkah.`);
        return;
      }
      if (next.over) {
        seqRef.current([392, 330, 262, 196], { duration: 0.18, type: 'sine', gain: 0.12, gap: 0.1 });
        setAnnounce('Papan penuh. Tidak ada langkah lagi.');
        return;
      }
      const merged = next.lastMerged.length > 0 ? ' Ubin bergabung.' : '';
      setAnnounce(`Skor ${formatNumber(next.score)}. ${next.moves} langkah.${merged}`);
    },
    [commit],
  );

  const onUndo = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current) return;
    const next = undoMove(prev);
    if (next === prev) {
      toneRef.current({ freq: 150, slideTo: 110, duration: 0.09, type: 'square', gain: 0.05 });
      setAnnounce('Tidak ada langkah untuk dibatalkan.');
      return;
    }
    commit(next);
    toneRef.current({ freq: 340, duration: 0.08, type: 'sine', gain: 0.07 });
    setAnnounce(`Undo. Skor ${formatNumber(next.score)}.`);
  }, [commit]);

  const resetNow = useCallback(() => {
    setConfirmOpen(false);
    const next = newGame(stateRef.current.best);
    commit(next);
    toneRef.current({ freq: 260, slideTo: 180, duration: 0.12, type: 'triangle', gain: 0.08 });
    setAnnounce('Papan baru. Dua ubin siap digeser.');
  }, [commit]);

  const requestReset = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current) return;
    if (prev.moves > 0 && !prev.over) setConfirmOpen(true);
    else resetNow();
  }, [resetNow]);

  const onContinue = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current) return;
    const next = continueAfterWin(prev);
    if (next === prev) return;
    commit(next);
    toneRef.current({ freq: 440, slideTo: 560, duration: 0.1, type: 'triangle', gain: 0.08 });
    setAnnounce(`Lanjut bermain. Skor ${formatNumber(next.score)}.`);
  }, [commit]);

  const onSwipe = useCallback(
    (dir: Dir) => {
      onMove(dir);
    },
    [onMove],
  );

  const cancelConfirm = useCallback(() => setConfirmOpen(false), []);
  const openHelp = useCallback(() => setHelpOpen(true), []);
  const closeHelp = useCallback(() => setHelpOpen(false), []);
  const canUndo = state.history.length > 0;

  // Papan ketik: panah menggeser ubin, Z membatalkan, R mulai ulang, ? membuka panduan.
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
      if (key === 'ArrowUp') {
        event.preventDefault();
        onMove('up');
        return;
      }
      if (key === 'ArrowDown') {
        event.preventDefault();
        onMove('down');
        return;
      }
      if (key === 'ArrowLeft') {
        event.preventDefault();
        onMove('left');
        return;
      }
      if (key === 'ArrowRight') {
        event.preventDefault();
        onMove('right');
        return;
      }
      if (event.repeat) return;
      if (key === 'z' || key === 'Z') {
        event.preventDefault();
        onUndo();
        return;
      }
      if (key === 'r' || key === 'R') {
        event.preventDefault();
        requestReset();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onMove, onUndo, requestReset]);

  return {
    state, paused, calm: reducedMotion, muted, toggleMute, helpOpen, confirmOpen, announce,
    onMove, onUndo, onSwipe, requestReset, resetNow, cancelConfirm, openHelp, closeHelp, onContinue, canUndo,
  };
}
