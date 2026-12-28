// State, suara, simpan tunda, jeda host, dan papan ketik Ranah: semua aksi papan dihitung fungsi murni di logic.ts.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useApp } from '../../app/providers/AppProvider';
import { useSound } from '../../engine/sound';
import {
  changeDifficulty, chordCell, formatTime, loadGame, resetSame, revealCell, saveGame, specOf, tickSecond, toggleFlag,
} from './logic';
import type { Cursor, Difficulty, GameState } from './logic';

const SAVE_DELAY_MS = 400;
const ARROWS: Record<string, readonly [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };

function initialAnnounce(state: GameState): string {
  if (state.status === 'lost') return 'Ranjau meledak. Tekan Main lagi untuk mencoba lagi.';
  if (state.status === 'won') return `Ladang bersih dalam ${formatTime(state.seconds)}.`;
  if (state.status === 'playing') return `Melanjutkan ranah, ${state.opened} petak terbuka.`;
  return 'Ranah siap. Buka petak pertama, dijamin aman.';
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

export function useRanah(rootRef: RefObject<HTMLDivElement | null>) {
  const { reducedMotion, muted, toggleMute } = useApp();
  const sound = useSound();
  const [state, setState] = useState<GameState>(() => loadGame());
  const [helpOpen, setHelpOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [flagMode, setFlagMode] = useState(false);
  const [cursor, setCursor] = useState<Cursor>({ r: 0, c: 0 });
  const [announce, setAnnounce] = useState(() => initialAnnounce(state));
  const stateRef = useRef(state);
  const cursorRef = useRef<Cursor>({ r: 0, c: 0 });
  const flagRef = useRef(false);
  const toneRef = useRef(sound.tone);
  const seqRef = useRef(sound.sequence);
  const modalRef = useRef(false);
  const pausedRef = useRef(false);
  const dirtyRef = useRef(false);
  const saveTimer = useRef(0);
  stateRef.current = state;
  toneRef.current = sound.tone;
  seqRef.current = sound.sequence;
  flagRef.current = flagMode;
  modalRef.current = helpOpen || confirmOpen;
  const paused = useHostPaused(rootRef);
  pausedRef.current = paused;
  const timerActive = state.status === 'playing' && !paused && !helpOpen && !confirmOpen;

  const commit = useCallback((next: GameState) => {
    stateRef.current = next;
    setState(next);
    dirtyRef.current = true;
  }, []);
  const buzz = useCallback(() => {
    toneRef.current({ freq: 150, slideTo: 110, duration: 0.08, type: 'square', gain: 0.05 });
  }, []);
  const moveCursorTo = useCallback((r: number, c: number) => {
    cursorRef.current = { r, c };
    setCursor(cursorRef.current);
  }, []);
  const current = useCallback(() => {
    const size = stateRef.current.size - 1;
    const cur = cursorRef.current;
    const r = Math.min(size, Math.max(0, cur.r));
    const c = Math.min(size, Math.max(0, cur.c));
    if (r !== cur.r || c !== cur.c) moveCursorTo(r, c);
    return { r, c };
  }, [moveCursorTo]);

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

  // Pewaktu berjalan satu detik sekali hanya saat bermain, tidak dijeda, dan tidak ada dialog terbuka.
  useEffect(() => {
    if (!timerActive) return;
    const id = window.setInterval(() => {
      const prev = stateRef.current;
      if (prev.status !== 'playing') return;
      const next = tickSecond(prev);
      if (next !== prev) commit(next);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerActive, commit]);

  const afterReveal = useCallback((prev: GameState, next: GameState, r: number, c: number, chained: boolean) => {
    if (next.status === 'lost') {
      seqRef.current([160, 110, 70], { duration: 0.22, type: 'sawtooth', gain: 0.16, gap: 0.06 });
      setAnnounce('Boom. Ranjau meledak.');
      return;
    }
    if (next.status === 'won') {
      seqRef.current([523, 659, 784, 1047], { duration: 0.2, type: 'triangle', gain: 0.14, gap: 0.11 });
      setAnnounce(`Ladang bersih dalam ${formatTime(next.seconds)}.`);
      return;
    }
    const count = Math.max(0, next.opened - prev.opened);
    if (count > 1 || chained) toneRef.current({ freq: 420, slideTo: 520, duration: 0.08, type: 'sine', gain: 0.07 });
    else toneRef.current({ freq: 360, duration: 0.05, type: 'triangle', gain: 0.06 });
    if (chained) {
      setAnnounce(`Rantai terbuka. ${count} petak terbuka.`);
      return;
    }
    const cell = next.grid[r]?.[c];
    const base = cell && cell.adjacent > 0 ? `${cell.adjacent} ranjau di sekitar.` : 'Area kosong terbuka.';
    setAnnounce(count > 1 ? `${base} ${count} petak terbuka.` : base);
  }, []);

  // Toggle bendera dipakai klik kanan, mode bendera, tombol F, dan tahan lama di layar sentuh.
  const flagAt = useCallback((r: number, c: number) => {
    const prev = stateRef.current;
    if (prev.status === 'won' || prev.status === 'lost') return;
    const next = toggleFlag(prev, r, c);
    if (next === prev) {
      buzz();
      setAnnounce('Tidak bisa menandai petak itu.');
      return;
    }
    commit(next);
    toneRef.current({ freq: 540, duration: 0.05, type: 'sine', gain: 0.06 });
    const flagged = next.grid[r]?.[c]?.flagged === true;
    setAnnounce(flagged ? `Bendera dipasang. ${next.flags} dari ${next.mines}.` : `Bendera dilepas. ${next.flags} dari ${next.mines}.`);
  }, [buzz, commit]);

  const openCell = useCallback((r: number, c: number) => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current || prev.status === 'won' || prev.status === 'lost') return;
    const cell = prev.grid[r]?.[c];
    if (!cell) return;
    moveCursorTo(r, c);
    if (flagRef.current && !cell.revealed) {
      flagAt(r, c);
      return;
    }
    const next = revealCell(prev, r, c);
    if (next === prev) {
      buzz();
      setAnnounce(cell.flagged ? 'Petak ditandai. Lepas bendera dulu.' : 'Petak sudah terbuka.');
      return;
    }
    commit(next);
    afterReveal(prev, next, r, c, false);
  }, [afterReveal, buzz, commit, flagAt, moveCursorTo]);

  const flagCell = useCallback((r: number, c: number) => {
    if (pausedRef.current || modalRef.current || !stateRef.current.grid[r]?.[c]) return;
    flagAt(r, c);
  }, [flagAt]);

  const chordAt = useCallback((r: number, c: number) => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current) return;
    const next = chordCell(prev, r, c);
    if (next === prev) {
      buzz();
      setAnnounce('Tanda di sekitar belum cocok.');
      return;
    }
    commit(next);
    afterReveal(prev, next, r, c, true);
  }, [afterReveal, buzz, commit]);

  const resetNow = useCallback(() => {
    setConfirmOpen(false);
    const next = resetSame(stateRef.current);
    commit(next);
    moveCursorTo(0, 0);
    toneRef.current({ freq: 260, slideTo: 180, duration: 0.12, type: 'triangle', gain: 0.08 });
    setAnnounce(`Ladang baru. ${next.size} kali ${next.size}, ${next.mines} ranjau.`);
  }, [commit, moveCursorTo]);

  const requestReset = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current) return;
    if (prev.status === 'playing') setConfirmOpen(true);
    else resetNow();
  }, [resetNow]);

  const pickDifficulty = useCallback((difficulty: Difficulty) => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current || prev.difficulty === difficulty) return;
    commit(changeDifficulty(prev, difficulty));
    moveCursorTo(0, 0);
    const spec = specOf(difficulty);
    toneRef.current({ freq: 620, duration: 0.08, type: 'sine', gain: 0.08 });
    setAnnounce(`Tingkat ${spec.label}: ${spec.size} kali ${spec.size}, ${spec.mines} ranjau.`);
  }, [commit, moveCursorTo]);

  const moveCursor = useCallback((dr: number, dc: number) => {
    const cur = cursorRef.current;
    const size = stateRef.current.size - 1;
    const r = Math.min(size, Math.max(0, cur.r + dr));
    const c = Math.min(size, Math.max(0, cur.c + dc));
    if (r === cur.r && c === cur.c) return;
    moveCursorTo(r, c);
    toneRef.current({ freq: 320, duration: 0.03, type: 'sine', gain: 0.03 });
    setAnnounce(`Baris ${r + 1}, kolom ${c + 1}.`);
  }, [moveCursorTo]);

  const cancelConfirm = useCallback(() => setConfirmOpen(false), []);
  const openHelp = useCallback(() => setHelpOpen(true), []);
  const closeHelp = useCallback(() => setHelpOpen(false), []);
  const toggleFlagMode = useCallback(() => {
    setFlagMode((value) => {
      const next = !value;
      flagRef.current = next;
      setAnnounce(next ? 'Mode bendera aktif. Ketuk petak untuk menandai.' : 'Mode bendera nonaktif. Ketuk petak untuk membuka.');
      return next;
    });
  }, []);

  // Papan ketik: panah memindah kursor, Enter atau Spasi membuka, F bendera, C rantai, R mulai ulang, ? panduan.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && target.closest('dialog, input, textarea, select, [contenteditable]')) return;
      if (modalRef.current || pausedRef.current) return;
      const key = event.key;
      if (key === '?') {
        event.preventDefault();
        setHelpOpen(true);
        return;
      }
      const delta = ARROWS[key];
      if (delta) {
        event.preventDefault();
        moveCursor(delta[0], delta[1]);
        return;
      }
      const lower = key.length === 1 ? key.toLowerCase() : key;
      if (lower === 'f' || lower === 'c' || lower === 'r') {
        if (event.repeat) return;
        event.preventDefault();
        if (lower === 'r') requestReset();
        else {
          const pos = current();
          if (lower === 'f') flagCell(pos.r, pos.c);
          else chordAt(pos.r, pos.c);
        }
        return;
      }
      if (key === 'Enter' || key === ' ') {
        // Tombol di luar papan memakai aktivasi bawaannya sendiri; tombol papan dan fokus lain membuka petak kursor.
        if (target instanceof HTMLElement && target.closest('button, a, select') && !target.closest('.ranah-board')) return;
        if (event.repeat) return;
        event.preventDefault();
        const pos = current();
        openCell(pos.r, pos.c);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [chordAt, current, flagCell, moveCursor, openCell, requestReset]);

  return {
    state, paused, calm: reducedMotion, muted, toggleMute, helpOpen, confirmOpen, announce, cursor, flagMode,
    openCell, flagCell, chordCell: chordAt, requestReset, resetNow, cancelConfirm, changeDifficulty: pickDifficulty,
    openHelp, closeHelp, toggleFlagMode, timerActive,
  };
}
