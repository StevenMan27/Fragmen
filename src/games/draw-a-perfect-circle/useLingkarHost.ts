// Pembantu Lingkar: status jeda host, visibilitas tab, koordinat pointer, dan simpan tunda.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
import { CANVAS_H, CANVAS_W, saveGame, toSaved } from './logic';
import type { GameState, Point } from './logic';

export const SAVE_DELAY_MS = 400;

export function initialAnnounce(state: GameState): string {
  if (state.best > 0) return `Lingkar siap. Rekor ${state.best} dari 100. Seret untuk menggambar lingkaran.`;
  return 'Lingkar siap. Seret di kertas untuk menggambar lingkaran.';
}

// Bilah atas shell menulis data-paused pada pembungkus; akar permainan membaca atribut itu lewat MutationObserver.
export function useHostPaused(rootRef: RefObject<HTMLDivElement | null>): boolean {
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

// Tab tersembunyi dihitung sebagai jeda agar tarikan berhenti dan statistik diflush.
export function useTabHidden(): boolean {
  const [hidden, setHidden] = useState(() => document.hidden);
  useEffect(() => {
    const onVisibility = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);
  return hidden;
}

// Koordinat pointer dipetakan ke ruang kertas 600 x 400 memakai kotak SVG.
export function pointFromEvent(event: ReactPointerEvent<SVGSVGElement>): Point {
  const rect = event.currentTarget.getBoundingClientRect();
  const width = rect.width > 0 ? rect.width : 1;
  const height = rect.height > 0 ? rect.height : 1;
  return {
    x: ((event.clientX - rect.left) / width) * CANVAS_W,
    y: ((event.clientY - rect.top) / height) * CANVAS_H,
  };
}

// Simpan tunda: statistik ditulis setelah tenang 400 ms; sisa yang belum tertulis diflush saat tab tersembunyi, pagehide, atau unmount.
export function useLingkarSave(state: GameState, stateRef: RefObject<GameState>): void {
  const dirtyRef = useRef(false);
  const saveTimer = useRef(0);
  const flush = useCallback(() => {
    const current = stateRef.current;
    if (!current || !dirtyRef.current) return;
    saveGame(toSaved(current));
    dirtyRef.current = false;
  }, [stateRef]);

  useEffect(() => {
    dirtyRef.current = true;
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(flush, SAVE_DELAY_MS);
  }, [state, flush]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearTimeout(saveTimer.current);
      flush();
    };
  }, [flush]);
}
