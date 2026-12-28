// Ranah: sapu ranjau taktis dengan klik pertama aman, area tiga kali tiga kosong, bendera, dan rantai angka.
import { useRef } from 'react';
import { CircleQuestionMark, Flag, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { formatNumber } from '../../engine/format';
import { ConfirmBody, CoverFigure, GuideBody, LostPanel, WonPanel } from './Dialogs';
import { Grid } from './Grid';
import { DIFFICULTIES, formatTime, specOf } from './logic';
import type { GameState } from './logic';
import { useRanah } from './useRanah';
import './ranah.css';

const SHORTCUTS: readonly { keys: string; label: string }[] = [
  { keys: 'Panah', label: 'pindah' },
  { keys: 'Enter', label: 'buka' },
  { keys: 'F', label: 'bendera' },
  { keys: 'C', label: 'rantai' },
  { keys: 'R', label: 'ulangi' },
  { keys: '?', label: 'panduan' },
];

const STATUS_TEXT: Record<GameState['status'], string> = {
  ready: 'Buka satu petak untuk mulai.',
  playing: 'Waktu berjalan. Tandai ranjau dan buka petak aman.',
  won: 'Ladang bersih. Tekan Main lagi untuk main lagi.',
  lost: 'Ranjau meledak. Tekan Main lagi untuk mencoba lagi.',
};

export default function MinesweeperTactical() {
  const rootRef = useRef<HTMLDivElement>(null);
  const game = useRanah(rootRef);
  const { state, paused } = game;
  const spec = specOf(state.difficulty);
  const over = state.status === 'won' || state.status === 'lost';
  const stats: readonly { label: string; value: string }[] = [
    { label: 'Tingkat', value: spec.label },
    { label: 'Petak terbuka', value: `${formatNumber(state.opened)} / ${formatNumber(state.size * state.size - state.mines)}` },
    { label: 'Rekor Pemula', value: state.best.pemula === null ? '-' : formatTime(state.best.pemula) },
    { label: 'Rekor Tangguh', value: state.best.tangguh === null ? '-' : formatTime(state.best.tangguh) },
    { label: 'Rekor Ahli', value: state.best.ahli === null ? '-' : formatTime(state.best.ahli) },
  ];

  return (
    <div
      ref={rootRef}
      className="ranah-root"
      data-cat="pikiran"
      data-calm={game.calm ? 'true' : 'false'}
      data-paused={paused ? 'true' : 'false'}
      data-status={state.status}
      role="region"
      aria-label="Ranah, sapu ranjau"
    >
      <header className="ranah-head">
        <p className="ranah-kicker">Pikiran · Ladang Ranjau</p>
        <h2 className="ranah-title">Bersihkan ladang ranjau tanpa meledak.</h2>
        <p className="ranah-lede">
          Klik pertama selalu aman dan membuka petak kosong pertama. Baca angka di sekitar petak terbuka, tandai ranjau
          dengan bendera, lalu buka semua petak aman sebelum waktu dan logikamu habis.
        </p>
      </header>

      <div className="ranah-layout">
        <section className="ranah-main" aria-label="Papan dan kendali">
          <div className="ranah-levels" role="group" aria-label="Tingkat kesulitan">
            {DIFFICULTIES.map((item) => (
              <button
                key={item.id}
                type="button"
                className="ranah-level"
                data-active={state.difficulty === item.id ? 'true' : 'false'}
                aria-pressed={state.difficulty === item.id}
                onClick={() => game.changeDifficulty(item.id)}
              >
                <span className="ranah-level-name">{item.label}</span>
                <span className="ranah-level-spec num">{`${item.size} x ${item.size} · ${item.mines} ranjau`}</span>
              </button>
            ))}
          </div>

          <div className="ranah-meta">
            <p className="ranah-status">{STATUS_TEXT[state.status]}</p>
            <div className="ranah-meta-actions" role="group" aria-label="Suara, mode bendera, dan mulai ulang">
              <Button
                variant="secondary"
                className="ranah-icon-btn"
                aria-pressed={game.muted}
                aria-label={game.muted ? 'Nyalakan suara' : 'Matikan suara'}
                onClick={game.toggleMute}
              >
                {game.muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
              </Button>
              <Button
                variant="secondary"
                className="ranah-btn"
                aria-pressed={game.flagMode}
                onClick={game.toggleFlagMode}
              >
                <Flag size={16} aria-hidden="true" />
                Mode bendera
              </Button>
              <Button variant="secondary" className="ranah-btn" aria-keyshortcuts="R" onClick={game.requestReset}>
                <RotateCcw size={16} aria-hidden="true" />
                Mulai ulang
              </Button>
            </div>
          </div>

          <div className="ranah-counters" aria-label="Penghitung ladang">
            <div className="ranah-counter">
              <span className="ranah-counter-label">Ranjau</span>
              <span className="ranah-counter-value num">{formatNumber(state.mines - state.flags)}</span>
            </div>
            <div className="ranah-counter">
              <span className="ranah-counter-label">Bendera</span>
              <span className="ranah-counter-value num">{formatNumber(state.flags)}</span>
            </div>
            <div className="ranah-counter">
              <span className="ranah-counter-label">Waktu</span>
              <span className="ranah-counter-value num">{formatTime(state.seconds)}</span>
            </div>
          </div>

          <Grid
            state={state}
            paused={paused}
            cursor={game.cursor}
            flagMode={game.flagMode}
            onOpen={game.openCell}
            onFlag={game.flagCell}
            onChord={game.chordCell}
          />

          {paused && !over ? (
            <p className="ranah-paused" role="status">
              Dijeda. Tekan tombol jeda di bilah atas untuk melanjutkan permainan.
            </p>
          ) : null}

          {state.status === 'won' ? (
            <WonPanel seconds={state.seconds} opened={state.opened} onRestart={game.resetNow} />
          ) : null}

          {state.status === 'lost' ? (
            <LostPanel seconds={state.seconds} opened={state.opened} onRestart={game.resetNow} />
          ) : null}
        </section>

        <aside className="ranah-side" aria-label="Statistik, pintasan, dan sumber gambar">
          <dl className="ranah-stats" aria-label="Statistik Ranah">
            {stats.map((item) => (
              <div key={item.label} className={item.label === 'Tingkat' ? 'ranah-stat ranah-stat-lead' : 'ranah-stat'}>
                <dt className="ranah-stat-label">{item.label}</dt>
                <dd className="ranah-stat-value num">{item.value}</dd>
              </div>
            ))}
          </dl>

          <section className="ranah-keys" aria-label="Pintasan papan ketik">
            <p className="ranah-keys-title">Pintasan</p>
            <ul className="ranah-keys-list">
              {SHORTCUTS.map((item) => (
                <li key={item.keys} className="ranah-key-item">
                  <kbd className="ranah-kbd">{item.keys}</kbd>
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </section>

          <div className="ranah-figure-card">
            <CoverFigure />
            <Button variant="ghost" className="ranah-guide-open" aria-keyshortcuts="?" onClick={game.openHelp}>
              <CircleQuestionMark size={16} aria-hidden="true" />
              Panduan
            </Button>
          </div>
        </aside>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">{game.announce}</p>

      <Modal open={game.helpOpen} title="Cara bermain Ranah" onClose={game.closeHelp}>
        <GuideBody onClose={game.closeHelp} />
      </Modal>

      <Modal open={game.confirmOpen} title="Mulai ulang permainan?" onClose={game.cancelConfirm}>
        <ConfirmBody onCancel={game.cancelConfirm} onConfirm={game.resetNow} />
      </Modal>
    </div>
  );
}
