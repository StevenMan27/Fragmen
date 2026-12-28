// Panduan, konfirmasi reset statistik, panel hasil, dan sampul Lingkar.
import { GameOver } from '../../components/game/GameOver';
import { Button } from '../../components/ui/Button';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import { useGameAsset } from '../../lib/useGameAsset';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';
import { gradeLabel } from './logic';

const FALLBACK_META: GameMeta = {
  slug: 'draw-a-perfect-circle',
  name: 'Lingkar',
  tagline: 'Satu garis, satu nyawa.',
  description: 'Gambar satu lingkaran dengan satu tarikan dan lihat seberapa dekat kamu dengan bentuk sempurna.',
  category: 'refleks',
  shell: 'studio',
  priority: 'B',
  batch: 5,
  cover: 'images/covers/draw-a-perfect-circle.webp',
  duration: 'quick',
  controls: [{ action: 'Gambar', keys: ['Seret', 'Sentuh'] }],
  addedAt: '2026-12-26',
  version: '2.0.0',
  hasAudio: true,
  supportsKeyboard: true,
  supportsTouch: true,
};

// Entri registry bisa belum membawa loader; META hanya dipakai untuk mencari sampul.
const META: GameMeta = GAMES.find((game) => game.meta.slug === 'draw-a-perfect-circle')?.meta ?? FALLBACK_META;

export function CoverFigure() {
  const cover = useGameAsset(META, 'cover');
  if (!cover) return null;
  const href = creditHref(cover);
  const label = creditLabel(cover);
  return (
    <figure className="lingkar-figure">
      <img
        className="lingkar-figure-img"
        src={assetSrc(cover, 'cover')}
        alt="Jangka menggambar lingkaran"
        width={1200}
        height={675}
        loading="lazy"
        decoding="async"
      />
      {label ? (
        <figcaption className="lingkar-credit">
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
    <div className="lingkar-guide">
      <p className="lingkar-guide-lead">
        Lingkar menilai seberapa bulat satu tarikan tanganmu. Gambar satu lingkaran penuh di kertas tanpa mengangkat jari,
        lalu lepas untuk melihat skornya dari 0 sampai 100.
      </p>
      <CoverFigure />
      <ol className="lingkar-guide-rules">
        <li>
          <strong>Satu tarikan, satu percobaan.</strong> Tekan di kertas, tarik satu putaran penuh, lalu lepas. Begitu
          dilepas, tarikan langsung dinilai.
        </li>
        <li>
          <strong>Dinilai dari kebulatan.</strong> Setiap titik diukur jaraknya ke titik pusat tarikan. Makin seragam
          jaraknya, makin tinggi skormu. Lingkaran sempurna bernilai 100.
        </li>
        <li>
          <strong>Terlalu pendek tidak dihitung.</strong> Tarikan yang belum mencapai 12 titik atau terlalu kecil
          dibersihkan tanpa menambah percobaan.
        </li>
        <li>
          <strong>Rekor tersimpan.</strong> Skor tertinggi dan jumlah percobaan disimpan di peramban ini. Skor 95 ke atas
          mendapat sebutan hampir sempurna.
        </li>
        <li>
          <strong>Papan ketik.</strong> Fokuskan kertas, lalu panah kiri dan kanan membelok 15 derajat dan maju, panah atas
          maju lurus, panah bawah mundur. Enter atau Spasi menilai, Escape membersihkan.
        </li>
        <li>
          <strong>Jeda dan reset.</strong> Bila tab disembunyikan atau permainan dijeda, tarikan yang belum selesai
          dibatalkan. Tekan R untuk mereset statistik setelah konfirmasi.
        </li>
      </ol>
      <ul className="lingkar-guide-keys">
        <li><span className="lingkar-kbd">Seret</span> gambar satu tarikan</li>
        <li><span className="lingkar-kbd">Panah</span> gambar dengan papan ketik</li>
        <li><span className="lingkar-kbd">Enter</span> atau <span className="lingkar-kbd">Spasi</span> nilai tarikan</li>
        <li><span className="lingkar-kbd">Esc</span> bersihkan kertas</li>
        <li><span className="lingkar-kbd">R</span> reset statistik</li>
        <li><span className="lingkar-kbd">?</span> buka panduan ini</li>
      </ul>
      <p className="lingkar-guide-foot">
        Rekor dan jumlah percobaan tersimpan di peramban ini. Kertas selalu mulai kosong saat halaman dimuat ulang.
      </p>
      <Button variant="primary" className="lingkar-guide-start" onClick={onClose}>Mulai menggambar</Button>
    </div>
  );
}

interface ConfirmProps {
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmBody({ onCancel, onConfirm }: ConfirmProps) {
  return (
    <div className="lingkar-confirm">
      <p>Rekor tertinggi dan jumlah percobaan akan dihapus.</p>
      <div className="lingkar-confirm-actions">
        <Button variant="secondary" onClick={onCancel}>Batal</Button>
        <Button variant="primary" onClick={onConfirm}>Reset statistik</Button>
      </div>
    </div>
  );
}

interface ResultProps {
  score: number;
  best: number;
  record: boolean;
  attempts: number;
  onRestart: () => void;
}

export function ResultPanel({ score, best, record, attempts, onRestart }: ResultProps) {
  const title = record ? 'Rekor baru' : gradeLabel(score);
  const message = record
    ? `Skor ${score} mengalahkan rekor sebelumnya. Percobaan ke-${attempts}. Tekan Coba lagi untuk membersihkan kertas.`
    : `Percobaan ke-${attempts}. Tekan Coba lagi atau seret di kertas untuk menggambar ulang.`;
  return (
    <GameOver
      title={title}
      score={`${score} / 100`}
      best={`${best} / 100`}
      message={message}
      onRestart={onRestart}
      restartLabel="Coba lagi"
    />
  );
}
