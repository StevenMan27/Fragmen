// Gema: ulangi pola cahaya empat tombol warna yang makin panjang, satu salah berarti kalah.
import { useRef } from 'react';
import { CircleQuestionMark, Ear, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { ConfirmBody, CoverFigure, GuideBody, ResultPanel } from './Dialogs';
import { Pads } from './Pads';
import type { GameState } from './logic';
import { useGema } from './useGema';
import './gema.css';

const SHORTCUTS: readonly { keys: string; label: string }[] = [
  { keys: '1-4', label: 'tekan tombol warna' },
  { keys: 'Klik', label: 'tekan tombol langsung' },
  { keys: 'Enter / Spasi', label: 'tekan tombol yang fokus' },
  { keys: 'R', label: 'reset statistik' },
  { keys: '?', label: 'panduan' },
];

function statusFor(state: GameState, paused: boolean): string {
  if (paused) return 'Dijeda. Tekan tombol jeda di bilah atas untuk melanjutkan.';
  if (state.phase === 'done' && state.started) {
    if (state.record) return `Rekor baru: ronde ${state.best}. Tekan Main lagi untuk mencoba lagi.`;
    return `Kalah di ronde ${state.round}. Tekan Main lagi untuk mulai dari ronde 1.`;
  }
  if (!state.started) {
    return state.best > 0
      ? `Tekan mulai untuk melihat pola ronde 1. Rekor ronde ${state.best}.`
      : 'Tekan mulai untuk melihat pola pertama.';
  }
  if (state.phase === 'show') {
    return `Ronde ${state.round}. Perhatikan pola ${state.sequence.length} langkah, jangan menekan dulu.`;
  }
  return `Ronde ${state.round}. Ulangi ${state.sequence.length} langkah dari awal.`;
}

export default function SequenceEcho() {
  const rootRef = useRef<HTMLDivElement>(null);
  const game = useGema(rootRef);
  const { state, paused } = game;
  const playing = state.started && state.phase !== 'done';
  const status = statusFor(state, paused);
  const stage = !state.started
    ? 'Siap'
    : state.phase === 'show'
      ? 'Dengarkan'
      : state.phase === 'input'
        ? 'Ulangi'
        : 'Selesai';
  const stats: readonly { label: string; value: string }[] = [
    { label: 'Ronde', value: state.started ? String(state.round) : '-' },
    { label: 'Langkah', value: state.started ? String(state.sequence.length) : '-' },
    { label: 'Rekor ronde', value: state.best > 0 ? String(state.best) : '-' },
    { label: 'Tahap', value: stage },
  ];

  return (
    <div
      ref={rootRef}
      className="gema-root"
      data-cat="refleks"
      data-calm={game.calm ? 'true' : 'false'}
      data-paused={paused ? 'true' : 'false'}
      data-phase={state.phase}
      data-started={state.started ? 'true' : 'false'}
      role="region"
      aria-label="Gema, ulangi pola cahaya"
    >
      <header className="gema-head">
        <p className="gema-kicker">Refleks · Memori Pola</p>
        <h2 className="gema-title">Ulangi pola cahaya, jangan salah.</h2>
        <p className="gema-lede">
          Empat tombol warna menyala berurutan. Perhatikan, lalu ulangi dengan urutan yang sama lewat klik atau tombol
          angka 1 sampai 4. Setiap ronde menambah satu langkah, dan satu salah berarti kalah.
        </p>
      </header>

      <div className="gema-layout">
        <section className="gema-main" aria-label="Papan dan kendali">
          <div className="gema-meta">
            <p className="gema-status">{status}</p>
            <div className="gema-meta-actions" role="group" aria-label="Suara dan reset statistik">
              <Button
                variant="secondary"
                className="gema-icon-btn"
                aria-pressed={game.muted}
                aria-label={game.muted ? 'Nyalakan suara' : 'Matikan suara'}
                onClick={game.toggleMute}
              >
                {game.muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
              </Button>
              <Button variant="secondary" className="gema-btn" aria-keyshortcuts="R" onClick={game.requestReset}>
                <RotateCcw size={16} aria-hidden="true" />
                Reset
              </Button>
            </div>
          </div>

          <div className="gema-bar">
            <p className="gema-pill" data-phase={state.phase} data-started={state.started ? 'true' : 'false'}>
              <Ear size={16} aria-hidden="true" />
              <span>
                {!state.started
                  ? 'Siap mendengar'
                  : state.phase === 'show'
                    ? 'Dengarkan polanya'
                    : state.phase === 'input'
                      ? `Giliranmu, langkah ${state.input.length + 1}`
                      : 'Ronde selesai'}
              </span>
            </p>
            {!state.started ? (
              <Button variant="primary" className="gema-start" onClick={game.onStart}>
                <Play size={16} aria-hidden="true" />
                Mulai mendengar
              </Button>
            ) : null}
          </div>

          <Pads
            state={state}
            paused={paused}
            activePad={game.litPad}
            hitPad={game.hitPad}
            onPad={game.onPad}
          />

          {state.phase === 'done' && state.started ? (
            <ResultPanel
              round={state.round}
              best={state.best}
              newRecord={state.record}
              wrongPad={state.wrongPad}
              onRestart={game.onRestart}
            />
          ) : null}

          {paused && playing ? (
            <p className="gema-paused" role="status">
              Dijeda. Pola ditunda dan diulang dari langkah pertama saat permainan dilanjutkan.
            </p>
          ) : null}

          <p className="gema-hint">
            {state.phase === 'input' && state.started
              ? 'Tekan tombol dengan urutan yang sama seperti pola tadi.'
              : 'Tombol angka 1 sampai 4 di papan ketik menekan tombol warna saat giliranmu.'}
          </p>
        </section>

        <aside className="gema-side" aria-label="Statistik, pintasan, dan sumber gambar">
          <dl className="gema-stats" aria-label="Statistik Gema">
            {stats.map((item) => (
              <div key={item.label} className="gema-stat">
                <dt className="gema-stat-label">{item.label}</dt>
                <dd className="gema-stat-value num">{item.value}</dd>
              </div>
            ))}
          </dl>

          <section className="gema-keys" aria-label="Pintasan papan ketik">
            <p className="gema-keys-title">Pintasan</p>
            <ul className="gema-keys-list">
              {SHORTCUTS.map((item) => (
                <li key={item.keys} className="gema-key-item">
                  <kbd className="gema-kbd">{item.keys}</kbd>
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </section>

          <div className="gema-figure-card">
            <CoverFigure />
            <Button variant="ghost" className="gema-guide-open" aria-keyshortcuts="?" onClick={game.openHelp}>
              <CircleQuestionMark size={16} aria-hidden="true" />
              Panduan
            </Button>
          </div>
        </aside>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">{game.announce}</p>

      <Modal open={game.helpOpen} title="Cara bermain Gema" onClose={game.closeHelp}>
        <GuideBody onClose={game.closeHelp} />
      </Modal>

      <Modal open={game.confirmOpen} title="Reset statistik?" onClose={game.cancelConfirm}>
        <ConfirmBody onCancel={game.cancelConfirm} onConfirm={game.resetNow} />
      </Modal>
    </div>
  );
}
