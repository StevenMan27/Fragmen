// Lingkar: gambar satu lingkaran sempurna dalam satu tarikan, lepas lalu lihat skornya.
import { useRef } from 'react';
import { CircleQuestionMark, Eraser, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { ConfirmBody, CoverFigure, GuideBody, ResultPanel } from './Dialogs';
import { Paper } from './Paper';
import { MAX_POINTS, gradeLabel } from './logic';
import type { GameState } from './logic';
import { useLingkar } from './useLingkar';
import './lingkar.css';

const SHORTCUTS: readonly { keys: string; label: string }[] = [
  { keys: 'Seret', label: 'gambar satu tarikan' },
  { keys: 'Panah', label: 'gambar dengan papan ketik' },
  { keys: 'Enter', label: 'nilai tarikan' },
  { keys: 'Esc', label: 'bersihkan kertas' },
  { keys: 'R', label: 'reset statistik' },
  { keys: '?', label: 'panduan' },
];

function statusFor(state: GameState, paused: boolean): string {
  if (paused) return 'Dijeda. Tekan tombol jeda di bilah atas untuk melanjutkan.';
  if (state.done) {
    if (state.record) return `Rekor baru: ${state.score} dari 100. Seret lagi untuk mengalahkannya.`;
    return `Skor terakhir ${state.score} dari 100. Rekor ${state.best}.`;
  }
  if (state.points.length > 0) return `Menggambar, ${state.points.length} titik. Lepas untuk menilai.`;
  if (state.best > 0) return `Seret di kertas untuk menggambar satu lingkaran. Rekor ${state.best} dari 100.`;
  return 'Seret di kertas untuk menggambar satu lingkaran penuh dalam satu tarikan.';
}

export default function DrawAPerfectCircle() {
  const rootRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const game = useLingkar(rootRef);
  const { state, paused } = game;
  const status = statusFor(state, paused);
  const label = state.done ? gradeLabel(state.score) : state.points.length > 0 ? 'Menggambar' : 'Siap';
  const stats: readonly { label: string; value: string }[] = [
    { label: 'Skor terakhir', value: state.done ? `${state.score} / 100` : '-' },
    { label: 'Rekor', value: state.best > 0 ? `${state.best} / 100` : '-' },
    { label: 'Percobaan', value: String(state.attempts) },
    { label: 'Titik', value: `${state.points.length} / ${MAX_POINTS}` },
  ];

  return (
    <div
      ref={rootRef}
      className="lingkar-root"
      data-cat="refleks"
      data-calm={game.calm ? 'true' : 'false'}
      data-paused={paused ? 'true' : 'false'}
      data-done={state.done ? 'true' : 'false'}
      role="region"
      aria-label="Lingkar, gambar lingkaran sempurna"
    >
      <header className="lingkar-head">
        <p className="lingkar-kicker">Refleks · Ketelitian Tangan</p>
        <h2 className="lingkar-title">Gambar lingkaran sempurna, satu garis, satu nyawa.</h2>
        <p className="lingkar-lede">
          Tekan di kertas, tarik satu putaran penuh tanpa mengangkat jari, lalu lepas. Lingkar mengukur seberapa seragam
          jarak setiap titik dari pusat tarikanmu dan memberinya skor 0 sampai 100. Satu tarikan, satu percobaan.
        </p>
      </header>

      <div className="lingkar-layout">
        <section className="lingkar-main" aria-label="Kertas dan kendali">
          <div className="lingkar-meta">
            <p className="lingkar-status">{status}</p>
            <div className="lingkar-meta-actions" role="group" aria-label="Suara dan reset statistik">
              <Button
                variant="secondary"
                className="lingkar-icon-btn"
                aria-pressed={game.muted}
                aria-label={game.muted ? 'Nyalakan suara' : 'Matikan suara'}
                onClick={game.toggleMute}
              >
                {game.muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
              </Button>
              <Button variant="secondary" className="lingkar-btn" aria-keyshortcuts="R" onClick={game.requestReset}>
                <RotateCcw size={16} aria-hidden="true" />
                Reset
              </Button>
            </div>
          </div>

          <div className="lingkar-bar">
            <div className="lingkar-score" data-done={state.done ? 'true' : 'false'}>
              <p className="lingkar-score-label">Skor</p>
              <p className="lingkar-score-value num" data-done={state.done ? 'true' : 'false'}>
                {state.done ? state.score : '--'}
              </p>
              <p className="lingkar-score-note">{label}</p>
            </div>
            <Button
              variant="primary"
              className="lingkar-clean"
              aria-keyshortcuts="Escape"
              onClick={game.onClean}
              disabled={state.points.length === 0 && !state.done}
            >
              <Eraser size={16} aria-hidden="true" />
              Bersihkan
            </Button>
          </div>

          <Paper
            state={state}
            paused={paused}
            calm={game.calm}
            drawing={state.points.length > 0 && !state.done}
            svgRef={svgRef}
            onPointerDown={game.onPointerDown}
            onPointerMove={game.onPointerMove}
            onPointerUp={game.onPointerUp}
            onPointerCancel={game.onPointerCancel}
          />

          {state.done ? (
            <ResultPanel
              score={state.score}
              best={state.best}
              record={state.record}
              attempts={state.attempts}
              onRestart={game.onClean}
            />
          ) : null}

          {paused ? (
            <p className="lingkar-paused" role="status">
              Dijeda. Tarikan yang belum selesai dibatalkan dan kertas menunggu sampai permainan dilanjutkan.
            </p>
          ) : null}

          <p className="lingkar-hint">
            Fokuskan kertas lalu pakai panah untuk menggambar: kiri dan kanan membelok 15 derajat, atas maju, bawah mundur.
            Enter menilai, Escape membersihkan.
          </p>
        </section>

        <aside className="lingkar-side" aria-label="Statistik, pintasan, dan sumber gambar">
          <dl className="lingkar-stats" aria-label="Statistik Lingkar">
            {stats.map((item) => (
              <div key={item.label} className="lingkar-stat">
                <dt className="lingkar-stat-label">{item.label}</dt>
                <dd className="lingkar-stat-value num">{item.value}</dd>
              </div>
            ))}
          </dl>

          <section className="lingkar-keys" aria-label="Pintasan papan ketik">
            <p className="lingkar-keys-title">Pintasan</p>
            <ul className="lingkar-keys-list">
              {SHORTCUTS.map((item) => (
                <li key={item.keys} className="lingkar-key-item">
                  <kbd className="lingkar-kbd">{item.keys}</kbd>
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </section>

          <div className="lingkar-figure-card">
            <CoverFigure />
            <Button variant="ghost" className="lingkar-guide-open" aria-keyshortcuts="?" onClick={game.openHelp}>
              <CircleQuestionMark size={16} aria-hidden="true" />
              Panduan
            </Button>
          </div>
        </aside>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">{game.announce}</p>

      <Modal open={game.helpOpen} title="Cara bermain Lingkar" onClose={game.closeHelp}>
        <GuideBody onClose={game.closeHelp} />
      </Modal>

      <Modal open={game.confirmOpen} title="Reset statistik?" onClose={game.cancelConfirm}>
        <ConfirmBody onCancel={game.cancelConfirm} onConfirm={game.resetNow} />
      </Modal>
    </div>
  );
}
