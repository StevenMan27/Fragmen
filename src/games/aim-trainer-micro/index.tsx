// Bidik: latihan bidik 30 detik dengan tiga mode (grid, flick, tracking), skor, akurasi, dan rekor per mode.
import { useRef } from 'react';
import { CircleQuestionMark, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { formatNumber } from '../../engine/format';
import { ConfirmBody, CoverFigure, GuideBody } from './Dialogs';
import { Field } from './Field';
import { MODES, MODE_LABEL, accuracyPercent, formatScore } from './logic';
import type { GameState, Mode, Phase } from './logic';
import { useBidik } from './useBidik';
import './bidik.css';

const SHORTCUTS: readonly { keys: string; label: string }[] = [
  { keys: 'Tab', label: 'fokus ke target' },
  { keys: 'Enter', label: 'aktifkan target' },
  { keys: 'Spasi', label: 'mulai dan lanjut' },
  { keys: 'Esc', label: 'jeda atau lanjut' },
  { keys: 'R', label: 'reset statistik' },
  { keys: '?', label: 'panduan' },
];

const MODE_NOTE: Readonly<Record<Mode, string>> = {
  grid: 'Target muncul di sel kisi tetap, satu per satu.',
  flick: 'Target muncul di posisi acak, pindah jauh tiap kena.',
  tracking: 'Target bergerak pelan, klik atau seret di atasnya.',
};

function statusFor(phase: Phase, remaining: string): string {
  if (phase === 'playing') return `Bidik target. Sisa ${remaining}.`;
  if (phase === 'paused') return 'Dijeda. Tekan Lanjut atau Esc untuk meneruskan.';
  if (phase === 'done') return 'Waktu habis. Tekan Main lagi untuk mengulang.';
  return 'Tekan Mulai membidik atau klik bidang untuk 30 detik.';
}

function PauseOverlay({ onResume, onRestart, hostPaused }: { onResume: () => void; onRestart: () => void; hostPaused: boolean }) {
  return (
    <div className="bidik-overlay" role="group" aria-label="Permainan dijeda">
      <div className="bidik-panel">
        <p className="bidik-kicker">Dijeda</p>
        <h3 className="bidik-panel-title">Bidik menunggu.</h3>
        <p className="bidik-panel-text">
          {hostPaused
            ? 'Dijeda oleh bilah atas. Tekan tombol lanjut di bilah atas untuk meneruskan.'
            : 'Sisa waktu ditahan. Tekan Esc atau Lanjut untuk meneruskan, atau Ulangi dari awal.'}
        </p>
        <div className="bidik-panel-actions">
          <Button variant="primary" className="bidik-btn-primary" onClick={onResume} disabled={hostPaused}>Lanjut</Button>
          <Button variant="secondary" className="bidik-btn-secondary" onClick={onRestart} disabled={hostPaused}>Ulangi</Button>
        </div>
      </div>
    </div>
  );
}

function ResultPanel({ state, best, onAgain }: { state: GameState; best: number; onAgain: () => void }) {
  const accuracy = accuracyPercent(state.hits, state.misses);
  const isRecord = state.record;
  return (
    <section className="bidik-result" aria-label="Hasil ronde">
      <div className="bidik-result-head">
        <p className="bidik-kicker">Hasil mode {MODE_LABEL[state.mode]}</p>
        <h3 className="bidik-result-title">Waktu habis</h3>
      </div>
      <p className="bidik-result-score num">{formatScore(state.score)}</p>
      <dl className="bidik-result-stats">
        <div className="bidik-result-stat"><dt>Akurasi</dt><dd className="num">{accuracy}%</dd></div>
        <div className="bidik-result-stat"><dt>Kena</dt><dd className="num">{formatNumber(state.hits)}</dd></div>
        <div className="bidik-result-stat"><dt>Meleset</dt><dd className="num">{formatNumber(state.misses)}</dd></div>
        <div className="bidik-result-stat"><dt>Rekor</dt><dd className="num">{formatScore(best)}</dd></div>
      </dl>
      {isRecord ? <p className="bidik-result-note">Rekor baru mode {MODE_LABEL[state.mode]} tersimpan di peramban ini.</p> : null}
      <Button variant="primary" className="bidik-result-again" onClick={onAgain} autoFocus>Main lagi</Button>
    </section>
  );
}

export default function AimTrainerMicro() {
  const rootRef = useRef<HTMLDivElement>(null);
  const game = useBidik(rootRef);
  const { state, phase, hostPaused } = game;
  const paused = phase === 'paused' || hostPaused;
  const locked = phase === 'playing' || phase === 'paused';
  const accuracy = accuracyPercent(state.hits, state.misses);
  const status = statusFor(phase, game.remainingText);
  const stats: readonly { label: string; value: string }[] = MODES.map((mode) => ({
    label: `Rekor ${MODE_LABEL[mode]}`,
    value: formatScore(state.best[mode]),
  }));

  return (
    <div
      ref={rootRef}
      className="bidik-root"
      data-cat="refleks"
      data-calm={game.calm ? 'true' : 'false'}
      data-paused={paused ? 'true' : 'false'}
      data-phase={phase}
      data-mode={state.mode}
      role="region"
      aria-label="Bidik, latihan bidik"
    >
      <header className="bidik-head">
        <div className="bidik-head-copy">
          <p className="bidik-kicker">Refleks · Latihan Bidik</p>
          <h2 className="bidik-title">30 detik, seberapa akurat klikmu?</h2>
          <p className="bidik-lede">
            Target muncul di bidang gelap dan mengecil seiring skormu. Pilih mode di bilah alat, lalu klik target secepat
            dan setepat mungkin sebelum waktu habis.
          </p>
        </div>
        <dl className="bidik-hud" aria-label="Skor ronde berjalan">
          <div className="bidik-hud-item">
            <dt>Skor</dt>
            <dd className="bidik-hud-value num">{formatScore(state.score)}</dd>
          </div>
          <div className="bidik-hud-item">
            <dt>Waktu</dt>
            <dd className="bidik-hud-value num">{game.remainingText}</dd>
          </div>
          <div className="bidik-hud-item">
            <dt>Akurasi</dt>
            <dd className="bidik-hud-value num">{accuracy}%</dd>
          </div>
          <div className="bidik-hud-item">
            <dt>Rekor</dt>
            <dd className="bidik-hud-value num">{formatScore(game.best)}</dd>
          </div>
        </dl>
      </header>

      <div className="bidik-toolbar" role="toolbar" aria-label="Alat Bidik">
        <div className="bidik-modes" role="group" aria-label="Pilih mode latihan">
          {MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              className="bidik-mode"
              aria-pressed={state.mode === mode}
              disabled={locked}
              onClick={() => game.pickMode(mode)}
            >
              {MODE_LABEL[mode]}
            </button>
          ))}
        </div>
        <div className="bidik-actions" role="group" aria-label="Kendali ronde">
          <Button
            variant="primary"
            className="bidik-btn"
            onClick={game.onPrimary}
            aria-keyshortcuts="Space"
            disabled={phase === 'playing'}
          >
            <Play size={16} aria-hidden="true" />
            {phase === 'paused' ? 'Lanjut' : phase === 'done' ? 'Main lagi' : phase === 'playing' ? 'Berjalan' : 'Mulai membidik'}
          </Button>
          <Button
            variant="secondary"
            className="bidik-btn"
            onClick={game.togglePause}
            aria-keyshortcuts="Escape"
            aria-pressed={phase === 'paused'}
            disabled={!locked}
          >
            {phase === 'paused' ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
            {phase === 'paused' ? 'Lanjut' : 'Jeda'}
          </Button>
          <Button
            variant="secondary"
            className="bidik-btn bidik-icon-btn"
            aria-pressed={game.muted}
            aria-label={game.muted ? 'Nyalakan suara' : 'Matikan suara'}
            onClick={game.toggleMute}
          >
            {game.muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
          </Button>
          <Button variant="secondary" className="bidik-btn" aria-keyshortcuts="R" onClick={game.requestReset}>
            <RotateCcw size={16} aria-hidden="true" />
            Reset
          </Button>
          <Button variant="secondary" className="bidik-btn bidik-guide-open" aria-keyshortcuts="?" onClick={game.openHelp}>
            <CircleQuestionMark size={16} aria-hidden="true" />
            Panduan
          </Button>
        </div>
      </div>

      <div className="bidik-layout">
        <section className="bidik-main" aria-label="Bidang target dan status">
          <p className="bidik-status">{status}</p>
          <div className="bidik-stage">
            <Field
              state={state}
              phase={phase}
              hostPaused={hostPaused}
              trackPos={game.trackPos}
              onHit={game.onHit}
              onBackground={game.onBackground}
              onBounds={game.onBounds}
            />
            {phase === 'idle' ? (
              <p className="bidik-idle-tip">
                <strong>Mode {MODE_LABEL[state.mode]}.</strong> {MODE_NOTE[state.mode]} Klik target atau tekan Mulai
                membidik.
              </p>
            ) : null}
            {phase === 'paused' ? <PauseOverlay onResume={game.togglePause} onRestart={game.start} hostPaused={hostPaused} /> : null}
            {phase === 'done' ? (
              <div className="bidik-overlay">
                <ResultPanel state={state} best={game.best} onAgain={game.start} />
              </div>
            ) : null}
          </div>
          {hostPaused && phase === 'playing' ? (
            <p className="bidik-paused" role="status">Dijeda oleh bilah atas. Tekan tombol lanjut di bilah atas.</p>
          ) : null}
          <p className="bidik-hint">
            <kbd className="bidik-kbd">Tab</kbd> fokus ke target, <kbd className="bidik-kbd">Enter</kbd> aktifkan,{' '}
            <kbd className="bidik-kbd">Esc</kbd> jeda, <kbd className="bidik-kbd">R</kbd> reset,{' '}
            <kbd className="bidik-kbd">?</kbd> panduan.
          </p>
        </section>

        <aside className="bidik-side" aria-label="Rekor, pintasan, dan sumber gambar">
          <dl className="bidik-stats" aria-label="Rekor Bidik per mode">
            {stats.map((item) => (
              <div key={item.label} className="bidik-stat">
                <dt className="bidik-stat-label">{item.label}</dt>
                <dd className="bidik-stat-value num">{item.value}</dd>
              </div>
            ))}
          </dl>
          <section className="bidik-keys" aria-label="Pintasan papan ketik">
            <p className="bidik-keys-title">Pintasan</p>
            <ul className="bidik-keys-list">
              {SHORTCUTS.map((item) => (
                <li key={item.keys} className="bidik-key-item">
                  <span className="bidik-kbd">{item.keys}</span>
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </section>
          <div className="bidik-figure-card">
            <CoverFigure />
          </div>
        </aside>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">{game.announce}</p>

      <Modal open={game.helpOpen} title="Cara bermain Bidik" onClose={game.closeHelp}>
        <GuideBody onClose={game.closeHelp} />
      </Modal>

      <Modal open={game.confirmOpen} title="Reset statistik?" onClose={game.cancelConfirm}>
        <ConfirmBody onCancel={game.cancelConfirm} onConfirm={game.resetNow} />
      </Modal>
    </div>
  );
}
