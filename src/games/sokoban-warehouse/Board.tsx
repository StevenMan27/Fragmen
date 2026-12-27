// Papan Gudang (kisi ubin dengan ikon bentuk, bukan warna saja) dan tombol arah D-pad.
import type { PointerEvent as ReactPointerEvent } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Undo2 } from 'lucide-react';
import type { Grid } from './logic';

interface BoardProps {
  grid: Grid;
  pulse: ReadonlySet<string>;
  locked: boolean;
  solved: boolean;
  onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerUp: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerCancel: () => void;
}

function tileKind(ch: string | undefined): string {
  switch (ch) {
    case '#': return 'wall';
    case '.': return 'target';
    case '$': return 'box';
    case '*': return 'box-on';
    case '@': return 'player';
    case '+': return 'player-on';
    default: return 'floor';
  }
}

function TileIcon({ kind }: { kind: string }) {
  if (kind === 'wall') {
    return (
      <svg className="gudang-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 9h18M3 15h18M9 3v6M16 9v6M8 15v6" fill="none" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    );
  }
  if (kind === 'target') {
    return (
      <svg className="gudang-icon gudang-icon-target" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" strokeWidth="2.2" />
        <circle cx="12" cy="12" r="2" fill="currentColor" />
      </svg>
    );
  }
  if (kind === 'box' || kind === 'box-on') {
    return (
      <svg className="gudang-icon" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="5" y="5" width="14" height="14" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M5 12h14M12 5v14" fill="none" stroke="currentColor" strokeWidth="1.4" opacity="0.55" />
        {kind === 'box-on' ? (
          <path d="M8.5 12.4l2.4 2.4 4.6-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        ) : null}
      </svg>
    );
  }
  if (kind === 'player' || kind === 'player-on') {
    return (
      <svg className="gudang-icon" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="8" r="4" fill="currentColor" />
        <path d="M5 20c1.2-3.6 4-5.2 7-5.2s5.8 1.6 7 5.2" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    );
  }
  return null;
}

export function Board({ grid, pulse, locked, solved, onPointerDown, onPointerUp, onPointerCancel }: BoardProps) {
  const cols = grid[0]?.length ?? 0;
  return (
    <div
      className="gudang-board-wrap"
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      role="group"
      aria-label={`Papan gudang ${cols} kali ${grid.length}. Geser atau pakai tombol arah untuk mendorong kotak.`}
      data-solved={solved ? 'true' : 'false'}
      data-locked={locked ? 'true' : 'false'}
    >
      <div className="gudang-board" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {grid.map((row, r) =>
          row.map((ch, c) => {
            const kind = tileKind(ch);
            const key = `${r}-${c}`;
            return (
              <div key={key} className="gudang-tile" data-kind={kind} data-step={pulse.has(key) ? 'true' : 'false'}>
                <TileIcon kind={kind} />
              </div>
            );
          }),
        )}
      </div>
    </div>
  );
}

interface PadProps {
  disabled: boolean;
  onMove: (dr: number, dc: number) => void;
  onUndo: () => void;
  canUndo: boolean;
}

export function DPad({ disabled, onMove, onUndo, canUndo }: PadProps) {
  const padDisabled = disabled;
  return (
    <div className="gudang-pad" role="group" aria-label="Tombol arah">
      <button type="button" className="gudang-pad-btn gudang-pad-up" aria-label="Ke atas" disabled={padDisabled} onClick={() => onMove(-1, 0)}>
        <ArrowUp size={22} aria-hidden="true" />
      </button>
      <button type="button" className="gudang-pad-btn gudang-pad-left" aria-label="Ke kiri" disabled={padDisabled} onClick={() => onMove(0, -1)}>
        <ArrowLeft size={22} aria-hidden="true" />
      </button>
      <button type="button" className="gudang-pad-btn gudang-pad-undo" aria-label="Urungkan langkah" disabled={padDisabled || !canUndo} onClick={onUndo}>
        <Undo2 size={20} aria-hidden="true" />
      </button>
      <button type="button" className="gudang-pad-btn gudang-pad-right" aria-label="Ke kanan" disabled={padDisabled} onClick={() => onMove(0, 1)}>
        <ArrowRight size={22} aria-hidden="true" />
      </button>
      <button type="button" className="gudang-pad-btn gudang-pad-down" aria-label="Ke bawah" disabled={padDisabled} onClick={() => onMove(1, 0)}>
        <ArrowDown size={22} aria-hidden="true" />
      </button>
    </div>
  );
}
