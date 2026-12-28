// Panduan, konfirmasi mulai ulang, panel hasil, dan sampul Pantul.
import { GameOver } from '../../components/game/GameOver';
import { Button } from '../../components/ui/Button';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import { useGameAsset } from '../../lib/useGameAsset';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';

const FALLBACK_META: GameMeta = {
  slug: 'laser-mirror-labyrinth',
  name: 'Pantul',
  tagline: 'Putar cermin, arahkan laser.',
  description: 'Putar cermin di papan agar sinar laser pantul sampai ke target.',
  category: 'pikiran',
  shell: 'studio',
  priority: 'B',
  batch: 4,
  cover: 'images/covers/laser-mirror-labyrinth.webp',
  duration: 'medium',
  controls: [{ action: 'Putar', keys: ['Klik'] }],
  addedAt: '2026-12-27',
  version: '2.0.0',
  hasAudio: true,
  supportsKeyboard: true,
  supportsTouch: true,
};

// Entri registry bisa belum membawa loader; META hanya dipakai untuk mencari sampul.
const META: GameMeta = GAMES.find((game) => game.meta.slug === 'laser-mirror-labyrinth')?.meta ?? FALLBACK_META;

export function CoverFigure() {
  const cover = useGameAsset(META, 'cover');
  if (!cover) return null;
  const href = creditHref(cover);
  const label = creditLabel(cover);
  return (
    <figure className="pantul-figure">
      <img
        className="pantul-figure-img"
        src={assetSrc(cover, 'cover')}
        alt="Berkas laser"
        width={1200}
        height={675}
        loading="lazy"
        decoding="async"
      />
      {label ? (
        <figcaption className="pantul-credit">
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
    <div className="pantul-guide">
      <p className="pantul-guide-lead">
        Laser memancar dari satu petak dan berjalan lurus sampai berhenti. Tugasmu memutar cermin di papan supaya sinar
        pantul berbelok dan mengenai target.
      </p>
      <CoverFigure />
      <ol className="pantul-guide-rules">
        <li>
          <strong>Sinar berjalan lurus.</strong> Laser bergerak petak demi petak ke arah pancarnya. Dinding dan tepi papan
          menghentikannya, dan target menyerap sinar.
        </li>
        <li>
          <strong>Cermin membelokkan 90 derajat.</strong> Cermin miring memantulkan sinar ke samping sesuai kemiringannya.
          Setiap cermin hanya punya dua posisi.
        </li>
        <li>
          <strong>Klik cermin untuk memutar.</strong> Satu klik membalik cermin: dari 45 derajat ke 135 derajat atau
          sebaliknya. Cermin bertanda 45 derajat berbentuk seperti garis miring kiri, cermin 135 derajat seperti garis miring
          kanan.
        </li>
        <li>
          <strong>Kena target.</strong> Level selesai saat sinar laser berhenti tepat di petak target. Tidak ada batas
          langkah, jadi coba-coba pun boleh.
        </li>
        <li>
          <strong>Dinding dan cermin tetap.</strong> Petak bergaris tebal tidak bisa ditembus. Bila sinar memutar tanpa
          ujung, putar salah satu cermin di jalurnya.
        </li>
      </ol>
      <p className="pantul-guide-note">
        Ada 20 level tangan dari papan 7 x 5 sampai 11 x 9. Semua level sudah diperiksa: selalu ada solusi dan tidak ada
        yang selesai di posisi awal.
      </p>
      <ul className="pantul-guide-keys">
        <li><span className="pantul-kbd">Panah</span> pilih cermin terdekat di arah itu</li>
        <li><span className="pantul-kbd">Enter</span> atau <span className="pantul-kbd">Spasi</span> putar cermin kursor</li>
        <li><span className="pantul-kbd">R</span> ulangi level</li>
        <li><span className="pantul-kbd">?</span> buka panduan ini</li>
        <li><span className="pantul-kbd">Klik</span> atau <span className="pantul-kbd">Ketuk</span> putar cermin mana pun</li>
      </ul>
      <p className="pantul-guide-foot">
        Posisi cermin, jumlah langkah, dan daftar level yang selesai tersimpan di peramban ini. Muat ulang halaman kapan saja
        untuk melanjutkan level yang sedang berjalan.
      </p>
      <Button variant="primary" className="pantul-guide-start" onClick={onClose}>Mulai memantulkan</Button>
    </div>
  );
}

interface ConfirmProps {
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmBody({ onCancel, onConfirm }: ConfirmProps) {
  return (
    <div className="pantul-confirm">
      <p>Semua cermin kembali ke posisi awal dan jumlah langkah direset.</p>
      <div className="pantul-confirm-actions">
        <Button variant="secondary" onClick={onCancel}>Batal</Button>
        <Button variant="primary" onClick={onConfirm}>Mulai ulang</Button>
      </div>
    </div>
  );
}

interface ResultProps {
  moves: number;
  onNext: () => void;
}

export function ResultPanel({ moves, onNext }: ResultProps) {
  return (
    <GameOver
      title="Laser kena"
      score={`${moves} langkah`}
      message="Cermin sudah pas. Lanjut ke level berikutnya."
      onRestart={onNext}
      restartLabel="Level berikutnya"
    />
  );
}
