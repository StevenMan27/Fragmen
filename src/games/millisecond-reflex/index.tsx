// Milidetik: tes waktu reaksi satu klik. Tunggu panggung merah berubah hijau, lalu klik secepat mungkin.
import { useRef } from 'react';
import { CircleQuestionMark, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { formatNumber } from '../../engine/format';
import { ConfirmBody, CoverFigure, GuideBody } from './Dialogs';
import { Display } from './Display';
import { average, formatMs } from './logic';
import type { GameState } from './logic';
import { useMilidetik } from './useMilidetik';
import './milidetik.css';

const SHORTCUTS: readonly { keys: string; label: string }[] = [
  { keys: 'Spasi', label: 'mulai dan bereaksi' },
  { keys: 'R', label: 'reset statistik' },
  { keys: '?', label: 'panduan' },
];

function statusFor(state: GameState): string {
  if (state.phase === 'idle') {
    return state.attempts > 0 ? 'Tekan mulai untuk percobaan berikutnya.' : 'Tekan mulai untuk percobaan pertama.';
  }
  if (state.phase === 'waiting') return 'Tunggu lampu hijau. Jangan klik dulu.';
  if (state.phase === 'go') return 'Lampu hijau. Klik sekarang!';
  if (state.phase === 'done') return `Waktu reaksi ${formatMs(state.result ?? 0)}.`;
  return 'Terlalu cepat. Coba lagi.';
}

export default function MillisecondReflex() {
  const rootRef = useRef<HTMLDivElement>(null);
  const game = useMilidetik(rootRef);
  const { state, paused } = game;
  const recent = average(state.history.slice(-5));
  const latestFirst = [...state.history].reverse();
  const status = statusFor(state);
  const stats: readonly { label: string; value: string }[] = [
    { label: 'Terbaik', value: state.best !== null ? formatMs(state.best) : '-' },
    { label: 'Rata-rata 5 terakhir', value: recent !== null ? formatMs(recent) : '-' },
    { label: 'Percobaan', value: formatNumber(state.attempts) },
    { label: 'Terlalu cepat', value: formatNumber(state.earlyCount) },
  ];

  return (
    <div
      ref={rootRef}
      className="milidetik-root"
      data-cat="refleks"
      data-calm={game.calm ? 'true' : 'false'}
      data-paused={paused ? 'true' : 'false'}
      data-phase={state.phase}
      role="region"
      aria-label="Milidetik, tes waktu reaksi"
    >
      <header className="milidetik-head">
        <p className="milidetik-kicker">Refleks · Waktu Reaksi</p>
        <h2 className="milidetik-title">Secepat apa kamu bereaksi?</h2>
        <p className="milidetik-lede">
          Panggung akan berubah merah lalu hijau setelah jeda acak. Tahan godaan untuk mendahului, lalu klik begitu hijau
          menyala. Setiap percobaan dicatat dalam milidetik dan rekor terbaikmu tersimpan di peramban ini.
        </p>
      </header>

      <div className="milidetik-layout">
        <section className="milidetik-main" aria-label="Panggung dan kendali">
          <div className="milidetik-meta">
            <p className="milidetik-status">{status}</p>
            <div className="milidetik-meta-actions" role="group" aria-label="Suara dan reset statistik">
              <Button
                variant="secondary"
                className="milidetik-icon-btn"
                aria-pressed={game.muted}
                aria-label={game.muted ? 'Nyalakan suara' : 'Matikan suara'}
                onClick={game.toggleMute}
              >
                {game.muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
              </Button>
              <Button variant="secondary" className="milidetik-btn" aria-keyshortcuts="R" onClick={game.requestReset}>
                <RotateCcw size={16} aria-hidden="true" />
                Reset
              </Button>
            </div>
          </div>

          <Display state={state} paused={paused} calm={game.calm} onPrimary={game.onPrimary} />

          {paused ? (
            <p className="milidetik-paused" role="status">
              Dijeda. Tekan tombol jeda di bilah atas untuk melanjutkan permainan.
            </p>
          ) : null}

          <div className="milidetik-counters" aria-label="Ringkasan waktu reaksi">
            <div className="milidetik-counter">
              <span className="milidetik-counter-label">Terbaik</span>
              <span className="milidetik-counter-value num">{game.best !== null ? formatMs(game.best) : '-'}</span>
            </div>
            <div className="milidetik-counter">
              <span className="milidetik-counter-label">Rata-rata</span>
              <span className="milidetik-counter-value num">{game.average !== null ? formatMs(game.average) : '-'}</span>
            </div>
            <div className="milidetik-counter">
              <span className="milidetik-counter-label">Percobaan</span>
              <span className="milidetik-counter-value num">{formatNumber(state.attempts)}</span>
            </div>
          </div>
        </section>

        <aside className="milidetik-side" aria-label="Statistik, riwayat, pintasan, dan sumber gambar">
          <dl className="milidetik-stats" aria-label="Statistik Milidetik">
            {stats.map((item) => (
              <div key={item.label} className="milidetik-stat">
                <dt className="milidetik-stat-label">{item.label}</dt>
                <dd className="milidetik-stat-value num">{item.value}</dd>
              </div>
            ))}
          </dl>

          <section className="milidetik-history" aria-labelledby="milidetik-history-title">
            <p id="milidetik-history-title" className="milidetik-history-title">Riwayat</p>
            {latestFirst.length > 0 ? (
              <ol className="milidetik-history-list">
                {latestFirst.map((ms, index) => (
                  <li key={`${latestFirst.length - index}-${ms}`} className="milidetik-history-item">
                    <span className="milidetik-history-index num">{latestFirst.length - index}</span>
                    <span className="milidetik-history-value num">{formatMs(ms)}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="milidetik-history-empty">Belum ada percobaan.</p>
            )}
          </section>

          <section className="milidetik-keys" aria-label="Pintasan papan ketik">
            <p className="milidetik-keys-title">Pintasan</p>
            <ul className="milidetik-keys-list">
              {SHORTCUTS.map((item) => (
                <li key={item.keys} className="milidetik-key-item">
                  <kbd className="milidetik-kbd">{item.keys}</kbd>
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </section>

          <div className="milidetik-figure-card">
            <CoverFigure />
            <Button variant="ghost" className="milidetik-guide-open" aria-keyshortcuts="?" onClick={game.openHelp}>
              <CircleQuestionMark size={16} aria-hidden="true" />
              Panduan
            </Button>
          </div>
        </aside>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">{game.announce}</p>

      <Modal open={game.helpOpen} title="Cara bermain Milidetik" onClose={game.closeHelp}>
        <GuideBody onClose={game.closeHelp} />
      </Modal>

      <Modal open={game.confirmOpen} title="Reset statistik?" onClose={game.cancelConfirm}>
        <ConfirmBody onCancel={game.cancelConfirm} onConfirm={game.resetNow} />
      </Modal>
    </div>
  );
}
