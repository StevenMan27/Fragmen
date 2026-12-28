// Papan Wilayah: 49 heksagon runcing di atas bidang 7 x 7, posisi dihitung dari aturan odd-r dan dibaca pembaca layar.
import type { CSSProperties } from 'react';
import { CELL_COUNT, SIZE, colOf, rowOf } from './logic';

interface BoardProps {
  board: readonly number[];
  cursor: number;
  winSet: ReadonlySet<number>;
  lastIndex: number;
  locked: boolean;
  onCellClick: (index: number) => void;
  onCursor: (index: number) => void;
}

const ROW_SPAN = 1 + 0.75 * (SIZE - 1);
const COL_SPAN = SIZE + 0.5;
const ASPECT = COL_SPAN / ((2 / Math.sqrt(3)) * ROW_SPAN);
const CELL_W = 100 / COL_SPAN;
const CELL_H = 100 / ROW_SPAN;

function ownerLabel(owner: number): string {
  if (owner === 1) return 'batu kamu';
  if (owner === 2) return 'batu komputer';
  return 'kosong';
}

export function Board({ board, cursor, winSet, lastIndex, locked, onCellClick, onCursor }: BoardProps) {
  const boardStyle = {
    aspectRatio: String(ASPECT),
    '--hex-w': `${CELL_W}%`,
    '--hex-h': `${CELL_H}%`,
  } as CSSProperties;

  return (
    <div
      className="wilayah-board"
      style={boardStyle}
      role="group"
      aria-label={`Papan heksagon ${SIZE} kali ${SIZE}, ${CELL_COUNT} sel`}
    >
      {Array.from({ length: CELL_COUNT }, (_, index) => {
        const row = rowOf(index);
        const col = colOf(index);
        const owner = board[index] ?? 0;
        const isCursor = index === cursor;
        const winning = winSet.has(index);
        const last = index === lastIndex;
        const style = {
          '--hex-x': `${((col + (row % 2) * 0.5) / COL_SPAN) * 100}%`,
          '--hex-y': `${((row * 0.75) / ROW_SPAN) * 100}%`,
        } as CSSProperties;
        const label = `Baris ${row + 1}, kolom ${col + 1}, ${ownerLabel(owner)}${winning ? ', bagian rantai menang' : ''}`;
        return (
          <button
            key={index}
            type="button"
            className="wilayah-cell"
            style={style}
            tabIndex={isCursor ? 0 : -1}
            disabled={locked || owner !== 0}
            aria-label={label}
            aria-pressed={owner === 1}
            data-index={index}
            data-row={row}
            data-col={col}
            data-owner={owner}
            data-cursor={isCursor ? 'true' : 'false'}
            data-win={winning ? 'true' : 'false'}
            data-last={last ? 'true' : 'false'}
            onClick={() => onCellClick(index)}
            onFocus={() => onCursor(index)}
          >
            <span className="wilayah-cell-face" aria-hidden="true">
              {owner === 0 ? null : <span className="wilayah-stone" data-owner={owner} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}
