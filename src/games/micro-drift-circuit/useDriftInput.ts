// Input Drift: papan ketik (panah/WASD, Spasi, Esc, R, ?) dan penunjuk (tahan kiri/kanan untuk belok dan gas).
import { useCallback, useEffect, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
import type { GameState, InputState } from './types';

export const CONTROL_CODES: ReadonlySet<string> = new Set([
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS', 'Space',
]);

const STEER_SPAN = 2.6;

export interface InputActions {
  onStart: () => void;
  onTogglePause: () => void;
  onRequestReset: () => void;
  onOpenHelp: () => void;
}

export interface InputOptions extends InputActions {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  stateRef: RefObject<GameState>;
  frozenRef: RefObject<boolean>;
  ownPausedRef: RefObject<boolean>;
  modalRef: RefObject<boolean>;
  hostPausedRef: RefObject<boolean>;
}

export function steerFromPointer(clientX: number, rect: { left: number; width: number }): number {
  const nx = (clientX - rect.left) / Math.max(1, rect.width);
  const raw = (nx - 0.5) * STEER_SPAN;
  return Math.abs(raw) < 0.1 ? 0 : Math.max(-1, Math.min(1, raw));
}

function isTypingTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest('dialog, input, textarea, select, [contenteditable]') !== null;
}

function isButtonTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest('button, a') !== null;
}

export function useDriftInput(options: InputOptions) {
  const { canvasRef, stateRef, frozenRef, ownPausedRef, modalRef, hostPausedRef } = options;
  const keysRef = useRef<Set<string>>(new Set());
  const pointerRef = useRef<number | null>(null);
  const pointerSteerRef = useRef(0);
  const actionsRef = useRef<InputActions>({
    onStart: options.onStart,
    onTogglePause: options.onTogglePause,
    onRequestReset: options.onRequestReset,
    onOpenHelp: options.onOpenHelp,
  });
  actionsRef.current = {
    onStart: options.onStart,
    onTogglePause: options.onTogglePause,
    onRequestReset: options.onRequestReset,
    onOpenHelp: options.onOpenHelp,
  };

  const releasePointer = useCallback(() => {
    const id = pointerRef.current;
    pointerRef.current = null;
    pointerSteerRef.current = 0;
    const canvas = canvasRef.current;
    if (!canvas || id === null) return;
    try {
      if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    } catch {
      // Penangkapan penunjuk mungkin sudah hilang.
    }
  }, [canvasRef]);

  const clearHeld = useCallback(() => {
    keysRef.current.clear();
    releasePointer();
  }, [releasePointer]);

  const readInput = useCallback((): InputState => {
    const keys = keysRef.current;
    const left = keys.has('ArrowLeft') || keys.has('KeyA');
    const right = keys.has('ArrowRight') || keys.has('KeyD');
    const pointer = pointerRef.current !== null;
    const steer = right && !left ? 1 : left && !right ? -1 : pointerSteerRef.current;
    return {
      steer,
      gas: pointer || keys.has('ArrowUp') || keys.has('KeyW') || keys.has('Space'),
      brake: keys.has('ArrowDown') || keys.has('KeyS'),
    };
  }, []);

  // Papan ketik: panah/WASD gas-rem-kemudi, Esc jeda, R reset, ? panduan, Spasi mulai di luar balapan.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target;
      if (isTypingTarget(target)) return;
      const actions = actionsRef.current;
      const code = event.code || event.key;
      const key = event.key;
      if (key === '?') {
        if (modalRef.current) return;
        event.preventDefault();
        actions.onOpenHelp();
        return;
      }
      if (modalRef.current) return;
      if (key === 'Escape') {
        if (event.repeat) return;
        if (ownPausedRef.current || stateRef.current.phase === 'playing') {
          event.preventDefault();
          actions.onTogglePause();
        }
        return;
      }
      if (CONTROL_CODES.has(code)) {
        event.preventDefault();
        if (event.repeat) return;
        const phase = stateRef.current.phase;
        if (phase === 'playing') {
          if (!frozenRef.current) keysRef.current.add(code);
          return;
        }
        if (code === 'Space') {
          if (isButtonTarget(target)) return;
          if (hostPausedRef.current || document.hidden) return;
          if (phase === 'idle' || phase === 'done') actions.onStart();
        }
        return;
      }
      if (event.repeat) return;
      if (code === 'KeyR') {
        event.preventDefault();
        actions.onRequestReset();
        return;
      }
      if (code === 'Enter' || code === 'NumpadEnter') {
        if (isButtonTarget(target)) return;
        if (stateRef.current.phase === 'done' && !hostPausedRef.current && !document.hidden) actions.onStart();
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const code = event.code || event.key;
      if (CONTROL_CODES.has(code)) keysRef.current.delete(code);
    };
    const onBlur = () => keysRef.current.clear();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [frozenRef, hostPausedRef, modalRef, ownPausedRef, stateRef]);

  const steerFor = (event: ReactPointerEvent<HTMLCanvasElement>): number =>
    steerFromPointer(event.clientX, event.currentTarget.getBoundingClientRect());

  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (stateRef.current.phase !== 'playing' || frozenRef.current) return;
    pointerRef.current = event.pointerId;
    pointerSteerRef.current = steerFor(event);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Penangkapan penunjuk bisa gagal bila penunjuk sudah dilepas.
    }
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (pointerRef.current !== event.pointerId) return;
    pointerSteerRef.current = steerFor(event);
  };

  const onPointerEnd = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (pointerRef.current !== event.pointerId) return;
    pointerRef.current = null;
    pointerSteerRef.current = 0;
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Penangkapan penunjuk mungkin sudah hilang.
    }
  };

  return {
    readInput,
    clearHeld,
    onPointerDown,
    onPointerMove,
    onPointerUp: onPointerEnd,
    onPointerCancel: onPointerEnd,
    onLostPointerCapture: onPointerEnd,
  };
}
