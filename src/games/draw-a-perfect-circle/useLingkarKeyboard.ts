// Papan ketik Lingkar: panah menggambar, Enter atau Spasi menilai, Escape membersihkan, R reset, ? panduan.
import { useEffect } from 'react';
import type { RefObject } from 'react';
import { stepKeyboard } from './logic';
import type { GameState } from './logic';

const KEYBOARD_KEYS: readonly string[] = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

export interface KeyboardContext {
  stateRef: RefObject<GameState>;
  headingRef: RefObject<number>;
  modalRef: RefObject<boolean>;
  pausedRef: RefObject<boolean>;
  drawingRef: RefObject<boolean>;
  commit: (next: GameState) => void;
  finish: () => void;
  onClean: () => void;
  requestReset: () => void;
  openHelp: () => void;
  announce: (message: string) => void;
}

export function useLingkarKeyboard(ctx: KeyboardContext): void {
  const { stateRef, headingRef, modalRef, pausedRef, drawingRef, commit, finish, onClean, requestReset, openHelp, announce } = ctx;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && target.closest('dialog, input, textarea, select, [contenteditable]')) return;
      const key = event.key;
      if (key === '?') {
        if (modalRef.current) return;
        event.preventDefault();
        openHelp();
        return;
      }
      if (modalRef.current || pausedRef.current) return;
      if (key === 'r' || key === 'R') {
        if (event.repeat) return;
        event.preventDefault();
        requestReset();
        return;
      }
      if (KEYBOARD_KEYS.includes(key)) {
        event.preventDefault();
        const prev = stateRef.current;
        if (!prev) return;
        const turn = key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : 0;
        const result = stepKeyboard(prev, headingRef.current ?? 0, turn, key === 'ArrowDown');
        headingRef.current = result.heading;
        if (result.state === prev) {
          if (result.blocked) announce('Mentok tepi kertas. Belok untuk lanjut.');
          return;
        }
        drawingRef.current = !result.state.done;
        commit(result.state);
        return;
      }
      if (key === 'Escape') {
        event.preventDefault();
        onClean();
        return;
      }
      const primary = key === ' ' || key === 'Enter' || key === 'Spacebar';
      if (!primary) return;
      if (target instanceof HTMLElement && target.closest('button, a')) return;
      if (event.repeat) return;
      const cur = stateRef.current;
      if (!cur) return;
      if (cur.done) {
        event.preventDefault();
        onClean();
        return;
      }
      if (cur.points.length === 0) return;
      event.preventDefault();
      drawingRef.current = true;
      finish();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stateRef, headingRef, modalRef, pausedRef, drawingRef, commit, finish, onClean, requestReset, openHelp, announce]);
}
