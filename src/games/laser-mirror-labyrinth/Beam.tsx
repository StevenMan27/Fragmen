// Papan Pantul: kisi petak dengan lintasan laser SVG di atasnya. Cermin bisa diputar, dinding dan target tetap.
import { useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import { applyOrientations, emitterOf, mirrorsOf, traceBeam } from './logic';
import type { Cell, Dir, Level, Orientation } from './logic';

interface BeamProps {
  level: Level;
  orientations: readonly Orientation[];
  cursor: number;
  shake: { mirror: number; nonce: number } | null;
  disabled: boolean;
  solved: boolean;
  calm: boolean;
  onMirrorClick: (index: number) => void;
}

const ARROW: Record<Dir, string> = { E: 'kanan', S: 'bawah', W: 'kiri', N: 'atas' };

function kindOf(ch: Cell): string {
  if (ch === '#') return 'wall';
  if (ch === 'L') return 'emitter';
  if (ch === 'T') return 'target';
  if (ch === '*') return 'fixed';
  if (ch === '\\' || ch === '/') return 'mirror';
  return 'empty';
}

function cellLabel(ch: Cell, mirrorIndex: number, orientation: Orientation): string {
  if (ch === 'L') return 'Pemancar laser';
  if (ch === 'T') return 'Target';
  if (ch === '*') return 'Cermin tetap';
  if (ch === '\\' || ch === '/') return `Cermin ${mirrorIndex + 1}, ${orientation === '/' ? 135 : 45} derajat`;
  return 'Dinding';
}

export function Beam({ level, orientations, cursor, shake, disabled, solved, calm, onMirrorClick }: BeamProps) {
  const boardRef = useRef<HTMLDivElement>(null);
  const grid = applyOrientations(level, orientations);
  const cols = grid[0]?.length ?? 1;
  const rows = grid.length;
  const emitter = emitterOf(grid, level.dir);
  const trace = emitter ? traceBeam(grid, emitter) : { points: [], hitTarget: false, hitMirror: null };
  const mirrorCells = mirrorsOf(level.rows);
  const points = trace.points.map((p) => `${p.c + 0.5},${p.r + 0.5}`).join(' ');
  const boardStyle = { '--pantul-cols': cols, '--pantul-rows': rows, aspectRatio: `${cols} / ${rows}` } as CSSProperties;

  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const active = board.querySelector<HTMLElement>('[data-cursor="true"]');
    if (active && document.activeElement && board.contains(document.activeElement)) active.focus({ preventScroll: true });
  }, [cursor]);

  let mirrorIndex = 0;
  return (
    <div
      ref={boardRef}
      className="pantul-board"
      data-solved={solved ? 'true' : 'false'}
      data-hit={trace.hitTarget ? 'true' : 'false'}
      data-calm={calm ? 'true' : 'false'}
      style={boardStyle}
      role="group"
      aria-label={`Papan Pantul, ${rows} baris ${cols} kolom`}
    >
      <svg
        className="pantul-beam"
        viewBox={`0 0 ${cols} ${rows}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        {points ? <polyline className="pantul-beam-line" points={points} /> : null}
      </svg>
      {grid.map((row, r) =>
        row.map((ch, c) => {
          const kind = kindOf(ch);
          const isMirror = ch === '\\' || ch === '/';
          const index = isMirror ? mirrorIndex : -1;
          if (isMirror) mirrorIndex += 1;
          const orientation: Orientation = ch === '/' ? '/' : '\\';
          const label = cellLabel(ch, index, orientation);
          const shakeOn = shake !== null && shake.mirror === index;
          const pos = mirrorCells[index];
          if (isMirror && pos) {
            return (
              <button
                key={`${r}-${c}`}
                type="button"
                className="pantul-cell"
                data-kind={kind}
                data-orient={orientation === '/' ? 'slash' : 'back'}
                data-cursor={cursor === index ? 'true' : 'false'}
                data-shake={shakeOn ? 'true' : 'false'}
                data-shake-nonce={shakeOn && shake ? shake.nonce : undefined}
                disabled={disabled}
                aria-label={label}
                aria-pressed={orientation === '/'}
                onClick={() => onMirrorClick(index)}
              >
                <span className="pantul-mirror" aria-hidden="true" />
              </button>
            );
          }
          return (
            <div key={`${r}-${c}`} className="pantul-cell" data-kind={kind} aria-hidden="true">
              {kind === 'target' ? <span className="pantul-target" /> : null}
              {kind === 'emitter' ? <span className="pantul-emitter" data-dir={level.dir} /> : null}
            </div>
          );
        }),
      )}
      <span className="sr-only">{`Sinar keluar dari pemancar ke arah ${ARROW[level.dir]}.`}</span>
    </div>
  );
}
