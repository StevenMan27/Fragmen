// Panduan, panel hasil, dan sampul Gudang.
import { GameOver } from '../../components/game/GameOver';
import { Button } from '../../components/ui/Button';
import { formatNumber } from '../../engine/format';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import { useGameAsset } from '../../lib/useGameAsset';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';
import { LEVEL_COUNT } from './logic';

const FALLBACK_META: GameMeta = {
  slug: 'sokoban-warehouse',
  name: 'Gudang',
  tagline: 'Dorong kotak, jangan terjepit.',
  description: 'Dorong semua kotak ke target di gudang sempit dengan level yang dijamin bisa diselesaikan.',
  category: 'pikiran',
  shell: 'studio',
  priority: 'B',
  batch: 4,
  cover: 'images/covers/sokoban-warehouse.webp',
  duration: 'medium',
  controls: [{ action: 'Gerak', keys: ['Panah', 'WASD'] }, { action: 'Urungkan', keys: ['Z'] }],
  addedAt: '2026-12-27',
  version: '2.0.0',
  hasAudio: true,
  supportsKeyboard: true,
  supportsTouch: true,
};

// Entri registry bisa belum membawa loader; META hanya dipakai untuk mencari sampul.
const META: GameMeta = GAMES.find((game) => game.meta.slug === 'sokoban-warehouse')?.meta ?? FALLBACK_META;

export function CoverFigure() {
  const cover = useGameAsset(META, 'cover');
  if (!cover) return null;
  const href = creditHref(cover);
  const label = creditLabel(cover);
  return (
    <figure className="gudang-figure">
      <img
        className="gudang-figure-img"
        src={assetSrc(cover, 'cover')}
        alt="Kardus di gudang"
        width={1200}
        height={675}
        loading="lazy"
        decoding="async"
      />
      {label ? (
        <figcaption className="gudang-credit">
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
    <div className="gudang-guide">
      <p className="gudang-guide-lead">
        Gudang berisi kardus yang harus berpindah ke titik target. Kamu hanya bisa mendorong, tidak bisa menarik, jadi setiap
        dorongan perlu dipikirkan sebelum kaki melangkah.
      </p>
      <CoverFigure />
      <ol className="gudang-guide-rules">
        <li>
          <strong>Dorong kotak ke target.</strong> Berjalan ke arah kotak akan mendorongnya satu ubin, asalkan ubin di
          belakang kotak kosong atau berupa target.
        </li>
        <li>
          <strong>Jangan mendorong dua kotak.</strong> Bila ubin di belakang kotak terisi kotak lain atau dinding, langkahmu
          ditolak. Kotak tidak bisa ditumpuk.
        </li>
        <li>
          <strong>Hanya dorong, tidak bisa menarik.</strong> Untuk memindahkan kotak ke arah lain, putar badan lewat sisi
          gudang dan dorong dari arah yang baru.
        </li>
        <li>
          <strong>Hindari sudut.</strong> Kotak yang terdorong ke sudut dinding tidak bisa keluar lagi. Bila terjepit, tekan
          Urungkan atau Ulangi level.
        </li>
        <li>
          <strong>Semua kotak di target.</strong> Level selesai saat setiap kotak menempati satu target. Kotak yang sudah di
          target ditandai centang.
        </li>
      </ol>
      <p className="gudang-guide-note">
        Ada {LEVEL_COUNT} level, dari satu kotak sampai lima kotak. Semuanya sudah diperiksa dengan pencari jalur, jadi setiap
        gudang pasti bisa dirapikan.
      </p>
      <ul className="gudang-guide-keys">
        <li><span className="gudang-kbd">Panah</span> atau <span className="gudang-kbd">WASD</span> berjalan satu ubin</li>
        <li><span className="gudang-kbd">Z</span> urungkan langkah terakhir</li>
        <li><span className="gudang-kbd">R</span> ulangi level dari awal</li>
        <li><span className="gudang-kbd">N</span> level berikutnya setelah selesai</li>
        <li><span className="gudang-kbd">?</span> buka panduan ini</li>
        <li><span className="gudang-kbd">Geser</span> di papan atau tombol arah di layar sentuh</li>
      </ul>
      <p className="gudang-guide-foot">
        Posisi kotak, jumlah langkah, dan daftar level yang selesai tersimpan di peramban ini. Muat ulang halaman kapan saja
        untuk melanjutkan level yang sedang berjalan.
      </p>
      <Button variant="primary" className="gudang-guide-start" onClick={onClose}>Mulai mendorong</Button>
    </div>
  );
}

interface ResultProps {
  moves: number;
  pushes: number;
  solvedCount: number;
  lastLevel: boolean;
  onNext: () => void;
}

export function ResultPanel({ moves, pushes, solvedCount, lastLevel, onNext }: ResultProps) {
  const allDone = solvedCount >= LEVEL_COUNT;
  const message = allDone
    ? `Ke-${formatNumber(LEVEL_COUNT)} level sudah selesai. Seluruh gudang di bank ini sudah pernah kamu rapikan.`
    : lastLevel
      ? 'Ini level terakhir di bank. Berikutnya kamu kembali ke level pertama; pilih level lain lewat daftar di samping.'
      : `Diraih dengan ${formatNumber(pushes)} dorongan. Lanjut ke level berikutnya.`;
  return (
    <GameOver
      title="Gudang rapi"
      score={`${formatNumber(moves)} langkah`}
      message={message}
      onRestart={onNext}
      restartLabel="Level berikutnya"
    />
  );
}
