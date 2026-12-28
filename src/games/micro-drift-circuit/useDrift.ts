// State, loop fisika, suara mesin, simpan tunda, restart/pause/reset, dan input Drift.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useApp } from '../../app/providers/AppProvider';
import { useSound } from '../../engine/sound';
import { formatTime, loadGame, LAPS, resetStats as resetStatsPure, selectTrack, startRace, step } from './logic';
import { createScene, drawFrame, emitTrail, resetScene } from './Stage';
import { getTrack } from './track';
import type { GameState, TrackId } from './types';
import { useDriftInput } from './useDriftInput';
import { useEngine, useSaveGame } from './useDriftFx';
import { useHostPaused } from './useHostPaused';

const HUD_SYNC_MS = 80;

function initialAnnounce(state: GameState): string {
  const track = getTrack(state.trackId);
  const best = state.best[track.id];
  return best > 0
    ? `Drift siap di sirkuit ${track.name}. Rekor ${formatTime(best)}. Tekan mulai.`
    : `Drift siap di sirkuit ${track.name}. Tekan mulai untuk ${LAPS} lap.`;
}

export function useDrift(rootRef: RefObject<HTMLDivElement | null>) {
  const { reducedMotion, muted, toggleMute } = useApp();
  const sound = useSound();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef(createScene());
  const [state, setState] = useState<GameState>(() => loadGame());
  const [ownPaused, setOwnPaused] = useState(false);
  const [hidden, setHidden] = useState(() => document.hidden);
  const [helpOpen, setHelpOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [announce, setAnnounce] = useState(() => initialAnnounce(state));
  const [resizeTick, setResizeTick] = useState(0);

  const stateRef = useRef(state);
  const ownPausedRef = useRef(false);
  const modalRef = useRef(false);
  const frozenRef = useRef(false);
  const calmRef = useRef(reducedMotion);
  const lastRef = useRef(0);
  const hudSyncRef = useRef(0);
  const seqRef = useRef(sound.sequence);
  const hostPaused = useHostPaused(rootRef);
  const hostPausedRef = useRef(hostPaused);
  const engine = useEngine(sound.tone);
  const save = useSaveGame(state, stateRef);
  seqRef.current = sound.sequence;
  calmRef.current = reducedMotion;
  ownPausedRef.current = ownPaused;
  hostPausedRef.current = hostPaused;
  modalRef.current = helpOpen || confirmOpen;
  frozenRef.current = ownPaused || hostPaused || hidden || helpOpen || confirmOpen;

  const commit = useCallback(
    (next: GameState) => {
      stateRef.current = next;
      setState(next);
      save.markDirty();
    },
    [save],
  );

  const input = useDriftInput({
    canvasRef,
    stateRef,
    frozenRef,
    ownPausedRef,
    modalRef,
    hostPausedRef,
    onStart: () => begin(false),
    onTogglePause: () => togglePause(),
    onRequestReset: () => requestReset(),
    onOpenHelp: () => openHelp(),
  });
  const { readInput, clearHeld } = input;

  function begin(fromRestart: boolean) {
    if (hostPausedRef.current || document.hidden || modalRef.current) return;
    const next = startRace(stateRef.current);
    resetScene(sceneRef.current);
    clearHeld();
    lastRef.current = 0;
    hudSyncRef.current = 0;
    engine.reset();
    setOwnPaused(false);
    setConfirmOpen(false);
    commit(next);
    if (!fromRestart) sound.tone({ freq: 440, slideTo: 700, duration: 0.14, type: 'triangle', gain: 0.08 });
    const name = getTrack(next.trackId).name;
    setAnnounce(fromRestart ? `Balapan diulang di sirkuit ${name}. ${LAPS} lap.` : `Balapan sirkuit ${name} dimulai. ${LAPS} lap.`);
  }

  function togglePause() {
    if (stateRef.current.phase !== 'playing') return;
    if (hostPausedRef.current || document.hidden) return;
    const nextPaused = !ownPausedRef.current;
    ownPausedRef.current = nextPaused;
    setOwnPaused(nextPaused);
    lastRef.current = 0;
    clearHeld();
    setAnnounce(nextPaused ? 'Dijeda.' : 'Dilanjutkan.');
  }

  function pickTrack(id: TrackId) {
    if (modalRef.current || hostPausedRef.current || document.hidden) return;
    const prev = stateRef.current;
    if (prev.phase === 'playing') return;
    const next = selectTrack(prev, id);
    if (next === prev) return;
    resetScene(sceneRef.current);
    setOwnPaused(false);
    commit(next);
    const track = getTrack(id);
    setAnnounce(`Sirkuit ${track.name} dipilih. ${track.points.length} checkpoint, ${LAPS} lap.`);
  }

  const resetNow = useCallback(() => {
    setConfirmOpen(false);
    clearHeld();
    resetScene(sceneRef.current);
    setOwnPaused(false);
    lastRef.current = 0;
    const next = resetStatsPure(stateRef.current);
    save.writeNow(next);
    commit(next);
    setAnnounce('Statistik direset. Rekor waktu dihapus.');
  }, [clearHeld, commit, save]);

  function requestReset() {
    if (modalRef.current || hostPausedRef.current) return;
    const cur = stateRef.current;
    const hasBest = cur.best.oval > 0 || cur.best.snake > 0 || cur.best.maze > 0;
    if (hasBest || cur.phase !== 'idle' || cur.lap > 0 || cur.timeMs > 0) {
      setConfirmOpen(true);
      return;
    }
    resetNow();
  }

  function openHelp() {
    clearHeld();
    lastRef.current = 0;
    setHelpOpen(true);
  }
  function closeHelp() {
    lastRef.current = 0;
    setHelpOpen(false);
  }
  function cancelConfirm() {
    lastRef.current = 0;
    setConfirmOpen(false);
  }

  // Loop fisika: berhenti saat jeda, tab tersembunyi, atau modal terbuka; dt dijepit 50 ms.
  useEffect(() => {
    let raf = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const cur = stateRef.current;
      if (cur.phase !== 'playing' || frozenRef.current) {
        lastRef.current = 0;
        return;
      }
      const last = lastRef.current;
      lastRef.current = now;
      const canvas = canvasRef.current;
      if (last === 0) {
        if (canvas) drawFrame(canvas, sceneRef.current, cur, calmRef.current, now, 0, false);
        return;
      }
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      const held = readInput();
      const next = step(cur, held, dt);
      stateRef.current = next;
      const scene = sceneRef.current;
      const calm = calmRef.current;
      if (!calm) emitTrail(scene, next.car, held.steer, held.brake, now);
      if (canvas) drawFrame(canvas, scene, next, calm, now, dt, false);
      engine.tick(now, next, held);

      if (next.phase === 'done' && cur.phase === 'playing') {
        save.writeNow(next);
        commit(next);
        clearHeld();
        engine.reset();
        seqRef.current([523, 659, 784], { duration: 0.16, type: 'triangle', gain: 0.1, gap: 0.09 });
        const label = getTrack(next.trackId).name;
        setAnnounce(
          next.record
            ? `Finis. Waktu ${formatTime(next.lastTimeMs)}, rekor baru sirkuit ${label}.`
            : `Finis. Waktu ${formatTime(next.lastTimeMs)}.`,
        );
        return;
      }
      if (next.lap !== cur.lap) {
        commit(next);
        sound.tone({ freq: 760, duration: 0.09, type: 'triangle', gain: 0.08 });
        setAnnounce(`Lap ${next.lap} selesai. Lap ${next.lap + 1} dari ${LAPS}.`);
        return;
      }
      if (now - hudSyncRef.current >= HUD_SYNC_MS) {
        hudSyncRef.current = now;
        setState(next);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [clearHeld, commit, engine, readInput, save, sound]);

  // Gambar ulang saat state diam berubah (pilih sirkuit, selesai, reset) atau kanvas berubah ukuran.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const snap = state.phase !== 'playing' || calmRef.current;
    drawFrame(canvas, sceneRef.current, state, calmRef.current, performance.now(), 0, snap);
  }, [state, reducedMotion, resizeTick]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let raf = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setResizeTick((n) => n + 1));
    });
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      const isHidden = document.hidden;
      setHidden(isHidden);
      lastRef.current = 0;
      if (isHidden) {
        clearHeld();
        setAnnounce('Dijeda karena tab tersembunyi.');
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [clearHeld]);

  // Jeda dari bilah atas melepas semua tombol yang sedang ditahan.
  useEffect(() => {
    if (!hostPaused) return;
    clearHeld();
    lastRef.current = 0;
    if (stateRef.current.phase === 'playing') setAnnounce('Dijeda.');
  }, [hostPaused, clearHeld]);

  const showingPause = ownPaused && state.phase === 'playing';
  const track = getTrack(state.trackId);

  return {
    state,
    track,
    bestMs: state.best[track.id],
    ownPaused,
    showingPause,
    hostPaused,
    calm: reducedMotion,
    muted,
    toggleMute,
    helpOpen,
    confirmOpen,
    announce,
    canvasRef,
    sceneRef,
    onPointerDown: input.onPointerDown,
    onPointerMove: input.onPointerMove,
    onPointerUp: input.onPointerUp,
    onPointerCancel: input.onPointerCancel,
    onLostPointerCapture: input.onLostPointerCapture,
    start: () => begin(false),
    restart: () => begin(true),
    togglePause,
    pickTrack,
    requestReset,
    resetNow,
    cancelConfirm,
    openHelp,
    closeHelp,
  };
}
