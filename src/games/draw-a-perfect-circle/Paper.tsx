// Kertas gambar Lingkar: satu tarikan pointer dengan pointer capture, garis tinta di atas kertas.
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
import { CANVAS_H, CANVAS_W, P_RAISE } from './logic';
import type { GameState } from './logic';

interface PaperProps {
  state: GameState;
  paused: boolean;
  calm: boolean;
  drawing: boolean;
  svgRef: RefObject<SVGSVGElement | null>;
  onPointerDown: (event: ReactPointerEvent<SVGSVGElement>) => void;
  onPointerMove: (event: ReactPointerEvent<SVGSVGElement>) => void;
  onPointerUp: (event: ReactPointerEvent<SVGSVGElement>) => void;
  onPointerCancel: () => void;
}

const GRID: readonly number[] = [100, 200, 300, 400, 500];
const GRID_V: readonly number[] = [100, 200, 300];

export function Paper({
  state,
  paused,
  calm,
  drawing,
  svgRef,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
}: PaperProps) {
  const points = state.points;
  const first = points[0];
  const last = points[points.length - 1];
  const polyline = points.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ');
  const hasLine = points.length >= 2;
  const showStart = hasLine && !state.done && first;
  const showScore = state.done;
  const guide = state.points.length === 0 && !paused;

  return (
    <div className="lingkar-stage">
      <svg
        ref={svgRef}
        className="lingkar-paper"
        viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
        preserveAspectRatio="xMidYMid meet"
        role="application"
        aria-label="Kertas gambar lingkaran. Seret untuk menggambar, panah untuk menggambar dengan papan ketik."
        aria-roledescription="kertas gambar"
        aria-describedby="lingkar-paper-help"
        tabIndex={0}
        data-drawing={drawing ? 'true' : 'false'}
        data-done={state.done ? 'true' : 'false'}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
      >
        <rect className="lingkar-sheet" x="0" y="0" width={CANVAS_W} height={CANVAS_H} rx="16" />
        <g className="lingkar-grid" aria-hidden="true">
          {GRID.map((x) => (
            <line key={`gx-${x}`} x1={x} y1="16" x2={x} y2={CANVAS_H - 16} />
          ))}
          {GRID_V.map((y) => (
            <line key={`gy-${y}`} x1="16" y1={y} x2={CANVAS_W - 16} y2={y} />
          ))}
        </g>
        <circle className="lingkar-guide" cx={CANVAS_W / 2} cy={CANVAS_H / 2} r="110" aria-hidden="true" />
        {guide ? (
          <text className="lingkar-guide-text" x={CANVAS_W / 2} y={CANVAS_H / 2 + 6} textAnchor="middle" aria-hidden="true">
            Seret satu putaran
          </text>
        ) : null}
        {hasLine ? (
          <polyline
            className="lingkar-line"
            points={polyline}
            fill="none"
            data-calm={calm ? 'true' : 'false'}
            data-done={state.done ? 'true' : 'false'}
            data-good={state.done && state.score >= P_RAISE ? 'true' : 'false'}
          />
        ) : null}
        {showStart && first ? (
          <circle className="lingkar-start" cx={first.x} cy={first.y} r="4" aria-hidden="true" />
        ) : null}
        {showStart && last ? (
          <circle className="lingkar-tip" cx={last.x} cy={last.y} r="3" aria-hidden="true" />
        ) : null}
        {showScore ? (
          <g className="lingkar-stamp" data-record={state.record ? 'true' : 'false'} aria-hidden="true">
            <rect x={CANVAS_W / 2 - 74} y={CANVAS_H / 2 - 40} width="148" height="80" rx="16" />
            <text className="lingkar-stamp-num" x={CANVAS_W / 2} y={CANVAS_H / 2 + 8} textAnchor="middle">
              {state.score}
            </text>
          </g>
        ) : null}
      </svg>
      <p id="lingkar-paper-help" className="lingkar-stage-note">
        {paused
          ? 'Dijeda. Kertas menunggu sampai permainan dilanjutkan.'
          : state.done
            ? 'Tarikan dinilai. Seret lagi atau tekan Coba lagi untuk membersihkan kertas.'
            : state.points.length > 0
              ? `${state.points.length} titik tercatat. Lepas jari atau Enter untuk menilai.`
              : 'Tekan, tahan, lalu tarik satu putaran penuh sampai bertemu titik awal.'}
      </p>
    </div>
  );
}
