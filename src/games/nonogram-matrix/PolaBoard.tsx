// Papan Pola: petunjuk baris di kiri, petunjuk kolom di atas, sel yang bisa diklik atau diseret.
import { useEffect, useMemo, useRef } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import { X } from 'lucide-react';
import { colClues, lineStatus, rowClues, solutionOf } from './logic';
import type { CellPos, Puzzle } from './logic';

interface PolaBoardProps {
  puzzle: Puzzle;
  cells: number[][];
  cursor: CellPos;
  solved: boolean;
  onStrokeStart: (r: number, c: number, secondary: boolean) => void;
  onStrokeMove: (r: number, c: number) => void;
  onStrokeEnd: () => void;
}

function cellWord(value: number): string {
  if (value === 1) return 'isi';
  if (value === 2) return 'tanda X';
  return 'kosong';
}

// Saat menyeret, penunjuk ditangkap papan, jadi sel di bawah jari dicari lewat posisi layar.
function cellFromPoint(event: ReactPointerEvent<HTMLDivElement>): CellPos | null {
  const under = document.elementFromPoint(event.clientX, event.clientY);
  const cell = under instanceof Element ? under.closest('.pola-cell') : null;
  if (!cell) return null;
  const r = Number(cell.getAttribute('data-r'));
  const c = Number(cell.getAttribute('data-c'));
  if (!Number.isInteger(r) || !Number.isInteger(c)) return null;
  return { r, c };
}

export function PolaBoard({ puzzle, cells, cursor, solved, onStrokeStart, onStrokeMove, onStrokeEnd }: PolaBoardProps) {
  const size = puzzle.size;
  const gridRef = useRef<HTMLDivElement>(null);
  const strokeRef = useRef(false);
  const lastCursorRef = useRef(cursor);
  const rows = useMemo(() => rowClues(solutionOf(puzzle)), [puzzle]);
  const cols = useMemo(() => colClues(solutionOf(puzzle)), [puzzle]);
  const maxRow = rows.reduce((most, clue) => Math.max(most, clue.length), 1);
  const maxCol = cols.reduce((most, clue) => Math.max(most, clue.length), 1);
  const rowStatus = rows.map((clue, r) => lineStatus(clue, cells[r] ?? []));
  const colStatus = cols.map((clue, c) => lineStatus(clue, cells.map((row) => row[c] ?? 0)));
  const indices = useMemo(() => Array.from({ length: size }, (_, i) => i), [size]);
  const style = {
    '--pola-n': size,
    '--pola-rowclue': `${maxRow * 20 + 14}px`,
    '--pola-colclue': `${maxCol * 15 + 8}px`,
  } as CSSProperties;

  // Tab indeks bergulir: hanya sel kursor yang bisa dijangkau Tab, dan fokus papan ikut pindah bersama kursor.
  useEffect(() => {
    const grid = gridRef.current;
    const moved = lastCursorRef.current.r !== cursor.r || lastCursorRef.current.c !== cursor.c;
    lastCursorRef.current = cursor;
    if (!grid || !moved || !grid.contains(document.activeElement)) return;
    grid.querySelector<HTMLButtonElement>(`[data-r="${cursor.r}"][data-c="${cursor.c}"]`)?.focus();
  }, [cursor]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0 && event.button !== 2) return;
    const pos = cellFromPoint(event);
    if (!pos) return;
    strokeRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    onStrokeStart(pos.r, pos.c, event.button === 2);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!strokeRef.current) return;
    // Papan 15 x 15 bisa lebih lebar dari layar sempit: menahan jari di tepi kiri atau kanan menggeser papan.
    const scroller = event.currentTarget.closest('.pola-board');
    if (scroller) {
      const rect = scroller.getBoundingClientRect();
      const edge = 28;
      if (event.clientX > rect.right - edge) scroller.scrollLeft += 14;
      else if (event.clientX < rect.left + edge) scroller.scrollLeft -= 14;
    }
    const pos = cellFromPoint(event);
    if (pos) onStrokeMove(pos.r, pos.c);
  };

  const endStroke = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!strokeRef.current) return;
    strokeRef.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    onStrokeEnd();
  };

  return (
    <div className="pola-board" data-size={size} data-solved={solved ? 'true' : 'false'} style={style}>
      <div className="pola-board-grid">
        <div className="pola-corner" aria-hidden="true" />
        <div className="pola-colclues">
          {cols.map((clue, c) => (
            <div
              key={c}
              className="pola-colclue"
              data-status={colStatus[c] ?? 'partial'}
              role="img"
              aria-label={`Kolom ${c + 1}: ${clue.join(', ')}`}
            >
              {clue.map((value, i) => (
                <span key={i} className="pola-clue-num num">{value}</span>
              ))}
            </div>
          ))}
        </div>
        <div className="pola-rowclues">
          {rows.map((clue, r) => (
            <div
              key={r}
              className="pola-rowclue"
              data-status={rowStatus[r] ?? 'partial'}
              role="img"
              aria-label={`Baris ${r + 1}: ${clue.join(', ')}`}
            >
              {clue.map((value, i) => (
                <span key={i} className="pola-clue-num num">{value}</span>
              ))}
            </div>
          ))}
        </div>
        <div
          ref={gridRef}
          className="pola-grid"
          role="grid"
          aria-label={`Papan ${puzzle.name}, ${size} kali ${size}`}
          aria-rowcount={size}
          aria-colcount={size}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endStroke}
          onPointerCancel={endStroke}
          onLostPointerCapture={endStroke}
          onContextMenu={(event) => event.preventDefault()}
        >
          {indices.map((r) => (
            <div key={r} className="pola-row" role="row">
              {indices.map((c) => {
                const value = cells[r]?.[c] ?? 0;
                const isCursor = cursor.r === r && cursor.c === c;
                return (
                  <button
                    key={c}
                    type="button"
                    role="gridcell"
                    className="pola-cell"
                    data-r={r}
                    data-c={c}
                    data-state={value}
                    data-cursor={isCursor ? 'true' : 'false'}
                    data-edge-r={r % 5 === 4 && r !== size - 1 ? 'true' : 'false'}
                    data-edge-c={c % 5 === 4 && c !== size - 1 ? 'true' : 'false'}
                    tabIndex={isCursor ? 0 : -1}
                    aria-label={`Baris ${r + 1}, kolom ${c + 1}, ${cellWord(value)}`}
                  >
                    {value === 1 ? <span key="tile" className="pola-tile" aria-hidden="true" /> : null}
                    {value === 2 ? <X className="pola-mark" size={14} strokeWidth={3} aria-hidden="true" /> : null}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
