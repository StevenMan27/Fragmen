// Ingat: ingat posisi angka di grid 4 x 4, lalu klik berurutan dari 1 sampai angka terakhir.
import { useRef } from 'react';
import { CircleQuestionMark, Eye, EyeOff, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { ConfirmBody, CoverFigure, GuideBody, ResultPanel } from './Dialogs';
import { Grid } from './Grid';
import { MAX_LEVEL, countWord } from './logic';
import type { GameState } from './logic';
import { useIngat } from './useIngat';
import './ingat.css';

const SHORTCUTS: readonly { keys: string; label: string }[] = [
  { keys: 'Panah', label: 'pindahkan kursor kotak' },
  { keys: 'Enter / Spasi', label: 'pilih kotak kursor' },
  { keys: 'Klik', label: 'pilih kotak langsung' },
  { keys: 'R', label: 'reset statistik' },
  { keys: '?', label: 'panduan' },
];

function statusFor(state: GameState, paused: boolean): string {
  const count = state.positions.length;
  if (state.phase === 'done') {
    if (state.won) return 'Semua level selesai. Tekan Main lagi untuk mengulang dari level 1.';
    if (state.record) return `Rekor baru: level ${state.best}. Tekan Main lagi untuk mencoba lagi.`;
    return 'Kalah. Tekan Main lagi untuk mulai dari level 1.';
  }
  if (paused) return 'Dijeda. Tekan tombol jeda di bilah atas untuk melanjutkan.';
  if (!state.started) {
    return state.best > 0
      ? `Tekan mulai untuk melihat angka level 1. Rekor level ${state.best}.`
      : 'Tekan mulai untuk melihat angka pertama.';
  }
  if (state.phase === 'show') return `Level ${state.level}. ${countWord(count)} angka tampil sebentar, ingat posisinya.`;
  return `Level ${state.level}. Klik angka ${state.progress + 1} dari ${count}.`;
}

export default function ChimpMemoryGrid() {
  const rootRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const game = useIngat(rootRef);
  const { state, paused } = game;
  const count = state.positions.length;
  const playing = state.started && state.phase !== 'done';
  const status = statusFor(state, paused);
  const stats: readonly { label: string; value: string }[] = [
    { label: 'Level sekarang', value: String(state.level) },
    { label: 'Rekor level', value: state.best > 0 ? String(state.best) : '-' },
    { label: 'Angka di level ini', value: String(count) },
    { label: 'Tingkat kesulitan', value: `${state.level} / ${MAX_LEVEL}` },
  ];

  return (
    <div
      ref={rootRef}
      className="ingat-root"
      data-cat="refleks"
      data-calm={game.calm ? 'true' : 'false'}
      data-paused={paused ? 'true' : 'false'}
      data-phase={state.phase}
      data-started={state.started ? 'true' : 'false'}
      role="region"
      aria-label="Ingat, ingat posisi angka"
    >
      <header className="ingat-head">
        <p className="ingat-kicker">Refleks · Memori Kerja</p>
        <h2 className="ingat-title">Ingat posisi angkanya.</h2>
        <p className="ingat-lede">
          Angka muncul di grid 4 kali 4 selama satu detik, lalu semua kotak ditutup. Klik kotak tempat angka itu tadi,
          urut dari 1 sampai angka terakhir. Satu klik meleset berarti kalah, setiap level benar menambah satu angka.
        </p>
      </header>

      <div className="ingat-layout">
        <section className="ingat-main" aria-label="Papan dan kendali">
          <div className="ingat-meta">
            <p className="ingat-status">{status}</p>
            <div className="ingat-meta-actions" role="group" aria-label="Suara dan reset statistik">
              <Button
                variant="secondary"
                className="ingat-icon-btn"
                aria-pressed={game.muted}
                aria-label={game.muted ? 'Nyalakan suara' : 'Matikan suara'}
                onClick={game.toggleMute}
              >
                {game.muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
              </Button>
              <Button variant="secondary" className="ingat-btn" aria-keyshortcuts="R" onClick={game.requestReset}>
                <RotateCcw size={16} aria-hidden="true" />
                Reset
              </Button>
            </div>
          </div>

          <div className="ingat-bar">
            <p className="ingat-pill" data-phase={state.phase}>
              {state.phase === 'show' && state.started ? (
                <EyeOff size={16} aria-hidden="true" />
              ) : (
                <Eye size={16} aria-hidden="true" />
              )}
              <span>
                {!state.started
                  ? 'Siap mulai'
                  : state.phase === 'show'
                    ? 'Hafalkan angkanya'
                    : state.phase === 'input'
                      ? `Klik angka ${state.progress + 1}`
                      : state.won
                        ? 'Tuntas'
                        : 'Selesai'}
              </span>
            </p>
            {!state.started ? (
              <Button variant="primary" className="ingat-start" onClick={game.onStart}>
                <Play size={16} aria-hidden="true" />
                Mulai mengingat
              </Button>
            ) : (
              <p className="ingat-progress num" aria-hidden="true">
                {state.phase === 'input' ? `${state.progress} / ${count}` : `${count} angka`}
              </p>
            )}
          </div>

          <Grid state={state} paused={paused} calm={game.calm} gridRef={gridRef} onTap={game.onTap} />

          {state.phase === 'done' ? (
            <ResultPanel
              won={state.won}
              level={state.level}
              best={state.best}
              newRecord={state.record}
              onRestart={game.onRestart}
            />
          ) : null}

          {paused && playing ? (
            <p className="ingat-paused" role="status">
              Dijeda. Angka dan hitungan mundur ditahan sampai permainan dilanjutkan.
            </p>
          ) : null}

          <p className="ingat-hint">
            {state.phase === 'input' && state.started
              ? 'Kotak yang sudah benar akan ditandai, tetapi angkanya tetap tertutup.'
              : 'Panah menggeser kursor kotak, Enter atau Spasi memilih kotak kursor.'}
          </p>
        </section>

        <aside className="ingat-side" aria-label="Statistik, pintasan, dan sumber gambar">
          <dl className="ingat-stats" aria-label="Statistik Ingat">
            {stats.map((item) => (
              <div key={item.label} className="ingat-stat">
                <dt className="ingat-stat-label">{item.label}</dt>
                <dd className="ingat-stat-value num">{item.value}</dd>
              </div>
            ))}
          </dl>

          <section className="ingat-keys" aria-label="Pintasan papan ketik">
            <p className="ingat-keys-title">Pintasan</p>
            <ul className="ingat-keys-list">
              {SHORTCUTS.map((item) => (
                <li key={item.keys} className="ingat-key-item">
                  <kbd className="ingat-kbd">{item.keys}</kbd>
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </section>

          <div className="ingat-figure-card">
            <CoverFigure />
            <Button variant="ghost" className="ingat-guide-open" aria-keyshortcuts="?" onClick={game.openHelp}>
              <CircleQuestionMark size={16} aria-hidden="true" />
              Panduan
            </Button>
          </div>
        </aside>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">{game.announce}</p>

      <Modal open={game.helpOpen} title="Cara bermain Ingat" onClose={game.closeHelp}>
        <GuideBody onClose={game.closeHelp} />
      </Modal>

      <Modal open={game.confirmOpen} title="Reset statistik?" onClose={game.cancelConfirm}>
        <ConfirmBody onCancel={game.cancelConfirm} onConfirm={game.resetNow} />
      </Modal>
    </div>
  );
}
