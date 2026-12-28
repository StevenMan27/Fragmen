// Pantul: laser dan cermin dengan dua puluh level tangan yang semuanya sudah diperiksa bisa diselesaikan.
import { useRef } from 'react';
import { CircleQuestionMark, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { formatNumber } from '../../engine/format';
import { Beam } from './Beam';
import { ConfirmBody, CoverFigure, GuideBody, ResultPanel } from './Dialogs';
import { LEVELS, LEVEL_COUNT, mirrorCount } from './logic';
import { usePantul } from './usePantul';
import './pantul.css';

const SHORTCUTS: readonly { keys: string; label: string }[] = [
  { keys: 'Panah', label: 'pilih cermin' },
  { keys: 'Enter', label: 'putar' },
  { keys: 'R', label: 'ulangi' },
  { keys: '?', label: 'panduan' },
];

export default function LaserMirrorLabyrinth() {
  const rootRef = useRef<HTMLDivElement>(null);
  const game = usePantul(rootRef);
  const { state, level, solved, paused } = game;
  const locked = paused || solved;
  const mirrors = mirrorCount(level);
  const status = solved
    ? 'Target terkena. Tekan Main lagi untuk mengulang.'
    : 'Putar cermin sampai laser mengenai target.';
  const rows: readonly { label: string; value: string }[] = [
    { label: 'Level', value: `${state.levelIndex + 1} / ${LEVEL_COUNT}` },
    { label: 'Langkah', value: formatNumber(state.moves) },
    { label: 'Cermin', value: `${mirrors}` },
    { label: 'Level selesai', value: `${state.solvedIds.length}` },
  ];

  return (
    <div
      ref={rootRef}
      className="pantul-root"
      data-cat="pikiran"
      data-calm={game.calm ? 'true' : 'false'}
      data-paused={paused ? 'true' : 'false'}
      data-solved={solved ? 'true' : 'false'}
      role="region"
      aria-label="Pantul, laser dan cermin"
    >
      <header className="pantul-head">
        <p className="pantul-kicker">Pikiran · Laser dan Cermin</p>
        <h2 className="pantul-title">Putar cermin untuk mengarahkan laser ke target.</h2>
        <p className="pantul-lede">
          Setiap cermin memantulkan sinar 90 derajat. Klik cermin untuk membalik kemiringannya dan cari susunan yang membuat
          laser sampai ke target.
        </p>
      </header>

      <div className="pantul-layout">
        <section className="pantul-main" aria-label="Papan dan kendali">
          <div className="pantul-meta-row">
            <p className="pantul-status">{status}</p>
            <div className="pantul-meta-actions" role="group" aria-label="Suara dan mulai ulang">
              <Button
                variant="secondary"
                className="pantul-icon-btn"
                aria-pressed={game.muted}
                aria-label={game.muted ? 'Nyalakan suara' : 'Matikan suara'}
                onClick={game.toggleMute}
              >
                {game.muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
              </Button>
              <Button variant="secondary" className="pantul-btn" aria-keyshortcuts="R" onClick={game.requestReset}>
                <RotateCcw size={16} aria-hidden="true" />
                Mulai ulang
              </Button>
            </div>
          </div>

          {solved ? <ResultPanel moves={state.moves} onNext={game.onNext} /> : null}

          <Beam
            level={level}
            orientations={state.orientations}
            cursor={game.cursor}
            shake={game.shake}
            disabled={locked}
            solved={solved}
            calm={game.calm}
            onMirrorClick={game.onMirrorClick}
          />

          {paused && !solved ? (
            <p className="pantul-paused" role="status">
              Dijeda. Tekan tombol jeda di bilah atas untuk melanjutkan pantulan.
            </p>
          ) : null}

          <p className="pantul-hint">{level.hint}</p>
        </section>

        <aside className="pantul-side" aria-label="Statistik, pilihan level, dan sumber gambar">
          <dl className="pantul-stats" aria-label="Statistik Pantul">
            {rows.map((item) => (
              <div key={item.label} className="pantul-stat">
                <dt className="pantul-stat-label">{item.label}</dt>
                <dd className="pantul-stat-value num">{item.value}</dd>
              </div>
            ))}
          </dl>

          <section className="pantul-picker" aria-labelledby="pantul-picker-title">
            <label id="pantul-picker-title" className="pantul-picker-title" htmlFor="pantul-level-select">
              Pilih level
            </label>
            <select
              id="pantul-level-select"
              className="pantul-select"
              value={state.levelIndex}
              onChange={(event) => game.onPick(Number.parseInt(event.target.value, 10))}
            >
              {LEVELS.map((item, index) => (
                <option key={item.id} value={index}>
                  {`${String(index + 1).padStart(2, '0')}. ${item.name}${state.solvedIds.includes(item.id) ? ' (selesai)' : ''}`}
                </option>
              ))}
            </select>
            <p className="pantul-picker-note">
              {`Level ${state.levelIndex + 1} dari ${LEVEL_COUNT}: ${level.name}.`}
            </p>
          </section>

          <section className="pantul-keys" aria-label="Pintasan papan ketik">
            <p className="pantul-keys-title">Pintasan</p>
            <ul className="pantul-keys-list">
              {SHORTCUTS.map((item) => (
                <li key={item.keys} className="pantul-key-item">
                  <kbd className="pantul-kbd">{item.keys}</kbd>
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </section>

          <div className="pantul-figure-card">
            <CoverFigure />
            <Button variant="ghost" className="pantul-guide-open" aria-keyshortcuts="?" onClick={game.openHelp}>
              <CircleQuestionMark size={16} aria-hidden="true" />
              Panduan
            </Button>
          </div>
        </aside>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">{game.announce}</p>

      <Modal open={game.helpOpen} title="Cara bermain Pantul" onClose={game.closeHelp}>
        <GuideBody onClose={game.closeHelp} />
      </Modal>

      <Modal open={game.confirmOpen} title="Mulai ulang pantulan?" onClose={game.cancelConfirm}>
        <ConfirmBody onCancel={game.cancelConfirm} onConfirm={game.resetNow} />
      </Modal>
    </div>
  );
}
