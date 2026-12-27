// Sirkuit: teka-teki putar pipa 20 level di atas papan persegi, sambungkan semua ujung ke sumber daya.
import { useMemo, useRef } from 'react';
import { CircleQuestionMark, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { formatNumber } from '../../engine/format';
import { Board } from './Board';
import { ConfirmBody, CoverFigure, GuideBody, ResultPanel } from './Dialogs';
import { LEVELS, LEVEL_COUNT, poweredCells, rotatableCount } from './logic';
import { useSirkuit } from './useSirkuit';
import './sirkuit.css';

const SHORTCUTS: readonly { keys: string; label: string }[] = [
  { keys: 'Panah', label: 'pilih pipa' },
  { keys: 'Enter', label: 'putar pipa' },
  { keys: 'R', label: 'ulangi' },
  { keys: '?', label: 'panduan' },
];

export default function CircuitFlowConnect() {
  const rootRef = useRef<HTMLDivElement>(null);
  const game = useSirkuit(rootRef);
  const { state, level, solved, paused, cursor } = game;
  const locked = paused || solved;
  const powered = useMemo(() => poweredCells(level, state.rots), [level, state.rots]);
  const pipes = rotatableCount(level);
  const status = solved
    ? 'Semua pipa tersambung. Tekan Main lagi untuk mengulang.'
    : 'Putar pipa sampai tidak ada ujung yang terbuka.';
  const rows: readonly { label: string; value: string }[] = [
    { label: 'Level', value: `${formatNumber(state.levelIndex + 1)} / ${formatNumber(LEVEL_COUNT)}` },
    { label: 'Langkah', value: formatNumber(state.moves) },
    { label: 'Pipa', value: formatNumber(pipes) },
    { label: 'Level selesai', value: formatNumber(state.solvedIds.length) },
  ];

  return (
    <div
      ref={rootRef}
      className="sirkuit-root"
      data-cat="pikiran"
      data-calm={game.calm ? 'true' : 'false'}
      data-paused={paused ? 'true' : 'false'}
      data-solved={solved ? 'true' : 'false'}
      role="region"
      aria-label="Sirkuit, sambung pipa"
    >
      <header className="sirkuit-head">
        <p className="sirkuit-kicker">Pikiran · Sambung Pipa</p>
        <h2 className="sirkuit-title">Sambungkan semua ujung pipa, tanpa ada yang putus.</h2>
        <p className="sirkuit-lede">
          Setiap ketukan memutar satu pipa 90 derajat searah jarum jam. Arahkan semua ujung agar saling berhadapan, lalu
          alirkan daya dari sumber ke seluruh papan.
        </p>
      </header>

      <div className="sirkuit-layout">
        <section className="sirkuit-main" aria-label="Papan dan kendali">
          <div className="sirkuit-meta">
            <p className="sirkuit-status">{status}</p>
            <div className="sirkuit-meta-actions" role="group" aria-label="Suara dan mulai ulang">
              <Button
                variant="secondary"
                className="sirkuit-icon-btn"
                aria-pressed={game.muted}
                aria-label={game.muted ? 'Nyalakan suara' : 'Matikan suara'}
                onClick={game.toggleMute}
              >
                {game.muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
              </Button>
              <Button variant="secondary" className="sirkuit-btn" aria-keyshortcuts="R" onClick={game.requestReset}>
                <RotateCcw size={16} aria-hidden="true" />
                Mulai ulang
              </Button>
            </div>
          </div>

          <p className="sirkuit-level-name">
            <span className="sirkuit-level-label">{`Level ${String(state.levelIndex + 1).padStart(2, '0')}`}</span>
            <span className="sirkuit-level-title">{level.name}</span>
          </p>

          <Board
            level={level}
            rots={state.rots}
            powered={powered}
            cursor={cursor}
            locked={locked}
            solved={solved}
            shake={game.shake}
            onTileClick={game.onTileClick}
          />

          {paused && !solved ? (
            <p className="sirkuit-paused" role="status">
              Dijeda. Tekan tombol jeda di bilah atas untuk melanjutkan sirkuit.
            </p>
          ) : null}

          <p className="sirkuit-hint">{level.hint}</p>

          {solved ? <ResultPanel moves={state.moves} rotatable={pipes} onRestart={game.onNext} /> : null}
        </section>

        <aside className="sirkuit-side" aria-label="Statistik, pilihan level, dan sumber gambar">
          <dl className="sirkuit-stats" aria-label="Statistik Sirkuit">
            {rows.map((item) => (
              <div key={item.label} className="sirkuit-stat">
                <dt className="sirkuit-stat-label">{item.label}</dt>
                <dd className="sirkuit-stat-value num">{item.value}</dd>
              </div>
            ))}
          </dl>

          <section className="sirkuit-picker" aria-labelledby="sirkuit-picker-title">
            <label id="sirkuit-picker-title" className="sirkuit-picker-title" htmlFor="sirkuit-level-select">
              Pilih level
            </label>
            <select
              id="sirkuit-level-select"
              className="sirkuit-select"
              value={state.levelIndex}
              onChange={(event) => game.onPickLevel(Number(event.target.value))}
            >
              {LEVELS.map((item, index) => (
                <option key={item.id} value={index}>
                  {`${String(index + 1).padStart(2, '0')}. ${item.name}${state.solvedIds.includes(item.id) ? ' (selesai)' : ''}`}
                </option>
              ))}
            </select>
            <p className="sirkuit-picker-note">
              {`${formatNumber(state.solvedIds.length)} dari ${formatNumber(LEVEL_COUNT)} level sudah pernah disambungkan.`}
            </p>
          </section>

          <section className="sirkuit-keys" aria-label="Pintasan papan ketik">
            <p className="sirkuit-keys-title">Pintasan</p>
            <ul className="sirkuit-keys-list">
              {SHORTCUTS.map((item) => (
                <li key={item.keys} className="sirkuit-key-item">
                  <kbd className="sirkuit-kbd">{item.keys}</kbd>
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </section>

          <div className="sirkuit-figure-card">
            <CoverFigure />
            <Button variant="ghost" className="sirkuit-guide-open" aria-keyshortcuts="?" onClick={game.openHelp}>
              <CircleQuestionMark size={16} aria-hidden="true" />
              Panduan
            </Button>
          </div>
        </aside>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">{game.announce}</p>

      <Modal open={game.helpOpen} title="Cara bermain Sirkuit" onClose={game.closeHelp}>
        <GuideBody onClose={game.closeHelp} />
      </Modal>

      <Modal open={game.confirmOpen} title="Mulai ulang sirkuit?" onClose={game.cancelConfirm}>
        <ConfirmBody onCancel={game.cancelConfirm} onConfirm={game.resetNow} />
      </Modal>
    </div>
  );
}
