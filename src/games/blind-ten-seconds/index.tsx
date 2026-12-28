// Sepuluh Detik: mulai hitungan, layar menghitam tanpa jam, tekan selesai dan lihat selisihmu dari 10 detik.
import { useRef } from 'react';
import { CircleQuestionMark, Hourglass, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { ConfirmBody, CoverFigure, GuideBody, ResultPanel } from './Dialogs';
import { Display } from './Display';
import { TARGET_SEC } from './logic';
import type { GameState } from './logic';
import { useSepuluh } from './useSepuluh';
import './blind-ten-seconds.css';

const SHORTCUTS: readonly { keys: string; label: string }[] = [
  { keys: 'Spasi', label: 'mulai dan selesai' },
  { keys: 'Klik', label: 'tekan tombol langsung' },
  { keys: 'R', label: 'reset statistik' },
  { keys: '?', label: 'panduan' },
];

function statusFor(state: GameState, paused: boolean): string {
  if (paused && state.phase === 'counting') return 'Dijeda. Tekan tombol jeda di bilah atas untuk melanjutkan.';
  if (state.phase === 'counting') return 'Menghitung. Layar hitam, tekan selesai saat yakin sepuluh detik lewat.';
  if (state.phase === 'done' && state.result !== null) {
    const error = state.best ?? 0;
    if (state.record) return `Rekor baru: selisih ${error.toFixed(2)} detik. Tekan Main lagi untuk mencoba lagi.`;
    return `Selesai di ${state.result.toFixed(2)} detik, selisih ${error.toFixed(2)} detik dari sepuluh.`;
  }
  if (state.best !== null) {
    return `Tekan mulai, lalu tekan selesai saat kamu yakin sepuluh detik lewat. Rekor selisih ${state.best.toFixed(2)} detik.`;
  }
  return 'Tekan mulai, lalu tekan selesai saat kamu yakin sepuluh detik lewat.';
}

export default function BlindTenSeconds() {
  const rootRef = useRef<HTMLDivElement>(null);
  const game = useSepuluh(rootRef);
  const { state, paused } = game;
  const status = statusFor(state, paused);
  const error = state.best !== null ? state.best.toFixed(2) : '-';
  const stats: readonly { label: string; value: string }[] = [
    { label: 'Hasil terakhir', value: state.result !== null ? `${state.result.toFixed(2)} dtk` : '-' },
    { label: 'Selisih terbaik', value: state.best !== null ? `${error} dtk` : '-' },
    { label: 'Target', value: `${TARGET_SEC} dtk` },
    { label: 'Tahap', value: state.phase === 'counting' ? 'Menghitung' : state.phase === 'done' ? 'Selesai' : 'Siap' },
  ];

  return (
    <div
      ref={rootRef}
      className="sepuluh-root"
      data-cat="refleks"
      data-calm={game.calm ? 'true' : 'false'}
      data-paused={paused ? 'true' : 'false'}
      data-phase={state.phase}
      data-started={state.started ? 'true' : 'false'}
      role="region"
      aria-label="Sepuluh Detik, hitung tanpa melihat jam"
    >
      <header className="sepuluh-head">
        <p className="sepuluh-kicker">Refleks · Rasa Waktu</p>
        <h2 className="sepuluh-title">Hitung sepuluh detik tanpa jam.</h2>
        <p className="sepuluh-lede">
          Tekan mulai dan layar langsung menghitam. Tanpa jam, tanpa angka, hitung sendiri dalam kepala. Tekan selesai saat
          kamu yakin sepuluh detik telah lewat, lalu lihat seberapa dekat tebakanmu.
        </p>
      </header>

      <div className="sepuluh-layout">
        <section className="sepuluh-main" aria-label="Panggung dan kendali">
          <div className="sepuluh-meta">
            <p className="sepuluh-status">{status}</p>
            <div className="sepuluh-meta-actions" role="group" aria-label="Suara dan reset statistik">
              <Button
                variant="secondary"
                className="sepuluh-icon-btn"
                aria-pressed={game.muted}
                aria-label={game.muted ? 'Nyalakan suara' : 'Matikan suara'}
                onClick={game.toggleMute}
              >
                {game.muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
              </Button>
              <Button variant="secondary" className="sepuluh-btn" aria-keyshortcuts="R" onClick={game.requestReset}>
                <RotateCcw size={16} aria-hidden="true" />
                Reset
              </Button>
            </div>
          </div>

          <div className="sepuluh-bar">
            <p className="sepuluh-pill" data-phase={state.phase}>
              <Hourglass size={16} aria-hidden="true" />
              <span>
                {state.phase === 'idle'
                  ? 'Siap menghitung'
                  : state.phase === 'counting'
                    ? 'Layar hitam'
                    : 'Putaran selesai'}
              </span>
            </p>
            <p className="sepuluh-target num" aria-hidden="true">
              Target {TARGET_SEC} detik
            </p>
          </div>

          <Display
            state={state}
            paused={paused}
            calm={game.calm}
            onStart={game.onStart}
            onFinish={game.onFinish}
          />

          {state.phase === 'done' && state.result !== null && state.best !== null ? (
            <ResultPanel
              result={state.result}
              best={state.best}
              newRecord={state.record}
              onRestart={game.onStart}
            />
          ) : null}

          {paused && state.phase === 'counting' ? (
            <p className="sepuluh-paused" role="status">
              Dijeda. Hitungan dilanjutkan saat permainan dilanjutkan.
            </p>
          ) : null}

          <p className="sepuluh-hint">
            {state.phase === 'counting'
              ? 'Tekan selesai kapan pun kamu siap. Tidak ada penalti untuk menebak terlalu cepat.'
              : 'Spasi atau Enter memulai dan menghentikan hitungan saat fokus tidak berada di tombol.'}
          </p>
        </section>

        <aside className="sepuluh-side" aria-label="Statistik, pintasan, dan sumber gambar">
          <dl className="sepuluh-stats" aria-label="Statistik Sepuluh Detik">
            {stats.map((item) => (
              <div key={item.label} className="sepuluh-stat">
                <dt className="sepuluh-stat-label">{item.label}</dt>
                <dd className="sepuluh-stat-value num">{item.value}</dd>
              </div>
            ))}
          </dl>

          <section className="sepuluh-keys" aria-label="Pintasan papan ketik">
            <p className="sepuluh-keys-title">Pintasan</p>
            <ul className="sepuluh-keys-list">
              {SHORTCUTS.map((item) => (
                <li key={item.keys} className="sepuluh-key-item">
                  <kbd className="sepuluh-kbd">{item.keys}</kbd>
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </section>

          <div className="sepuluh-figure-card">
            <CoverFigure />
            <Button variant="ghost" className="sepuluh-guide-open" aria-keyshortcuts="?" onClick={game.openHelp}>
              <CircleQuestionMark size={16} aria-hidden="true" />
              Panduan
            </Button>
          </div>
        </aside>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">{game.announce}</p>

      <Modal open={game.helpOpen} title="Cara bermain Sepuluh Detik" onClose={game.closeHelp}>
        <GuideBody onClose={game.closeHelp} />
      </Modal>

      <Modal open={game.confirmOpen} title="Reset statistik?" onClose={game.cancelConfirm}>
        <ConfirmBody onCancel={game.cancelConfirm} onConfirm={game.resetNow} />
      </Modal>
    </div>
  );
}
