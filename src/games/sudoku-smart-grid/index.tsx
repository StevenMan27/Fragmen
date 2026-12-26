// Sembilan: sudoku dengan catatan pensil, sorotan otomatis, petunjuk terbatas, dan tiga tingkat kesulitan.
import { useState } from 'react';
import { useApp } from '../../app/providers/AppProvider';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { useSound } from '../../engine/sound';
import { Keypad, NewGameButtons, ResultPanel, StatsStrip, StatusStrip } from './Keypad';
import { Confetti, SudokuGrid } from './SudokuGrid';
import { DIFFICULTY_LABEL, DIFFICULTY_NOTE, MAX_HINTS } from './generator';
import type { Flags } from './generator';
import { cellWord, useSembilan } from './useSembilan';
import './sembilan.css';

// Papan yang sudah dibuka menampilkan solusi tanpa tanda salah.
const NONE: Flags = Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => false));

const SHORTCUTS: readonly { keys: readonly string[]; sep: string; label: string }[] = [
  { keys: ['Panah'], sep: '', label: 'pindah kotak' },
  { keys: ['1', '9'], sep: '-', label: 'isi angka' },
  { keys: ['N'], sep: '', label: 'mode catatan' },
  { keys: ['H'], sep: '', label: 'petunjuk' },
  { keys: ['Backspace'], sep: '', label: 'hapus' },
  { keys: ['Ctrl', 'Z'], sep: '+', label: 'undo' },
];

export default function SudokuSmartGrid() {
  const { reducedMotion } = useApp();
  const sound = useSound();
  const game = useSembilan(sound, reducedMotion);
  const [helpOpen, setHelpOpen] = useState(false);
  const { state, playing } = game;
  const [sr, sc] = state.selected;
  const selected = cellWord(sr, sc, state.values[sr]?.[sc] ?? 0, state.notes[sr]?.[sc] ?? []);

  return (
    <div ref={game.rootRef} className="sg-root" data-cat="pikiran" role="application" aria-label="Sembilan, sudoku sembilan kali sembilan">
      <header className="sg-head">
        <p className="sg-kicker">Sudoku · tiga tingkat</p>
        <h2 className="sg-title">Delapan puluh satu kotak, satu solusi.</h2>
        <p className="sg-lede">Isi tiap baris, kolom, dan kotak dengan angka 1 sampai 9 tanpa ada yang kembar. Catat kandidat dengan mode pensil, minta petunjuk saat macet, dan tiga kesalahan membuka solusinya.</p>
      </header>

      <div className="sg-layout">
        <section className="sg-board-col" aria-label="Papan permainan">
          <div className="sg-meta">
            <p className="sg-current">
              <span className="sg-level-tag">Tingkat</span>
              <strong className="sg-current-name">{DIFFICULTY_LABEL[state.difficulty]}</strong>
              <span className="sg-level-note">{DIFFICULTY_NOTE[state.difficulty]}</span>
            </p>
            <NewGameButtons difficulty={state.difficulty} onNewGame={game.startNew} busy={game.busy} />
          </div>
          <div className="sg-board-wrap">
            <SudokuGrid
              values={game.shown.values}
              given={state.given}
              notes={state.notes}
              wrong={state.status === 'lost' ? NONE : game.wrong}
              revealed={game.shown.revealed}
              selected={state.selected}
              lastMove={state.lastMove}
              shakeKey={state.shakeKey}
              status={state.status}
              onSelect={game.selectCell}
            />
            {state.status === 'won' ? <Confetti pieces={game.confetti} /> : null}
            {playing ? null : <p className={state.status === 'won' ? 'sg-badge is-won' : 'sg-badge is-lost'} role="status">{state.status === 'won' ? 'Selesai' : 'Solusi dibuka'}</p>}
          </div>
          <p className="sg-selected">{selected}</p>
          <StatusStrip elapsed={state.elapsed} mistakes={state.mistakes} hintsLeft={state.hintsLeft} filled={game.filled} />
        </section>

        <aside className="sg-side" aria-label="Kontrol dan hasil">
          {playing ? (
            <Keypad
              remaining={game.remaining}
              noteMode={state.noteMode}
              hintsLeft={state.hintsLeft}
              canUndo={state.history.length > 0}
              playing={playing}
              onDigit={game.onDigit}
              onToggleNoteMode={game.onToggleNoteMode}
              onErase={game.onErase}
              onHint={game.onHint}
              onUndo={game.onUndo}
            />
          ) : (
            <ResultPanel
              status={state.status}
              elapsed={state.elapsed}
              difficulty={state.difficulty}
              isRecord={state.status === 'won' && (state.stats.best[state.difficulty] ?? 0) === state.elapsed}
              stats={state.stats}
              onNewGame={game.startNew}
            />
          )}
          <div className="sg-keys">
            <p className="sg-keys-title">Pintasan</p>
            <ul className="sg-keys-list">
              {SHORTCUTS.map((item) => (
                <li key={item.label}>
                  {item.keys.map((key, index) => (
                    <span key={key}>
                      {index > 0 ? item.sep : ''}
                      <kbd className="sg-kbd">{key}</kbd>
                    </span>
                  ))}{' '}
                  {item.label}
                </li>
              ))}
            </ul>
          </div>
          <StatsStrip stats={state.stats} current={state.difficulty} />
          <div className="sg-foot">
            <Button variant="ghost" onClick={() => setHelpOpen(true)}>Cara bermain</Button>
          </div>
        </aside>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">{game.announce}</p>
      {game.busy ? <p className="sg-busy" role="status">Menyiapkan puzzle...</p> : null}

      <Modal open={helpOpen} title="Cara bermain Sembilan" onClose={() => setHelpOpen(false)}>
        <div className="sg-help">
          <p>Setiap baris, kolom, dan kotak 3x3 harus berisi angka 1 sampai 9 tepat satu kali. Angka gelap adalah petunjuk awal dan tidak bisa diubah.</p>
          <ul className="sg-help-list">
            <li><strong>Pilih kotak</strong> dengan klik, ketuk, atau tombol panah.</li>
            <li><strong>Isi angka</strong> lewat tombol angka atau tombol 1 sampai 9. Angka yang salah ditandai silang dan dihitung sebagai kesalahan.</li>
            <li><strong>Catatan pensil</strong> aktif lewat tombol N atau tombol Catatan. Angka ditulis kecil sebagai kandidat, dan angka yang sama dicoret dari catatan kotak kawan.</li>
            <li><strong>Petunjuk</strong> mengisi satu kotak terpilih, maksimal {MAX_HINTS} kali per puzzle.</li>
            <li><strong>Tiga kesalahan</strong> membuka solusi dan mengakhiri puzzle.</li>
          </ul>
          <p>Waktu terbaik disimpan terpisah untuk tingkat Mudah, Sedang, dan Sulit. Papan dan timer tetap ada saat halaman dimuat ulang.</p>
        </div>
      </Modal>
    </div>
  );
}
