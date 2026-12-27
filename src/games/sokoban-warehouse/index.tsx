// Gudang: Sokoban dengan tiga puluh level yang semuanya sudah diperiksa bisa diselesaikan.
import { useRef } from 'react';
import { CircleQuestionMark, RotateCcw, SkipForward, Undo2, Volume2, VolumeX } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { formatNumber } from '../../engine/format';
import { Board, DPad } from './Board';
import { CoverFigure, GuideBody, ResultPanel } from './Dialogs';
import { LEVELS, LEVEL_COUNT, levelAt } from './logic';
import { useGudang } from './useGudang';
import './gudang.css';

const SHORTCUTS: readonly { keys: string; label: string }[] = [
  { keys: 'Panah / WASD', label: 'berjalan satu ubin' },
  { keys: 'Z', label: 'urungkan langkah' },
  { keys: 'R', label: 'ulangi level' },
  { keys: 'N', label: 'level berikutnya' },
  { keys: 'Geser', label: 'geser jari di papan' },
  { keys: '?', label: 'panduan' },
];

export default function SokobanWarehouse() {
  const rootRef = useRef<HTMLDivElement>(null);
  const game = useGudang(rootRef);
  const { state, solved, paused } = game;
  const locked = paused || solved;
  const levelNumber = state.levelIndex + 1;
  const current = levelAt(state.levelIndex);
  const rows: readonly { label: string; value: string }[] = [
    { label: 'Level', value: `${formatNumber(levelNumber)}/${formatNumber(LEVEL_COUNT)}` },
    { label: 'Langkah', value: formatNumber(state.moves) },
    { label: 'Dorongan', value: formatNumber(state.pushes) },
    { label: 'Kotak di target', value: `${formatNumber(game.onTarget)}/${formatNumber(game.targets)}` },
  ];
  const prompt = solved
    ? `Semua kotak di target dalam ${formatNumber(state.moves)} langkah. Lanjut ke level berikutnya.`
    : paused
      ? 'Dijeda. Tekan tombol jeda di bilah atas untuk melanjutkan.'
      : `Kotak di target ${formatNumber(game.onTarget)} dari ${formatNumber(game.targets)}. Dorong sisanya tanpa terjepit di sudut.`;

  return (
    <div
      ref={rootRef}
      className="gudang-root"
      data-cat="pikiran"
      data-calm={game.calm ? 'true' : 'false'}
      data-paused={paused ? 'true' : 'false'}
      data-solved={solved ? 'true' : 'false'}
      role="region"
      aria-label="Gudang, sokoban kotak ke target"
    >
      <header className="gudang-head">
        <p className="gudang-kicker">Pikiran · Sokoban</p>
        <h2 className="gudang-title">Dorong semua kotak ke target.</h2>
        <p className="gudang-lede">
          Kamu hanya bisa mendorong, tidak menarik. Putari gudang, atur urutan dorongan, dan hindari sudut yang membuat kotak
          terkunci.
        </p>
      </header>

      <div className="gudang-layout">
        <section className="gudang-main" aria-label="Papan dan kendali">
          <div className="gudang-meta">
            <p className="gudang-level-name">
              <span className="gudang-level-label">Level {String(levelNumber).padStart(2, '0')}</span>
              <span className="gudang-level-title">{current.name}</span>
            </p>
            <span className="gudang-pill">
              <span className="gudang-pill-dot" aria-hidden="true" />
              {`${formatNumber(game.onTarget)}/${formatNumber(game.targets)} kotak di target`}
            </span>
          </div>

          {solved ? (
            <ResultPanel
              moves={state.moves}
              pushes={state.pushes}
              solvedCount={game.solvedCount}
              lastLevel={state.levelIndex >= LEVEL_COUNT - 1}
              onNext={game.onNext}
            />
          ) : null}

          <Board
            grid={state.grid}
            pulse={game.pulse}
            locked={locked}
            solved={solved}
            onPointerDown={game.onPointerDown}
            onPointerUp={game.onPointerUp}
            onPointerCancel={game.onPointerCancel}
          />

          <div className="gudang-meta-row">
            <span className="gudang-pill">{formatNumber(state.moves)} langkah</span>
            <span className="gudang-pill">{formatNumber(state.pushes)} dorongan</span>
            <span className="gudang-pill">{`${game.boxes} kotak`}</span>
          </div>

          <div className="gudang-controls" role="group" aria-label="Kendali level">
            <Button variant="secondary" className="gudang-btn" aria-keyshortcuts="Z" disabled={paused || !game.canUndo} onClick={game.onUndo}>
              <Undo2 size={16} aria-hidden="true" />
              Urungkan
            </Button>
            <Button variant="secondary" className="gudang-btn" aria-keyshortcuts="R" disabled={paused || (state.moves === 0 && !game.canUndo)} onClick={game.onReset}>
              <RotateCcw size={16} aria-hidden="true" />
              Ulangi
            </Button>
            <Button variant="primary" className="gudang-btn" aria-keyshortcuts="N" disabled={paused || !solved} onClick={game.onNext}>
              <SkipForward size={16} aria-hidden="true" />
              Level berikutnya
            </Button>
          </div>

          <DPad disabled={locked} canUndo={game.canUndo && !paused} onMove={game.onMove} onUndo={game.onUndo} />

          {paused && !solved ? (
            <p className="gudang-paused" role="status">
              Dijeda. Tekan tombol jeda di bilah atas untuk melanjutkan level ini.
            </p>
          ) : null}

          <p className="gudang-prompt">{prompt}</p>
        </section>

        <aside className="gudang-side" aria-label="Statistik, pilihan level, dan sumber gambar">
          <dl className="gudang-stats" aria-label="Statistik Gudang">
            {rows.map((item) => (
              <div key={item.label} className="gudang-stat">
                <dt className="gudang-stat-label">{item.label}</dt>
                <dd className="gudang-stat-value num">{item.value}</dd>
              </div>
            ))}
          </dl>

          <section className="gudang-picker" aria-labelledby="gudang-picker-title">
            <label id="gudang-picker-title" className="gudang-picker-title" htmlFor="gudang-level-select">
              Pilih level
            </label>
            <select
              id="gudang-level-select"
              className="gudang-select"
              value={state.levelIndex}
              onChange={(event) => game.onPick(Number(event.target.value))}
            >
              {LEVELS.map((item, index) => (
                <option key={item.id} value={index}>
                  {`${String(index + 1).padStart(2, '0')}. ${item.name}${state.solvedIds.includes(item.id) ? ' (selesai)' : ''}`}
                </option>
              ))}
            </select>
            <p className="gudang-picker-note">
              {`${formatNumber(game.solvedCount)} dari ${formatNumber(LEVEL_COUNT)} level sudah pernah dirapikan.`}
            </p>
          </section>

          <div className="gudang-figure-card">
            <CoverFigure />
            <p className="gudang-figure-note">Rapikan semua kardus sebelum gudang ditutup.</p>
            <div className="gudang-side-actions">
              <Button
                variant="secondary"
                className="gudang-btn"
                aria-pressed={game.muted}
                aria-label={game.muted ? 'Nyalakan suara' : 'Matikan suara'}
                onClick={game.toggleMute}
              >
                {game.muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
                Suara
              </Button>
              <Button variant="ghost" className="gudang-guide-open" aria-keyshortcuts="?" onClick={game.openHelp}>
                <CircleQuestionMark size={16} aria-hidden="true" />
                Panduan
              </Button>
            </div>
          </div>

          <section className="gudang-keys" aria-label="Pintasan papan ketik">
            <p className="gudang-keys-title">Pintasan</p>
            <ul className="gudang-keys-list">
              {SHORTCUTS.map((item) => (
                <li key={item.keys} className="gudang-key-item">
                  <kbd className="gudang-kbd">{item.keys}</kbd>
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">{game.announce}</p>

      <Modal open={game.helpOpen} title="Cara bermain Gudang" onClose={game.closeHelp}>
        <GuideBody onClose={game.closeHelp} />
      </Modal>
    </div>
  );
}
