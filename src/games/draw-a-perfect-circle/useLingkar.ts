// State, suara, jeda host, dan kendali Lingkar: pointer, papan ketik, dan pengumuman.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
import { useApp } from '../../app/providers/AppProvider';
import { useSound } from '../../engine/sound';
import {
  beginTrace,
  clearTrace,
  extendTrace,
  finishTrace,
  gradeLabel,
  loadGame,
  resetStats,
} from './logic';
import type { GameState, Point } from './logic';
import { initialAnnounce, pointFromEvent, useHostPaused, useLingkarSave, useTabHidden } from './useLingkarHost';
import { useLingkarKeyboard } from './useLingkarKeyboard';

const SCRATCH_GAP_MS = 70;

export function useLingkar(rootRef: RefObject<HTMLDivElement | null>) {
  const { reducedMotion, muted, toggleMute } = useApp();
  const sound = useSound();
  const [state, setState] = useState<GameState>(() => loadGame());
  const [helpOpen, setHelpOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [announce, setAnnounce] = useState(() => initialAnnounce(state));
  const stateRef = useRef(state);
  const toneRef = useRef(sound.tone);
  const noiseRef = useRef(sound.noise);
  const modalRef = useRef(false);
  const pausedRef = useRef(false);
  const drawingRef = useRef(false);
  const pointerRef = useRef<number | null>(null);
  const headingRef = useRef(0);
  const lastScratchRef = useRef(0);
  stateRef.current = state;
  toneRef.current = sound.tone;
  noiseRef.current = sound.noise;
  modalRef.current = helpOpen || confirmOpen;
  const hostPaused = useHostPaused(rootRef);
  const hidden = useTabHidden();
  const paused = hostPaused || hidden;
  pausedRef.current = paused;
  useLingkarSave(state, stateRef);

  const commit = useCallback((next: GameState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  // Tarikan yang belum selesai dibatalkan saat dijeda atau tab tersembunyi, tanpa menambah percobaan.
  const cancelDrawing = useCallback(() => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    pointerRef.current = null;
    const prev = stateRef.current;
    const next = clearTrace(prev);
    if (next === prev) return;
    commit(next);
  }, [commit]);

  useEffect(() => {
    if (!paused) return;
    cancelDrawing();
    setAnnounce('Dijeda. Tarikan dibatalkan.');
  }, [paused, cancelDrawing]);

  const playScratch = useCallback((previous: Point, next: Point) => {
    const now = performance.now();
    if (now - lastScratchRef.current < SCRATCH_GAP_MS) return;
    lastScratchRef.current = now;
    const speed = Math.hypot(next.x - previous.x, next.y - previous.y);
    const gain = Math.min(0.05, 0.012 + speed / 4000);
    noiseRef.current({ duration: 0.045, gain, filterFreq: 2400 + Math.min(2000, speed * 12) });
  }, []);

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<SVGSVGElement>) => {
      if (pausedRef.current || modalRef.current || event.button !== 0) return;
      event.preventDefault();
      event.currentTarget.focus({ preventScroll: true });
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture tidak tersedia di sebagian peramban; tarikan tetap jalan selama pointer di dalam kertas.
      }
      pointerRef.current = event.pointerId;
      drawingRef.current = true;
      commit(beginTrace(stateRef.current, pointFromEvent(event)));
      setAnnounce('Menggambar. Lepas untuk menilai.');
    },
    [commit],
  );

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<SVGSVGElement>) => {
      if (!drawingRef.current || pointerRef.current !== event.pointerId) return;
      if (pausedRef.current || modalRef.current) {
        cancelDrawing();
        return;
      }
      const prev = stateRef.current;
      const next = extendTrace(prev, pointFromEvent(event));
      if (next === prev) return;
      const before = prev.points[prev.points.length - 1];
      const added = next.points[next.points.length - 1];
      if (before && added) playScratch(before, added);
      commit(next);
    },
    [commit, cancelDrawing, playScratch],
  );

  const finish = useCallback(() => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    pointerRef.current = null;
    const result = finishTrace(stateRef.current);
    commit(result.state);
    if (result.outcome === 'short') {
      setAnnounce('Terlalu pendek. Gambar satu lingkaran utuh.');
      return;
    }
    const next = result.state;
    const pitch = 320 + next.score * 4;
    toneRef.current({ freq: pitch, slideTo: pitch + 80, duration: 0.16, type: 'sine', gain: 0.07 });
    if (next.score >= 85) {
      toneRef.current({ freq: pitch + 260, duration: 0.14, type: 'triangle', gain: 0.05, delay: 0.1 });
    }
    const base = `Skor ${next.score} dari 100. ${gradeLabel(next.score)}.`;
    setAnnounce(next.record ? `${base} Rekor baru.` : base);
  }, [commit]);

  const onPointerUp = useCallback(
    (event: ReactPointerEvent<SVGSVGElement>) => {
      if (pointerRef.current !== event.pointerId) return;
      try {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
      } catch {
        // Capture sudah dilepas otomatis.
      }
      finish();
    },
    [finish],
  );

  const onPointerCancel = useCallback(() => {
    drawingRef.current = false;
    pointerRef.current = null;
    const prev = stateRef.current;
    const next = clearTrace(prev);
    if (next !== prev) commit(next);
  }, [commit]);

  const onClean = useCallback(() => {
    if (pausedRef.current || modalRef.current) return;
    drawingRef.current = false;
    pointerRef.current = null;
    headingRef.current = 0;
    const prev = stateRef.current;
    const next = clearTrace(prev);
    if (next === prev) return;
    commit(next);
    setAnnounce('Kertas dibersihkan. Seret untuk menggambar lagi.');
  }, [commit]);

  const applyReset = useCallback(
    (message: string) => {
      drawingRef.current = false;
      pointerRef.current = null;
      headingRef.current = 0;
      setConfirmOpen(false);
      commit(resetStats());
      setAnnounce(message);
    },
    [commit],
  );

  const resetNow = useCallback(() => applyReset('Statistik direset. Rekor dan percobaan dihapus.'), [applyReset]);

  const requestReset = useCallback(() => {
    const prev = stateRef.current;
    if (pausedRef.current || modalRef.current) return;
    if (prev.best > 0 || prev.attempts > 0) {
      setConfirmOpen(true);
      return;
    }
    resetNow();
  }, [resetNow]);

  const cancelConfirm = useCallback(() => setConfirmOpen(false), []);
  const openHelp = useCallback(() => setHelpOpen(true), []);
  const closeHelp = useCallback(() => setHelpOpen(false), []);

  useLingkarKeyboard({
    stateRef,
    headingRef,
    modalRef,
    pausedRef,
    drawingRef,
    commit,
    finish,
    onClean,
    requestReset,
    openHelp,
    announce: setAnnounce,
  });

  return {
    state,
    paused,
    calm: reducedMotion,
    muted,
    toggleMute,
    helpOpen,
    confirmOpen,
    announce,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onClean,
    requestReset,
    resetNow,
    cancelConfirm,
    openHelp,
    closeHelp,
  };
}
