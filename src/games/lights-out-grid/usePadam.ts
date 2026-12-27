// State, suara, simpan tunda, dan papan ketik Padam: semua aksi papan dihitung dari fungsi murni di logic.ts.
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useApp } from '../../app/providers/AppProvider';
import { useSound } from '../../engine/sound';
import {
  PUZZLES,
  cellKey,
  cellText,
  countLit,
  isRoundSolved,
  loadGame,
  moveCursor,
  nextPuzzle,
  pressAt,
  puzzleById,
  saveGame,
  startPuzzle,
} from './logic';
import type { GameState } from './logic';

type Action =
  | { type: 'press'; r: number; c: number }
  | { type: 'move'; dr: number; dc: number }
  | { type: 'next' }
  | { type: 'pick'; id: string };

function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'press':
      return pressAt(state, action.r, action.c);
    case 'move':
      return moveCursor(state, action.dr, action.dc);
    case 'next':
      return nextPuzzle(state);
    case 'pick':
      return startPuzzle(state, action.id);
    default:
      return state;
  }
}

const FRESH_MS = 200;
const SAVE_MS = 350;
const ARROWS: Record<string, readonly [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

function initialAnnounce(state: GameState): string {
  const name = puzzleById(state.puzzleId)?.name ?? 'Teka-teki';
  if (isRoundSolved(state)) return `Teka-teki ${name} sudah selesai dalam ${state.moves} langkah. Pilih teka-teki berikutnya.`;
  if (state.moves > 0) return `Melanjutkan teka-teki ${name}. ${countLit(state.grid)} lampu tersisa.`;
  return `Teka-teki ${name} siap. ${countLit(state.grid)} lampu menyala di papan 5 kali 5.`;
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

export function usePadam(rootRef: RefObject<HTMLDivElement | null>) {
  const { reducedMotion, muted, toggleMute } = useApp();
  const sound = useSound();
  const [state, dispatch] = useReducer(reducer, undefined, loadGame);
  const [helpOpen, setHelpOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [announce, setAnnounce] = useState(() => initialAnnounce(state));
  const [fresh, setFresh] = useState<ReadonlySet<string>>(() => new Set<string>());
  const stateRef = useRef(state);
  const toneRef = useRef(sound.tone);
  const seqRef = useRef(sound.sequence);
  const modalRef = useRef(false);
  const pausedRef = useRef(false);
  const pendingRef = useRef<string | null>(null);
  const dirtyRef = useRef(false);
  const saveTimer = useRef(0);
  const freshTimer = useRef(0);
  stateRef.current = state;
  toneRef.current = sound.tone;
  seqRef.current = sound.sequence;
  modalRef.current = helpOpen || confirmOpen;
  const paused = useHostPaused(rootRef);
  pausedRef.current = paused;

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
      window.clearTimeout(freshTimer.current);
      flush();
    };
  }, []);

  const markFresh = useCallback((r: number, c: number) => {
    const keys: string[] = [];
    for (let rr = Math.max(0, r - 1); rr <= Math.min(4, r + 1); rr += 1) {
      for (let cc = Math.max(0, c - 1); cc <= Math.min(4, c + 1); cc += 1) {
        if (Math.abs(rr - r) + Math.abs(cc - c) <= 1) keys.push(cellKey(rr, cc));
      }
    }
    window.clearTimeout(freshTimer.current);
    setFresh(new Set(keys));
    freshTimer.current = window.setTimeout(() => setFresh(new Set<string>()), FRESH_MS);
  }, []);

  const onPress = useCallback(
    (r: number, c: number) => {
      const prev = stateRef.current;
      if (pausedRef.current || modalRef.current || isRoundSolved(prev)) return;
      const next = pressAt(prev, r, c);
      if (next === prev) return;
      dispatch({ type: 'press', r, c });
      markFresh(r, c);
      if (isRoundSolved(next)) {
        seqRef.current([523, 659, 784, 1047], { duration: 0.2, type: 'triangle', gain: 0.14, gap: 0.11 });
        setAnnounce(`Semua lampu padam dalam ${next.moves} langkah.`);
        return;
      }
      const lit = countLit(next.grid);
      toneRef.current({ freq: Math.round(300 + (lit / 25) * 520), duration: 0.08, type: 'sine', gain: 0.09 });
      setAnnounce(`${cellText(r, c)}: ${lit} lampu tersisa`);
    },
    [markFresh],
  );

  const onMove = useCallback((dr: number, dc: number) => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current) return;
    if (moveCursor(prev, dr, dc) === prev) return;
    dispatch({ type: 'move', dr, dc });
  }, []);

  const loadPuzzle = useCallback((prev: GameState, id: string, force: boolean) => {
    const puzzle = puzzleById(id);
    if (!puzzle) return;
    if (!force && prev.puzzleId !== id && !isRoundSolved(prev) && prev.moves > 0) {
      pendingRef.current = id;
      setConfirmOpen(true);
      return;
    }
    window.clearTimeout(freshTimer.current);
    setFresh(new Set<string>());
    setConfirmOpen(false);
    pendingRef.current = null;
    dispatch({ type: 'pick', id });
    toneRef.current({ freq: 640, duration: 0.09, type: 'sine', gain: 0.1 });
    setAnnounce(`Teka-teki baru: ${puzzle.name}, 5 kali 5`);
  }, []);

  const requestNew = useCallback(() => {
    pendingRef.current = null;
    loadPuzzle(stateRef.current, nextPuzzle(stateRef.current).puzzleId, false);
  }, [loadPuzzle]);

  const onPickPuzzle = useCallback(
    (id: string) => {
      if (pausedRef.current || modalRef.current) return;
      loadPuzzle(stateRef.current, id, false);
    },
    [loadPuzzle],
  );

  const confirmNew = useCallback(() => {
    const pending = pendingRef.current;
    pendingRef.current = null;
    loadPuzzle(stateRef.current, pending ?? nextPuzzle(stateRef.current).puzzleId, true);
  }, [loadPuzzle]);

  const cancelConfirm = useCallback(() => {
    pendingRef.current = null;
    setConfirmOpen(false);
  }, []);

  const onNextUnsolved = useCallback(() => {
    loadPuzzle(stateRef.current, nextPuzzle(stateRef.current).puzzleId, true);
  }, [loadPuzzle]);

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
      if (key === 'r' || key === 'R') {
        if (event.repeat) return;
        event.preventDefault();
        requestNew();
        return;
      }
      const delta = ARROWS[key];
      if (delta) {
        event.preventDefault();
        onMove(delta[0], delta[1]);
        return;
      }
      if (key === 'Enter' || key === ' ') {
        // Enter atau Spasi pada tombol yang sedang fokus tetap menjadi aktivasi tombol itu sendiri.
        if (target instanceof HTMLElement && target.closest('button, a, select')) return;
        if (event.repeat) return;
        event.preventDefault();
        const { r, c } = stateRef.current.cursor;
        onPress(r, c);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onMove, onPress, requestNew]);

  const openHelp = useCallback(() => setHelpOpen(true), []);
  const closeHelp = useCallback(() => setHelpOpen(false), []);

  return {
    state,
    fresh,
    solved: isRoundSolved(state),
    solvedCount: state.solvedIds.length,
    litCount: countLit(state.grid),
    puzzle: puzzleById(state.puzzleId) ?? PUZZLES[0],
    calm: reducedMotion,
    muted,
    toggleMute,
    paused,
    helpOpen,
    confirmOpen,
    openHelp,
    closeHelp,
    cancelConfirm,
    announce,
    onPress,
    onPickPuzzle,
    requestNew,
    confirmNew,
    onNextUnsolved,
  };
}
