// Menara: Tower of Hanoi delapan cakram dengan tiga tiang, waktu, dan rekor langkah.
import { useRef } from 'react';
import { CircleQuestionMark, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { formatNumber } from '../../engine/format';
import { ConfirmBody, CoverFigure, GuideBody, ResultPanel } from './Dialogs';
import { Towers } from './Towers';
import { MIN_MOVES, formatTime } from './logic';
import { useMenara } from './useMenara';
import './menara.css';

const SHORTCUTS: readonly { keys: string; label: string }[] = [
  { keys: '1 2 3', label: 'pilih tiang' },
  { keys: 'Enter', label: 'pindah atau pilih' },
  { keys: 'Esc', label: 'batalkan pilihan' },
  { keys: 'R', label: 'mulai ulang' },
  { keys: '?', label: 'panduan' },
];

export default function TowerOfHanoiSpeedrun() {
  const rootRef = useRef<HTMLDivElement>(null);
  const game = useMenara(rootRef);
  const { state, solved, paused, selected } = game;
  const locked = paused || solved;
  const rows: readonly { label: string; value: string }[] = [
    { label: 'Langkah', value: formatNumber(state.moves) },
    { label: 'Waktu', value: formatTime(state.elapsedMs) },
    { label: 'Rekor waktu', value: state.bestMs > 0 ? formatTime(state.bestMs) : '-' },
    { label: 'Rekor langkah', value: state.bestMoves > 0 ? `${formatNumber(state.bestMoves)} langkah` : '-' },
    { label: 'Menara selesai', value: formatNumber(state.solvedCount) },
  ];
  const status =
    selected !== null
      ? `Tiang ${selected + 1} dipilih, pilih tujuan.`
      : 'Pilih tiang sumber dengan klik atau tombol 1, 2, 3.';
  const prompt = solved
    ? `Semua cakram tiba di tiang kanan dalam ${formatNumber(state.moves)} langkah.`
    : 'Pindahkan cakram paling atas ke tiang kosong atau ke atas cakram yang lebih besar.';

  return (
    <div
      ref={rootRef}
      className="menara-root"
      data-cat="pikiran"
      data-calm={game.calm ? 'true' : 'false'}
      data-paused={paused ? 'true' : 'false'}
      data-solved={solved ? 'true' : 'false'}
      role="region"
      aria-label="Menara, Tower of Hanoi"
    >
      <header className="menara-head">
        <p className="menara-kicker">Pikiran · Menara Hanoi</p>
        <h2 className="menara-title">Pindahkan delapan cakram ke tiang kanan.</h2>
        <p className="menara-lede">
          Satu langkah memindahkan cakram paling atas ke tiang lain. Cakram yang lebih besar tidak boleh diletakkan di atas
          yang lebih kecil. Tujuannya tiang kanan, minimal {MIN_MOVES} langkah.
        </p>
      </header>

      <div className="menara-layout">
        <section className="menara-main" aria-label="Papan dan kendali">
          <div className="menara-meta">
            <p className="menara-status">{status}</p>
            <div className="menara-meta-actions" role="group" aria-label="Suara dan mulai ulang">
              <Button
                variant="secondary"
                className="menara-icon-btn"
                aria-pressed={game.muted}
                aria-label={game.muted ? 'Nyalakan suara' : 'Matikan suara'}
                onClick={game.toggleMute}
              >
                {game.muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
              </Button>
              <Button variant="secondary" className="menara-btn" aria-keyshortcuts="R" onClick={game.requestReset}>
                <RotateCcw size={16} aria-hidden="true" />
                Mulai ulang
              </Button>
            </div>
          </div>

          <Towers
            towers={state.towers}
            cursor={game.cursor}
            selected={game.selected}
            shake={game.shake}
            disabled={locked}
            solved={solved}
            onTowerClick={game.onTowerClick}
          />

          {solved ? (
            <ResultPanel moves={state.moves} elapsedMs={state.elapsedMs} onRestart={game.resetNow} />
          ) : null}

          {paused && !solved ? (
            <p className="menara-paused" role="status">
              Dijeda. Tekan tombol jeda di bilah atas untuk melanjutkan menara.
            </p>
          ) : null}

          {!solved ? <p className="menara-prompt">{prompt}</p> : null}
        </section>

        <aside className="menara-side" aria-label="Statistik, pintasan, dan sumber gambar">
          <dl className="menara-stats" aria-label="Statistik Menara">
            {rows.map((item) => (
              <div key={item.label} className="menara-stat">
                <dt className="menara-stat-label">{item.label}</dt>
                <dd className="menara-stat-value num">{item.value}</dd>
              </div>
            ))}
          </dl>

          <section className="menara-keys" aria-label="Pintasan papan ketik">
            <p className="menara-keys-title">Pintasan</p>
            <ul className="menara-keys-list">
              {SHORTCUTS.map((item) => (
                <li key={item.keys} className="menara-key-item">
                  <kbd className="menara-kbd">{item.keys}</kbd>
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </section>

          <div className="menara-figure-card">
            <CoverFigure />
            <Button variant="ghost" className="menara-guide-open" aria-keyshortcuts="?" onClick={game.openHelp}>
              <CircleQuestionMark size={16} aria-hidden="true" />
              Panduan
            </Button>
          </div>
        </aside>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">{game.announce}</p>

      <Modal open={game.helpOpen} title="Cara bermain Menara" onClose={game.closeHelp}>
        <GuideBody onClose={game.closeHelp} />
      </Modal>

      <Modal open={game.confirmOpen} title="Mulai ulang menara?" onClose={game.cancelConfirm}>
        <ConfirmBody onCancel={game.cancelConfirm} onConfirm={game.resetNow} />
      </Modal>
    </div>
  );
}
