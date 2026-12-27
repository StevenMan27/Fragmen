// Irama: papan 8x16 dengan fokus berpindah lewat panah dan sorotan playhead.
import { useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent } from 'react';
import { formatNumber } from '../../engine/format';
import { STEP_COUNT, TRACKS, TRACK_COUNT } from './types';
import type { Grid } from './types';

const STEPS = Array.from({ length: STEP_COUNT }, (_, index) => index);
const TRACK_ROWS = TRACKS.map((track, index) => ({ ...track, index }));

interface SequencerProps {
  grid: Grid;
  playing: boolean;
  step: number;
  levels: readonly number[];
  reducedMotion: boolean;
  onToggle: (track: number, step: number) => void;
}

interface FocusCell {
  track: number;
  step: number;
}

function describe(track: string, step: number, active: boolean): string {
  return `${track}, langkah ${formatNumber(step + 1)}: ${active ? 'aktif' : 'mati'}`;
}

export function Sequencer({ grid, playing, step, levels, reducedMotion, onToggle }: SequencerProps) {
  const [focus, setFocus] = useState<FocusCell>({ track: 0, step: 0 });
  const cellRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const moveFocus = (track: number, nextStep: number) => {
    const nextTrack = Math.min(TRACK_COUNT - 1, Math.max(0, track));
    const safeStep = (nextStep + STEP_COUNT) % STEP_COUNT;
    setFocus({ track: nextTrack, step: safeStep });
    cellRefs.current[nextTrack * STEP_COUNT + safeStep]?.focus();
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const target = event.target;
    if (!(target instanceof HTMLButtonElement)) return;
    const track = Number(target.dataset.track);
    const cellStep = Number(target.dataset.step);
    if (!Number.isInteger(track) || !Number.isInteger(cellStep)) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      moveFocus(track, cellStep + 1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      moveFocus(track, cellStep - 1);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveFocus(track + 1, cellStep);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveFocus(track - 1, cellStep);
    } else if (event.key === 'Home') {
      event.preventDefault();
      moveFocus(track, 0);
    } else if (event.key === 'End') {
      event.preventDefault();
      moveFocus(track, STEP_COUNT - 1);
    }
  };

  return (
    <div className="irama-scroller">
      <div
        className="irama-board"
        role="grid"
        aria-label="Pola delapan jalur, enam belas langkah"
        aria-rowcount={TRACK_COUNT + 1}
        aria-colcount={STEP_COUNT + 1}
        data-playing={playing ? 'true' : 'false'}
        data-step={step}
        data-calm={reducedMotion ? 'true' : 'false'}
        onKeyDown={onKeyDown}
      >
        <div className="irama-board-row irama-board-head" role="row" aria-rowindex={1}>
          <div className="irama-board-corner" role="columnheader">
            Jalur
          </div>
          {STEPS.map((index) => {
            const classes = ['irama-board-num'];
            if (index % 4 === 0) classes.push('irama-board-num-beat');
            if (playing && index === step) classes.push('irama-board-num-play');
            return (
              <div key={index} className={classes.join(' ')} role="columnheader" aria-label={`Langkah ${formatNumber(index + 1)}`}>
                {formatNumber(index + 1)}
              </div>
            );
          })}
        </div>
        {TRACK_ROWS.map((track) => {
          const row = grid[track.index] ?? [];
          const count = row.filter(Boolean).length;
          const level = Math.min(1, Math.max(0, levels[track.index] ?? 0));
          const nameStyle = { '--irama-track': track.color } as CSSProperties;
          return (
            <div
              className="irama-board-row"
              role="row"
              aria-rowindex={track.index + 2}
              key={track.id}
              style={nameStyle}
              data-hit={level >= 1 ? 'true' : 'false'}
            >
              <div className="irama-board-name" role="rowheader">
                <span className="irama-board-name-row">
                  <span className="irama-board-dot" aria-hidden="true" />
                  <span className="irama-board-name-text">{track.name}</span>
                  <span className="irama-board-count num" aria-hidden="true">
                    {count}
                  </span>
                </span>
                <span className="irama-board-vu" aria-hidden="true">
                  <span className="irama-board-vu-fill" style={{ transform: `scaleX(${level.toFixed(2)})` }} />
                </span>
              </div>
              {STEPS.map((cellStep) => {
                const active = row[cellStep] === true;
                const hit = playing && active && cellStep === step;
                const classes = ['irama-cell'];
                if (cellStep % 4 === 0) classes.push('irama-cell-beat');
                if (active) classes.push('irama-cell-on');
                if (playing && cellStep === step) classes.push('irama-cell-play');
                const selected = focus.track === track.index && focus.step === cellStep;
                return (
                  <button
                    key={cellStep}
                    ref={(element) => {
                      cellRefs.current[track.index * STEP_COUNT + cellStep] = element;
                    }}
                    type="button"
                    role="gridcell"
                    className={classes.join(' ')}
                    data-track={track.index}
                    data-step={cellStep}
                    tabIndex={selected ? 0 : -1}
                    aria-selected={active}
                    aria-label={describe(track.name, cellStep, active)}
                    onClick={() => {
                      setFocus({ track: track.index, step: cellStep });
                      onToggle(track.index, cellStep);
                    }}
                    onFocus={() => setFocus({ track: track.index, step: cellStep })}
                  >
                    <span key={hit ? `hit-${step}` : 'plain'} className={hit ? 'irama-cell-mark irama-cell-mark-hit' : 'irama-cell-mark'} aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
