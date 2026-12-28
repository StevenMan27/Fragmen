// Pinggir: lihat tanpa menoleh, tangkap titik yang muncul di pinggir layar dengan pandangan tetap di tengah.
import { useRef } from 'react';
import { CircleQuestionMark, Eye, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { ConfirmBody, CoverFigure, GuideBody, ResultPanel } from './Dialogs';
import { Radar } from './Radar';
import { ROUNDS } from './logic';
import type { GameState } from './types';
import { useRadar } from './useRadar';
import './pinggir.css';

const SHORTCUTS: readonly { keys: string; label: string }[] = [
  { keys: 'Klik', label: 'tangkap titik di pinggir' },
  { keys: 'Ketuk', label: 'tangkap titik di layar sentuh' },
  { keys: 'Tab + Enter', label: 'tangkap titik lewat papan ketik' },
  { keys: 'R', label: 'reset statistik' },
  { keys: '?', label: 'panduan' },
];

function statusFor(state: GameState, paused: boolean): string {
  if (state.phase === 'done') {
    if (state.reason === 'complete') return 'Semua ronde selesai. Tekan Main lagi untuk mengulang.';
    return `Meleset. Skor ${state.score} dari ${ROUNDS}. Tekan Main lagi.`;
  }
  if (paused && state.phase === 'playing') return 'Dijeda. Tekan tombol jeda di bilah atas untuk melanjutkan.';
  if (state.phase === 'idle') {
    return state.best > 0
      ? `Tekan mulai. Rekor ${state.best} dari ${ROUNDS}.`
      : 'Tekan mulai, lalu jaga pandangan di titik tengah.';
  }
  return `Ronde ${state.round} dari ${ROUNDS}. Cari titik oranye di pinggir layar.`;
}

export default function PeripheralVisionRadar() {
  const rootRef = useRef<HTMLDivElement>(null);
  const game = useRadar(rootRef);
  const { state, paused } = game;
  const status = statusFor(state, paused);
  const stats: readonly { label: string; value: string }[] = [
    { label: 'Skor sekarang', value: String(state.score) },
    { label: 'Ronde', value: `${state.round} / ${ROUNDS}` },
    { label: 'Rekor skor', value: state.best > 0 ? `${state.best} / ${ROUNDS}` : '-' },
    { label: 'Sudut titik', value: state.phase === 'playing' ? `${Math.round(state.angle)} derajat` : '-' },
  ];

  return (
    <div
      ref={rootRef}
      className="pinggir-root"
      data-cat="refleks"
      data-calm={game.calm ? 'true' : 'false'}
      data-paused={paused ? 'true' : 'false'}
      data-phase={state.phase}
      data-started={state.phase !== 'idle' ? 'true' : 'false'}
      role="region"
      aria-label="Pinggir, penglihatan tepi"
    >
      <header className="pinggir-head">
        <p className="pinggir-kicker">Refleks · Penglihatan Tepi</p>
        <h2 className="pinggir-title">Lihat tanpa menoleh.</h2>
        <p className="pinggir-lede">
          Pandangan tetap di titik tengah. Satu titik oranye muncul di pinggir layar secara acak. Klik titik itu; klik
          di luar titik mengakhiri ronde. Tangkap 20 titik untuk menuntaskan permainan.
        </p>
      </header>

      <div className="pinggir-layout">
        <section className="pinggir-main" aria-label="Bidang pandangan dan kendali">
          <div className="pinggir-meta">
            <p className="pinggir-status">{status}</p>
            <div className="pinggir-meta-actions" role="group" aria-label="Suara dan reset statistik">
              <Button
                variant="secondary"
                className="pinggir-icon-btn"
                aria-pressed={game.muted}
                aria-label={game.muted ? 'Nyalakan suara' : 'Matikan suara'}
                onClick={game.toggleMute}
              >
                {game.muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
              </Button>
              <Button variant="secondary" className="pinggir-btn" aria-keyshortcuts="R" onClick={game.requestReset}>
                <RotateCcw size={16} aria-hidden="true" />
                Reset
              </Button>
            </div>
          </div>

          <div className="pinggir-bar">
            <p className="pinggir-pill" data-phase={state.phase}>
              <Eye size={16} aria-hidden="true" />
              <span>
                {state.phase === 'idle'
                  ? 'Siap mulai'
                  : state.phase === 'playing'
                    ? `Ronde ${state.round}`
                    : state.reason === 'complete'
                      ? 'Tuntas'
                      : 'Selesai'}
              </span>
            </p>
            {state.phase === 'idle' ? (
              <Button variant="primary" className="pinggir-start" onClick={game.onStart}>
                <Play size={16} aria-hidden="true" />
                Mulai menangkap
              </Button>
            ) : (
              <p className="pinggir-progress num" aria-hidden="true">
                {state.score} / {ROUNDS}
              </p>
            )}
          </div>

          <Radar
            state={state}
            paused={paused}
            calm={game.calm}
            size={game.size}
            onHit={game.onHit}
            onMiss={game.onMiss}
          />

          {state.phase === 'done' ? (
            <ResultPanel
              score={state.score}
              best={state.best}
              newRecord={state.record}
              complete={state.reason === 'complete'}
              onRestart={game.onStart}
            />
          ) : null}

          <p className="pinggir-hint">
            {state.phase === 'playing'
              ? 'Jangan menoleh. Biarkan mata tetap di titik tengah dan andalkan pandangan tepi.'
              : 'Klik titik oranye di pinggir layar. Tab lalu Enter menangkap lewat papan ketik.'}
          </p>
        </section>

        <aside className="pinggir-side" aria-label="Statistik, pintasan, dan sumber gambar">
          <dl className="pinggir-stats" aria-label="Statistik Pinggir">
            {stats.map((item) => (
              <div key={item.label} className="pinggir-stat">
                <dt className="pinggir-stat-label">{item.label}</dt>
                <dd className="pinggir-stat-value num">{item.value}</dd>
              </div>
            ))}
          </dl>

          <section className="pinggir-keys" aria-label="Pintasan papan ketik">
            <p className="pinggir-keys-title">Pintasan</p>
            <ul className="pinggir-keys-list">
              {SHORTCUTS.map((item) => (
                <li key={item.keys} className="pinggir-key-item">
                  <kbd className="pinggir-kbd">{item.keys}</kbd>
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </section>

          <div className="pinggir-figure-card">
            <CoverFigure />
            <Button variant="ghost" className="pinggir-guide-open" aria-keyshortcuts="?" onClick={game.openHelp}>
              <CircleQuestionMark size={16} aria-hidden="true" />
              Panduan
            </Button>
          </div>
        </aside>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">{game.announce}</p>

      <Modal open={game.helpOpen} title="Cara bermain Pinggir" onClose={game.closeHelp}>
        <GuideBody onClose={game.closeHelp} />
      </Modal>

      <Modal open={game.confirmOpen} title="Reset statistik?" onClose={game.cancelConfirm}>
        <ConfirmBody onCancel={game.cancelConfirm} onConfirm={game.resetNow} />
      </Modal>
    </div>
  );
}
