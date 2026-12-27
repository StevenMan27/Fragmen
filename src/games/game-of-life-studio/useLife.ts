import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatNumber } from '../../engine/format';
import { useSound } from '../../engine/sound';
import { CELLS, GRID_H, GRID_W, MAX_GENERATION, clearGrid, countAlive, loadLife, normalizeSpeed, patternById, randomFill, saveLife, stampPattern, stepInto } from './life';
import type { PaintMode, PatternId } from './life';

const SAVE_THROTTLE_MS = 600;
const UNDO_LIMIT = 12;
const ANNOUNCE_MS = 1000;
const ARROWS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.closest('dialog') || target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === 'TEXTAREA' || tag === 'SELECT' || (target instanceof HTMLInputElement && target.type !== 'range');
}

// Owns the grid buffers, the clock, undo, persistence and every action. The canvas only draws and paints.
// `hostPaused` comes from the shell bar; while true the clock waits and play requests are refused.
export function useLife(hostPaused: boolean) {
  const { tone, noise } = useSound();
  const initial = useMemo(loadLife, []);
  const gridRef = useRef<Uint8Array>(initial.grid);
  const prevRef = useRef<Uint8Array>(new Uint8Array(CELLS));
  const undoRef = useRef<Uint8Array[]>([]);
  const genRef = useRef(initial.generation);
  const speedRef = useRef(initial.speed);
  const playingRef = useRef(false);
  const saveTimerRef = useRef(0);
  const announceAtRef = useRef(0);
  const cursorRef = useRef<{ x: number; y: number } | null>(null);

  const [playing, setPlaying] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const [speed, setSpeed] = useState(initial.speed);
  const [mode, setMode] = useState<PaintMode>('hidup');
  const [generation, setGeneration] = useState(initial.generation);
  const [alive, setAlive] = useState(() => countAlive(initial.grid));
  const [guideOpen, setGuideOpen] = useState(initial.fresh);
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const [canUndo, setCanUndo] = useState(false);
  const [revision, setRevision] = useState(1);
  const [lastPattern, setLastPattern] = useState<PatternId | null>(null);
  const [announce, setAnnounce] = useState('');

  const suspended = hostPaused || tabHidden;
  cursorRef.current = cursor;

  const persistNow = useCallback(() => {
    window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = 0;
    saveLife(gridRef.current, genRef.current, speedRef.current);
  }, []);

  const schedulePersist = useCallback(() => {
    if (saveTimerRef.current) return;
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = 0;
      saveLife(gridRef.current, genRef.current, speedRef.current);
    }, SAVE_THROTTLE_MS);
  }, []);

  const say = useCallback((text: string, live: boolean) => {
    setAnnounce(live ? text : `${text} `);
    announceAtRef.current = performance.now();
  }, []);

  const statsLine = useCallback((gen: number, count: number) => `Generasi ${formatNumber(gen)}, ${formatNumber(count)} sel.`, []);

  const pushUndo = useCallback(() => {
    undoRef.current.push(gridRef.current.slice());
    if (undoRef.current.length > UNDO_LIMIT) undoRef.current.shift();
    setCanUndo(true);
  }, []);

  const refresh = useCallback(() => {
    setGeneration(genRef.current);
    setAlive(countAlive(gridRef.current));
    setRevision((value) => value + 1);
    schedulePersist();
  }, [schedulePersist]);

  const setPlayingState = useCallback((next: boolean) => {
    playingRef.current = next;
    setPlaying(next);
  }, []);

  // Advance by n generations; the throttled aria-live line keeps screen readers from being flooded.
  const advance = useCallback((steps: number) => {
    if (steps <= 0) return;
    for (let i = 0; i < steps; i += 1) {
      stepInto(gridRef.current, prevRef.current);
      const next = gridRef.current;
      gridRef.current = prevRef.current;
      prevRef.current = next;
      genRef.current = Math.min(MAX_GENERATION, genRef.current + 1);
    }
    setGeneration(genRef.current);
    const count = countAlive(gridRef.current);
    setAlive(count);
    schedulePersist();
    const now = performance.now();
    if (now - announceAtRef.current < ANNOUNCE_MS) return;
    announceAtRef.current = now;
    setAnnounce(statsLine(genRef.current, count));
  }, [schedulePersist, statsLine]);

  const onTick = useCallback(() => advance(1), [advance]);

  const togglePlay = useCallback(() => {
    const next = !playingRef.current;
    if (next && suspended) {
      say('Simulasi dijeda oleh bilah atas. Lanjutkan lewat tombol jeda di bilah atas.', true);
      return;
    }
    setPlayingState(next);
    if (next) tone({ freq: 440, duration: 0.07, gain: 0.05, type: 'sine', slideTo: 520 });
    say(`${statsLine(genRef.current, countAlive(gridRef.current))} ${next ? 'Berjalan.' : 'Dijeda.'}`, true);
  }, [say, setPlayingState, statsLine, suspended, tone]);

  const stepOnce = useCallback(() => {
    setPlayingState(false);
    advance(1);
    say(`${statsLine(genRef.current, countAlive(gridRef.current))} Satu langkah.`, true);
    tone({ freq: 320, duration: 0.06, gain: 0.05, type: 'triangle' });
  }, [advance, say, setPlayingState, statsLine, tone]);

  const clearAll = useCallback(() => {
    pushUndo();
    setPlayingState(false);
    clearGrid(gridRef.current);
    prevRef.current.fill(0);
    genRef.current = 0;
    refresh();
    setLastPattern(null);
    say('Piringan dibersihkan. Generasi 0, 0 sel.', true);
    noise({ duration: 0.16, gain: 0.07, filterFreq: 600 });
  }, [noise, pushUndo, refresh, say, setPlayingState]);

  const randomAll = useCallback(() => {
    pushUndo();
    randomFill(gridRef.current, 0.3);
    prevRef.current.fill(0);
    genRef.current = 0;
    refresh();
    setLastPattern(null);
    say(`Isi acak siap. ${statsLine(0, countAlive(gridRef.current))}`, true);
    noise({ duration: 0.14, gain: 0.06, filterFreq: 1400 });
  }, [noise, pushUndo, refresh, say, statsLine]);

  const placePattern = useCallback((id: PatternId) => {
    const pattern = patternById(id);
    if (!pattern) return;
    pushUndo();
    gridRef.current.fill(0);
    prevRef.current.fill(0);
    stampPattern(gridRef.current, pattern, Math.floor(GRID_W / 2), Math.floor(GRID_H / 2));
    genRef.current = 0;
    refresh();
    setLastPattern(id);
    say(`Pola ${pattern.name} dipasang di tengah. ${statsLine(0, countAlive(gridRef.current))}`, true);
    tone({ freq: 520, duration: 0.08, gain: 0.07, type: 'triangle', slideTo: 660 });
  }, [pushUndo, refresh, say, statsLine, tone]);

  const undoLast = useCallback(() => {
    const snap = undoRef.current.pop();
    if (!snap) return;
    gridRef.current = snap;
    prevRef.current.fill(0);
    genRef.current = 0;
    setCanUndo(undoRef.current.length > 0);
    refresh();
    say(`Perubahan diurungkan. ${statsLine(0, countAlive(snap))}`, true);
    tone({ freq: 380, duration: 0.07, gain: 0.05, type: 'sine' });
  }, [refresh, say, statsLine, tone]);

  const openGuide = useCallback(() => setGuideOpen(true), []);
  const closeGuide = useCallback(() => setGuideOpen(false), []);
  const startFromGuide = useCallback(() => {
    setGuideOpen(false);
    say('Mulai menggambar. Seret di piringan untuk menyalakan sel, lalu tekan P untuk menjalankan.', false);
  }, [say]);

  const setSpeedValue = useCallback((value: number) => {
    const next = normalizeSpeed(value);
    const changed = next !== speedRef.current;
    speedRef.current = next;
    setSpeed(next);
    if (!changed) return;
    schedulePersist();
    say(`Kecepatan ${formatNumber(next)} generasi per detik.`, false);
  }, [say, schedulePersist]);

  const toggleMode = useCallback(() => {
    setMode((value) => {
      const next: PaintMode = value === 'hapus' ? 'hidup' : 'hapus';
      say(next === 'hapus' ? 'Kuas hapus aktif. Seret untuk mematikan sel.' : 'Kuas hidup aktif. Seret untuk menyalakan sel.', false);
      return next;
    });
  }, [say]);

  const onPaintStart = useCallback(() => {
    pushUndo();
    setLastPattern(null);
    if (!playingRef.current) return;
    setPlayingState(false);
    say('Menggambar menjedakan simulasi. Setelah selesai, tekan P untuk melanjutkan.', false);
  }, [pushUndo, say, setPlayingState]);

  const onStrokeEnd = useCallback(() => {
    setAlive(countAlive(gridRef.current));
    setRevision((value) => value + 1);
    schedulePersist();
  }, [schedulePersist]);

  const onBlip = useCallback((erasing: boolean) => {
    tone({ freq: erasing ? 240 : 620, duration: 0.04, gain: 0.04, type: 'sine', slideTo: erasing ? 200 : 700 });
  }, [tone]);

  const toggleCursorCell = useCallback(() => {
    const cell = cursorRef.current;
    if (!cell) return;
    pushUndo();
    setLastPattern(null);
    if (playingRef.current) {
      setPlayingState(false);
      say('Simulasi dijeda saat kamu mengubah sel.', false);
    }
    const index = cell.y * GRID_W + cell.x;
    const wasAlive = gridRef.current[index] === 1;
    gridRef.current[index] = wasAlive ? 0 : 1;
    prevRef.current.fill(0);
    setAlive(countAlive(gridRef.current));
    setRevision((value) => value + 1);
    schedulePersist();
    tone({ freq: wasAlive ? 260 : 640, duration: 0.05, gain: 0.05, type: 'sine' });
  }, [pushUndo, say, schedulePersist, setPlayingState, tone]);

  // Keyboard: P play, N step, E clear, R random, U undo, X brush, ? guide, arrows move the cursor, Space toggles.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target instanceof HTMLElement && event.target.closest('dialog')) return;
      if (isTypingTarget(event.target)) return;
      const move = ARROWS[event.key];
      if (move) {
        if (event.target instanceof HTMLInputElement) return;
        setCursor((current) => {
          const base = current ?? { x: Math.floor(GRID_W / 2), y: Math.floor(GRID_H / 2) };
          return { x: Math.min(GRID_W - 1, Math.max(0, base.x + move[0])), y: Math.min(GRID_H - 1, Math.max(0, base.y + move[1])) };
        });
        event.preventDefault();
        return;
      }
      const key = event.key;
      if (key === '?') {
        event.preventDefault();
        if (!event.repeat) setGuideOpen((open) => !open);
        return;
      }
      if (event.repeat) return;
      if (key === ' ' && event.target instanceof HTMLElement && event.target.closest('button, a, input, select, textarea')) return;
      const actions: Readonly<Record<string, () => void>> = {
        p: togglePlay, n: stepOnce, e: clearAll, r: randomAll, u: undoLast, x: toggleMode, ' ': toggleCursorCell,
      };
      const action = actions[key.toLowerCase()];
      if (!action) return;
      event.preventDefault();
      action();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [clearAll, randomAll, stepOnce, toggleCursorCell, toggleMode, togglePlay, undoLast]);

  // Hidden tab and unmount stop the clock and flush the drawing; pagehide covers closing the tab.
  useEffect(() => {
    const onVisibility = () => {
      setTabHidden(document.hidden);
      if (document.hidden) persistNow();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', persistNow);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', persistNow);
      persistNow();
    };
  }, [persistNow]);

  return {
    gridRef, prevRef, playing, suspended, speed, mode, generation, alive, revision, cursor, canUndo, lastPattern, guideOpen,
    announce, togglePlay, stepOnce, clearAll, randomAll, placePattern, undoLast, setSpeedValue, toggleMode, onTick, onPaintStart,
    onStrokeEnd, onBlip, openGuide, closeGuide, startFromGuide,
  };
}
