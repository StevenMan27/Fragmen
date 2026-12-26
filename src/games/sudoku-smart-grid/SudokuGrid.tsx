// Papan 9x9 Sembilan: sorotan baris, kolom, kotak, dan angka sama; angka salah ditandai ikon silang.
import { memo } from 'react';
import type { CSSProperties } from 'react';
import { X } from 'lucide-react';
import { SIZE } from './generator';
import type { Cell, ConfettiPiece, Flags, Grid, Notes, Status } from './generator';

interface CellProps {
  r: number;
  c: number;
  value: number;
  given: boolean;
  wrong: boolean;
  notes: readonly number[];
  selected: boolean;
  peer: boolean;
  same: boolean;
  shown: boolean;
  shake: boolean;
  shakeKey: number;
  onSelect: (r: number, c: number) => void;
}

const ROWS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

function describe(r: number, c: number, value: number, given: boolean, wrong: boolean, notes: readonly number[]): string {
  const where = `Baris ${r + 1} kolom ${c + 1}`;
  if (value !== 0) {
    if (wrong) return `${where}: ${value}, salah`;
    return `${where}: ${value}${given ? ', angka awal' : ''}`;
  }
  if (notes.length > 0) return `${where}: kosong, catatan ${notes.join(' ')}`;
  return `${where}: kosong`;
}

function CellView({ r, c, value, given, wrong, notes, selected, peer, same, shown, shake, shakeKey, onSelect }: CellProps) {
  const classes = ['sg-cell'];
  if (given) classes.push('is-given');
  if (selected) classes.push('is-selected');
  else if (peer) classes.push('is-peer');
  if (same && !selected) classes.push('is-same');
  if (wrong) classes.push('is-wrong');
  if (shown) classes.push('is-revealed');
  if (c === 2 || c === 5) classes.push('sg-cell-edge-right');
  if (r === 2 || r === 5) classes.push('sg-cell-edge-bottom');
  return (
    <button
      type="button"
      role="gridcell"
      data-cell={`${r}-${c}`}
      className={classes.join(' ')}
      tabIndex={selected ? 0 : -1}
      aria-selected={selected}
      aria-label={describe(r, c, value, given, wrong, notes)}
      onClick={() => onSelect(r, c)}
    >
      {value !== 0 ? (
        <span key={`${value}-${shakeKey}`} className={shake ? 'sg-cell-value is-shake' : 'sg-cell-value'} aria-hidden="true">
          {value}
        </span>
      ) : notes.length > 0 ? (
        <span className="sg-cell-notes" aria-hidden="true">
          {ROWS.map((digit) => (
            <span key={digit} className="sg-cell-note">{notes.includes(digit) ? digit : ''}</span>
          ))}
        </span>
      ) : null}
      {wrong ? (
        <span className="sg-cell-mark" aria-hidden="true">
          <X size={12} strokeWidth={3.5} />
        </span>
      ) : null}
    </button>
  );
}

// Memo agar satu isian hanya menggambar ulang sel yang berubah sorotannya.
const Cell = memo(CellView);

interface SudokuGridProps {
  values: Grid;
  given: Flags;
  notes: Notes;
  wrong: Flags;
  revealed: Flags;
  selected: Cell;
  lastMove: Cell | null;
  shakeKey: number;
  status: Status;
  onSelect: (r: number, c: number) => void;
}

export function SudokuGrid({ values, given, notes, wrong, revealed, selected, lastMove, shakeKey, status, onSelect }: SudokuGridProps) {
  const [sr, sc] = selected;
  const active = values[sr]?.[sc] ?? 0;
  const boxR = sr - (sr % 3);
  const boxC = sc - (sc % 3);
  const boardClass = status === 'won' ? 'sg-board is-won' : status === 'lost' ? 'sg-board is-revealed' : 'sg-board';
  return (
    <div
      className={boardClass}
      role="grid"
      aria-label="Papan sudoku sembilan kali sembilan"
      aria-readonly={status !== 'playing'}
      aria-rowcount={SIZE}
      aria-colcount={SIZE}
      data-status={status}
    >
      {values.map((line, r) => (
        <div key={r} className="sg-row" role="row" aria-rowindex={r + 1}>
          {line.map((value, c) => {
            const peer = r === sr || c === sc || (r >= boxR && r < boxR + 3 && c >= boxC && c < boxC + 3);
            const shaking = shakeKey > 0 && lastMove !== null && lastMove[0] === r && lastMove[1] === c;
            return (
              <Cell
                key={c}
                r={r}
                c={c}
                value={value}
                given={given[r]?.[c] === true}
                wrong={wrong[r]?.[c] === true}
                notes={notes[r]?.[c] ?? []}
                selected={r === sr && c === sc}
                peer={peer}
                same={active !== 0 && value === active}
                shown={revealed[r]?.[c] === true}
                shake={shaking}
                shakeKey={shakeKey}
                onSelect={onSelect}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}

export function Confetti({ pieces }: { pieces: readonly ConfettiPiece[] }) {
  return (
    <div className="sg-confetti" aria-hidden="true">
      {pieces.map((piece) => {
        const style = {
          left: `${piece.left}%`,
          width: `${piece.size}px`,
          height: `${piece.size * 1.6}px`,
          background: piece.color,
          animationDelay: `${piece.delay}ms`,
          animationDuration: `${piece.duration}ms`,
          '--sg-drift': `${piece.drift}px`,
          '--sg-spin': `${piece.spin}deg`,
        } as CSSProperties;
        return <span key={piece.id} className="sg-confetti-piece" style={style} />;
      })}
    </div>
  );
}
