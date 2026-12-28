// Bidang Pinggir: latar kertas, titik fokus di tengah, dan satu titik target di pinggir yang bisa diklik.
import { targetPoint } from './logic';
import type { GameState } from './types';

interface RadarProps {
  state: GameState;
  paused: boolean;
  calm: boolean;
  size: { w: number; h: number };
  onHit: () => void;
  onMiss: () => void;
}

export function Radar({ state, paused, calm, size, onHit, onMiss }: RadarProps) {
  const playing = state.phase === 'playing';
  const live = playing && !paused;
  const ready = size.w > 0 && size.h > 0;
  const point = ready ? targetPoint(state, size.w, size.h) : null;

  return (
    <div
      className="pinggir-field"
      data-phase={state.phase}
      data-paused={paused ? 'true' : 'false'}
      data-calm={calm ? 'true' : 'false'}
      role="group"
      aria-label="Bidang pandangan Pinggir"
      onClick={onMiss}
    >
      <span className="pinggir-focus" aria-hidden="true" />
      <span className="pinggir-ring" aria-hidden="true" />

      {!playing && state.phase === 'idle' ? (
        <p className="pinggir-field-tip" aria-hidden="true">
          Pandangan tetap di titik tengah. Titik oranye akan muncul di pinggir layar.
        </p>
      ) : null}

      {paused && playing ? (
        <p className="pinggir-field-paused" role="status">
          Dijeda. Titik ditahan sampai permainan dilanjutkan.
        </p>
      ) : null}

      {live && point ? (
        <button
          key={`${state.round}-${state.angle}-${state.radius}`}
          type="button"
          className="pinggir-target"
          style={{ left: `${point.x}px`, top: `${point.y}px` }}
          aria-label={`Titik ronde ${state.round}`}
          onClick={(event) => {
            event.stopPropagation();
            onHit();
          }}
        >
          <span className="pinggir-target-core" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
