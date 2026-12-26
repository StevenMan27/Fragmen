// State, timer, suara, dan input Sembilan: semua aksi papan dihitung dari reducer murni.
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { formatDuration } from '../../engine/format';
import type { SoundApi } from '../../engine/sound';
import { buildConfetti, makePuzzle } from './generator';
import { gameReducer, loadGame, saveGame } from './game';
import type { GameAction } from './game';
import { annotateDigit, clearCell, conflictsOf, countFilled, fillDigit, hintCell, remainingCounts, revealedBoard, undo } from './rules';
import { DIFFICULTY_LABEL, DIFFICULTY_NOTE, MAX_HINTS, MAX_MISTAKES, SIZE } from './generator';
import type { ConfettiPiece, Difficulty, GameState } from './generator';

const FIRST_SEED = 20_260_317;
const SEED_STEP = 7919;
const SEED_OFFSET: Record<Difficulty, number> = { easy: 0, medium: 104_729, hard: 224_737 };
const ARROWS: Readonly<Record<string, readonly [number, number]>> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
type Tone = SoundApi['tone'];
type Sequence = SoundApi['sequence'];

const click = (tone: Tone, freq = 800): void => { tone({ freq, duration: 0.05, type: 'sine', gain: 0.1 }); };
const buzz = (tone: Tone): void => { tone({ freq: 160, duration: 0.16, type: 'square', gain: 0.07 }); };
const fanfare = (sequence: Sequence): void => { sequence([523, 659, 784, 1047], { duration: 0.22, type: 'triangle', gain: 0.14, gap: 0.1 }); };

export function cellWord(r: number, c: number, value: number, notes: readonly number[]): string {
  const where = `Baris ${r + 1} kolom ${c + 1}`;
  if (value !== 0) return `${where}: ${value}.`;
  if (notes.length > 0) return `${where}: kosong, catatan ${notes.join(' ')}.`;
  return `${where}: kosong.`;
}

function wordsAt(state: GameState, r: number, c: number): string {
  return cellWord(r, c, state.values[r]?.[c] ?? 0, state.notes[r]?.[c] ?? []);
}

function initialGame(): GameState {
  return loadGame(makePuzzle, FIRST_SEED);
}

export function useSembilan(sound: SoundApi, reducedMotion: boolean) {
  const [state, dispatch] = useReducer(gameReducer, undefined, initialGame);
  const [announce, setAnnounce] = useState('Papan mudah siap. Pilih kotak, lalu isi angka satu sampai sembilan.');
  const [busy, setBusy] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef(state);
  const toneRef = useRef(sound.tone);
  const seqRef = useRef(sound.sequence);
  const busyRef = useRef(false);
  const timerRef = useRef(0);
  const newGameTimer = useRef(0);
  stateRef.current = state;
  toneRef.current = sound.tone;
  seqRef.current = sound.sequence;

  const wrong = useMemo(() => conflictsOf(state), [state]);
  const filled = useMemo(() => countFilled(state.values), [state.values]);
  const remaining = useMemo(() => remainingCounts(state), [state]);
  const shown = useMemo(() => revealedBoard(state), [state]);
  const confetti = useMemo<ConfettiPiece[]>(
    () => (state.status === 'won' && !reducedMotion ? buildConfetti(state.seed + state.nonce) : []),
    [state.status, state.seed, state.nonce, reducedMotion],
  );
  const playing = state.status === 'playing';

  useEffect(() => {
    saveGame(state);
  }, [state]);

  // Timer berjalan selama bermain dan tab terlihat; berhenti saat papan selesai atau tab disembunyikan.
  useEffect(() => {
    if (!playing) return undefined;
    const stop = () => { window.clearInterval(timerRef.current); timerRef.current = 0; };
    const start = () => { stop(); timerRef.current = window.setInterval(() => dispatch({ type: 'tick' }), 1000); };
    const onVisibility = () => { if (document.hidden) stop(); else start(); };
    if (!document.hidden) start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => { document.removeEventListener('visibilitychange', onVisibility); stop(); };
  }, [playing, state.seed, state.nonce]);

  useEffect(() => () => window.clearTimeout(newGameTimer.current), []);

  const focusCell = useCallback((r: number, c: number) => {
    const root = rootRef.current;
    if (!root) return;
    const active = document.activeElement;
    const inGrid = active instanceof HTMLElement && active.getAttribute('role') === 'gridcell' && root.contains(active);
    if (!inGrid) return;
    window.requestAnimationFrame(() => {
      const next = root.querySelector<HTMLElement>(`[data-cell="${r}-${c}"]`);
      if (next) next.focus({ preventScroll: true });
    });
  }, []);

  const moveSelection = useCallback((dr: number, dc: number) => {
    const prev = stateRef.current;
    if (prev.status !== 'playing') return;
    const r = Math.min(SIZE - 1, Math.max(0, prev.selected[0] + dr));
    const c = Math.min(SIZE - 1, Math.max(0, prev.selected[1] + dc));
    if (r === prev.selected[0] && c === prev.selected[1]) return;
    dispatch({ type: 'select', r, c });
    setAnnounce(wordsAt(prev, r, c));
    focusCell(r, c);
  }, [focusCell]);

  const selectCell = useCallback((r: number, c: number) => {
    const prev = stateRef.current;
    if (r === prev.selected[0] && c === prev.selected[1]) return;
    dispatch({ type: 'select', r, c });
    setAnnounce(wordsAt(prev, r, c));
  }, []);

  // Semua aksi mengikuti pola: hitung state berikutnya, dispatch bila berubah, lalu suara dan pengumuman.
  const act = useCallback((action: GameAction, next: GameState, prev: GameState): boolean => {
    if (next === prev) return false;
    dispatch(action);
    if (prev.status !== 'playing') return true;
    if (next.status === 'won') {
      setAnnounce(`Selesai! Delapan puluh satu kotak benar dalam ${formatDuration(next.elapsed)}.`);
      fanfare(seqRef.current);
    } else if (next.status === 'lost') {
      buzz(toneRef.current);
      setAnnounce('Tiga kesalahan. Solusi ditampilkan di papan.');
    }
    return true;
  }, []);

  const onDigit = useCallback((digit: number) => {
    const prev = stateRef.current;
    if (prev.status !== 'playing') return;
    const [r, c] = prev.selected;
    const where = `Baris ${r + 1} kolom ${c + 1}`;
    if (prev.noteMode) {
      const next = annotateDigit(prev, digit);
      if (next === prev) return;
      click(toneRef.current, 640);
      dispatch({ type: 'note', digit });
      setAnnounce(`${where}: catatan ${digit} ${next.notes[r]?.[c]?.includes(digit) ? 'ditambahkan' : 'dihapus'}.`);
      return;
    }
    if (prev.given[r]?.[c] === true) {
      setAnnounce(`${where}: angka awal tidak bisa diubah.`);
      return;
    }
    const next = fillDigit(prev, digit);
    if (next === prev) return;
    if (next.status === 'won') {
      act({ type: 'fill', digit }, next, prev);
      return;
    }
    if (next.status === 'lost') {
      dispatch({ type: 'fill', digit });
      buzz(toneRef.current);
      setAnnounce(`${where}: ${digit}, salah. Tiga kesalahan, solusi ditampilkan.`);
      return;
    }
    if (next.shakeKey > prev.shakeKey) {
      dispatch({ type: 'fill', digit });
      buzz(toneRef.current);
      setAnnounce(`${where}: ${digit}, salah. Ditandai silang. Kesalahan ${next.mistakes} dari ${MAX_MISTAKES}.`);
      return;
    }
    click(toneRef.current, 800);
    dispatch({ type: 'fill', digit });
    setAnnounce(`${where}: ${digit}. Benar.`);
  }, [act]);

  const onToggleNoteMode = useCallback(() => {
    const prev = stateRef.current;
    if (prev.status !== 'playing') return;
    click(toneRef.current, prev.noteMode ? 520 : 680);
    dispatch({ type: 'toggleNoteMode' });
    setAnnounce(prev.noteMode ? 'Mode catatan pensil dimatikan.' : 'Mode catatan pensil aktif. Angka akan ditulis kecil sebagai catatan.');
  }, []);

  const onErase = useCallback(() => {
    const prev = stateRef.current;
    if (prev.status !== 'playing') return;
    const where = `Baris ${prev.selected[0] + 1} kolom ${prev.selected[1] + 1}`;
    if (prev.given[prev.selected[0]]?.[prev.selected[1]] === true) {
      setAnnounce(`${where}: angka awal tidak bisa dihapus.`);
      return;
    }
    const next = clearCell(prev);
    if (!act({ type: 'erase' }, next, prev)) {
      setAnnounce(`${where} sudah kosong.`);
      return;
    }
    click(toneRef.current, 440);
    setAnnounce(`${where} dikosongkan.`);
  }, [act]);

  const onHint = useCallback(() => {
    const prev = stateRef.current;
    if (prev.status !== 'playing') return;
    if (prev.hintsLeft <= 0) {
      buzz(toneRef.current);
      setAnnounce(`Petunjuk sudah habis. Maksimal ${MAX_HINTS} petunjuk per puzzle.`);
      return;
    }
    const next = hintCell(prev);
    if (next === prev) return;
    if (next.status === 'won') {
      act({ type: 'hint' }, next, prev);
      return;
    }
    dispatch({ type: 'hint' });
    const [r, c] = next.selected;
    focusCell(r, c);
    click(toneRef.current, 990);
    setAnnounce(`Petunjuk mengisi baris ${r + 1} kolom ${c + 1} dengan ${next.values[r]?.[c] ?? 0}. Sisa ${next.hintsLeft} dari ${MAX_HINTS}.`);
  }, [act, focusCell]);

  const onUndo = useCallback(() => {
    const prev = stateRef.current;
    if (prev.status !== 'playing') return;
    const next = undo(prev);
    if (!act({ type: 'undo' }, next, prev)) {
      setAnnounce('Belum ada langkah yang bisa dibatalkan.');
      return;
    }
    click(toneRef.current, 560);
    focusCell(next.selected[0], next.selected[1]);
    setAnnounce(`Langkah dibatalkan. ${wordsAt(next, next.selected[0], next.selected[1])}`);
  }, [act, focusCell]);

  const startNew = useCallback((difficulty: Difficulty) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setAnnounce(`Menyiapkan puzzle ${DIFFICULTY_LABEL[difficulty].toLowerCase()}...`);
    window.clearTimeout(newGameTimer.current);
    newGameTimer.current = window.setTimeout(() => {
      const prev = stateRef.current;
      const seed = (prev.seed + SEED_STEP + SEED_OFFSET[difficulty]) >>> 0;
      const puzzle = makePuzzle(difficulty, seed);
      dispatch({ type: 'newGame', difficulty, puzzle, nonce: (prev.nonce + 1) % 10_000 });
      busyRef.current = false;
      setBusy(false);
      click(toneRef.current, 660);
      setAnnounce(`Puzzle ${DIFFICULTY_LABEL[difficulty].toLowerCase()} siap. ${DIFFICULTY_NOTE[difficulty]}`);
    }, 30);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.metaKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.closest('dialog') || target.closest('input') || target.closest('textarea'))) return;
      const key = event.key;
      const lower = key.toLowerCase();
      if (event.ctrlKey) {
        if (lower === 'z' && !event.shiftKey) {
          event.preventDefault();
          onUndo();
        }
        return;
      }
      const arrow = ARROWS[key];
      if (arrow) {
        event.preventDefault();
        moveSelection(arrow[0], arrow[1]);
      } else if (key >= '1' && key <= '9') {
        event.preventDefault();
        onDigit(Number(key));
      } else if (key === 'Backspace' || key === 'Delete' || key === '0') {
        event.preventDefault();
        onErase();
      } else if (lower === 'n') {
        event.preventDefault();
        onToggleNoteMode();
      } else if (lower === 'h') {
        event.preventDefault();
        onHint();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [moveSelection, onDigit, onErase, onHint, onToggleNoteMode, onUndo]);

  return { state, shown, wrong, filled, remaining, confetti, playing, announce, busy, rootRef, selectCell, onDigit, onToggleNoteMode, onErase, onHint, onUndo, startNew };
}
