// Wilayah: sambungkan sisi kiri ke kanan di papan heksagon 7 x 7 sebelum komputer menyambungkan atas ke bawah.
import { useMemo, useRef } from 'react';
import { CircleQuestionMark, RotateCcw, Undo2, Volume2, VolumeX } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { formatNumber } from '../../engine/format';
import { Board } from './Board';
import { ConfirmBody, CoverFigure, GuideBody, ResultPanel } from './Dialogs';
import {
  CELL_COUNT,
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  DIFFICULTY_NOTES,
  lastMoveIndex,
  winningPath,
} from './logic';
import type { Difficulty } from './logic';
import { useWilayah } from './useWilayah';
import './wilayah.css';

const SHORTCUTS: readonly { keys: string; label: string }[] = [
  { keys: 'Panah', label: 'pilih sel' },
  { keys: 'Enter', label: 'taruh batu' },
  { keys: 'Z', label: 'batalkan' },
  { keys: 'R', label: 'ulangi' },
  { keys: '?', label: 'panduan' },
];

function countStones(board: readonly number[]): { human: number; ai: number } {
  let human = 0;
  let ai = 0;
  for (let index = 0; index < CELL_COUNT; index += 1) {
    const owner = board[index] ?? 0;
    if (owner === 1) human += 1;
    else if (owner === 2) ai += 1;
  }
  return { human, ai };
}

function readDifficulty(value: string): Difficulty {
  return value === 'pemula' || value === 'ahli' ? value : 'tangguh';
}

function statusText(
  winner: number,
  paused: boolean,
  turn: 0 | 1,
  thinking: boolean,
  difficulty: Difficulty,
): string {
  if (winner === 1) return 'Kamu menyambungkan sisi kiri ke kanan. Wilayah dikuasai.';
  if (winner === 2) return 'Komputer menyambungkan sisi atas ke bawah. Wilayah lepas.';
  if (winner === 3) return 'Papan penuh tanpa sambungan. Hasilnya seri.';
  if (paused) return 'Dijeda. Tekan tombol jeda di bilah atas untuk melanjutkan.';
  if (turn === 1 || thinking) return 'Komputer sedang berpikir.';
  return `Giliranmu. Klik sel kosong untuk menaruh batu, kesulitan ${DIFFICULTY_LABELS[difficulty]}.`;
}

export default function HexTerritoryCapture() {
  const rootRef = useRef<HTMLDivElement>(null);
  const game = useWilayah(rootRef);
  const { state, paused, cursor, thinking } = game;
  const over = state.winner !== 0;
  const locked = paused || over || thinking || state.turn !== 0;
  const stones = countStones(state.board);
  const winSet = useMemo(() => new Set<number>(winningPath(state.board)), [state.board]);
  const lastIndex = useMemo(() => lastMoveIndex(state), [state]);
  const status = statusText(state.winner, paused, state.turn, thinking, state.difficulty);
  const stats: readonly { label: string; value: string }[] = [
    { label: 'Kamu', value: formatNumber(state.wins.human) },
    { label: 'Komputer', value: formatNumber(state.wins.ai) },
    { label: 'Seri', value: formatNumber(state.wins.draws) },
    { label: 'Langkah', value: formatNumber(state.moves) },
    { label: 'Batu kamu', value: formatNumber(stones.human) },
    { label: 'Batu komputer', value: formatNumber(stones.ai) },
  ];

  return (
    <div
      ref={rootRef}
      className="wilayah-root"
      data-cat="pikiran"
      data-calm={game.calm ? 'true' : 'false'}
      data-paused={paused ? 'true' : 'false'}
      data-over={over ? 'true' : 'false'}
      data-turn={String(state.turn)}
      role="region"
      aria-label="Wilayah, rebut papan heksagon"
    >
      <header className="wilayah-head">
        <p className="wilayah-kicker">Pikiran · Rebut Wilayah</p>
        <h2 className="wilayah-title">Rebut wilayah lawan di papan heksagon.</h2>
        <p className="wilayah-lede">
          Taruh satu batu di sel kosong setiap giliran. Sambungkan sisi kirimu ke sisi kanan sebelum komputer menyambungkan
          sisi atas ke bawah, dan blokir rantai lawan di tengah jalan.
        </p>
      </header>

      <div className="wilayah-layout">
        <section className="wilayah-main" aria-label="Papan dan kendali">
          <div className="wilayah-meta">
            <p className="wilayah-status">{status}</p>
            <div className="wilayah-meta-actions" role="group" aria-label="Suara, batalkan, dan mulai ulang">
              <Button
                variant="secondary"
                className="wilayah-icon-btn"
                aria-pressed={game.muted}
                aria-label={game.muted ? 'Nyalakan suara' : 'Matikan suara'}
                onClick={game.toggleMute}
              >
                {game.muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
              </Button>
              <Button variant="secondary" className="wilayah-btn" aria-keyshortcuts="Z" disabled={!game.canUndo} onClick={game.onUndo}>
                <Undo2 size={16} aria-hidden="true" />
                Batalkan
              </Button>
              <Button variant="secondary" className="wilayah-btn" aria-keyshortcuts="R" onClick={game.requestReset}>
                <RotateCcw size={16} aria-hidden="true" />
                Mulai ulang
              </Button>
            </div>
          </div>

          <div className="wilayah-legend" aria-label="Legenda papan">
            <span className="wilayah-legend-item">
              <span className="wilayah-swatch" data-side="human" aria-hidden="true" />
              Kamu: sisi kiri ke kanan
            </span>
            <span className="wilayah-legend-item">
              <span className="wilayah-swatch" data-side="ai" aria-hidden="true" />
              Komputer: atas ke bawah
            </span>
          </div>

          <Board
            board={state.board}
            cursor={cursor}
            winSet={winSet}
            lastIndex={lastIndex}
            locked={locked}
            onCellClick={game.onCellClick}
            onCursor={game.onCursor}
          />

          {paused && !over ? (
            <p className="wilayah-paused" role="status">
              Dijeda. Tekan tombol jeda di bilah atas untuk melanjutkan pertandingan.
            </p>
          ) : null}

          {over ? <ResultPanel winner={state.winner} moves={state.moves} onRestart={game.onRestartMatch} /> : null}
        </section>

        <aside className="wilayah-side" aria-label="Statistik, kesulitan, dan sumber gambar">
          <dl className="wilayah-stats" aria-label="Statistik Wilayah">
            {stats.map((item) => (
              <div key={item.label} className="wilayah-stat">
                <dt className="wilayah-stat-label">{item.label}</dt>
                <dd className="wilayah-stat-value num">{item.value}</dd>
              </div>
            ))}
          </dl>

          <section className="wilayah-picker" aria-labelledby="wilayah-picker-title">
            <label id="wilayah-picker-title" className="wilayah-picker-title" htmlFor="wilayah-difficulty">
              Kesulitan
            </label>
            <select
              id="wilayah-difficulty"
              className="wilayah-select"
              value={state.difficulty}
              onChange={(event) => game.onDifficulty(readDifficulty(event.target.value))}
            >
              {DIFFICULTIES.map((item) => (
                <option key={item} value={item}>
                  {DIFFICULTY_LABELS[item]}
                </option>
              ))}
            </select>
            <p className="wilayah-picker-note">
              {`${DIFFICULTY_NOTES[state.difficulty]} Mengganti kesulitan memulai papan baru.`}
            </p>
          </section>

          <section className="wilayah-keys" aria-label="Pintasan papan ketik">
            <p className="wilayah-keys-title">Pintasan</p>
            <ul className="wilayah-keys-list">
              {SHORTCUTS.map((item) => (
                <li key={item.keys} className="wilayah-key-item">
                  <kbd className="wilayah-kbd">{item.keys}</kbd>
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </section>

          <div className="wilayah-figure-card">
            <CoverFigure />
            <Button variant="ghost" className="wilayah-guide-open" aria-keyshortcuts="?" onClick={game.openHelp}>
              <CircleQuestionMark size={16} aria-hidden="true" />
              Panduan
            </Button>
          </div>
        </aside>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">{game.announce}</p>

      <Modal open={game.helpOpen} title="Cara bermain Wilayah" onClose={game.closeHelp}>
        <GuideBody onClose={game.closeHelp} />
      </Modal>

      <Modal open={game.confirmOpen} title="Mulai ulang pertandingan?" onClose={game.cancelConfirm}>
        <ConfirmBody onCancel={game.cancelConfirm} onConfirm={game.resetNow} />
      </Modal>
    </div>
  );
}
