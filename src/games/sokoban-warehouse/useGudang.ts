// State, suara, simpan tunda, papan ketik, dan geser jari Gudang: aksi papan dihitung fungsi murni di logic.ts.
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
import { useApp } from '../../app/providers/AppProvider';
import { useSound } from '../../engine/sound';
import {
  MOVE_KEYS,
  SAVE_MS,
  STEP_MS,
  SWIPE_MIN,
  changedKeys,
  describeLevel,
  directionName,
  reducer,
} from './actions';
import {
  LEVEL_COUNT,
  boxCount,
  isSolved,
  levelAt,
  loadGame,
  nextLevel,
  onTargetCount,
  resetLevel,
  saveGame,
  startLevel,
  targetCount,
  tryMove,
  undo,
} from './logic';
import type { GameState, Grid } from './logic';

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

function announceFor(state: GameState): string {
  const level = levelAt(state.levelIndex);
  return describeLevel(state, level.name, boxCount(state.grid), targetCount(state.grid), onTargetCount(state.grid));
}

export function useGudang(rootRef: RefObject<HTMLDivElement | null>) {
  const { reducedMotion, muted, toggleMute } = useApp();
  const sound = useSound();
  const [state, dispatch] = useReducer(reducer, undefined, loadGame);
  const [helpOpen, setHelpOpen] = useState(false);
  const [announce, setAnnounce] = useState(() => announceFor(state));
  const [pulse, setPulse] = useState<ReadonlySet<string>>(() => new Set<string>());
  const stateRef = useRef(state);
  const toneRef = useRef(sound.tone);
  const seqRef = useRef(sound.sequence);
  const modalRef = useRef(false);
  const pausedRef = useRef(false);
  const dirtyRef = useRef(false);
  const saveTimer = useRef(0);
  const stepTimer = useRef(0);
  const swipeRef = useRef<{ id: number; x: number; y: number } | null>(null);
  stateRef.current = state;
  toneRef.current = sound.tone;
  seqRef.current = sound.sequence;
  modalRef.current = helpOpen;
  const paused = useHostPaused(rootRef);
  pausedRef.current = paused;
  const level = levelAt(state.levelIndex);
  const solved = isSolved(state.grid);

  // Simpan tunda: perubahan ditulis setelah tenang sesaat, sisa yang belum tertulis diflush saat halaman ditutup.
  useEffect(() => {
    dirtyRef.current = true;
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      saveGame(state);
      dirtyRef.current = false;
    }, SAVE_MS);
  }, [state]);

  useEffect(() => {
    const flush = () => {
      if (!dirtyRef.current) return;
      saveGame(stateRef.current);
      dirtyRef.current = false;
    };
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      window.clearTimeout(saveTimer.current);
      window.clearTimeout(stepTimer.current);
      flush();
    };
  }, []);

  const markStep = useCallback((before: Grid, after: Grid) => {
    window.clearTimeout(stepTimer.current);
    setPulse(changedKeys(before, after));
    stepTimer.current = window.setTimeout(() => setPulse(new Set<string>()), STEP_MS);
  }, []);

  const onMove = useCallback(
    (dr: number, dc: number) => {
      const prev = stateRef.current;
      if (pausedRef.current || modalRef.current || isSolved(prev.grid)) return;
      const dir = directionName(dr, dc);
      const { state: next, outcome } = tryMove(prev, dr, dc);
      if (outcome === 'blocked') {
        toneRef.current({ freq: 110, duration: 0.09, type: 'square', gain: 0.05 });
        setAnnounce('Terhalang dinding');
        return;
      }
      dispatch({ type: 'move', dr, dc });
      markStep(prev.grid, next.grid);
      if (outcome === 'solved') {
        seqRef.current([523, 659, 784, 1047], { duration: 0.2, type: 'triangle', gain: 0.14, gap: 0.11 });
        setAnnounce(`Semua kotak di target. Level selesai dalam ${next.moves} langkah.`);
        return;
      }
      if (outcome === 'push') {
        toneRef.current({ freq: 150, slideTo: 105, duration: 0.13, type: 'triangle', gain: 0.16 });
        setAnnounce(`Kotak terdorong ke ${dir}`);
        return;
      }
      toneRef.current({ freq: 520, duration: 0.05, type: 'triangle', gain: 0.06 });
      setAnnounce(`Pemain pindah ${dir}`);
    },
    [markStep],
  );

  const onUndo = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current || prev.history.length === 0) return;
    const next = undo(prev);
    dispatch({ type: 'undo' });
    markStep(prev.grid, next.grid);
    toneRef.current({ freq: 320, duration: 0.07, type: 'triangle', gain: 0.07 });
    setAnnounce(`Langkah diurungkan. ${next.moves} langkah, ${onTargetCount(next.grid)} dari ${targetCount(next.grid)} kotak di target.`);
  }, [markStep]);

  const onReset = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current || (prev.moves === 0 && prev.history.length === 0)) return;
    const next = resetLevel(prev);
    dispatch({ type: 'reset' });
    setPulse(new Set<string>());
    toneRef.current({ freq: 300, duration: 0.09, type: 'sine', gain: 0.09 });
    setAnnounce(`Level ${levelAt(next.levelIndex).name} diulang dari awal, ${boxCount(next.grid)} kotak`);
  }, []);

  const onNext = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current || !isSolved(prev.grid)) return;
    const next = nextLevel(prev);
    if (next === prev) return;
    dispatch({ type: 'next' });
    setPulse(new Set<string>());
    toneRef.current({ freq: 640, duration: 0.09, type: 'sine', gain: 0.1 });
    setAnnounce(`Level baru: ${levelAt(next.levelIndex).name}, ${boxCount(next.grid)} kotak`);
  }, []);

  const onPick = useCallback((index: number) => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current) return;
    const next = startLevel(prev, index);
    if (next === prev) return;
    dispatch({ type: 'pick', index });
    setPulse(new Set<string>());
    toneRef.current({ freq: 640, duration: 0.09, type: 'sine', gain: 0.1 });
    setAnnounce(`Level baru: ${levelAt(next.levelIndex).name}, ${boxCount(next.grid)} kotak`);
  }, []);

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
      if (lower === 'z' || lower === 'r' || lower === 'n') {
        if (event.repeat) return;
        event.preventDefault();
        if (lower === 'z') onUndo();
        else if (lower === 'r') onReset();
        else onNext();
        return;
      }
      const delta = MOVE_KEYS[key];
      if (delta) {
        event.preventDefault();
        onMove(delta[0], delta[1]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onMove, onNext, onReset, onUndo]);

  const onPointerDown = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    swipeRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Penunjuk sudah dilepas; geseran tetap dibaca saat pointerup bila masih di papan.
    }
  }, []);

  const onPointerUp = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const start = swipeRef.current;
      swipeRef.current = null;
      if (!start || start.id !== event.pointerId) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN) return;
      if (Math.abs(dx) >= Math.abs(dy)) onMove(0, dx > 0 ? 1 : -1);
      else onMove(dy > 0 ? 1 : -1, 0);
    },
    [onMove],
  );

  const onPointerCancel = useCallback(() => {
    swipeRef.current = null;
  }, []);

  const openHelp = useCallback(() => setHelpOpen(true), []);
  const closeHelp = useCallback(() => setHelpOpen(false), []);

  return {
    state,
    level,
    solved,
    canUndo: state.history.length > 0,
    boxes: boxCount(state.grid),
    targets: targetCount(state.grid),
    onTarget: onTargetCount(state.grid),
    solvedCount: state.solvedIds.length,
    levelCount: LEVEL_COUNT,
    pulse,
    calm: reducedMotion,
    muted,
    toggleMute,
    paused,
    helpOpen,
    openHelp,
    closeHelp,
    announce,
    onMove,
    onUndo,
    onReset,
    onNext,
    onPick,
    onPointerDown,
    onPointerUp,
    onPointerCancel,
  };
}
