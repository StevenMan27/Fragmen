// Panduan, konfirmasi mulai ulang, panel hasil, dan sampul Menara.
import { GameOver } from '../../components/game/GameOver';
import { Button } from '../../components/ui/Button';
import { formatNumber } from '../../engine/format';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import { useGameAsset } from '../../lib/useGameAsset';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';
import { DISCS, MIN_MOVES, PALETTE, formatTime } from './logic';

const FALLBACK_META: GameMeta = {
  slug: 'tower-of-hanoi-speedrun',
  name: 'Menara',
  tagline: 'Delapan cakram, tiga tiang, satu urutan.',
  description:
    'Pindahkan delapan cakram dari tiang kiri ke tiang kanan tanpa pernah menaruh cakram besar di atas yang lebih kecil.',
  category: 'pikiran',
  shell: 'studio',
  priority: 'B',
  batch: 4,
  cover: 'images/covers/tower-of-hanoi-speedrun.webp',
  controls: [
    { action: 'Pilih tiang', keys: ['1', '2', '3'] },
    { action: 'Pindah', keys: ['Enter'] },
  ],
  duration: 'quick',
  hasAudio: true,
  supportsKeyboard: true,
  supportsTouch: true,
  addedAt: '2026-12-27',
  version: '2.0.0',
};

// Entri registry bisa belum membawa loader; META hanya dipakai untuk mencari sampul.
const META: GameMeta = GAMES.find((game) => game.meta.slug === 'tower-of-hanoi-speedrun')?.meta ?? FALLBACK_META;

export function CoverFigure() {
  const cover = useGameAsset(META, 'cover');
  if (!cover) return null;
  const href = creditHref(cover);
  const label = creditLabel(cover);
  return (
    <figure className="menara-figure">
      <img
        className="menara-figure-img"
        src={assetSrc(cover, 'cover')}
        alt="Menara balok kayu"
        width={1200}
        height={675}
        loading="lazy"
        decoding="async"
      />
      {label ? (
        <figcaption className="menara-credit">
          {href ? (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {label}
            </a>
          ) : (
            <span>{label}</span>
          )}
        </figcaption>
      ) : null}
    </figure>
  );
}

export function GuideBody({ onClose }: { onClose: () => void }) {
  return (
    <div className="menara-guide">
      <p className="menara-guide-lead">
        Delapan cakram menumpuk di tiang kiri, dari yang terbesar di bawah sampai yang terkecil di atas. Tugasmu memindahkan
        seluruh tumpukan ke tiang kanan, satu cakram setiap langkah, tanpa pernah melanggar urutan ukuran.
      </p>
      <CoverFigure />
      <ol className="menara-guide-rules">
        <li>
          <strong>Satu cakram per langkah.</strong> Hanya cakram paling atas di sebuah tiang yang boleh diangkat.
        </li>
        <li>
          <strong>Klik tiang sumber, lalu tiang tujuan.</strong> Di layar sentuh, ketuk tiang sumber lalu tiang tujuan. Klik
          tiang sumber sekali lagi untuk membatalkan pilihan.
        </li>
        <li>
          <strong>Cakram kecil di atas yang besar.</strong> Cakram hanya boleh diletakkan di tiang kosong atau di atas cakram
          yang lebih besar. Angka di setiap cakram menunjukkan ukurannya, {DISCS} paling besar.
        </li>
        <li>
          <strong>Minimal {MIN_MOVES} langkah.</strong> Delapan cakram membutuhkan sedikitnya {MIN_MOVES} langkah untuk
          berpindah seluruhnya. Waktu mulai berjalan setelah langkah pertama yang sah.
        </li>
        <li>
          <strong>Selesai.</strong> Menara selesai saat seluruh {DISCS} cakram berada di tiang kanan. Rekor waktu dan rekor
          langkah disimpan terpisah.
        </li>
      </ol>
      <div className="menara-guide-palette" aria-label="Urutan warna cakram dari terkecil ke terbesar">
        {PALETTE.map((color) => (
          <span key={color.id} className="menara-guide-chip">
            <span className="menara-guide-swatch" style={{ background: color.bg }} aria-hidden="true" />
            {`${color.id} ${color.name}`}
          </span>
        ))}
      </div>
      <ul className="menara-guide-keys">
        <li><span className="menara-kbd">1</span> <span className="menara-kbd">2</span> <span className="menara-kbd">3</span> pilih tiang</li>
        <li><span className="menara-kbd">Enter</span> atau <span className="menara-kbd">Spasi</span> pindah atau pilih</li>
        <li><span className="menara-kbd">Esc</span> batalkan pilihan</li>
        <li><span className="menara-kbd">R</span> mulai ulang</li>
        <li><span className="menara-kbd">?</span> buka panduan ini</li>
      </ul>
      <p className="menara-guide-note">
        Posisi cakram, jumlah langkah, dan waktu tersimpan di peramban ini. Bila halaman dimuat ulang, menara dilanjutkan
        dari langkah terakhir.
      </p>
      <p className="menara-guide-foot">
        Warna setiap cakram tetap dari yang terkecil sampai terbesar: merah, oranye, kuning, hijau, toska, biru, ungu, merah
        muda.
      </p>
      <Button variant="primary" className="menara-guide-start" onClick={onClose}>Mulai memindahkan</Button>
    </div>
  );
}

interface ConfirmProps {
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmBody({ onCancel, onConfirm }: ConfirmProps) {
  return (
    <div className="menara-confirm">
      <p>Papan akan kembali ke posisi awal dan waktu direset. Rekor waktu dan langkah tetap tersimpan.</p>
      <div className="menara-confirm-actions">
        <Button variant="secondary" onClick={onCancel}>Batal</Button>
        <Button variant="primary" onClick={onConfirm}>Mulai ulang</Button>
      </div>
    </div>
  );
}

interface ResultProps {
  moves: number;
  elapsedMs: number;
  onRestart: () => void;
}

export function ResultPanel({ moves, elapsedMs, onRestart }: ResultProps) {
  return (
    <GameOver
      title="Menara selesai"
      score={formatTime(elapsedMs)}
      message={
        moves === MIN_MOVES
          ? `${MIN_MOVES} langkah, tepat di batas minimum.`
          : `${formatNumber(moves)} langkah, minimum ${MIN_MOVES} langkah.`
      }
      onRestart={onRestart}
      restartLabel="Main lagi"
    />
  );
}
