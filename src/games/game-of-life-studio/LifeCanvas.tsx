import { useCallback, useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { useCanvas } from '../../engine/canvas';
import { useGameLoop } from '../../engine/loop';
import { GRID_H, GRID_W, paintLine, shadeOf } from './life';
import type { PaintMode } from './life';

const FADE_MS = 160;
const BLIP_MS = 150;
const SHADES: readonly number[] = [1, 0.88, 0.76];

interface LifeCanvasProps {
  gridRef: RefObject<Uint8Array>;
  prevRef: RefObject<Uint8Array>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  revision: number;
  generation: number;
  speed: number;
  paused: boolean;
  mode: PaintMode;
  cursor: { x: number; y: number } | null;
  calm: boolean;
  onPaintStart: () => void;
  onStrokeEnd: () => void;
  onBlip: (erasing: boolean) => void;
  onTick: () => void;
}

interface Palette {
  key: string;
  cell: string;
  grid: string;
  ink3: string;
  accent: string;
}

function themeKey(): string {
  const root = document.documentElement;
  return `${root.dataset.theme ?? ''}|${root.dataset.cat ?? ''}`;
}

function readPalette(canvas: HTMLCanvasElement): Palette {
  const style = getComputedStyle(canvas);
  const pick = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  return {
    key: themeKey(),
    cell: pick('--cat', '#15803d'),
    grid: pick('--line-1', '#e7e0d4'),
    ink3: pick('--ink-3', '#766f6a'),
    accent: pick('--accent', '#c2410c'),
  };
}

// Draws the dish and translates pointer gestures into cells; the simulation itself lives in index.tsx.
export function LifeCanvas(props: LifeCanvasProps) {
  const {
    gridRef, prevRef, canvasRef, revision, generation, speed, paused, mode, cursor, calm, onPaintStart, onStrokeEnd, onBlip, onTick,
  } = props;
  const dirtyRef = useRef(true);
  const fadeTailRef = useRef(false);
  const paletteRef = useRef<Palette | null>(null);
  const accRef = useRef(0);
  const dragRef = useRef<{ active: boolean; x: number; y: number; erase: boolean }>({ active: false, x: 0, y: 0, erase: false });
  const hoverRef = useRef<{ x: number; y: number; on: boolean }>({ x: 0, y: 0, on: false });
  const cursorRef = useRef(cursor);
  const modeRef = useRef(mode);
  const calmRef = useRef(calm);
  const pausedRef = useRef(paused);
  const speedRef = useRef(speed);
  const lastGenRef = useRef(generation);
  const fadeStartRef = useRef(-1e9);
  const lastBlipRef = useRef(-1e9);
  const callbacksRef = useRef({ onPaintStart, onStrokeEnd, onBlip, onTick });

  cursorRef.current = cursor;
  modeRef.current = mode;
  calmRef.current = calm;
  pausedRef.current = paused;
  speedRef.current = speed;
  callbacksRef.current = { onPaintStart, onStrokeEnd, onBlip, onTick };

  useEffect(() => {
    accRef.current = 0;
    dirtyRef.current = true;
  }, [paused, speed]);

  useCanvas(
    canvasRef,
    useCallback(() => {
      paletteRef.current = null;
      dirtyRef.current = true;
    }, []),
    { maxDpr: 2, touchNone: true },
  );

  useEffect(() => {
    dirtyRef.current = true;
  }, [revision, cursor, mode]);

  useEffect(() => {
    if (generation !== lastGenRef.current) {
      lastGenRef.current = generation;
      dirtyRef.current = true;
    }
  }, [generation]);

  const toCell = useCallback(
    (clientX: number, clientY: number): { x: number; y: number; inside: boolean } => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: 0, y: 0, inside: false };
      const rect = canvas.getBoundingClientRect();
      const rawX = Math.floor(((clientX - rect.left) / Math.max(1, rect.width)) * GRID_W);
      const rawY = Math.floor(((clientY - rect.top) / Math.max(1, rect.height)) * GRID_H);
      const inside = rawX >= 0 && rawX < GRID_W && rawY >= 0 && rawY < GRID_H;
      return { x: Math.min(GRID_W - 1, Math.max(0, rawX)), y: Math.min(GRID_H - 1, Math.max(0, rawY)), inside };
    },
    [canvasRef],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const blip = () => {
      const now = performance.now();
      if (now - lastBlipRef.current < BLIP_MS) return;
      lastBlipRef.current = now;
      callbacksRef.current.onBlip(dragRef.current.erase);
    };
    const onDown = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' && event.button !== 0 && event.button !== 2) return;
      event.preventDefault();
      const point = toCell(event.clientX, event.clientY);
      const eraseNow = event.button === 2 || event.shiftKey || modeRef.current === 'hapus';
      dragRef.current = { active: true, x: point.x, y: point.y, erase: eraseNow };
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        // Capture can fail if the pointer was already released.
      }
      callbacksRef.current.onPaintStart();
      gridRef.current[point.y * GRID_W + point.x] = eraseNow ? 0 : 1;
      hoverRef.current = { x: point.x, y: point.y, on: event.pointerType !== 'touch' };
      callbacksRef.current.onBlip(eraseNow);
      lastBlipRef.current = performance.now();
      dirtyRef.current = true;
    };
    const onMove = (event: PointerEvent) => {
      const point = toCell(event.clientX, event.clientY);
      const drag = dragRef.current;
      if (drag.active) {
        if (point.inside && (drag.x !== point.x || drag.y !== point.y)) {
          paintLine(gridRef.current, drag.x, drag.y, point.x, point.y, drag.erase ? 'hapus' : 'hidup');
          drag.x = point.x;
          drag.y = point.y;
          dirtyRef.current = true;
          blip();
        }
        hoverRef.current = { x: point.x, y: point.y, on: false };
        return;
      }
      const hover = hoverRef.current;
      const on = event.pointerType !== 'touch';
      if (hover.x !== point.x || hover.y !== point.y || hover.on !== on) {
        hoverRef.current = { x: point.x, y: point.y, on };
        dirtyRef.current = true;
      }
    };
    const finish = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag.active) return;
      drag.active = false;
      try {
        canvas.releasePointerCapture(event.pointerId);
      } catch {
        // Pointer capture may already be released by the browser.
      }
      callbacksRef.current.onStrokeEnd();
    };
    const onLeave = () => {
      const hover = hoverRef.current;
      if (hover.on) {
        hoverRef.current = { x: hover.x, y: hover.y, on: false };
        dirtyRef.current = true;
      }
    };
    const onContext = (event: Event) => event.preventDefault();
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', finish);
    canvas.addEventListener('pointercancel', finish);
    canvas.addEventListener('pointerleave', onLeave);
    canvas.addEventListener('contextmenu', onContext);
    return () => {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', finish);
      canvas.removeEventListener('pointercancel', finish);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('contextmenu', onContext);
    };
  }, [canvasRef, gridRef, toCell]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    if (w === 0 || h === 0) return;
    if (!paletteRef.current || paletteRef.current.key !== themeKey()) paletteRef.current = readPalette(canvas);
    const palette = paletteRef.current;
    const grid = gridRef.current;
    const prev = prevRef.current;
    const cw = w / GRID_W;
    const ch = h / GRID_H;
    const now = performance.now();
    const fade = calmRef.current || pausedRef.current ? 1 : Math.min(1, Math.max(0, (now - fadeStartRef.current) / FADE_MS));
    ctx.clearRect(0, 0, w, h);

    // Fine lines only when cells are large enough; every tenth line always marks the scale.
    const fine = cw >= 9;
    ctx.fillStyle = palette.grid;
    for (let x = 1; x < GRID_W; x += 1) {
      if (!fine && x % 10 !== 0) continue;
      ctx.fillRect(Math.round(x * cw), 0, 1, h);
    }
    for (let y = 1; y < GRID_H; y += 1) {
      if (!fine && y % 10 !== 0) continue;
      ctx.fillRect(0, Math.round(y * ch), w, 1);
    }

    // Cells; a short crossfade between generations is skipped when motion is reduced.
    const insetX = cw * 0.1;
    const insetY = ch * 0.1;
    const sizeW = Math.max(1, Math.ceil(cw - insetX * 2));
    const sizeH = Math.max(1, Math.ceil(ch - insetY * 2));
    const full = fade >= 1;
    ctx.fillStyle = palette.cell;
    for (let i = 0; i < grid.length; i += 1) {
      const alive = grid[i] === 1;
      let alpha = 0;
      if (full) {
        if (alive) alpha = SHADES[shadeOf(i)] ?? 1;
      } else {
        const was = prev[i] === 1;
        if (alive) alpha = (was ? 1 : fade) * (SHADES[shadeOf(i)] ?? 1);
        else if (was) alpha = 1 - fade;
      }
      if (alpha <= 0.01) continue;
      const x = i % GRID_W;
      const y = (i - x) / GRID_W;
      ctx.globalAlpha = alpha;
      ctx.fillRect(Math.floor(x * cw + insetX), Math.floor(y * ch + insetY), sizeW, sizeH);
    }
    ctx.globalAlpha = 1;

    const cur = cursorRef.current;
    if (cur) {
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = Math.max(1.5, cw * 0.18);
      ctx.strokeRect(cur.x * cw + 1, cur.y * ch + 1, Math.max(2, cw - 2), Math.max(2, ch - 2));
    }
    const hover = hoverRef.current;
    if (hover.on) {
      ctx.globalAlpha = 0.8;
      ctx.strokeStyle = palette.ink3;
      ctx.lineWidth = Math.max(1, cw * 0.12);
      ctx.strokeRect(hover.x * cw + 1, hover.y * ch + 1, Math.max(2, cw - 2), Math.max(2, ch - 2));
      ctx.globalAlpha = 1;
    }
  }, [canvasRef, gridRef, prevRef]);

  useGameLoop((dt) => {
    if (!pausedRef.current) {
      accRef.current += dt;
      const interval = 1 / speedRef.current;
      let steps = 0;
      while (accRef.current >= interval && steps < 3) {
        accRef.current -= interval;
        steps += 1;
        callbacksRef.current.onTick();
      }
      if (steps > 0) fadeStartRef.current = performance.now();
    }
    const fading = !calmRef.current && performance.now() - fadeStartRef.current < FADE_MS;
    if (paletteRef.current && paletteRef.current.key !== themeKey()) dirtyRef.current = true;
    if (!dirtyRef.current && !fading && !fadeTailRef.current) return;
    fadeTailRef.current = fading;
    dirtyRef.current = false;
    draw();
  });

  return <canvas ref={canvasRef} className="sel-canvas" aria-hidden="true" />;
}
