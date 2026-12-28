// Panduan, konfirmasi mulai ulang, panel hasil, dan sampul Geser.
import { GameOver } from '../../components/game/GameOver';
import { Button } from '../../components/ui/Button';
import { formatNumber } from '../../engine/format';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import { useGameAsset } from '../../lib/useGameAsset';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';

const FALLBACK_META: GameMeta = {
  slug: 'sliding-2048-plus',
  name: 'Geser',
  tagline: 'Geser angka, gabungkan yang sama, capai 2048.',
  description: 'Geser ubin angka ke empat arah, gabungkan ubin yang sama, dan raih 2048 sebelum papan penuh.',
  category: 'pikiran',
  shell: 'studio',
  priority: 'B',
  batch: 4,
  cover: 'images/covers/sliding-2048-plus.webp',
  duration: 'medium',
  controls: [{ action: 'Geser', keys: ['Panah'] }, { action: 'Undo', keys: ['Z'] }, { action: 'Restart', keys: ['R'] }],
  addedAt: '2026-12-27',
  version: '2.0.0',
  hasAudio: true,
  supportsKeyboard: true,
  supportsTouch: true,
};

// Entri registry bisa belum membawa loader; META hanya dipakai untuk mencari sampul.
const META: GameMeta = GAMES.find((game) => game.meta.slug === 'sliding-2048-plus')?.meta ?? FALLBACK_META;

export function CoverFigure() {
  const cover = useGameAsset(META, 'cover');
  if (!cover) return null;
  const href = creditHref(cover);
  const label = creditLabel(cover);
  return (
    <figure className="geser-figure">
      <img
        className="geser-figure-img"
        src={assetSrc(cover, 'cover')}
        alt="Ubin angka"
        width={1200}
        height={675}
        loading="lazy"
        decoding="async"
      />
      {label ? (
        <figcaption className="geser-credit">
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
    <div className="geser-guide">
      <p className="geser-guide-lead">
        Papan berisi 16 petak dan dua ubin angka sebagai modal awal. Setiap geseran menggerakkan semua ubin ke satu
        arah; dua ubin yang sama dan bertemu akan bergabung menjadi satu ubin bernilai dua kali lipat.
      </p>
      <CoverFigure />
      <ol className="geser-guide-rules">
        <li>
          <strong>Geser ke empat arah.</strong> Tekan panah atas, bawah, kiri, atau kanan di papan ketik, atau swiping
          di papan dengan jari. Semua ubin ikut bergeser sejauh mungkin sampai mentok.
        </li>
        <li>
          <strong>Gabungkan yang sama.</strong> Dua ubin bernilai sama yang bertemu menjadi satu ubin dengan nilai dua
          kali lipat. Satu ubin hanya bisa bergabung sekali dalam satu langkah.
        </li>
        <li>
          <strong>Skor bertambah.</strong> Setiap gabungan menambah skor sebesar nilai ubin hasil gabungan. Rekor terbaik
          tersimpan di peramban ini.
        </li>
        <li>
          <strong>Ubin baru muncul.</strong> Setelah langkah yang sah, satu petak kosong terisi ubin 2 atau 4 secara
          acak. Langkah yang tidak menggeser apa pun tidak dihitung.
        </li>
        <li>
          <strong>Raih 2048.</strong> Saat ubin 2048 terbentuk, kamu bisa lanjut bermain atau mulai lagi. Papan penuh
          tanpa dua ubin bersebelahan yang sama berarti permainan berakhir.
        </li>
      </ol>
      <p className="geser-guide-note">
        Tekan Z untuk membatalkan langkah terakhir, sampai 50 langkah ke belakang. Tekan R untuk mengosongkan papan
        dan memulai ulang tanpa menghapus rekor terbaik.
      </p>
      <ul className="geser-guide-keys">
        <li><span className="geser-kbd">Panah</span> geser ubin ke empat arah</li>
        <li><span className="geser-kbd">Z</span> batalkan langkah terakhir</li>
        <li><span className="geser-kbd">R</span> mulai ulang permainan</li>
        <li><span className="geser-kbd">?</span> buka panduan ini</li>
      </ul>
      <p className="geser-guide-foot">
        Papan, skor, dan rekor terbaik tersimpan di peramban ini. Muat ulang halaman kapan saja untuk melanjutkan
        permainan yang sedang berjalan.
      </p>
      <Button variant="primary" className="geser-guide-start" onClick={onClose}>Mulai menggeser</Button>
    </div>
  );
}

interface ConfirmProps {
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmBody({ onCancel, onConfirm }: ConfirmProps) {
  return (
    <div className="geser-confirm">
      <p>Papan dikosongkan dan skor kembali nol. Rekor terbaik tetap tersimpan.</p>
      <div className="geser-confirm-actions">
        <Button variant="secondary" onClick={onCancel}>Batal</Button>
        <Button variant="primary" onClick={onConfirm}>Mulai ulang</Button>
      </div>
    </div>
  );
}

interface PanelProps {
  score: number;
  moves: number;
  largest: number;
  onRestart: () => void;
  onContinue: () => void;
}

export function WonPanel({ score, moves, onRestart, onContinue }: PanelProps) {
  return (
    <GameOver
      title="2048 tercapai"
      score={formatNumber(score)}
      message={`${formatNumber(moves)} langkah. Skor ${formatNumber(score)}.`}
      onRestart={onRestart}
      restartLabel="Main lagi"
    >
      <Button variant="secondary" className="geser-continue" onClick={onContinue}>Lanjut bermain</Button>
    </GameOver>
  );
}

export function OverPanel({ score, moves, largest, onRestart }: PanelProps) {
  return (
    <GameOver
      title="Papan penuh"
      score={formatNumber(score)}
      message={`Tidak ada langkah lagi setelah ${formatNumber(moves)} langkah. Ubin terbesar ${formatNumber(largest)}.`}
      onRestart={onRestart}
      restartLabel="Main lagi"
    />
  );
}
