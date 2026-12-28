// Geser: 2048 di papan 4 kali 4, gabungkan ubin angka yang sama sampai 2048 sebelum papan penuh.
import { useRef } from 'react';
import { CircleQuestionMark, RotateCcw, Undo2, Volume2, VolumeX } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { formatNumber } from '../../engine/format';
import { ConfirmBody, CoverFigure, GuideBody, OverPanel, WonPanel } from './Dialogs';
import { Grid } from './Grid';
import { TARGET, countEmpty, maxTile } from './logic';
import { useGeser } from './useGeser';
import './geser.css';

const SHORTCUTS: readonly { keys: string; label: string }[] = [
  { keys: 'Panah', label: 'geser ubin' },
  { keys: 'Z', label: 'batalkan' },
  { keys: 'R', label: 'ulangi' },
  { keys: '?', label: 'panduan' },
];

export default function Sliding2048Plus() {
  const rootRef = useRef<HTMLDivElement>(null);
  const game = useGeser(rootRef);
  const { state, paused } = game;
  const wonPanel = state.won && !state.keepPlaying && !state.over;
  const largest = maxTile(state.grid);
  const empty = countEmpty(state.grid);
  const status = state.over
    ? 'Papan penuh. Tekan Main lagi untuk mencoba lagi.'
    : state.won && !state.keepPlaying
      ? `${TARGET} tercapai. Lanjut bermain atau mulai lagi.`
      : 'Geser ubin sampai ada yang bergabung.';
  const stats: readonly { label: string; value: string }[] = [
    { label: 'Langkah', value: formatNumber(state.moves) },
    { label: 'Ubin terbesar', value: formatNumber(largest) },
    { label: 'Petak kosong', value: formatNumber(empty) },
    { label: 'Terbaik', value: formatNumber(state.best) },
  ];

  return (
    <div
      ref={rootRef}
      className="geser-root"
      data-cat="pikiran"
      data-calm={game.calm ? 'true' : 'false'}
      data-paused={paused ? 'true' : 'false'}
      data-over={state.over ? 'true' : 'false'}
      data-won={wonPanel ? 'true' : 'false'}
      role="region"
      aria-label="Geser, 2048"
    >
      <header className="geser-head">
        <p className="geser-kicker">Pikiran · Gabung Angka</p>
        <h2 className="geser-title">Geser angka, gabungkan yang sama, capai 2048.</h2>
        <p className="geser-lede">
          Setiap geseran menggerakkan semua ubin ke satu arah. Dua ubin yang sama akan bergabung menjadi dua kali
          lipat, lalu satu ubin baru muncul di petak kosong. Susun papan sampai 2048 terbentuk sebelum tidak ada
          langkah tersisa.
        </p>
      </header>

      <div className="geser-layout">
        <section className="geser-main" aria-label="Papan dan kendali">
          <div className="geser-meta">
            <p className="geser-status">{status}</p>
            <div className="geser-meta-actions" role="group" aria-label="Suara, batalkan, dan mulai ulang">
              <Button
                variant="secondary"
                className="geser-icon-btn"
                aria-pressed={game.muted}
                aria-label={game.muted ? 'Nyalakan suara' : 'Matikan suara'}
                onClick={game.toggleMute}
              >
                {game.muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
              </Button>
              <Button
                variant="secondary"
                className="geser-btn"
                aria-keyshortcuts="Z"
                disabled={!game.canUndo}
                onClick={game.onUndo}
              >
                <Undo2 size={16} aria-hidden="true" />
                Batalkan
              </Button>
              <Button variant="secondary" className="geser-btn" aria-keyshortcuts="R" onClick={game.requestReset}>
                <RotateCcw size={16} aria-hidden="true" />
                Mulai ulang
              </Button>
            </div>
          </div>

          <div className="geser-scores" aria-label="Skor permainan">
            <div className="geser-score">
              <span className="geser-score-label">Skor</span>
              <span className="geser-score-value num">{formatNumber(state.score)}</span>
            </div>
            <div className="geser-score">
              <span className="geser-score-label">Terbaik</span>
              <span className="geser-score-value num">{formatNumber(state.best)}</span>
            </div>
          </div>

          <Grid state={state} paused={paused} onSwipe={game.onSwipe} />

          {paused ? (
            <p className="geser-paused" role="status">
              Dijeda. Tekan tombol jeda di bilah atas untuk melanjutkan permainan.
            </p>
          ) : null}

          {wonPanel ? (
            <WonPanel
              score={state.score}
              moves={state.moves}
              largest={largest}
              onRestart={game.resetNow}
              onContinue={game.onContinue}
            />
          ) : null}

          {state.over ? (
            <OverPanel score={state.score} moves={state.moves} largest={largest} onRestart={game.resetNow} onContinue={game.onContinue} />
          ) : null}
        </section>

        <aside className="geser-side" aria-label="Statistik, pintasan, dan sumber gambar">
          <dl className="geser-stats" aria-label="Statistik Geser">
            {stats.map((item) => (
              <div key={item.label} className="geser-stat">
                <dt className="geser-stat-label">{item.label}</dt>
                <dd className="geser-stat-value num">{item.value}</dd>
              </div>
            ))}
          </dl>

          <section className="geser-keys" aria-label="Pintasan papan ketik">
            <p className="geser-keys-title">Pintasan</p>
            <ul className="geser-keys-list">
              {SHORTCUTS.map((item) => (
                <li key={item.keys} className="geser-key-item">
                  <kbd className="geser-kbd">{item.keys}</kbd>
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </section>

          <div className="geser-figure-card">
            <CoverFigure />
            <Button variant="ghost" className="geser-guide-open" aria-keyshortcuts="?" onClick={game.openHelp}>
              <CircleQuestionMark size={16} aria-hidden="true" />
              Panduan
            </Button>
          </div>
        </aside>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">{game.announce}</p>

      <Modal open={game.helpOpen} title="Cara bermain Geser" onClose={game.closeHelp}>
        <GuideBody onClose={game.closeHelp} />
      </Modal>

      <Modal open={game.confirmOpen} title="Mulai ulang permainan?" onClose={game.cancelConfirm}>
        <ConfirmBody onCancel={game.cancelConfirm} onConfirm={game.resetNow} />
      </Modal>
    </div>
  );
}
