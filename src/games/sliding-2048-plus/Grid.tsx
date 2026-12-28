// Papan Geser: kisi 4 kali 4, ubin angka dengan warna per nilai, animasi gabung/spawn, dan gestur geser.
import { useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { formatNumber } from '../../engine/format';
import { SIZE } from './logic';
import type { Dir, GameState } from './logic';

interface GridProps {
  state: GameState;
  paused: boolean;
  onSwipe: (dir: Dir) => void;
}

const SWIPE_MIN_PX = 30;
const DIGITS: Record<number, string> = { 1: '1', 2: '2', 3: '3', 4: '4', 5: '5' };

function summaryText(state: GameState): string {
  const rows = state.grid.map((row, r) => {
    const values = row.filter((cell) => cell > 0).map((cell) => formatNumber(cell));
    return `baris ${r + 1}: ${values.length > 0 ? values.join(', ') : 'kosong'}`;
  });
  return `4x4: ${rows.join('; ')}.`;
}

// Arah geser dari selisih titik awal dan akhir; null bila jarak belum cukup.
function swipeDir(dx: number, dy: number): Dir | null {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (Math.max(ax, ay) < SWIPE_MIN_PX) return null;
  if (ax > ay) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

export function Grid({ state, paused, onSwipe }: GridProps) {
  const startRef = useRef<{ id: number; x: number; y: number } | null>(null);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (paused || event.button !== 0) return;
    startRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = startRef.current;
    startRef.current = null;
    if (!start || start.id !== event.pointerId) return;
    const dir = swipeDir(event.clientX - start.x, event.clientY - start.y);
    if (dir) onSwipe(dir);
  };

  const onPointerCancel = () => {
    startRef.current = null;
  };

  return (
    <div
      className="geser-board"
      role="group"
      aria-label="Papan Geser 4 kali 4"
      data-over={state.over ? 'true' : 'false'}
      data-won={state.won && !state.keepPlaying ? 'true' : 'false'}
      data-paused={paused ? 'true' : 'false'}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
    >
      <p className="sr-only geser-summary">{summaryText(state)}</p>
      <div className="geser-grid" aria-hidden="true">
        {Array.from({ length: SIZE * SIZE }, (_, index) => {
          const r = Math.floor(index / SIZE);
          const c = index % SIZE;
          const value = state.grid[r]?.[c] ?? 0;
          const merged = value > 0 && state.lastMerged.includes(index);
          const spawn = value > 0 && state.lastSpawn !== null && state.lastSpawn.r === r && state.lastSpawn.c === c;
          const text = value > 0 ? formatNumber(value) : '';
          const len = text.length > 5 ? 5 : text.length;
          return (
            <div key={index} className="geser-cell">
              {value > 0 ? (
                <span
                  className="geser-tile"
                  data-value={value}
                  data-len={DIGITS[len] ?? '5'}
                  data-merged={merged ? 'true' : 'false'}
                  data-spawn={spawn ? 'true' : 'false'}
                >
                  {text}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
