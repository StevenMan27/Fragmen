// Papan Ranah: kisi petak ranjau dengan kursor papan ketik, bendera, tahan lama di layar sentuh, dan angka berwarna.
import { useEffect, useRef } from 'react';
import type { CSSProperties, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react';
import { Bomb, Flag } from 'lucide-react';
import type { Cell, Cursor, GameState } from './logic';

interface GridProps {
  state: GameState;
  paused: boolean;
  cursor: Cursor;
  flagMode: boolean;
  onOpen: (r: number, c: number) => void;
  onFlag: (r: number, c: number) => void;
  onChord: (r: number, c: number) => void;
}

type CellState = 'hidden' | 'open' | 'flag' | 'mine' | 'boom' | 'wrong';

const LONG_PRESS_MS = 450;
const TOUCH_GRACE_MS = 800;

function cellState(cell: Cell, status: GameState['status']): CellState {
  if (status === 'lost' && cell.flagged && !cell.mine) return 'wrong';
  if (cell.mine && cell.revealed) return status === 'lost' && !cell.flagged ? 'boom' : 'mine';
  if (cell.flagged) return 'flag';
  if (cell.revealed) return 'open';
  return 'hidden';
}

function cellLabel(cell: Cell, shown: CellState, r: number, c: number): string {
  const head = `Baris ${r + 1}, kolom ${c + 1}: `;
  if (shown === 'flag') return `${head}bendera`;
  if (shown === 'mine' || shown === 'boom') return `${head}ranjau`;
  if (shown === 'wrong') return `${head}bendera salah`;
  if (shown === 'open') return cell.adjacent > 0 ? `${head}terbuka, ${cell.adjacent} ranjau di sekitar` : `${head}terbuka, area kosong`;
  return `${head}tertutup`;
}

export function Grid({ state, paused, cursor, flagMode, onOpen, onFlag, onChord }: GridProps) {
  const boardRef = useRef<HTMLDivElement>(null);
  const lastCursorRef = useRef(cursor);
  const pressRef = useRef(0);
  const suppressClickRef = useRef(false);
  const lastTouchRef = useRef(0);
  const { size, grid, status } = state;
  const locked = paused || status === 'won' || status === 'lost';

  // Saat fokus sedang di dalam papan, kursor yang bergerak lewat panah ikut memindahkan fokus.
  useEffect(() => {
    const board = boardRef.current;
    const moved = lastCursorRef.current.r !== cursor.r || lastCursorRef.current.c !== cursor.c;
    lastCursorRef.current = cursor;
    if (!board || !moved || !board.contains(document.activeElement)) return;
    const target = board.querySelector<HTMLButtonElement>(`[data-r="${cursor.r}"][data-c="${cursor.c}"]`);
    if (target && document.activeElement !== target) target.focus({ preventScroll: true });
  }, [cursor]);

  useEffect(() => () => window.clearTimeout(pressRef.current), []);

  const clearPress = () => {
    window.clearTimeout(pressRef.current);
    pressRef.current = 0;
  };

  const onPointerDown = (r: number, c: number) => (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType !== 'touch' || locked) return;
    lastTouchRef.current = Date.now();
    clearPress();
    pressRef.current = window.setTimeout(() => {
      pressRef.current = 0;
      suppressClickRef.current = true;
      lastTouchRef.current = Date.now();
      onFlag(r, c);
      window.setTimeout(() => { suppressClickRef.current = false; }, 500);
    }, LONG_PRESS_MS);
  };

  const onClick = (r: number, c: number) => () => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      clearPress();
      return;
    }
    clearPress();
    if (flagMode) onFlag(r, c);
    else onOpen(r, c);
  };

  const onContextMenu = (r: number, c: number) => (event: ReactMouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    clearPress();
    if (Date.now() - lastTouchRef.current < TOUCH_GRACE_MS) return;
    onFlag(r, c);
  };

  const style = {
    '--ranah-cols': size,
    '--ranah-max': `min(92vw, ${size === 16 ? 520 : size === 12 ? 480 : 420}px)`,
    // Lebar minimum menjaga setiap petak tetap >= 24px (target sentuh WCAG 2.5.8); papan lebar digulir di dalam .ranah-scroll.
    '--ranah-min': `${size === 16 ? 480 : size === 12 ? 348 : 300}px`,
  } as CSSProperties;

  return (
    <div className="ranah-scroll">
      <div
        ref={boardRef}
        className="ranah-board"
        style={style}
        role="grid"
        aria-label={`Papan Ranah ${size} kali ${size}`}
        data-size={size}
        data-status={status}
        data-flagmode={flagMode ? 'true' : 'false'}
      >
        {grid.map((row, r) => (
          <div key={r} className="ranah-row" role="row">
            {row.map((cell, c) => {
              const shown = cellState(cell, status);
              const isCursor = cursor.r === r && cursor.c === c;
              return (
                <button
                  key={c}
                  type="button"
                  className="ranah-cell"
                  role="gridcell"
                  data-r={r}
                  data-c={c}
                  data-state={shown}
                  data-num={cell.adjacent}
                  data-cursor={isCursor ? 'true' : 'false'}
                  tabIndex={isCursor ? 0 : -1}
                  disabled={locked}
                  aria-label={cellLabel(cell, shown, r, c)}
                  onClick={onClick(r, c)}
                  onContextMenu={onContextMenu(r, c)}
                  onDoubleClick={() => onChord(r, c)}
                  onPointerDown={onPointerDown(r, c)}
                  onPointerUp={clearPress}
                  onPointerLeave={clearPress}
                  onPointerCancel={clearPress}
                >
                  {shown === 'open' && cell.adjacent > 0 ? (
                    <span className="ranah-num" aria-hidden="true">{cell.adjacent}</span>
                  ) : null}
                  {shown === 'flag' ? <Flag className="ranah-mark" size={14} aria-hidden="true" /> : null}
                  {shown === 'wrong' ? <Flag className="ranah-mark" size={14} aria-hidden="true" /> : null}
                  {shown === 'mine' || shown === 'boom' ? <Bomb className="ranah-mark" size={14} aria-hidden="true" /> : null}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
