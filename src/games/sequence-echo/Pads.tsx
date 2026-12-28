// Papan Gema: empat tombol warna 2 x 2. Saat fase show satu tombol menyala berurutan, saat input pemain mengulanginya.
import { PAD_COUNT } from './logic';
import type { GameState } from './logic';

const PADS: readonly number[] = Array.from({ length: PAD_COUNT }, (_, index) => index);
const PAD_NAMES: readonly string[] = ['Merah', 'Biru', 'Hijau', 'Kuning'];

interface PadsProps {
  state: GameState;
  paused: boolean;
  activePad: number | null;
  hitPad: number | null;
  onPad: (pad: number) => void;
}

export function Pads({ state, paused, activePad, hitPad, onPad }: PadsProps) {
  const showing = state.phase === 'show' && state.started;
  const locked = paused || !state.started || state.phase !== 'input';
  const total = state.sequence.length;
  const count =
    state.phase === 'input' ? `${state.input.length} / ${total}` : state.started ? `${total} langkah` : '4 tombol';

  return (
    <div
      className="gema-board"
      data-phase={state.phase}
      data-started={state.started ? 'true' : 'false'}
      data-paused={paused ? 'true' : 'false'}
    >
      <div className="gema-board-head">
        <p className="gema-board-label">
          {!state.started ? 'Papan siap' : showing ? 'Perhatikan pola' : state.phase === 'input' ? 'Giliranmu' : 'Selesai'}
        </p>
        <p className="gema-board-count num" aria-hidden="true">{count}</p>
      </div>
      <div className="gema-pads" role="group" aria-label="Empat tombol warna">
        {PADS.map((pad) => {
          const active = state.started && state.phase === 'show' && activePad === pad;
          const hit = state.started && state.phase === 'input' && hitPad === pad;
          const wrong = state.phase === 'done' && state.wrongPad === pad;
          return (
            <button
              key={pad}
              type="button"
              className="gema-pad"
              data-pad={pad}
              data-active={active ? 'true' : 'false'}
              data-hit={hit ? 'true' : 'false'}
              data-wrong={wrong ? 'true' : 'false'}
              disabled={locked}
              aria-label={`Tombol ${pad + 1}`}
              onClick={() => onPad(pad)}
            >
              <span className="gema-pad-num num" aria-hidden="true">{pad + 1}</span>
              <span className="gema-pad-name" aria-hidden="true">{PAD_NAMES[pad] ?? ''}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
