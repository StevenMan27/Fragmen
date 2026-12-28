// State, suara, simpan tunda, dan papan ketik Wilayah: aksi papan dihitung fungsi murni di logic.ts dan ai.ts.
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useApp } from '../../app/providers/AppProvider';
import { useSound } from '../../engine/sound';
import { chooseMove } from './ai';
import {
  CELL_COUNT, CENTRE, DIFFICULTY_LABELS, SIZE, applyMove, colOf, hasUndo, initialAnnounce, loadGame, resetMatch, resultText, rowOf,
  saveGame, setDifficulty, undoMove,
} from './logic';
import type { Difficulty, GameState } from './logic';

type Action = { type: 'move'; index: number } | { type: 'undo' } | { type: 'reset' } | { type: 'difficulty'; difficulty: Difficulty };

function reducer(state: GameState, action: Action): GameState {
  if (action.type === 'move') return applyMove(state, action.index);
  if (action.type === 'undo') return undoMove(state);
  if (action.type === 'reset') return resetMatch(state);
  return setDifficulty(state, action.difficulty);
}

const AI_DELAY_MS = 340;
const SAVE_DELAY_MS = 400;
const BUZZ = { freq: 140, slideTo: 90, duration: 0.1, type: 'square', gain: 0.05 } as const;
const CLICK_AI = { freq: 320, duration: 0.07, type: 'triangle', gain: 0.08 } as const;
const CLICK_HUMAN = { freq: 460, duration: 0.07, type: 'triangle', gain: 0.09 } as const;
const ARROWS: Record<string, readonly [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };

// Pembangkit acak mulberry32 untuk simulasi komputer; benih baru diambil dari waktu dan urutan panggilan.
let aiSeed = 0;
function seededRandom(): () => number {
  aiSeed = (aiSeed + 1) >>> 0;
  let a = (Date.now() ^ Math.imul(aiSeed, 0x9e3779b1)) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    const t1 = Math.imul(a ^ (a >>> 15), a | 1);
    const t2 = t1 ^ (t1 + Math.imul(t1 ^ (t1 >>> 7), t1 | 61));
    return ((t2 ^ (t2 >>> 14)) >>> 0) / 4294967296;
  };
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

export function useWilayah(rootRef: RefObject<HTMLDivElement | null>) {
  const { reducedMotion, muted, toggleMute } = useApp();
  const sound = useSound();
  const [state, dispatch] = useReducer(reducer, undefined, loadGame);
  const [cursor, setCursor] = useState(CENTRE);
  const [helpOpen, setHelpOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [announce, setAnnounce] = useState(() => initialAnnounce(state));
  const stateRef = useRef(state);
  const cursorRef = useRef(cursor);
  const toneRef = useRef(sound.tone);
  const seqRef = useRef(sound.sequence);
  const modalRef = useRef(false);
  const pausedRef = useRef(false);
  const keyboardNavRef = useRef(false);
  const dirtyRef = useRef(false);
  const saveTimer = useRef(0);
  stateRef.current = state;
  cursorRef.current = cursor;
  toneRef.current = sound.tone;
  seqRef.current = sound.sequence;
  modalRef.current = helpOpen || confirmOpen;
  const paused = useHostPaused(rootRef);
  pausedRef.current = paused;

  // Simpan tunda 400 ms; sisa yang belum tertulis diflush saat tab tersembunyi, pagehide, atau unmount.
  useEffect(() => {
    dirtyRef.current = true;
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => { saveGame(state); dirtyRef.current = false; }, SAVE_DELAY_MS);
  }, [state]);

  useEffect(() => {
    const flush = () => { if (!dirtyRef.current) return; saveGame(stateRef.current); dirtyRef.current = false; };
    const onVisibility = () => { if (document.hidden) flush(); };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearTimeout(saveTimer.current);
      flush();
    };
  }, []);

  const playOutcome = useCallback((winner: number) => {
    if (winner === 1) seqRef.current([523, 659, 784, 1047], { duration: 0.2, type: 'triangle', gain: 0.14, gap: 0.11 });
    else if (winner === 2) toneRef.current({ freq: 200, slideTo: 80, duration: 0.34, type: 'square', gain: 0.06 });
    else if (winner === 3) toneRef.current({ freq: 392, duration: 0.26, type: 'sine', gain: 0.09 });
  }, []);

  // Balasan komputer: dipilih ai.chooseMove, lalu papan dan pengumuman diperbarui seperti langkah manusia.
  const runAi = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || prev.winner !== 0 || prev.turn !== 1) return;
    const index = chooseMove(prev.board, prev.difficulty, seededRandom());
    const next = index < 0 ? prev : applyMove(prev, index);
    if (next === prev) return;
    stateRef.current = next;
    dispatch({ type: 'move', index });
    const where = `Komputer di sel ${rowOf(index) + 1},${colOf(index) + 1}.`;
    if (next.winner !== 0) {
      playOutcome(next.winner);
      setAnnounce(`${where} ${resultText(next)}`);
      return;
    }
    toneRef.current(CLICK_AI);
    setAnnounce(where);
  }, [playOutcome]);

  // Giliran komputer dijadwalkan ulang tiap jeda dibuka: timer batal saat dijeda dan hidup lagi saat dilanjutkan.
  useEffect(() => {
    if (paused || state.winner !== 0 || state.turn !== 1) {
      setThinking(false);
      return;
    }
    setThinking(true);
    const id = window.setTimeout(runAi, AI_DELAY_MS);
    return () => { window.clearTimeout(id); setThinking(false); };
  }, [paused, state.turn, state.winner, runAi]);

  const onCursor = useCallback((index: number) => {
    if (!Number.isInteger(index) || index < 0 || index >= CELL_COUNT || cursorRef.current === index) return;
    cursorRef.current = index;
    setCursor(index);
  }, []);

  const onCellClick = useCallback((index: number) => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current) return;
    if (!Number.isInteger(index) || index < 0 || index >= CELL_COUNT) return;
    cursorRef.current = index;
    setCursor(index);
    if (prev.winner !== 0 || prev.turn !== 0) {
      toneRef.current(BUZZ);
      if (prev.winner !== 0) setAnnounce('Pertandingan sudah selesai. Tekan Main lagi untuk mengulang.');
      return;
    }
    const next = applyMove(prev, index);
    if (next === prev) { toneRef.current(BUZZ); setAnnounce('Sel itu sudah terisi.'); return; }
    stateRef.current = next;
    dispatch({ type: 'move', index });
    if (next.winner !== 0) { playOutcome(next.winner); setAnnounce(resultText(next)); return; }
    toneRef.current(CLICK_HUMAN);
    setAnnounce(`Pemain 1 di sel ${rowOf(index) + 1},${colOf(index) + 1}. Komputer sedang berpikir.`);
  }, [playOutcome]);

  const moveCursorTo = useCallback((deltaRow: number, deltaCol: number) => {
    const current = cursorRef.current;
    const row = rowOf(current);
    const nextRow = row + deltaRow;
    if (nextRow < 0 || nextRow >= SIZE) return;
    // Gerak tegak mengikuti tetangga odd-r: baris ganjil lurus, baris genap bergeser satu kolom.
    const nextCol = colOf(current) + (deltaCol !== 0 ? deltaCol : row % 2 === 0 ? -1 : 0);
    if (nextCol < 0 || nextCol >= SIZE) return;
    const next = nextRow * SIZE + nextCol;
    cursorRef.current = next;
    keyboardNavRef.current = true;
    setCursor(next);
    toneRef.current({ freq: 340, duration: 0.04, type: 'sine', gain: 0.04 });
    setAnnounce(`Kursor di baris ${nextRow + 1}, kolom ${nextCol + 1}.`);
  }, []);

  // Kursor yang digerakkan lewat panah memindahkan fokus ke sel tombolnya, kecuali ada dialog atau kolom isian aktif.
  useEffect(() => {
    if (!keyboardNavRef.current) return;
    keyboardNavRef.current = false;
    if (modalRef.current) return;
    const active = document.activeElement;
    if (active instanceof HTMLElement && active.closest('dialog, input, textarea, select, [contenteditable="true"]')) return;
    const target = rootRef.current?.querySelector<HTMLButtonElement>(`.wilayah-cell[data-index="${cursor}"]`);
    if (target && !target.disabled && document.activeElement !== target) target.focus({ preventScroll: true });
  }, [cursor, rootRef]);

  const onUndo = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current) return;
    const next = undoMove(prev);
    if (next === prev) { toneRef.current(BUZZ); setAnnounce('Belum ada langkah yang bisa dibatalkan.'); return; }
    stateRef.current = next;
    dispatch({ type: 'undo' });
    toneRef.current({ freq: 300, slideTo: 220, duration: 0.09, type: 'triangle', gain: 0.08 });
    setAnnounce('Langkah dibatalkan.');
  }, []);

  const startOver = useCallback((message: string, quiet: boolean) => {
    const next = resetMatch(stateRef.current);
    stateRef.current = next;
    dispatch({ type: 'reset' });
    cursorRef.current = CENTRE;
    setCursor(CENTRE);
    setConfirmOpen(false);
    toneRef.current(quiet ? { freq: 440, duration: 0.1, type: 'sine', gain: 0.09 } : { freq: 260, slideTo: 180, duration: 0.12, type: 'triangle', gain: 0.09 });
    setAnnounce(message);
  }, []);
  const resetNow = useCallback(() => startOver('Papan dikosongkan. Kamu bermain lebih dulu.', false), [startOver]);
  const onRestartMatch = useCallback(() => startOver('Pertandingan baru. Kamu bermain lebih dulu.', true), [startOver]);

  const requestReset = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current) return;
    if (prev.moves > 0 && prev.winner === 0) setConfirmOpen(true);
    else resetNow();
  }, [resetNow]);

  const onDifficulty = useCallback((difficulty: Difficulty) => {
    const prev = stateRef.current;
    // Panel hasil menutupi papan, jadi perubahan kesulitan dari sana tetap boleh walau modal hasil terbuka.
    if (pausedRef.current || prev.difficulty === difficulty) return;
    const next = setDifficulty(prev, difficulty);
    stateRef.current = next;
    dispatch({ type: 'difficulty', difficulty });
    cursorRef.current = CENTRE;
    setCursor(CENTRE);
    setConfirmOpen(false);
    toneRef.current({ freq: 520, duration: 0.08, type: 'sine', gain: 0.09 });
    setAnnounce(`Kesulitan ${DIFFICULTY_LABELS[difficulty]}. Papan baru, kamu bermain lebih dulu.`);
  }, []);

  const cancelConfirm = useCallback(() => setConfirmOpen(false), []);
  const openHelp = useCallback(() => setHelpOpen(true), []);
  const closeHelp = useCallback(() => setHelpOpen(false), []);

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
      if (lower === 'z' || lower === 'r') {
        if (event.repeat) return;
        event.preventDefault();
        if (lower === 'z') onUndo();
        else requestReset();
        return;
      }
      const delta = ARROWS[key];
      if (delta) {
        event.preventDefault();
        moveCursorTo(delta[0], delta[1]);
        return;
      }
      if (key === 'Enter' || key === ' ') {
        // Sel tombol yang sedang fokus dan sama dengan kursor memakai klik bawaannya sendiri; tombol kendali lain juga dibiarkan.
        const focusedCell = target instanceof HTMLElement ? target.closest('.wilayah-cell') : null;
        if (focusedCell) {
          if (Number(focusedCell.getAttribute('data-index')) === cursorRef.current) return;
        } else if (target instanceof HTMLElement && target.closest('button, a, select')) {
          return;
        }
        if (event.repeat) return;
        event.preventDefault();
        onCellClick(cursorRef.current);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [moveCursorTo, onCellClick, onUndo, requestReset]);

  return {
    state, paused, calm: reducedMotion, muted, toggleMute, cursor, thinking, helpOpen, confirmOpen, announce,
    onCellClick, onCursor, canUndo: hasUndo(state), requestReset, resetNow, cancelConfirm, openHelp, closeHelp, onUndo,
    onDifficulty, onRestartMatch,
  };
}
