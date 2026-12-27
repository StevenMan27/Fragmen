// State, suara, dan papan ketik Pola: semua aksi papan dihitung dari fungsi murni di logic.ts.
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useApp } from '../../app/providers/AppProvider';
import { useSound } from '../../engine/sound';
import { FIRST_PUZZLE, applyPaint, brushStart, commitCells, firstUnsolvedId, formatTime, freshGame, isSolved, loadGame, nextPuzzle, paintCell, puzzleById, puzzlesBySize, saveGame, solutionOf, toggleFill, toggleMark } from './logic';
import type { BoardSize, CellMode, CellPos, GameState, PaintValue, PointerMode, Puzzle } from './logic';

type Action = { type: 'cells'; cells: number[][] } | { type: 'reset'; puzzle: Puzzle } | { type: 'tick'; delta: number };
type Pending = { kind: 'size'; size: BoardSize } | { kind: 'puzzle'; id: string } | { kind: 'next' };
type ToneKind = CellMode | 'none';

const SAVE_DELAY_MS = 500;
const ARROWS: Readonly<Record<string, readonly [number, number]>> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };

function reducer(state: GameState, action: Action): GameState {
  if (action.type === 'cells') return commitCells(state, action.cells);
  if (action.type === 'reset') return freshGame(action.puzzle, state.solvedIds);
  if (action.type === 'tick') return { ...state, elapsedMs: state.elapsedMs + action.delta };
  return state;
}

function cellWord(value: number): string { return value === 1 ? 'isi' : value === 2 ? 'tanda' : 'kosong'; }

function toneKind(value: PaintValue): ToneKind { return value === 1 ? 'fill' : value === 2 ? 'mark' : 'clear'; }
function hasMarks(state: GameState): boolean { return state.cells.some((row) => row.some((value) => value !== 0)); }

function initialAnnounce(state: GameState): string {
  const puzzle = puzzleById(state.puzzleId);
  if (!puzzle) return 'Pola siap.';
  if (isSolved(state.cells, solutionOf(puzzle))) return `Pola ${puzzle.name} sudah selesai. Pilih pola lain untuk lanjut.`;
  const marks = hasMarks(state);
  return `${marks ? 'Melanjutkan' : 'Pola siap.'} Pola ${puzzle.name}, papan ${puzzle.size} kali ${puzzle.size}.${marks ? '' : ' Klik sel untuk mengisi.'}`;
}

// Bilah atas shell menulis data-paused pada pembungkus; versi ini membaca atribut itu dan ikut menjeda waktu.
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

export function usePola(rootRef: RefObject<HTMLDivElement | null>) {
  const { reducedMotion, muted, toggleMute } = useApp();
  const sound = useSound();
  const [state, dispatch] = useReducer(reducer, undefined, loadGame);
  const [cursor, setCursor] = useState<CellPos>({ r: 0, c: 0 });
  const [mode, setMode] = useState<PointerMode>('fill');
  const [helpOpen, setHelpOpen] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [tabHidden, setTabHidden] = useState(false);
  const [announce, setAnnounce] = useState(() => initialAnnounce(state));
  const stateRef = useRef(state);
  const modeRef = useRef(mode);
  const cursorRef = useRef(cursor);
  const strokeRef = useRef<{ value: PaintValue; last: CellPos } | null>(null);
  const toneRef = useRef(sound.tone);
  const seqRef = useRef(sound.sequence);
  const modalRef = useRef(false);
  const pausedRef = useRef(false);
  const saveTimer = useRef(0);
  stateRef.current = state;
  modeRef.current = mode;
  cursorRef.current = cursor;
  toneRef.current = sound.tone;
  seqRef.current = sound.sequence;
  const modalOpen = helpOpen || pending !== null;
  modalRef.current = modalOpen;
  const paused = useHostPaused(rootRef);
  pausedRef.current = paused;
  const puzzle = puzzleById(state.puzzleId) ?? FIRST_PUZZLE;
  const solved = isSolved(state.cells, solutionOf(puzzle));
  const running = !paused && !modalOpen && !solved && !tabHidden;

  const persistNow = useCallback(() => {
    window.clearTimeout(saveTimer.current);
    saveTimer.current = 0;
    saveGame(stateRef.current);
  }, []);

  const schedulePersist = useCallback(() => {
    if (saveTimer.current) return;
    saveTimer.current = window.setTimeout(() => { saveTimer.current = 0; saveGame(stateRef.current); }, SAVE_DELAY_MS);
  }, []);

  // Simpan tertunda digabung per 500 ms; tab tersembunyi, pagehide, dan unmount langsung menulis papan terakhir.
  useEffect(() => { schedulePersist(); }, [state, schedulePersist]);

  useEffect(() => {
    const onVisibility = () => { setTabHidden(document.hidden); if (document.hidden) persistNow(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', persistNow);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', persistNow);
      persistNow();
    };
  }, [persistNow]);

  // Waktu hanya berjalan saat papan aktif: tidak dijeda, tanpa dialog, belum selesai, dan tab terlihat.
  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const delta = Math.min(2000, now - last);
      last = now;
      dispatch({ type: 'tick', delta: Math.round(delta) });
    }, 250);
    return () => window.clearInterval(id);
  }, [running]);

  const editable = useCallback((): boolean => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current) return false;
    const target = puzzleById(prev.puzzleId);
    return target ? !isSolved(prev.cells, solutionOf(target)) : false;
  }, []);

  const commit = useCallback((cells: number[][], text: string, kind: ToneKind): void => {
    const prev = stateRef.current;
    const next = commitCells(prev, cells);
    if (next === prev) return;
    stateRef.current = next;
    dispatch({ type: 'cells', cells });
    if (next.solvedIds.length > prev.solvedIds.length) {
      strokeRef.current = null;
      const name = puzzleById(prev.puzzleId)?.name ?? 'Pola';
      seqRef.current([523, 659, 784, 1047], { duration: 0.2, type: 'triangle', gain: 0.14, gap: 0.1 });
      setAnnounce(`Pola selesai: ${name} dalam ${formatTime(next.elapsedMs)}.`);
      return;
    }
    if (kind === 'fill') toneRef.current({ freq: 560, duration: 0.05, type: 'sine', gain: 0.06 });
    if (kind === 'mark') toneRef.current({ freq: 300, duration: 0.05, type: 'triangle', gain: 0.05 });
    if (kind === 'clear') toneRef.current({ freq: 400, duration: 0.04, type: 'sine', gain: 0.04 });
    setAnnounce(text);
  }, []);

  const onStrokeStart = useCallback((r: number, c: number, secondary: boolean) => {
    if (!editable()) return;
    const prev = stateRef.current;
    setCursor({ r, c });
    const value = brushStart(prev.cells[r]?.[c] ?? 0, modeRef.current, secondary);
    strokeRef.current = { value, last: { r, c } };
    const cells = value === 0 ? applyPaint(prev.cells, { r, c }, { r, c }, 0) : paintCell(prev.cells, r, c, value);
    commit(cells, `Baris ${r + 1}, kolom ${c + 1}: ${cellWord(value)}`, toneKind(value));
  }, [commit, editable]);

  const onStrokeMove = useCallback((r: number, c: number) => {
    const stroke = strokeRef.current;
    if (!stroke || !editable()) return;
    if (stroke.last.r === r && stroke.last.c === c) return;
    const from = stroke.last;
    stroke.last = { r, c };
    commit(applyPaint(stateRef.current.cells, from, { r, c }, stroke.value), `Baris ${r + 1}, kolom ${c + 1}: ${cellWord(stroke.value)}`, 'none');
  }, [commit, editable]);

  const onStrokeEnd = useCallback(() => { strokeRef.current = null; }, []);

  const editAtCursor = useCallback((kind: CellMode) => {
    if (!editable()) return;
    const { r, c } = cursorRef.current;
    const prev = stateRef.current;
    const cells = kind === 'mark' ? toggleMark(prev.cells, r, c) : kind === 'fill' ? toggleFill(prev.cells, r, c) : applyPaint(prev.cells, { r, c }, { r, c }, 0);
    const value = cells[r]?.[c] ?? 0;
    commit(cells, `Baris ${r + 1}, kolom ${c + 1}: ${cellWord(value)}`, value === 1 ? 'fill' : value === 2 ? 'mark' : 'clear');
  }, [commit, editable]);

  const moveCursor = useCallback((dr: number, dc: number) => {
    const size = stateRef.current.size;
    setCursor((current) => {
      const r = Math.min(size - 1, Math.max(0, current.r + dr));
      const c = Math.min(size - 1, Math.max(0, current.c + dc));
      return r === current.r && c === current.c ? current : { r, c };
    });
  }, []);

  const loadPuzzle = useCallback((next: Puzzle) => {
    strokeRef.current = null;
    setPending(null);
    setCursor({ r: 0, c: 0 });
    const fresh = freshGame(next, stateRef.current.solvedIds);
    stateRef.current = fresh;
    dispatch({ type: 'reset', puzzle: next });
    toneRef.current({ freq: 660, duration: 0.1, type: 'sine', gain: 0.09 });
    setAnnounce(`Pola ${next.name} siap, papan ${next.size} kali ${next.size}. Papan dikosongkan.`);
  }, []);

  const needsConfirm = useCallback((): boolean => {
    const prev = stateRef.current;
    const current = puzzleById(prev.puzzleId);
    const dirty = current ? hasMarks(prev) && !isSolved(prev.cells, solutionOf(current)) : false;
    return !pausedRef.current && !modalRef.current && dirty;
  }, []);

  const requestPuzzle = useCallback((next: Puzzle) => {
    if (next.id === stateRef.current.puzzleId) return;
    if (needsConfirm()) setPending({ kind: 'puzzle', id: next.id });
    else loadPuzzle(next);
  }, [loadPuzzle, needsConfirm]);

  const requestSize = useCallback((size: BoardSize) => {
    if (size === stateRef.current.size) return;
    const first = puzzlesBySize(size)[0];
    if (!first) return;
    if (needsConfirm()) setPending({ kind: 'size', size });
    else loadPuzzle(first);
  }, [loadPuzzle, needsConfirm]);

  const requestNew = useCallback(() => {
    const prev = stateRef.current;
    if (needsConfirm()) setPending({ kind: 'next' });
    else loadPuzzle(nextPuzzle(prev.puzzleId, prev.solvedIds));
  }, [loadPuzzle, needsConfirm]);

  const confirmPending = useCallback(() => {
    if (!pending) return;
    const prev = stateRef.current;
    const target = pending.kind === 'next' ? nextPuzzle(prev.puzzleId, prev.solvedIds) : pending.kind === 'size' ? puzzlesBySize(pending.size)[0] : puzzleById(pending.id);
    if (target) loadPuzzle(target);
    else setPending(null);
  }, [loadPuzzle, pending]);

  const nextFromResult = useCallback(() => {
    const prev = stateRef.current;
    const current = puzzleById(prev.puzzleId) ?? FIRST_PUZZLE;
    const id = firstUnsolvedId(current.size, prev.solvedIds);
    loadPuzzle((id !== prev.puzzleId ? puzzleById(id) : undefined) ?? nextPuzzle(prev.puzzleId, prev.solvedIds));
  }, [loadPuzzle]);

  const setBrushMode = useCallback((next: PointerMode) => {
    setMode(next);
    toneRef.current({ freq: next === 'fill' ? 600 : 360, duration: 0.05, type: 'sine', gain: 0.05 });
  }, []);

  const openHelp = useCallback(() => setHelpOpen(true), []);
  const closeHelp = useCallback(() => setHelpOpen(false), []);
  const cancelPending = useCallback(() => setPending(null), []);

  // Papan ketik: panah pindah sel, Spasi atau Enter isi, X atau Z tandai, Backspace bersihkan, 1 atau 2 ganti mode, R pola baru.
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
      const move = ARROWS[key];
      if (move) {
        event.preventDefault();
        moveCursor(move[0], move[1]);
        return;
      }
      // Spasi dan Enter pada tombol atau tautan lain tetap menjadi aktivasi tombol itu sendiri.
      if (target instanceof HTMLElement && target.closest('button, a') && !target.closest('.pola-cell')) return;
      const lower = key.toLowerCase();
      const action = key === ' ' || key === 'Enter' ? 'fill' : key === 'Backspace' || key === 'Delete' ? 'clear' : lower === 'x' || lower === 'z' ? 'mark' : '';
      if (action !== '') {
        event.preventDefault();
        if (key === ' ' || key === 'Enter') {
          if (!event.repeat) editAtCursor('fill');
        } else editAtCursor(action);
        return;
      }
      if (event.repeat) return;
      if (lower === 'r') {
        event.preventDefault();
        requestNew();
        return;
      }
      if (key === '1' || key === '2') {
        event.preventDefault();
        setBrushMode(key === '1' ? 'fill' : 'mark');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editAtCursor, moveCursor, requestNew, setBrushMode]);

  return {
    state, puzzle, solved, calm: reducedMotion, muted, toggleMute, paused, cursor, mode, helpOpen, pending, announce,
    onStrokeStart, onStrokeMove, onStrokeEnd, setBrushMode, requestPuzzle, requestSize, requestNew, confirmPending,
    cancelPending, nextFromResult, openHelp, closeHelp,
  };
}
