// Panel Sembilan: tombol angka, alat catatan, petunjuk, undo, status, hasil, dan statistik.
import { Check, Eraser, Lightbulb, Pencil, Plus, Undo2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { formatDuration, formatNumber } from '../../engine/format';
import { DIFFICULTIES, DIFFICULTY_LABEL, MAX_HINTS, MAX_MISTAKES } from './generator';
import type { Difficulty, Stats, Status } from './generator';

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
const LIVES = [0, 1, 2] as const;

interface KeypadProps {
  remaining: readonly number[];
  noteMode: boolean;
  hintsLeft: number;
  canUndo: boolean;
  playing: boolean;
  onDigit: (digit: number) => void;
  onToggleNoteMode: () => void;
  onErase: () => void;
  onHint: () => void;
  onUndo: () => void;
}

export function Keypad({ remaining, noteMode, hintsLeft, canUndo, playing, onDigit, onToggleNoteMode, onErase, onHint, onUndo }: KeypadProps) {
  const disabled = !playing;
  return (
    <div className={noteMode ? 'sg-pad is-note' : 'sg-pad'}>
      <div className="sg-digits" role="group" aria-label="Pilih angka satu sampai sembilan">
        {DIGITS.map((digit) => {
          const left = remaining[digit - 1] ?? 0;
          const done = left <= 0;
          return (
            <button
              key={digit}
              type="button"
              className={done ? 'sg-digit is-done' : 'sg-digit'}
              aria-label={done ? `Angka ${digit}, sudah lengkap` : `Angka ${digit}, sisa ${formatNumber(left)}`}
              disabled={disabled || done}
              onClick={() => onDigit(digit)}
            >
              <span className="sg-digit-num" aria-hidden="true">{digit}</span>
              <span className="sg-digit-left" aria-hidden="true">{done ? <Check size={12} strokeWidth={3} /> : formatNumber(left)}</span>
            </button>
          );
        })}
      </div>

      <div className="sg-tools" role="group" aria-label="Alat catatan dan hapus">
        <Button variant="secondary" className={noteMode ? 'sg-tool is-on' : 'sg-tool'} aria-pressed={noteMode} disabled={disabled} aria-keyshortcuts="N" onClick={onToggleNoteMode}>
          <Pencil size={18} aria-hidden="true" />
          {noteMode ? 'Catatan: aktif' : 'Catatan'}
        </Button>
        <Button variant="secondary" className="sg-tool" disabled={disabled} aria-keyshortcuts="Backspace Delete" onClick={onErase}>
          <Eraser size={18} aria-hidden="true" />
          Hapus
        </Button>
      </div>

      <div className="sg-tools" role="group" aria-label="Petunjuk dan undo">
        <Button variant="secondary" className="sg-tool" disabled={disabled || hintsLeft <= 0} aria-keyshortcuts="H" onClick={onHint}>
          <Lightbulb size={18} aria-hidden="true" />
          Petunjuk ({formatNumber(hintsLeft)}/{formatNumber(MAX_HINTS)})
        </Button>
        <Button variant="secondary" className="sg-tool" disabled={disabled || !canUndo} aria-keyshortcuts="Control+Z" onClick={onUndo}>
          <Undo2 size={18} aria-hidden="true" />
          Undo
        </Button>
      </div>
    </div>
  );
}

interface NewGameProps {
  difficulty: Difficulty;
  onNewGame: (difficulty: Difficulty) => void;
  busy: boolean;
}

export function NewGameButtons({ difficulty, onNewGame, busy }: NewGameProps) {
  return (
    <div className="sg-levels" role="group" aria-label="Mulai puzzle baru sesuai tingkat kesulitan">
      {DIFFICULTIES.map((level) => (
        <Button key={level} variant={level === difficulty ? 'primary' : 'secondary'} className="sg-level" disabled={busy} onClick={() => onNewGame(level)}>
          <Plus size={16} aria-hidden="true" />
          {DIFFICULTY_LABEL[level]}
        </Button>
      ))}
    </div>
  );
}

interface StatusStripProps {
  elapsed: number;
  mistakes: number;
  hintsLeft: number;
  filled: number;
}

// Waktu memakai format menit:detik; nyawa kesalahan ditampilkan sebagai titik yang padam.
export function StatusStrip({ elapsed, mistakes, hintsLeft, filled }: StatusStripProps) {
  const livesLeft = MAX_MISTAKES - mistakes;
  return (
    <dl className="sg-status" aria-label="Status permainan">
      <div className="sg-stat">
        <dt className="sg-stat-label">Waktu</dt>
        <dd className="sg-stat-value num">{formatDuration(elapsed)}</dd>
      </div>
      <div className="sg-stat">
        <dt className="sg-stat-label">Kesalahan</dt>
        <dd className="sg-stat-value num">
          {formatNumber(mistakes)}/{formatNumber(MAX_MISTAKES)}
          <span className="sg-lives" aria-hidden="true">
            {LIVES.map((i) => (
              <span key={i} className={i < livesLeft ? 'sg-live' : 'sg-live is-used'} />
            ))}
          </span>
        </dd>
      </div>
      <div className="sg-stat">
        <dt className="sg-stat-label">Petunjuk</dt>
        <dd className="sg-stat-value num">{formatNumber(hintsLeft)}</dd>
      </div>
      <div className="sg-stat">
        <dt className="sg-stat-label">Terisi</dt>
        <dd className="sg-stat-value num">{formatNumber(filled)}/{formatNumber(81)}</dd>
      </div>
    </dl>
  );
}

interface ResultPanelProps {
  status: Status;
  elapsed: number;
  difficulty: Difficulty;
  isRecord: boolean;
  stats: Stats;
  onNewGame: (difficulty: Difficulty) => void;
}

export function ResultPanel({ status, elapsed, difficulty, isRecord, stats, onNewGame }: ResultPanelProps) {
  const best = stats.best[difficulty];
  const won = status === 'won';
  const label = DIFFICULTY_LABEL[difficulty];
  const level = label.toLowerCase();
  return (
    <section className={won ? 'sg-result is-won' : 'sg-result is-lost'} aria-labelledby="sg-result-title">
      <p className="sg-result-kicker">{won ? `Selesai, tingkat ${level}` : `Tiga kesalahan, tingkat ${level}`}</p>
      <h2 id="sg-result-title" className="sg-result-title">
        {won ? 'Delapan puluh satu kotak terisi benar.' : 'Solusi ditampilkan di papan.'}
      </h2>
      <p className="sg-result-text">
        {won
          ? isRecord
            ? `Waktu ${formatDuration(elapsed)}, rekor baru untuk tingkat ${level}.`
            : `Waktu ${formatDuration(elapsed)}. Waktu terbaikmu ${best > 0 ? formatDuration(best) : formatDuration(elapsed)}.`
          : 'Pelajari polanya sebentar, lalu mulai puzzle baru. Kesalahan tidak terbawa ke puzzle berikutnya.'}
      </p>
      <dl className="sg-result-stats">
        <div className="sg-result-stat">
          <dt className="sg-result-label">Waktu</dt>
          <dd className="sg-result-value num">{formatDuration(elapsed)}</dd>
        </div>
        <div className="sg-result-stat">
          <dt className="sg-result-label">Terbaik {label}</dt>
          <dd className="sg-result-value num">{best > 0 ? formatDuration(best) : '-'}</dd>
        </div>
        <div className="sg-result-stat">
          <dt className="sg-result-label">Menang</dt>
          <dd className="sg-result-value num">{formatNumber(stats.won)}/{formatNumber(stats.played)}</dd>
        </div>
      </dl>
      <NewGameButtons difficulty={difficulty} onNewGame={onNewGame} busy={false} />
    </section>
  );
}

interface StatsStripProps {
  stats: Stats;
  current: Difficulty;
}

export function StatsStrip({ stats, current }: StatsStripProps) {
  return (
    <dl className="sg-stats" aria-label="Statistik dan waktu terbaik">
      {DIFFICULTIES.map((level) => (
        <div key={level} className={level === current ? 'sg-stat-best is-current' : 'sg-stat-best'}>
          <dt className="sg-stat-label">Terbaik {DIFFICULTY_LABEL[level]}</dt>
          <dd className="sg-stat-value num">{stats.best[level] > 0 ? formatDuration(stats.best[level]) : '-'}</dd>
        </div>
      ))}
      <div className="sg-stat-best">
        <dt className="sg-stat-label">Menang</dt>
        <dd className="sg-stat-value num">{formatNumber(stats.won)}/{formatNumber(stats.played)}</dd>
      </div>
    </dl>
  );
}
