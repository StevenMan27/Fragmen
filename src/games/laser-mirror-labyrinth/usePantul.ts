// State, suara, simpan tunda, papan ketik, dan jeda host Pantul: aksi papan dihitung fungsi murni di logic.ts.
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useApp } from '../../app/providers/AppProvider';
import { useSound } from '../../engine/sound';
import {
  LEVEL_COUNT, isSolved, levelAt, loadGame, mirrorCount, mirrorsOf, nextLevel, orientationAt,
  resetLevel, rotateTone, saveGame, startLevel, toggleMirror,
} from './logic';
import type { GameState, Orientation } from './logic';

type Action = { type: 'toggle'; index: number } | { type: 'reset' } | { type: 'next' } | { type: 'pick'; index: number };

function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'toggle':
      return toggleMirror(state, levelAt(state.levelIndex), action.index).state;
    case 'reset':
      return resetLevel(state);
    case 'next':
      return nextLevel(state);
    case 'pick':
      return startLevel(state, action.index);
    default:
      return state;
  }
}

const SAVE_MS = 400;
const SHAKE_MS = 360;
const WIN_NOTES: readonly number[] = [523, 659, 784, 1047];
const ARROWS: Record<string, readonly [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };

interface Shake {
  mirror: number;
  nonce: number;
}

function initialAnnounce(state: GameState): string {
  if (isSolved(levelAt(state.levelIndex), state.orientations)) return 'Pantul selesai. Laser mengenai target. Tekan Main lagi untuk mengulang.';
  if (state.moves > 0) return `Melanjutkan pantulan, ${state.moves} langkah.`;
  return 'Pantul siap. Putar cermin agar laser mengenai target.';
}

// Cermin terdekat pada arah panah: jarak searah sumbu jadi ukuran utama, jarak melintang jadi penentu seri.
function nextMirror(mirrors: readonly { r: number; c: number }[], current: number, dr: number, dc: number): number {
  const from = mirrors[current];
  if (!from) return -1;
  let best = -1;
  let bestAhead = Infinity;
  let bestSide = Infinity;
  for (let i = 0; i < mirrors.length; i += 1) {
    const m = mirrors[i];
    if (!m || i === current) continue;
    const ahead = dr !== 0 ? (m.r - from.r) * dr : (m.c - from.c) * dc;
    const side = dr !== 0 ? Math.abs(m.c - from.c) : Math.abs(m.r - from.r);
    if (ahead <= 0) continue;
    if (ahead < bestAhead || (ahead === bestAhead && side < bestSide)) {
      best = i;
      bestAhead = ahead;
      bestSide = side;
    }
  }
  return best;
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

export function usePantul(rootRef: RefObject<HTMLDivElement | null>) {
  const { reducedMotion, muted, toggleMute } = useApp();
  const sound = useSound();
  const [state, dispatch] = useReducer(reducer, undefined, loadGame);
  const [mirrorIndex, setMirrorIndex] = useState(0);
  const [shake, setShake] = useState<Shake | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [announce, setAnnounce] = useState(() => initialAnnounce(state));
  const stateRef = useRef(state);
  const cursorRef = useRef(0);
  const toneRef = useRef(sound.tone);
  const seqRef = useRef(sound.sequence);
  const calmRef = useRef(reducedMotion);
  const modalRef = useRef(false);
  const pausedRef = useRef(false);
  const saveTimer = useRef(0);
  const shakeTimer = useRef(0);
  const shakeNonce = useRef(0);
  stateRef.current = state;
  cursorRef.current = mirrorIndex;
  toneRef.current = sound.tone;
  seqRef.current = sound.sequence;
  calmRef.current = reducedMotion;
  modalRef.current = helpOpen || confirmOpen;
  const paused = useHostPaused(rootRef);
  pausedRef.current = paused;
  const level = levelAt(state.levelIndex);
  const solved = isSolved(level, state.orientations);

  const persistNow = useCallback(() => {
    window.clearTimeout(saveTimer.current);
    saveTimer.current = 0;
    saveGame(stateRef.current);
  }, []);

  const schedulePersist = useCallback(() => {
    if (saveTimer.current) return;
    saveTimer.current = window.setTimeout(() => {
      saveTimer.current = 0;
      saveGame(stateRef.current);
    }, SAVE_MS);
  }, []);

  // Simpan tertunda digabung per 400 ms; tab tersembunyi, pagehide, dan unmount langsung menulis papan terakhir.
  useEffect(() => { schedulePersist(); }, [state, schedulePersist]);

  useEffect(() => {
    const onVisibility = () => { if (document.hidden) persistNow(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', persistNow);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', persistNow);
      window.clearTimeout(saveTimer.current);
      window.clearTimeout(shakeTimer.current);
      persistNow();
    };
  }, [persistNow]);

  const buzz = useCallback((mirror: number) => {
    toneRef.current({ freq: 170, slideTo: 110, duration: 0.14, type: 'square', gain: 0.05 });
    if (calmRef.current) return;
    shakeNonce.current += 1;
    setShake({ mirror, nonce: shakeNonce.current });
    window.clearTimeout(shakeTimer.current);
    shakeTimer.current = window.setTimeout(() => setShake(null), SHAKE_MS);
  }, []);

  const onMirrorClick = useCallback((index: number) => {
    const prev = stateRef.current;
    const current = levelAt(prev.levelIndex);
    if (pausedRef.current || modalRef.current || isSolved(current, prev.orientations)) return;
    if (!Number.isInteger(index) || index < 0 || index >= prev.orientations.length) return;
    setMirrorIndex(index);
    cursorRef.current = index;
    const result = toggleMirror(prev, current, index);
    if (result.state === prev) return;
    stateRef.current = result.state;
    dispatch({ type: 'toggle', index });
    if (result.solved) {
      seqRef.current(WIN_NOTES, { duration: 0.2, type: 'triangle', gain: 0.14, gap: 0.11 });
      setAnnounce(`Laser mengenai target dalam ${result.state.moves} langkah.`);
      return;
    }
    const orientation: Orientation = result.state.orientations[index] ?? '\\';
    toneRef.current({ freq: rotateTone(orientation), duration: 0.08, type: 'sine', gain: 0.08 });
    setAnnounce(`Cermin ${index + 1}: ${orientationAt(orientation)} derajat.`);
  }, []);

  const onMoveCursor = useCallback((dr: number, dc: number) => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current) return;
    const list = mirrorsOf(levelAt(prev.levelIndex).rows);
    const from = cursorRef.current;
    const next = nextMirror(list, from, dr, dc);
    if (next < 0) {
      buzz(from);
      setAnnounce('Tidak ada cermin di arah itu.');
      return;
    }
    setMirrorIndex(next);
    cursorRef.current = next;
    toneRef.current({ freq: 380, duration: 0.04, type: 'sine', gain: 0.04 });
    const pos = list[next];
    setAnnounce(`Cermin ${next + 1}${pos ? `, baris ${pos.r + 1}, kolom ${pos.c + 1}` : ''}.`);
  }, [buzz]);

  const resetNow = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current) return;
    setConfirmOpen(false);
    setShake(null);
    setMirrorIndex(0);
    cursorRef.current = 0;
    const next = resetLevel(prev);
    stateRef.current = next;
    dispatch({ type: 'reset' });
    toneRef.current({ freq: 300, duration: 0.09, type: 'sine', gain: 0.08 });
    setAnnounce(`Level ${levelAt(next.levelIndex).name} diulang. Semua cermin kembali ke posisi awal.`);
  }, []);

  const requestReset = useCallback(() => {
    const prev = stateRef.current;
    const current = levelAt(prev.levelIndex);
    if (prev.moves > 0 && !isSolved(current, prev.orientations)) setConfirmOpen(true);
    else resetNow();
  }, [resetNow]);

  const changeLevel = useCallback((next: GameState, action: Action) => {
    stateRef.current = next;
    setMirrorIndex(0);
    setShake(null);
    dispatch(action);
    const fresh = levelAt(next.levelIndex);
    toneRef.current({ freq: 640, duration: 0.09, type: 'sine', gain: 0.09 });
    setAnnounce(`Level baru: ${fresh.name}, ${mirrorCount(fresh)} cermin.`);
  }, []);

  const onNext = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current || !isSolved(levelAt(prev.levelIndex), prev.orientations)) return;
    const next = nextLevel(prev);
    if (next !== prev) changeLevel(next, { type: 'next' });
  }, [changeLevel]);

  const onPick = useCallback((index: number) => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current) return;
    if (!Number.isInteger(index) || index < 0 || index >= LEVEL_COUNT) return;
    const next = startLevel(prev, index);
    if (next !== prev) changeLevel(next, { type: 'pick', index });
  }, [changeLevel]);

  const cancelConfirm = useCallback(() => setConfirmOpen(false), []);
  const openHelp = useCallback(() => setHelpOpen(true), []);
  const closeHelp = useCallback(() => setHelpOpen(false), []);

  // Papan ketik: panah memilih cermin, Enter atau Spasi memutar, R mengulang, ? membuka panduan.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (modalRef.current || pausedRef.current) return;
      const target = event.target;
      if (target instanceof HTMLElement && target.closest('dialog, input, textarea, select, [contenteditable]')) return;
      const key = event.key;
      if (key === '?') {
        event.preventDefault();
        setHelpOpen(true);
        return;
      }
      const delta = ARROWS[key];
      if (delta) {
        event.preventDefault();
        onMoveCursor(delta[0], delta[1]);
        return;
      }
      if (key === 'Enter' || key === ' ') {
        // Tombol yang sedang fokus memakai aktivasi bawaannya sendiri.
        if (target instanceof HTMLElement && target.closest('button, a, select')) return;
        if (event.repeat) return;
        event.preventDefault();
        onMirrorClick(cursorRef.current);
        return;
      }
      if (key === 'r' || key === 'R') {
        if (event.repeat) return;
        event.preventDefault();
        requestReset();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onMirrorClick, onMoveCursor, requestReset]);

  return {
    state, level, solved, cursor: mirrorIndex, shake, calm: reducedMotion, muted, toggleMute, paused,
    helpOpen, confirmOpen, announce, onMirrorClick, requestReset, resetNow, cancelConfirm, openHelp,
    closeHelp, onNext, onPick,
  };
}
