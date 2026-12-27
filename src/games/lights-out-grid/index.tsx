// Padam: Lights Out 5 x 5 dengan tiga puluh teka-teki yang sudah diperiksa selalu bisa diselesaikan.
import { useRef } from 'react';
import { CircleQuestionMark, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { formatNumber } from '../../engine/format';
import { ConfirmBody, CoverFigure, GuideBody, ResultPanel } from './Dialogs';
import { Grid } from './Grid';
import { PUZZLES, PUZZLE_COUNT, puzzleById } from './logic';
import { usePadam } from './usePadam';
import './padam.css';

const SHORTCUTS: readonly { keys: string; label: string }[] = [
  { keys: 'Panah', label: 'gerakkan kursor' },
  { keys: 'Enter / Spasi', label: 'tekan kotak kursor' },
  { keys: 'Klik', label: 'tekan kotak mana pun' },
  { keys: 'R', label: 'teka-teki berikutnya' },
  { keys: '?', label: 'panduan' },
];

export default function LightsOutGrid() {
  const rootRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const game = usePadam(rootRef);
  const { state, puzzle, solved, paused, fresh } = game;
  const locked = paused || solved;
  const puzzleName = puzzle?.name ?? 'Teka-teki';
  const rows: readonly { label: string; value: string }[] = [
    { label: 'Lampu menyala', value: formatNumber(game.litCount) },
    { label: 'Langkah', value: formatNumber(state.moves) },
    { label: 'Teka-teki selesai', value: `${formatNumber(game.solvedCount)}/${formatNumber(PUZZLE_COUNT)}` },
  ];
  const prompt = solved
    ? `Semua lampu padam dalam ${formatNumber(state.moves)} langkah.`
    : paused
      ? 'Dijeda. Tekan tombol jeda di bilah atas untuk melanjutkan.'
      : `Kursor di baris ${state.cursor.r + 1}, kolom ${state.cursor.c + 1}. Tekan Enter atau klik kotak untuk mengubahnya.`;

  return (
    <div
      ref={rootRef}
      className="padam-root"
      data-cat="pikiran"
      data-calm={game.calm ? 'true' : 'false'}
      data-paused={paused ? 'true' : 'false'}
      data-solved={solved ? 'true' : 'false'}
      role="region"
      aria-label="Padam, matikan semua lampu"
    >
      <header className="padam-head">
        <p className="padam-kicker">Pikiran · Logika lampu</p>
        <h2 className="padam-title">Matikan semua lampu.</h2>
        <p className="padam-lede">
          Tekan satu kotak, dan kotak itu bersama keempat tetangganya berganti keadaan. Cari tekanan yang membuat seluruh papan
          5 kali 5 gelap.
        </p>
      </header>

      <div className="padam-layout">
        <section className="padam-main" aria-label="Papan dan kendali">
          <div className="padam-meta">
            <p className="padam-puzzle-name">
              <span className="padam-puzzle-label">Teka-teki</span>
              <span className="padam-puzzle-title">{puzzleName}</span>
            </p>
            <div className="padam-meta-actions" role="group" aria-label="Teka-teki baru dan suara">
              <Button
                variant="secondary"
                className="padam-icon-btn"
                aria-pressed={game.muted}
                aria-label={game.muted ? 'Nyalakan suara' : 'Matikan suara'}
                onClick={game.toggleMute}
              >
                {game.muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
              </Button>
              <Button variant="secondary" className="padam-btn" aria-keyshortcuts="R" onClick={game.requestNew}>
                <RotateCcw size={16} aria-hidden="true" />
                Teka-teki baru
              </Button>
            </div>
          </div>

          {solved ? (
            <ResultPanel moves={state.moves} solvedCount={game.solvedCount} onRestart={game.onNextUnsolved} />
          ) : null}

          <Grid state={state} fresh={fresh} locked={locked} solved={solved} gridRef={gridRef} onPress={game.onPress} />

          <div className="padam-board-foot">
            <span className="padam-pill">
              <span className="padam-pill-dot" aria-hidden="true" />
              {formatNumber(game.litCount)} lampu menyala
            </span>
            <span className="padam-pill">
              {formatNumber(state.moves)} langkah
            </span>
          </div>

          {paused && !solved ? (
            <p className="padam-paused" role="status">
              Dijeda. Tekan tombol jeda di bilah atas untuk melanjutkan teka-teki ini.
            </p>
          ) : null}

          <p className="padam-prompt">{prompt}</p>
        </section>

        <aside className="padam-side" aria-label="Statistik, pilihan teka-teki, dan sumber gambar">
          <dl className="padam-stats" aria-label="Statistik Padam">
            {rows.map((item) => (
              <div key={item.label} className="padam-stat">
                <dt className="padam-stat-label">{item.label}</dt>
                <dd className="padam-stat-value num">{item.value}</dd>
              </div>
            ))}
          </dl>

          <section className="padam-picker" aria-labelledby="padam-picker-title">
            <label id="padam-picker-title" className="padam-picker-title" htmlFor="padam-puzzle-select">
              Pilih teka-teki
            </label>
            <select
              id="padam-puzzle-select"
              className="padam-select"
              value={state.puzzleId}
              onChange={(event) => game.onPickPuzzle(event.target.value)}
            >
              {PUZZLES.map((item, index) => (
                <option key={item.id} value={item.id}>
                  {`${String(index + 1).padStart(2, '0')}. ${item.name}${state.solvedIds.includes(item.id) ? ' (selesai)' : ''}`}
                </option>
              ))}
            </select>
            <p className="padam-picker-note">
              {puzzleById(state.puzzleId)?.name ?? 'Teka-teki'} adalah teka-teki ke-
              {formatNumber(PUZZLES.findIndex((item) => item.id === state.puzzleId) + 1)} dari {formatNumber(PUZZLE_COUNT)}.
            </p>
          </section>

          <section className="padam-keys" aria-label="Pintasan papan ketik">
            <p className="padam-keys-title">Pintasan</p>
            <ul className="padam-keys-list">
              {SHORTCUTS.map((item) => (
                <li key={item.keys} className="padam-key-item">
                  <kbd className="padam-kbd">{item.keys}</kbd>
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </section>

          <div className="padam-figure-card">
            <CoverFigure />
            <Button variant="ghost" className="padam-guide-open" aria-keyshortcuts="?" onClick={game.openHelp}>
              <CircleQuestionMark size={16} aria-hidden="true" />
              Panduan
            </Button>
          </div>
        </aside>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">{game.announce}</p>

      <Modal open={game.helpOpen} title="Cara bermain Padam" onClose={game.closeHelp}>
        <GuideBody onClose={game.closeHelp} />
      </Modal>

      <Modal open={game.confirmOpen} title="Mulai teka-teki baru?" onClose={game.cancelConfirm}>
        <ConfirmBody onCancel={game.cancelConfirm} onConfirm={game.confirmNew} />
      </Modal>
    </div>
  );
}
