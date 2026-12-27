// Cetak Uang: cetak sebanyak mungkin, belanja aset, jangan sampai hiperinflasi.
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import { Banknote, CircleAlert, Flame, Printer } from 'lucide-react';
import { useApp } from '../../app/providers/AppProvider';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import { useGameAsset } from '../../lib/useGameAsset';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';
import { CFG, formatRupiah, printRate } from './economy';
import { AssetList, CollapsePanel, HelpDialog, Readout, ResetDialog, Toolbar } from './panel';
import { useCetak } from './useCetak';
import './printing-money.css';

const FALLBACK_META: GameMeta = {
  slug: 'printing-money',
  name: 'Cetak Uang',
  tagline: 'Semakin banyak, semakin tidak berharga.',
  description: '',
  category: 'kreasi',
  shell: 'studio',
  priority: 'A',
  batch: 2,
  cover: 'images/covers/printing-money.webp',
  hero: 'images/heroes/printing-money.webp',
  controls: [{ action: 'Cetak', keys: ['Spasi', 'Klik'] }],
  duration: 'medium',
  hasAudio: true,
  supportsKeyboard: true,
  supportsTouch: true,
  addedAt: '2026-12-27',
  version: '1.0.0',
};

const META: GameMeta = GAMES.find((game) => game.meta.slug === 'printing-money')?.meta ?? FALLBACK_META;

const PARTICLES = [0, 1, 2, 3, 4, 5, 6, 7];

function isHoldKey(event: { key: string }): boolean {
  return event.key === ' ' || event.key === 'Spacebar' || event.key === 'Enter';
}

export default function PrintingMoney() {
  const { reducedMotion } = useApp();
  const cover = useGameAsset(META, 'cover');
  const cetak = useCetak();
  const { state, printing, hyper, collapsed, ratio } = cetak;
  const creditText = cover ? creditLabel(cover) : null;
  const creditLink = cover ? creditHref(cover) : null;
  const secondsLeft = Math.max(0, Math.ceil(CFG.COLLAPSE_SECONDS * (1 - ratio)));

  const holdProps = {
    onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      cetak.startPrinting();
    },
    onPointerUp: cetak.stopPrinting,
    onPointerCancel: cetak.stopPrinting,
    onLostPointerCapture: cetak.stopPrinting,
    onKeyDown: (event: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (!isHoldKey(event)) return;
      event.preventDefault();
      if (!event.repeat) cetak.startPrinting();
    },
    onKeyUp: (event: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (!isHoldKey(event)) return;
      event.preventDefault();
      cetak.stopPrinting();
    },
  };

  return (
    <div
      ref={cetak.rootRef}
      className="cetak-root"
      role="application"
      aria-label="Cetak Uang, simulasi bank sentral"
      data-cat="kreasi"
      data-printing={printing ? 'true' : 'false'}
      data-hyper={hyper ? 'true' : 'false'}
      data-calm={reducedMotion ? 'true' : 'false'}
    >
      <header className="cetak-head">
        <div className="cetak-head-copy">
          <p className="cetak-kicker">Cetak Uang</p>
          <h2 className="cetak-title">
            {collapsed ? 'Uangmu tidak berharga.' : hyper ? 'Hiperinflasi meledak.' : 'Cetak sebanyak mungkin, jaga harganya.'}
          </h2>
          <p className="cetak-sub">{cetak.notice}</p>
        </div>
        <Toolbar muted={cetak.muted} onMute={cetak.toggleMute} onHelp={cetak.openHelp} onReset={cetak.openReset} />
      </header>

      <div className="cetak-grid">
        <div className="cetak-main">
          <section className="cetak-stage" aria-label="Mesin cetak uang">
            {cover ? (
              <figure className="cetak-machine">
                <img
                  className="cetak-machine-img"
                  src={assetSrc(cover, 'cover')}
                  alt={cover.alt}
                  width={1200}
                  height={675}
                  decoding="async"
                />
                {creditText ? (
                  <figcaption className="cetak-machine-credit">
                    {creditLink ? (
                      <a href={creditLink} target="_blank" rel="noreferrer noopener">
                        {creditText}
                      </a>
                    ) : (
                      creditText
                    )}
                  </figcaption>
                ) : null}
              </figure>
            ) : (
              <div className="cetak-machine cetak-machine-fallback" aria-hidden="true">
                <Printer size={36} />
              </div>
            )}

            {printing && !reducedMotion ? (
              <div className="cetak-fly" aria-hidden="true">
                {PARTICLES.map((index) => (
                  <span key={index} className="cetak-fly-note" data-index={index} />
                ))}
              </div>
            ) : null}

            {collapsed ? (
              <CollapsePanel state={state} onReset={cetak.openReset} />
            ) : (
              <>
                <button
                  type="button"
                  className="cetak-print"
                  aria-label="Tahan untuk mencetak uang"
                  aria-keyshortcuts="Spasi"
                  {...holdProps}
                >
                  {hyper ? <Flame size={28} aria-hidden="true" /> : <Banknote size={28} aria-hidden="true" />}
                  <span className="cetak-print-text">
                    <span className="cetak-print-title">{printing ? 'Mesin berjalan' : 'Tahan untuk cetak'}</span>
                    <span className="cetak-print-sub num">
                      {formatRupiah(printRate(state.priceLevel))} per detik saat mesin menyala
                    </span>
                  </span>
                  <Printer size={24} aria-hidden="true" />
                </button>
                {hyper ? (
                  <div className="cetak-alarm" role="status">
                    <CircleAlert size={16} aria-hidden="true" />
                    <span className="cetak-alarm-text">
                      Hiperinflasi! Berhenti mencetak. Uang musnah dalam {secondsLeft} detik.
                    </span>
                    <span className="cetak-alarm-bar" aria-hidden="true">
                      <span className="cetak-alarm-fill" style={{ width: `${Math.round(ratio * 100)}%` }} />
                    </span>
                  </div>
                ) : (
                  <p className="cetak-hint">
                    Tahan <kbd className="kbd">Spasi</kbd> atau tahan tombol. Lepas untuk menghentikan mesin.
                  </p>
                )}
              </>
            )}
          </section>

          <Readout state={state} printing={printing} />
        </div>

        <AssetList state={state} onBuy={cetak.buy} />
      </div>

      <p className="cetak-shortcuts">
        <kbd className="kbd">Spasi</kbd> tahan untuk cetak
        <span aria-hidden="true"> · </span>
        <kbd className="kbd">R</kbd> reset
        <span aria-hidden="true"> · </span>
        <kbd className="kbd">?</kbd> bantuan
        <span aria-hidden="true"> · </span>
        Klik aset untuk membeli
      </p>

      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {cetak.announce}
      </p>

      <HelpDialog open={cetak.helpOpen} onClose={cetak.closeModal} />
      <ResetDialog open={cetak.resetOpen} onClose={cetak.closeModal} onConfirm={cetak.reset} />
    </div>
  );
}
