// Papan 5 x 5 Padam: tombol lampu dengan tabindex bergilir dan fokus yang mengikuti kursor papan ketik.
import { useEffect } from 'react';
import type { RefObject } from 'react';
import { SIZE, cellKey, cellText } from './logic';
import type { GameState } from './logic';

const COORDS: readonly number[] = Array.from({ length: SIZE }, (_, index) => index);

interface GridProps {
  state: GameState;
  fresh: ReadonlySet<string>;
  locked: boolean;
  solved: boolean;
  gridRef: RefObject<HTMLDivElement | null>;
  onPress: (r: number, c: number) => void;
}

export function Grid({ state, fresh, locked, solved, gridRef, onPress }: GridProps) {
  const { grid, cursor } = state;
  const cursorKey = cellKey(cursor.r, cursor.c);

  // Saat fokus sedang di dalam papan, kursor yang bergerak lewat panah ikut memindahkan fokus.
  useEffect(() => {
    const host = gridRef.current;
    if (!host || !host.contains(document.activeElement)) return;
    const target = host.querySelector<HTMLButtonElement>(`[data-cell="${cursorKey}"]`);
    if (target && document.activeElement !== target) target.focus({ preventScroll: true });
  }, [gridRef, cursorKey]);

  return (
    <div
      ref={gridRef}
      className="padam-board"
      role="group"
      aria-label="Papan lampu 5 kali 5"
      data-solved={solved ? 'true' : 'false'}
    >
      {COORDS.map((r) =>
        COORDS.map((c) => {
          const key = cellKey(r, c);
          const lit = grid[r]?.[c] === true;
          const isCursor = r === cursor.r && c === cursor.c;
          return (
            <button
              key={key}
              type="button"
              className="padam-cell"
              data-cell={key}
              data-lit={lit ? 'true' : 'false'}
              data-cursor={isCursor ? 'true' : 'false'}
              data-fresh={fresh.has(key) ? 'true' : 'false'}
              tabIndex={isCursor ? 0 : -1}
              disabled={locked}
              aria-pressed={lit}
              aria-label={`${cellText(r, c)}, ${lit ? 'menyala' : 'padam'}`}
              onClick={() => onPress(r, c)}
            >
              <span className="padam-bulb" aria-hidden="true" />
            </button>
          );
        }),
      )}
    </div>
  );
}
