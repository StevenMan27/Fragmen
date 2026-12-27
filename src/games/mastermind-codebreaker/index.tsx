// Kode: Mastermind empat warna, sepuluh tebakan, dengan pin hitam dan putih yang jujur.
import { useRef } from 'react';
import { Check, CircleQuestionMark, Eraser, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { formatNumber } from '../../engine/format';
import { Board, Palette, Pin, pegStyle, releasePointerFocus } from './Board';
import { ConfirmBody, CoverFigure, GuideBody, ResultPanel } from './Dialogs';
import { MAX_GUESSES, PALETTE, PEG_COUNT } from './logic';
import { useKode } from './useKode';
import './kode.css';

const SHORTCUTS: readonly { keys: string; label: string }[] = [
  { keys: '1 sampai 6', label: 'pilih warna' },
  { keys: 'Enter', label: 'cek tebakan' },
  { keys: 'Backspace', label: 'hapus pin' },
  { keys: 'R', label: 'kode baru' },
  { keys: '?', label: 'panduan' },
];

export default function MastermindCodebreaker() {
  const rootRef = useRef<HTMLDivElement>(null);
  const game = useKode(rootRef);
  const { state } = game;
  const { status, guesses, current, stats } = state;
  const playing = status === 'playing';
  const locked = game.paused || !playing;
  const turn = Math.min(guesses.length + 1, MAX_GUESSES);
  const sideStats: readonly { label: string; value: string }[] = [
    { label: 'Dimainkan', value: formatNumber(stats.played) },
    { label: 'Menang', value: formatNumber(stats.won) },
    { label: 'Kalah', value: formatNumber(stats.lost) },
    { label: 'Terbaik', value: stats.best > 0 ? `${formatNumber(stats.best)} tebakan` : '-' },
  ];
  const prompt =
    current.length === 0
      ? 'Pilih warna dari palet atau tekan tombol 1 sampai 6.'
      : current.length < PEG_COUNT
        ? `Tinggal ${PEG_COUNT - current.length} slot lagi. Klik slot terisi untuk menggantinya.`
        : 'Empat slot terisi. Tekan Enter atau Cek tebakan.';

  return (
    <div
      ref={rootRef}
      className="kode-root"
      data-cat="pikiran"
      data-calm={game.calm ? 'true' : 'false'}
      data-paused={game.paused ? 'true' : 'false'}
      role="region"
      aria-label="Kode, tebak empat warna"
    >
      <header className="kode-head">
        <p className="kode-kicker">Pikiran · Deduksi warna</p>
        <h2 className="kode-title">Empat warna, sepuluh tebakan.</h2>
        <p className="kode-lede">
          Komputer menyimpan satu kode empat warna. Susun tebakan, baca pin hitam dan putihnya, lalu persempit kemungkinan
          sampai kodenya terbobol.
        </p>
      </header>

      <div className="kode-layout">
        <section className="kode-main" aria-label="Papan dan kendali">
          <div className="kode-meta">
            <p className="kode-turn">
              {playing
                ? `Tebakan ${formatNumber(turn)} dari ${formatNumber(MAX_GUESSES)}`
                : status === 'won'
                  ? 'Selesai, kode terbobol'
                  : 'Selesai, kode dibuka'}
            </p>
            <div className="kode-meta-actions" role="group" aria-label="Kode baru dan suara">
              <Button
                variant="secondary"
                className="kode-icon-btn"
                aria-pressed={game.muted}
                aria-label={game.muted ? 'Nyalakan suara' : 'Matikan suara'}
                onClick={game.toggleMute}
              >
                {game.muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
              </Button>
              <Button
                variant="secondary"
                className="kode-btn"
                aria-keyshortcuts="R"
                onClick={(event) => {
                  releasePointerFocus(event);
                  game.requestNew();
                }}
              >
                <RotateCcw size={16} aria-hidden="true" />
                Kode baru
              </Button>
            </div>
          </div>

          <Board state={state} calm={game.calm} shaking={game.shaking} onSlot={game.onSlot} />

          {game.paused && playing ? (
            <p className="kode-paused" role="status">
              Dijeda. Tekan tombol jeda di bilah atas untuk melanjutkan kode ini.
            </p>
          ) : null}

          {playing ? (
            <>
              <div className="kode-actions" role="group" aria-label="Aksi tebakan">
                <Button
                  variant="secondary"
                  className="kode-btn kode-btn-grow"
                  disabled={locked || current.length === 0}
                  aria-keyshortcuts="Backspace"
                  onClick={(event) => {
                    releasePointerFocus(event);
                    game.onRemove();
                  }}
                >
                  <Eraser size={16} aria-hidden="true" />
                  Hapus
                </Button>
                <Button
                  variant="primary"
                  className="kode-btn kode-btn-grow"
                  disabled={locked || current.length < PEG_COUNT}
                  aria-keyshortcuts="Enter"
                  onClick={(event) => {
                    releasePointerFocus(event);
                    game.onSubmit();
                  }}
                >
                  <Check size={16} aria-hidden="true" />
                  Cek tebakan
                </Button>
              </div>
              <Palette disabled={locked} onPick={game.onPick} />
              <p className="kode-prompt">{prompt}</p>
            </>
          ) : (
            <ResultPanel state={state} onRestart={game.confirmNew} />
          )}
        </section>

        <aside className="kode-side" aria-label="Statistik, aturan singkat, dan sumber gambar">
          <dl className="kode-stats" aria-label="Statistik Kode">
            {sideStats.map((item) => (
              <div key={item.label} className="kode-stat">
                <dt className="kode-stat-label">{item.label}</dt>
                <dd className="kode-stat-value num">{item.value}</dd>
              </div>
            ))}
          </dl>

          <section className="kode-info" aria-labelledby="kode-info-title">
            <h3 id="kode-info-title" className="kode-info-title">Membaca pin petunjuk</h3>
            <ul className="kode-legend">
              <li className="kode-legend-item">
                <Pin kind="black" />
                <span><strong>Hitam</strong> bertanda cek: warna benar, posisi benar.</span>
              </li>
              <li className="kode-legend-item">
                <Pin kind="white" />
                <span><strong>Putih</strong> bersetrip: warnanya ada, posisinya meleset.</span>
              </li>
              <li className="kode-legend-item">
                <Pin kind="empty" />
                <span><strong>Kosong</strong>: tidak ada petunjuk untuk pin itu.</span>
              </li>
            </ul>
            <div className="kode-swatches" role="group" aria-label="Enam warna palet">
              {PALETTE.map((peg) => (
                <span key={peg.id} className="kode-swatch" style={pegStyle(peg.id)}>
                  <span className="kode-swatch-letter" aria-hidden="true">{peg.letter}</span>
                  <span className="kode-swatch-name">{peg.name}</span>
                </span>
              ))}
            </div>
            <p className="kode-info-note">
              Pin dihitung per warna setelah pin hitam dicabut, jadi warna kembar di tebakan tidak diberi petunjuk ganda.
            </p>
          </section>

          <section className="kode-keys" aria-label="Pintasan papan ketik">
            <p className="kode-keys-title">Pintasan</p>
            <ul className="kode-keys-list">
              {SHORTCUTS.map((item) => (
                <li key={item.keys} className="kode-key-item">
                  <kbd className="kode-kbd">{item.keys}</kbd>
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </section>

          <div className="kode-figure-card">
            <CoverFigure />
            <Button variant="ghost" className="kode-guide-open" aria-keyshortcuts="?" onClick={game.openHelp}>
              <CircleQuestionMark size={16} aria-hidden="true" />
              Panduan
            </Button>
          </div>
        </aside>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">{game.announce}</p>

      <Modal open={game.helpOpen} title="Cara bermain Kode" onClose={game.closeHelp}>
        <GuideBody onClose={game.closeHelp} />
      </Modal>

      <Modal open={game.confirmOpen} title="Mulai kode baru?" onClose={game.cancelConfirm}>
        <ConfirmBody onCancel={game.cancelConfirm} onConfirm={game.confirmNew} />
      </Modal>
    </div>
  );
}
