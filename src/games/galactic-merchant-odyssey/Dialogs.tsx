// Dialog dan kartu pembuka Kapal Dagang: panduan, reset, menang, bangkrut.
import { BookOpen, RotateCcw, Skull, Trophy } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { GameOver } from '../../components/game/GameOver';
import { Modal } from '../../components/ui/Modal';
import { formatNumber } from '../../engine/format';
import { assetSrc, creditHref, creditLabel, type AssetRef } from '../../lib/assets';
import { FUEL_PRICE, TIER_CAPACITY, WIN_CREDITS } from './types';

export function CoverCard({ cover, onHelp }: { cover: AssetRef | undefined; onHelp: () => void }) {
  const credit = cover ? creditLabel(cover) : null;
  const href = cover ? creditHref(cover) : null;
  return (
    <section className="dagang-intro" aria-label="Tentang Kapal Dagang">
      <div className="dagang-intro-copy">
        <p className="dagang-intro-kicker">Simulasi dagang antar bintang</p>
        <h2 className="dagang-intro-title">Beli murah di satu bintang, jual mahal di bintang lain.</h2>
        <p className="dagang-intro-text">
          Kumpulkan {formatNumber(WIN_CREDITS)} kredit untuk menutup rute. Pilih tujuan, isi bahan bakar,
          lalu putar modal lewat {TIER_CAPACITY.length} tingkat kargo. Perompak menunggu di sistem rawan.
        </p>
        <ul className="dagang-intro-list">
          <li><BookOpen size={15} aria-hidden="true" /> 20 sistem, 10 komoditas, harga berubah tiap hari.</li>
          <li><Skull size={15} aria-hidden="true" /> Semakin mahal kargo, semakin besar risiko dirampas.</li>
          <li><Trophy size={15} aria-hidden="true" /> Capai satu juta kredit untuk menutup rute.</li>
        </ul>
        <Button variant="secondary" onClick={onHelp} className="dagang-intro-btn">
          <BookOpen size={16} aria-hidden="true" /> Cara bermain
        </Button>
      </div>
      {cover ? (
        <figure className="dagang-intro-photo">
          <img
            className="dagang-intro-img"
            src={assetSrc(cover, 'cover')}
            alt={cover.alt}
            width={1200}
            height={675}
            loading="lazy"
            decoding="async"
          />
          {credit ? (
            <figcaption className="dagang-intro-cap">
              {href ? (
                <a className="dagang-intro-link" href={href} target="_blank" rel="noopener noreferrer">
                  {credit}
                </a>
              ) : (
                credit
              )}
            </figcaption>
          ) : null}
        </figure>
      ) : null}
    </section>
  );
}

export function HeroBanner({ asset }: { asset: AssetRef }) {
  const credit = creditLabel(asset);
  const href = creditHref(asset);
  return (
    <figure className="dagang-banner">
      <img className="dagang-banner-img" src={assetSrc(asset, 'hero')} alt={asset.alt} width={1920} height={823} decoding="async" />
      {credit ? (
        <figcaption className="dagang-banner-cap">
          {href ? (
            <a className="dagang-banner-link" href={href} target="_blank" rel="noopener noreferrer">
              {credit}
            </a>
          ) : (
            credit
          )}
        </figcaption>
      ) : null}
    </figure>
  );
}

export function GuideDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} title="Cara bermain Kapal Dagang" onClose={onClose}>
      <div className="dagang-guide">
        <p>Kamu kapten kapal dagang dengan 1.000 kredit. Setiap sistem punya harga sendiri yang bergeser tiap hari.</p>
        <ol className="dagang-guide-list">
          <li>Pilih sistem di peta, atau pakai panah kiri dan kanan untuk memutar pilihan.</li>
          <li>Beli barang murah di sistem industri, jual di sistem yang kekurangan barang itu.</li>
          <li>Isi bahan bakar sebelum berlayar. Perjalanan jauh memakan lebih banyak unit dan hari.</li>
          <li>Risiko perompak naik bila tujuan rawan dan kargo mahal. Serangan merampas kargo plus denda.</li>
          <li>Naikkan kargo dan tangki untuk memutar modal lebih besar.</li>
          <li>Capai {formatNumber(WIN_CREDITS)} kredit untuk menang. Kredit di bawah 50 tanpa kargo berarti bangkrut.</li>
        </ol>
        <p className="dagang-guide-keys">
          <kbd className="kbd">B</kbd> beli, <kbd className="kbd">S</kbd> jual, <kbd className="kbd">Enter</kbd> berlayar,
          <kbd className="kbd">R</kbd> mulai ulang, <kbd className="kbd">?</kbd> panduan.
          Bahan bakar {formatNumber(FUEL_PRICE)} kredit per unit.
        </p>
      </div>
    </Modal>
  );
}

export function ResetDialog({ open, onClose, onConfirm }: { open: boolean; onClose: () => void; onConfirm: () => void }) {
  return (
    <Modal open={open} title="Mulai rute dari awal?" onClose={onClose}>
      <div className="dagang-guide">
        <p>Semua kredit, kargo, bahan bakar, dan catatan pelayaran akan dihapus. Skor terbaik tetap disimpan.</p>
        <div className="dagang-dialog-actions">
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button variant="primary" onClick={onConfirm}>
            <RotateCcw size={16} aria-hidden="true" /> Ya, mulai ulang
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function WonDialog({ open, credits, onContinue, onRestart }: {
  open: boolean; credits: number; onContinue: () => void; onRestart: () => void;
}) {
  return (
    <Modal open={open} title="Satu juta kredit" onClose={onContinue}>
      <div className="dagang-guide dagang-won">
        <Trophy size={28} aria-hidden="true" />
        <p className="dagang-won-line">Satu juta kredit. Kamu raja rute.</p>
        <p className="dagang-won-note num">{formatNumber(credits)} kredit di buku. Lanjutkan untuk menembus batas, atau mulai rute baru.</p>
        <div className="dagang-dialog-actions">
          <Button variant="secondary" onClick={onRestart}>
            <RotateCcw size={16} aria-hidden="true" /> Mulai ulang
          </Button>
          <Button variant="primary" onClick={onContinue}>
            Lanjutkan bermain
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function BankruptDialog({ credits, best, onRestart }: { credits: number; best: number; onRestart: () => void }) {
  return (
    <GameOver
      title="Perusahaan bangkrut"
      score={`${formatNumber(credits)} kredit`}
      best={`${formatNumber(best)} kredit`}
      message="Kredit habis dan kargo kosong. Rute dagang menutup pintunya."
      onRestart={onRestart}
      restartLabel="Mulai rute baru"
    >
      <Skull size={24} aria-hidden="true" />
    </GameOver>
  );
}
