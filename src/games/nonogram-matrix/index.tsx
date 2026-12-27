// Pola: nonogram dengan petunjuk baris dan kolom, papan 10 kali 10 dan 15 kali 15.
import { useMemo, useRef } from 'react';
import { Check, CircleQuestionMark, Pencil, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { formatNumber } from '../../engine/format';
import { ConfirmBody, CoverFigure, GuideBody, ResultPanel } from './Dialogs';
import { PolaBoard } from './PolaBoard';
import { PUZZLES, SIZES, colClues, formatTime, lineStatus, puzzlesBySize, rowClues, solutionOf } from './logic';
import type { BoardSize, PointerMode } from './logic';
import { usePola } from './usePola';
import './pola.css';

const SHORTCUTS: readonly { keys: string; label: string }[] = [
  { keys: 'Panah', label: 'pindah sel' },
  { keys: 'Spasi', label: 'isi atau kosongkan' },
  { keys: 'X', label: 'tandai silang' },
  { keys: 'Backspace', label: 'kosongkan sel' },
  { keys: '1 2', label: 'mode kuas' },
  { keys: 'R', label: 'pola baru' },
  { keys: '?', label: 'panduan' },
];

const SIZE_LABELS: Readonly<Record<BoardSize, string>> = { 10: '10 x 10', 15: '15 x 15' };

const MODES: readonly { id: PointerMode; label: string; hint: string }[] = [
  { id: 'fill', label: 'Isi', hint: '1' },
  { id: 'mark', label: 'Tandai X', hint: '2' },
];

export default function NonogramMatrix() {
  const rootRef = useRef<HTMLDivElement>(null);
  const game = usePola(rootRef);
  const { state, puzzle, solved } = game;
  const size = state.size;
  const picker = puzzlesBySize(size);
  const solution = solutionOf(puzzle);
  const rows = useMemo(() => rowClues(solution), [solution]);
  const cols = useMemo(() => colClues(solution), [solution]);
  const filled = state.cells.reduce((sum, row) => sum + row.filter((value) => value === 1).length, 0);
  const total = size * size;
  const doneLines =
    rows.filter((clue, r) => lineStatus(clue, state.cells[r] ?? []) === 'ok').length +
    cols.filter((clue, c) => lineStatus(clue, state.cells.map((row) => row[c] ?? 0)) === 'ok').length;
  const locked = game.paused || solved;
  const sideStats: readonly { label: string; value: string }[] = [
    { label: 'Waktu', value: formatTime(state.elapsedMs) },
    { label: 'Terisi', value: `${formatNumber(filled)} / ${formatNumber(total)}` },
    { label: 'Petunjuk selesai', value: `${formatNumber(doneLines)} / ${formatNumber(size * 2)}` },
    { label: 'Pola selesai', value: `${formatNumber(state.solvedIds.length)} / ${formatNumber(PUZZLES.length)}` },
  ];
  const pendingTitle =
    game.pending?.kind === 'size' ? 'Ganti ukuran papan?' : game.pending?.kind === 'puzzle' ? 'Ganti pola?' : 'Mulai pola baru?';
  // Label tombol konfirmasi mengikuti aksi yang diminta agar tidak menyesatkan.
  const confirmLabel =
    game.pending?.kind === 'size' ? 'Ganti ukuran' : game.pending?.kind === 'puzzle' ? 'Ganti pola' : 'Pola baru';

  return (
    <div
      ref={rootRef}
      className="pola-root"
      data-cat="pikiran"
      data-calm={game.calm ? 'true' : 'false'}
      data-paused={game.paused ? 'true' : 'false'}
      role="region"
      aria-label="Pola, nonogram petunjuk angka"
    >
      <header className="pola-head">
        <p className="pola-kicker">Pikiran · Nonogram</p>
        <h2 className="pola-title">Angka di tepi, gambar di tengah.</h2>
        <p className="pola-lede">
          Petunjuk di kiri dan atas papan menyebut panjang deret sel terisi pada tiap baris dan kolom. Warnai sel yang
          cocok, tandai yang pasti kosong, lalu buka gambar piksel yang tersembunyi.
        </p>
      </header>

      <div className="pola-layout">
        <section className="pola-main" aria-label="Papan dan kendali">
          <div className="pola-meta">
            <p className="pola-puzzle-name">
              {puzzle.name}
              <span className="pola-puzzle-size num">{SIZE_LABELS[size]}</span>
            </p>
            <div className="pola-meta-actions" role="group" aria-label="Pola baru, panduan, dan suara">
              <Button
                variant="secondary"
                className="pola-icon-btn"
                aria-pressed={game.muted}
                aria-label={game.muted ? 'Nyalakan suara' : 'Matikan suara'}
                onClick={game.toggleMute}
              >
                {game.muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
              </Button>
              <Button
                variant="secondary"
                className="pola-btn"
                aria-keyshortcuts="R"
                onClick={game.requestNew}
              >
                <RotateCcw size={16} aria-hidden="true" />
                Pola baru
              </Button>
            </div>
          </div>

          <PolaBoard
            puzzle={puzzle}
            cells={state.cells}
            cursor={game.cursor}
            solved={solved}
            onStrokeStart={game.onStrokeStart}
            onStrokeMove={game.onStrokeMove}
            onStrokeEnd={game.onStrokeEnd}
          />

          {game.paused && !solved ? (
            <p className="pola-paused" role="status">
              Dijeda. Tekan tombol jeda di bilah atas untuk melanjutkan pola ini.
            </p>
          ) : null}

          {solved ? (
            <ResultPanel puzzle={puzzle} elapsedMs={state.elapsedMs} onNext={game.nextFromResult} />
          ) : (
            <p className="pola-prompt">
              {game.mode === 'fill'
                ? 'Kuas isi aktif. Klik atau seret untuk mengisi; klik kanan menandai X.'
                : 'Kuas tanda aktif. Klik atau seret untuk memasang X; klik sel bertanda X sekali lagi untuk menghapusnya.'}
            </p>
          )}
          {size === 15 ? <p className="pola-scroll-hint">Di layar sempit, geser papan ke samping untuk melihat seluruh kolom.</p> : null}
        </section>

        <aside className="pola-side" aria-label="Kendali, statistik, daftar pola, dan sumber gambar">
          <section className="pola-control" aria-label="Ukuran dan mode kuas">
            <div className="pola-control-group">
              <p className="pola-control-title" id="pola-size-title">Ukuran papan</p>
              <div className="pola-seg" role="group" aria-labelledby="pola-size-title">
                {SIZES.map((option) => (
                  <button
                    key={option}
                    type="button"
                    className="pola-seg-btn"
                    aria-pressed={size === option}
                    disabled={game.paused}
                    onClick={() => game.requestSize(option)}
                  >
                    {SIZE_LABELS[option]}
                  </button>
                ))}
              </div>
            </div>
            <div className="pola-control-group">
              <p className="pola-control-title" id="pola-mode-title">Kuas klik dan seret</p>
              <div className="pola-seg" role="group" aria-labelledby="pola-mode-title">
                {MODES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="pola-seg-btn"
                    aria-pressed={game.mode === item.id}
                    aria-keyshortcuts={item.hint}
                    disabled={locked}
                    onClick={() => game.setBrushMode(item.id)}
                  >
                    {item.id === 'fill' ? <Pencil size={14} aria-hidden="true" /> : <X size={14} aria-hidden="true" />}
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="pola-picker" aria-labelledby="pola-picker-title">
            <h3 id="pola-picker-title" className="pola-picker-title">Pilih pola {SIZE_LABELS[size]}</h3>
            <ul className="pola-picker-list">
              {picker.map((item) => {
                const done = state.solvedIds.includes(item.id);
                const active = item.id === puzzle.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="pola-puzzle-btn"
                      aria-current={active ? 'true' : undefined}
                      disabled={game.paused}
                      onClick={() => game.requestPuzzle(item)}
                    >
                      <span className="pola-puzzle-text">{item.name}</span>
                      {done ? (
                        <span className="pola-puzzle-done">
                          <Check size={14} aria-hidden="true" />
                          <span className="sr-only">selesai</span>
                        </span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <dl className="pola-stats" aria-label="Statistik Pola">
            {sideStats.map((item) => (
              <div key={item.label} className="pola-stat">
                <dt className="pola-stat-label">{item.label}</dt>
                <dd className="pola-stat-value num">{item.value}</dd>
              </div>
            ))}
          </dl>

          <section className="pola-keys" aria-label="Pintasan papan ketik">
            <p className="pola-keys-title">Pintasan</p>
            <ul className="pola-keys-list">
              {SHORTCUTS.map((item) => (
                <li key={item.keys} className="pola-key-item">
                  <kbd className="pola-kbd">{item.keys}</kbd>
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </section>

          <div className="pola-figure-card">
            <CoverFigure />
            <Button variant="ghost" className="pola-guide-open" aria-keyshortcuts="?" onClick={game.openHelp}>
              <CircleQuestionMark size={16} aria-hidden="true" />
              Panduan
            </Button>
          </div>
        </aside>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">{game.announce}</p>

      <Modal open={game.helpOpen} title="Cara bermain Pola" onClose={game.closeHelp}>
        <GuideBody onClose={game.closeHelp} />
      </Modal>

      <Modal open={game.pending !== null} title={pendingTitle} onClose={game.cancelPending}>
        <ConfirmBody onCancel={game.cancelPending} onConfirm={game.confirmPending} confirmLabel={confirmLabel} />
      </Modal>
    </div>
  );
}
