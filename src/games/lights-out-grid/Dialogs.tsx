// Panduan, konfirmasi teka-teki baru, panel hasil, dan sampul Padam.
import { GameOver } from '../../components/game/GameOver';
import { Button } from '../../components/ui/Button';
import { formatNumber } from '../../engine/format';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import { useGameAsset } from '../../lib/useGameAsset';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';
import { PUZZLE_COUNT } from './logic';

const FALLBACK_META: GameMeta = {
  slug: 'lights-out-grid',
  name: 'Padam',
  tagline: 'Matikan semua, satu klik ubah lima.',
  description: 'Matikan semua lampu dengan menekan kotak yang mengubah tetangganya, dijamin selalu bisa selesai.',
  category: 'pikiran',
  shell: 'studio',
  priority: 'B',
  batch: 4,
  cover: 'images/covers/lights-out-grid.webp',
  duration: 'quick',
  controls: [{ action: 'Tekan kotak', keys: ['Klik', 'Ketuk'] }],
  addedAt: '2026-12-27',
  version: '2.0.0',
  hasAudio: true,
  supportsKeyboard: true,
  supportsTouch: true,
};

// Entri registry bisa belum membawa loader; META hanya dipakai untuk mencari sampul.
const META: GameMeta = GAMES.find((game) => game.meta.slug === 'lights-out-grid')?.meta ?? FALLBACK_META;

export function CoverFigure() {
  const cover = useGameAsset(META, 'cover');
  if (!cover) return null;
  const href = creditHref(cover);
  const label = creditLabel(cover);
  return (
    <figure className="padam-figure">
      <img
        className="padam-figure-img"
        src={assetSrc(cover, 'cover')}
        alt="Deretan bola lampu"
        width={1200}
        height={675}
        loading="lazy"
        decoding="async"
      />
      {label ? (
        <figcaption className="padam-credit">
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
    <div className="padam-guide">
      <p className="padam-guide-lead">
        Papan berisi 25 lampu. Tujuannya satu: padamkan semuanya. Setiap kotak yang kamu tekan mengubah dirinya sendiri dan
        keempat tetangganya yang menempel di atas, bawah, kiri, dan kanan.
      </p>
      <CoverFigure />
      <ol className="padam-guide-rules">
        <li>
          <strong>Tekan satu kotak.</strong> Kotak itu dan tetangga ortogonalnya berganti keadaan: menyala menjadi padam, padam
          menjadi menyala. Tepi papan tidak melingkar.
        </li>
        <li>
          <strong>Urutan tidak penting.</strong> Menekan dua kotak dengan urutan berbeda menghasilkan papan yang sama. Menekan
          kotak yang sama dua kali membatalkan tekanannya.
        </li>
        <li>
          <strong>Kejar dari atas.</strong> Untuk memadamkan lampu di baris paling atas, tekan kotak tepat di bawahnya. Lanjutkan
          baris demi baris sampai ke bawah.
        </li>
        <li>
          <strong>Semua padam.</strong> Teka-teki selesai saat tidak ada lagi lampu menyala. Setiap papan di bank ini butuh
          sedikitnya tiga tekanan.
        </li>
      </ol>
      <p className="padam-guide-note">
        Tidak semua susunan 5 x 5 bisa diselesaikan. Karena itu bank {PUZZLE_COUNT} teka-teki di sini dibuat dengan menekan
        beberapa kotak dari papan gelap, lalu diperiksa ulang dengan algoritme pengejar, jadi setiap papan pasti punya solusi.
      </p>
      <ul className="padam-guide-keys">
        <li><span className="padam-kbd">Panah</span> gerakkan kursor kotak</li>
        <li><span className="padam-kbd">Enter</span> atau <span className="padam-kbd">Spasi</span> tekan kotak kursor</li>
        <li><span className="padam-kbd">R</span> teka-teki berikutnya</li>
        <li><span className="padam-kbd">?</span> buka panduan ini</li>
        <li><span className="padam-kbd">Klik</span> atau <span className="padam-kbd">Ketuk</span> tekan kotak mana pun</li>
      </ul>
      <p className="padam-guide-foot">
        Papan, jumlah langkah, dan daftar teka-teki yang selesai tersimpan di peramban ini. Muat ulang halaman kapan saja untuk
        melanjutkan teka-teki yang sedang berjalan.
      </p>
      <Button variant="primary" className="padam-guide-start" onClick={onClose}>Mulai menekan</Button>
    </div>
  );
}

interface ConfirmProps {
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmBody({ onCancel, onConfirm }: ConfirmProps) {
  return (
    <div className="padam-confirm">
      <p>
        Tekanan di papan ini akan dibuang dan diganti teka-teki berikutnya yang belum selesai. Daftar teka-teki selesai tetap
        tersimpan.
      </p>
      <div className="padam-confirm-actions">
        <Button variant="secondary" onClick={onCancel}>Batal</Button>
        <Button variant="primary" onClick={onConfirm}>Teka-teki baru</Button>
      </div>
    </div>
  );
}

interface ResultProps {
  moves: number;
  solvedCount: number;
  onRestart: () => void;
}

export function ResultPanel({ moves, solvedCount, onRestart }: ResultProps) {
  const allDone = solvedCount >= PUZZLE_COUNT;
  return (
    <GameOver
      title="Semua padam"
      score={`${formatNumber(moves)} langkah`}
      message={
        allDone
          ? `Ke-${formatNumber(PUZZLE_COUNT)} teka-teki sudah selesai. Semua lampu di bank ini sudah pernah kamu padamkan.`
          : 'Tidak ada lampu yang tersisa. Lanjut ke teka-teki berikutnya yang belum selesai.'
      }
      onRestart={onRestart}
      restartLabel="Teka-teki berikutnya"
    />
  );
}
