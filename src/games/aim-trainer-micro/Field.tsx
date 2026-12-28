// Bidang target Bidik: latar gelap, target <button> berposisi absolut, klik salah dihitung meleset.
import { useEffect, useRef } from 'react';
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react';
import { GRID_COLS, GRID_ROWS, MODE_LABEL, targetSizeFor } from './logic';
import type { GameState, Phase, Point } from './logic';

const RETRY_MS = 150;
const CELLS = Array.from({ length: GRID_COLS * GRID_ROWS }, (_, index) => index);
const DPR_MAX = 2;

interface FieldProps {
  state: GameState;
  phase: Phase;
  hostPaused: boolean;
  trackPos: Point | null;
  onHit: () => void;
  onBackground: () => void;
  onBounds: (width: number, height: number) => void;
}

export function Field({ state, phase, hostPaused, trackPos, onHit, onBackground, onBounds }: FieldProps) {
  const fieldRef = useRef<HTMLDivElement | null>(null);
  const targetRef = useRef<HTMLButtonElement | null>(null);
  const onBoundsRef = useRef(onBounds);
  const pointerRef = useRef<number | null>(null);
  const downOnTargetRef = useRef(false);
  const collectedRef = useRef(false);
  const suppressRef = useRef(false);
  const lastHitRef = useRef(0);
  onBoundsRef.current = onBounds;
  const live = phase === 'playing' && !hostPaused;
  const size = targetSizeFor(state.score);
  const point = state.mode === 'tracking' && trackPos ? trackPos : state.targets[0];
  const locked = phase === 'paused' || phase === 'done';

  useEffect(() => {
    const field = fieldRef.current;
    if (!field) return;
    const measure = () => onBoundsRef.current(field.clientWidth, field.clientHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(field);
    return () => observer.disconnect();
  }, []);

  // Lepaskan penangkapan penunjuk saat bidang dilepas, dijeda, atau mode berganti.
  useEffect(() => {
    const field = fieldRef.current;
    return () => {
      const active = pointerRef.current;
      pointerRef.current = null;
      downOnTargetRef.current = false;
      collectedRef.current = false;
      suppressRef.current = false;
      if (!field || active === null) return;
      try {
        if (field.hasPointerCapture(active)) field.releasePointerCapture(active);
      } catch {
        // Penangkapan penunjuk mungkin sudah hilang.
      }
    };
  }, [state.mode, live]);

  function releasePointer(event: ReactPointerEvent<HTMLDivElement>) {
    if (pointerRef.current !== event.pointerId) return;
    pointerRef.current = null;
    const startedOnTarget = downOnTargetRef.current;
    downOnTargetRef.current = false;
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Penangkapan penunjuk mungkin sudah hilang.
    }
    if (collectedRef.current) {
      // Seretan yang sempat mengumpulkan poin tidak dihitung sebagai klik meleset.
      suppressRef.current = true;
    } else if (event.type === 'pointerup' && state.mode === 'tracking' && live) {
      // Klik di dalam target saat mode tracking dihitung kena walau penunjuk ditangkap bidang.
      const rect = targetRef.current?.getBoundingClientRect();
      const inside =
        rect !== undefined &&
        event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
      if (startedOnTarget || inside) {
        suppressRef.current = true;
        lastHitRef.current = performance.now();
        onHit();
      }
    }
    collectedRef.current = false;
  }

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (state.mode !== 'tracking' || !live) return;
    pointerRef.current = event.pointerId;
    downOnTargetRef.current = event.target instanceof Element && event.target.closest('.bidik-target') !== null;
    collectedRef.current = false;
    suppressRef.current = false;
    // Mode tracking menangkap penunjuk agar klik dan seretan tetap terbaca walau keluar bidang.
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Penangkapan penunjuk bisa gagal bila penunjuk sudah dilepas.
    }
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== event.pointerId || state.mode !== 'tracking' || !live) return;
    const target = targetRef.current;
    if (!target) return;
    const now = performance.now();
    if (now - lastHitRef.current < RETRY_MS) return;
    const rect = target.getBoundingClientRect();
    const inside =
      event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
    if (!inside) return;
    lastHitRef.current = now;
    collectedRef.current = true;
    onHit();
  };

  const onFieldClick = () => {
    if (suppressRef.current) {
      suppressRef.current = false;
      return;
    }
    if (phase === 'paused' || hostPaused) return;
    onBackground();
  };

  const onTargetClick = (event: ReactMouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (suppressRef.current) {
      // Kena sudah dicatat saat pointerup; jangan hitung dua kali.
      suppressRef.current = false;
      return;
    }
    onHit();
  };

  const dpr = typeof window === 'undefined' ? 1 : Math.min(DPR_MAX, Math.max(1, window.devicePixelRatio || 1));
  const pausedAttr = hostPaused || phase === 'paused' ? 'true' : 'false';

  return (
    <div
      ref={fieldRef}
      className="bidik-field"
      data-mode={state.mode}
      data-phase={phase}
      data-paused={pausedAttr}
      data-dpr={dpr}
      role="group"
      aria-label={`Bidang target mode ${MODE_LABEL[state.mode]}`}
      onClick={onFieldClick}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={releasePointer}
      onPointerCancel={releasePointer}
      onLostPointerCapture={releasePointer}
      onContextMenu={(event) => event.preventDefault()}
    >
      <div className="bidik-grid" aria-hidden="true">
        {CELLS.map((cell) => (
          <span key={cell} className="bidik-cell" />
        ))}
      </div>

      {live ? (
        <p className="bidik-live-mark" aria-hidden="true">
          <span className="bidik-live-dot" />
          {MODE_LABEL[state.mode]}
        </p>
      ) : null}

      {point && !locked ? (
        <button
          ref={targetRef}
          key="target"
          type="button"
          className="bidik-target"
          style={{ left: `${point.x}px`, top: `${point.y}px`, width: `${size}px`, height: `${size}px` }}
          aria-label="Target 1"
          onClick={onTargetClick}
        >
          <span className="bidik-target-core" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
