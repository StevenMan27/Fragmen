// State, suara, simpan tunda, dan papan ketik Sirkuit: semua aksi papan dihitung fungsi murni di logic.ts.
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useApp } from '../../app/providers/AppProvider';
import { useSound } from '../../engine/sound';
import {
  firstRotatable,
  isSolved,
  levelAt,
  loadGame,
  moveCursor,
  nextLevel,
  resetLevel,
  rotateTile,
  rotatableCount,
  saveGame,
  startLevel,
  tileAt,
  TYPE_NAMES,
} from './logic';
import type { GameState, Level } from './logic';

type Action = { type: 'rotate'; index: number } | { type: 'reset' } | { type: 'pick'; index: number };
function reducer(state: GameState, action: Action): GameState {
  if (action.type === 'rotate') return rotateTile(state, levelAt(state.levelIndex), action.index).state;
  if (action.type === 'reset') return resetLevel(state, levelAt(state.levelIndex));
  return startLevel(state, action.index);
}

const SAVE_DELAY_MS = 400;
const SHAKE_MS = 360;
const ARROWS: Record<string, readonly [number, number]> = {
  ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1],
};

function initialAnnounce(state: GameState): string {
  if (isSolved(levelAt(state.levelIndex), state.rots)) {
    return 'Sirkuit selesai. Semua pipa tersambung. Tekan Main lagi untuk mengulang.';
  }
  if (state.moves > 0) return `Melanjutkan sirkuit, ${state.moves} langkah.`;
  return 'Sirkuit siap. Putar pipa agar semua tersambung.';
}

function levelAnnounce(index: number, level: Level): string {
  return `Level ${index + 1}: ${level.name}, ${rotatableCount(level)} pipa.`;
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

export function useSirkuit(rootRef: RefObject<HTMLDivElement | null>) {
  const { reducedMotion, muted, toggleMute } = useApp();
  const sound = useSound();
  const [boot] = useState(() => {
    const loaded = loadGame();
    return { state: loaded, cursor: firstRotatable(levelAt(loaded.levelIndex)) };
  });
  const [state, dispatch] = useReducer(reducer, boot.state);
  const [cursor, setCursor] = useState(boot.cursor);
  const [helpOpen, setHelpOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [shake, setShake] = useState<{ index: number; nonce: number } | null>(null);
  const [announce, setAnnounce] = useState(() => initialAnnounce(boot.state));
  const stateRef = useRef(state);
  const cursorRef = useRef(cursor);
  const toneRef = useRef(sound.tone);
  const seqRef = useRef(sound.sequence);
  const modalRef = useRef(false);
  const pausedRef = useRef(false);
  const dirtyRef = useRef(false);
  const saveTimer = useRef(0);
  const shakeTimer = useRef(0);
  const shakeNonce = useRef(0);
  stateRef.current = state;
  cursorRef.current = cursor;
  toneRef.current = sound.tone;
  seqRef.current = sound.sequence;
  modalRef.current = helpOpen || confirmOpen;
  const paused = useHostPaused(rootRef);
  pausedRef.current = paused;
  const level = levelAt(state.levelIndex);
  const solved = isSolved(level, state.rots);

  // Simpan tunda: perubahan ditulis setelah tenang 400 ms; sisa yang belum tertulis diflush saat tab tersembunyi, pagehide, atau unmount.
  useEffect(() => {
    dirtyRef.current = true;
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      saveGame(state);
      dirtyRef.current = false;
    }, SAVE_DELAY_MS);
  }, [state]);

  useEffect(() => {
    const flush = () => {
      if (!dirtyRef.current) return;
      saveGame(stateRef.current);
      dirtyRef.current = false;
    };
    const onVisibility = () => { if (document.hidden) flush(); };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearTimeout(saveTimer.current);
      window.clearTimeout(shakeTimer.current);
      flush();
    };
  }, []);

  const buzz = useCallback((index: number) => {
    toneRef.current({ freq: 140, slideTo: 90, duration: 0.12, type: 'square', gain: 0.05 });
    if (reducedMotion) return;
    shakeNonce.current += 1;
    setShake({ index, nonce: shakeNonce.current });
    window.clearTimeout(shakeTimer.current);
    shakeTimer.current = window.setTimeout(() => setShake(null), SHAKE_MS);
  }, [reducedMotion]);

  const onTileClick = useCallback(
    (index: number) => {
      const prev = stateRef.current;
      if (pausedRef.current || modalRef.current) return;
      const current = levelAt(prev.levelIndex);
      if (isSolved(current, prev.rots)) return;
      if (!Number.isInteger(index) || index < 0 || index >= current.tiles.length) return;
      const tile = tileAt(current, index, prev.rots[index] ?? 0);
      if (tile.fixed) {
        buzz(index);
        setAnnounce(tile.type === 'source' ? 'Sumber daya tidak bisa diputar.' : 'Petak kosong tidak bisa diputar.');
        return;
      }
      setCursor(index);
      cursorRef.current = index;
      const { state: next, solved: justSolved } = rotateTile(prev, current, index);
      if (next === prev) return;
      stateRef.current = next;
      dispatch({ type: 'rotate', index });
      if (justSolved) {
        seqRef.current([523, 659, 784, 1047], { duration: 0.2, type: 'triangle', gain: 0.14, gap: 0.11 });
        setAnnounce(`Semua pipa tersambung dalam ${next.moves} langkah.`);
        return;
      }
      toneRef.current({ freq: 480, duration: 0.06, type: 'square', gain: 0.05 });
      setAnnounce(`Pipa ${index + 1}: ${(next.rots[index] ?? 0) * 90} derajat.`);
    },
    [buzz],
  );

  const moveCursorTo = useCallback((dr: number, dc: number) => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current) return;
    const current = levelAt(prev.levelIndex);
    if (isSolved(current, prev.rots)) return;
    const next = moveCursor(current, cursorRef.current, dr, dc);
    if (next === cursorRef.current) return;
    cursorRef.current = next;
    setCursor(next);
    const tile = tileAt(current, next, prev.rots[next] ?? 0);
    toneRef.current({ freq: 340, duration: 0.04, type: 'sine', gain: 0.04 });
    setAnnounce(`Pipa ${next + 1} disorot, ${TYPE_NAMES[tile.type]}.`);
  }, []);

  const resetNow = useCallback(() => {
    setConfirmOpen(false);
    setShake(null);
    const prev = stateRef.current;
    const next = resetLevel(prev, levelAt(prev.levelIndex));
    stateRef.current = next;
    dispatch({ type: 'reset' });
    toneRef.current({ freq: 260, slideTo: 180, duration: 0.12, type: 'triangle', gain: 0.09 });
    setAnnounce(`Sirkuit dikembalikan ke posisi awal. ${rotatableCount(levelAt(next.levelIndex))} pipa menunggu diputar.`);
  }, []);
  const requestReset = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current) return;
    if (prev.moves > 0 && !isSolved(levelAt(prev.levelIndex), prev.rots)) setConfirmOpen(true);
    else resetNow();
  }, [resetNow]);

  const cancelConfirm = useCallback(() => setConfirmOpen(false), []);
  const openHelp = useCallback(() => setHelpOpen(true), []);
  const closeHelp = useCallback(() => setHelpOpen(false), []);

  // Pindah ke level lain dengan putaran awal yang baru; kursor mendarat di pipa pertama yang bisa diputar.
  const goLevel = useCallback((index: number, next: GameState) => {
    const target = levelAt(index);
    stateRef.current = next;
    const first = firstRotatable(target);
    cursorRef.current = first;
    setCursor(first);
    setShake(null);
    dispatch({ type: 'pick', index });
    toneRef.current({ freq: 640, duration: 0.09, type: 'sine', gain: 0.1 });
    setAnnounce(levelAnnounce(next.levelIndex, target));
  }, []);

  const onPickLevel = useCallback(
    (index: number) => {
      const prev = stateRef.current;
      if (pausedRef.current || modalRef.current || prev.levelIndex === index) return;
      goLevel(index, startLevel(prev, index));
    },
    [goLevel],
  );

  const onNext = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current) return;
    const next = nextLevel(prev);
    goLevel(next.levelIndex, next);
  }, [goLevel]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (modalRef.current || pausedRef.current) return;
      const target = event.target;
      if (target instanceof HTMLElement && target.closest('dialog, input, textarea, select, [contenteditable="true"]')) return;
      const key = event.key;
      if (key === '?') {
        event.preventDefault();
        setHelpOpen(true);
        return;
      }
      const lower = key.length === 1 ? key.toLowerCase() : key;
      if (lower === 'r') {
        if (event.repeat) return;
        event.preventDefault();
        requestReset();
        return;
      }
      const delta = ARROWS[key];
      if (delta) {
        event.preventDefault();
        moveCursorTo(delta[0], delta[1]);
        return;
      }
      if (key === 'Enter' || key === ' ') {
        // Tombol pipa yang sedang fokus memakai klik bawaannya sendiri; fokus lain memutar pipa kursor.
        if (target instanceof HTMLElement && target.closest('button, a, select')) return;
        if (event.repeat) return;
        event.preventDefault();
        onTileClick(cursorRef.current);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [moveCursorTo, onTileClick, requestReset]);

  return {
    state,
    level,
    solved,
    paused,
    cursor,
    shake,
    helpOpen,
    confirmOpen,
    announce,
    calm: reducedMotion,
    muted,
    toggleMute,
    onTileClick,
    requestReset,
    resetNow,
    cancelConfirm,
    openHelp,
    closeHelp,
    onPickLevel,
    onNext,
  };
}
