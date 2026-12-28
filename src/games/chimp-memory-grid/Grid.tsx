// Grid 4 x 4 Ingat: angka tampil sebentar saat fase show, lalu sel tertutup dan menunggu klik berurutan.
import { useEffect } from 'react';
import type { RefObject } from 'react';
import { SIZE, cellKey, samePoint } from './logic';
import type { GameState } from './logic';

const COORDS: readonly number[] = Array.from({ length: SIZE }, (_, index) => index);

interface GridProps {
  state: GameState;
  paused: boolean;
  calm: boolean;
  gridRef: RefObject<HTMLDivElement | null>;
  onTap: (r: number, c: number) => void;
}

function numberAt(state: GameState, r: number, c: number): number {
  const index = state.positions.findIndex((point) => point.r === r && point.c === c);
  return index >= 0 ? index + 1 : 0;
}

function cellLabel(state: GameState, r: number, c: number, revealed: boolean, n: number): string {
  const where = `Baris ${r + 1}, kolom ${c + 1}`;
  if (samePoint(state.wrongCell, r, c)) return `${where}, pilihan yang salah`;
  if (revealed && n > 0) return `${where}, angka ${n}`;
  if (revealed) return `${where}, kotak kosong`;
  return `${where}, sel tertutup`;
}

export function Grid({ state, paused, calm, gridRef, onTap }: GridProps) {
  const cursorKey = cellKey(state.cursor.r, state.cursor.c);
  const showing = state.phase === 'show' && state.started;
  const revealed = showing || state.phase === 'done';
  const locked = paused || !state.started || state.phase !== 'input';

  // Saat fokus ada di dalam grid, panah yang menggeser kursor ikut memindahkan fokus ke sel kursor.
  useEffect(() => {
    const host = gridRef.current;
    if (!host || !host.contains(document.activeElement)) return;
    const target = host.querySelector<HTMLButtonElement>(`[data-cell="${cursorKey}"]`);
    if (target && document.activeElement !== target && !target.disabled) target.focus({ preventScroll: true });
  }, [gridRef, cursorKey, state.started, state.phase, paused]);

  return (
    <div
      ref={gridRef}
      className="ingat-grid"
      data-grid="ingat"
      data-phase={state.phase}
      data-open={showing ? 'true' : 'false'}
      data-calm={calm ? 'true' : 'false'}
      data-paused={paused ? 'true' : 'false'}
      role="group"
      aria-label="Grid angka 4 kali 4"
    >
      {COORDS.map((r) =>
        COORDS.map((c) => {
          const key = cellKey(r, c);
          const n = numberAt(state, r, c);
          const isCursor = r === state.cursor.r && c === state.cursor.c;
          const cleared = n > 0 && n <= state.progress;
          const faceUp = revealed && n > 0;
          const wrong = samePoint(state.wrongCell, r, c);
          return (
            <button
              key={key}
              type="button"
              className="ingat-cell"
              data-cell={key}
              data-cursor={isCursor ? 'true' : 'false'}
              data-open={faceUp ? 'true' : 'false'}
              data-cleared={cleared ? 'true' : 'false'}
              data-wrong={wrong ? 'true' : 'false'}
              tabIndex={isCursor && !paused ? 0 : -1}
              disabled={locked}
              aria-label={cellLabel(state, r, c, revealed, n)}
              onClick={() => onTap(r, c)}
            >
              <span className="ingat-cell-face num" aria-hidden="true">
                {faceUp ? n : ''}
              </span>
            </button>
          );
        }),
      )}
    </div>
  );
}
