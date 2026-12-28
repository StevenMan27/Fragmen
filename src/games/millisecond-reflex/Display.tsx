// Panggung Milidetik: satu bidang besar yang berganti warna per fase (idle, merah menunggu, hijau klik, hasil, terlalu cepat).
import { formatMs } from './logic';
import type { GameState, Phase } from './logic';

interface DisplayProps {
  state: GameState;
  paused: boolean;
  calm: boolean;
  onPrimary: () => void;
}

function ariaLabelFor(state: GameState): string {
  if (state.phase === 'idle') return 'Mulai percobaan reaksi';
  if (state.phase === 'waiting') return 'Tunggu lampu hijau';
  if (state.phase === 'go') return 'Klik sekarang';
  if (state.phase === 'done') return `Waktu reaksi ${formatMs(state.result ?? 0)}`;
  return 'Terlalu cepat';
}

const TITLES: Record<Phase, string> = {
  idle: 'Klik untuk mulai',
  waiting: 'Tunggu...',
  go: 'KLIK!',
  done: 'Waktu reaksi',
  early: 'Terlalu cepat',
};

function hintFor(state: GameState): string {
  if (state.phase === 'idle') return 'Tunggu lampu hijau, lalu klik secepat mungkin.';
  if (state.phase === 'waiting') return 'Jangan klik sebelum hijau.';
  if (state.phase === 'go') return 'Sekarang!';
  if (state.phase === 'done') {
    const record = state.result !== null && state.best !== null && state.result === state.best && state.attempts > 1;
    return record ? 'Rekor baru. Klik untuk mencoba lagi.' : 'Klik untuk mencoba lagi.';
  }
  return 'Klik untuk mencoba lagi.';
}

export function Display({ state, paused, calm, onPrimary }: DisplayProps) {
  return (
    <div
      className="milidetik-stage"
      data-phase={state.phase}
      data-calm={calm ? 'true' : 'false'}
      data-paused={paused ? 'true' : 'false'}
      role="button"
      tabIndex={paused ? -1 : 0}
      aria-disabled={paused}
      aria-label={ariaLabelFor(state)}
      onClick={onPrimary}
    >
      <div className="milidetik-face">
        {state.phase === 'done' ? (
          <p className="milidetik-result">
            <span className="milidetik-result-value num">{Math.round(state.result ?? 0)}</span>
            <span className="milidetik-result-unit">ms</span>
          </p>
        ) : null}
        <p className="milidetik-face-title">{TITLES[state.phase]}</p>
        <p className="milidetik-face-hint">{hintFor(state)}</p>
      </div>
    </div>
  );
}
