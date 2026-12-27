// Panduan, konfirmasi pola baru, panel hasil, dan sampul Pola.
import { GameOver } from '../../components/game/GameOver';
import { Button } from '../../components/ui/Button';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import { useGameAsset } from '../../lib/useGameAsset';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';
import { formatTime } from './logic';
import type { Puzzle } from './logic';

const FALLBACK_META: GameMeta = {
  slug: 'nonogram-matrix',
  name: 'Pola',
  tagline: 'Angka di tepi, gambar di tengah.',
  description: 'Picross 10 kali 10: petunjuk baris dan kolom menentukan gambar piksel yang tersembunyi.',
  category: 'pikiran',
  shell: 'studio',
  priority: 'B',
  batch: 4,
  cover: 'images/covers/nonogram-matrix.webp',
  controls: [
    { action: 'Isi', keys: ['Klik', 'Seret'] },
    { action: 'Tandai', keys: ['Klik kanan', 'X'] },
  ],
  duration: 'medium',
  hasAudio: true,
  supportsKeyboard: true,
  supportsTouch: true,
  addedAt: '2026-12-27',
  version: '2.0.0',
};

// Entri registry bisa belum membawa loader; META hanya dipakai untuk mencari sampul.
const META: GameMeta = GAMES.find((game) => game.meta.slug === 'nonogram-matrix')?.meta ?? FALLBACK_META;

export function CoverFigure() {
  const cover = useGameAsset(META, 'cover');
  if (!cover) return null;
  const href = creditHref(cover);
  const label = creditLabel(cover);
  return (
    <figure className="pola-figure">
      <img
        className="pola-figure-img"
        src={assetSrc(cover, 'cover')}
        alt={cover.alt}
        width={1200}
        height={675}
        loading="lazy"
        decoding="async"
      />
      {label ? (
        <figcaption className="pola-credit">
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
    <div className="pola-guide">
      <p className="pola-guide-lead">
        Setiap angka di tepi papan adalah panjang deret sel terisi pada baris atau kolom itu, berurutan dari kiri ke kanan
        atau dari atas ke bawah. Antar deret selalu ada sedikitnya satu sel kosong. Isi semua sel yang cocok dan gambar
        pikselnya akan muncul.
      </p>
      <CoverFigure />
      <ol className="pola-guide-rules">
        <li>
          <strong>Isi sel.</strong> Klik atau ketuk sel untuk mengisinya, lalu klik lagi untuk mengosongkan. Seret di
          sepanjang baris atau kolom untuk mengisi banyak sel sekaligus dengan nilai yang sama.
        </li>
        <li>
          <strong>Tandai X.</strong> Klik kanan sel, atau tekan <strong>X</strong>, untuk menandai sel yang pasti kosong.
          Tanda X membantu mengingat, tetapi tidak dihitung sebagai sel terisi.
        </li>
        <li>
          <strong>Mode sentuh.</strong> Di layar sentuh tidak ada klik kanan, jadi pilih tombol <strong>Isi</strong> atau{' '}
          <strong>Tandai X</strong> di samping papan sebelum menyeret. Tombol <strong>1</strong> dan <strong>2</strong>{' '}
          melakukan hal yang sama lewat papan ketik.
        </li>
        <li>
          <strong>Selesaikan pola.</strong> Pola terbuka saat setiap sel terisi tepat pada gambar tersembunyi. Tanda X dan
          sel kosong sama-sama dianggap belum terisi, jadi isi semua sel yang memang bagian dari gambar.
        </li>
      </ol>
      <p className="pola-guide-note">
        Petunjuk yang sudah cocok berubah redup sebagai tanda selesai. Bila deret yang terisi sudah melebihi angka
        petunjuknya, petunjuk itu ditandai sebagai kelebihan.
      </p>
      <ul className="pola-guide-keys">
        <li><span className="pola-kbd">Panah</span> pindah sel</li>
        <li><span className="pola-kbd">Spasi</span> isi atau kosongkan</li>
        <li><span className="pola-kbd">X</span> tandai silang</li>
        <li><span className="pola-kbd">Backspace</span> kosongkan sel</li>
        <li><span className="pola-kbd">1</span> <span className="pola-kbd">2</span> ganti mode kuas</li>
        <li><span className="pola-kbd">R</span> pola baru</li>
        <li><span className="pola-kbd">?</span> buka panduan</li>
      </ul>
      <p className="pola-guide-foot">
        Papan, waktu, dan daftar pola yang sudah selesai tersimpan di peramban ini. Muat ulang halaman kapan saja untuk
        melanjutkan pola yang sedang berjalan.
      </p>
      <Button variant="primary" className="pola-guide-start" onClick={onClose}>Mulai mengisi</Button>
    </div>
  );
}

interface ConfirmProps {
  onCancel: () => void;
  onConfirm: () => void;
  confirmLabel: string;
}

export function ConfirmBody({ onCancel, onConfirm, confirmLabel }: ConfirmProps) {
  return (
    <div className="pola-confirm">
      <p>
        Sel yang sudah terisi dan ditandai di papan ini akan dibuang. Daftar pola yang sudah selesai tetap tersimpan.
      </p>
      <div className="pola-confirm-actions">
        <Button variant="secondary" onClick={onCancel}>Batal</Button>
        <Button variant="primary" onClick={onConfirm}>{confirmLabel}</Button>
      </div>
    </div>
  );
}

interface ResultProps {
  puzzle: Puzzle;
  elapsedMs: number;
  onNext: () => void;
}

export function ResultPanel({ puzzle, elapsedMs, onNext }: ResultProps) {
  return (
    <GameOver
      title="Pola terbuka"
      score={formatTime(elapsedMs)}
      message={`Gambar pikselnya adalah ${puzzle.name}. Pola ini sudah dicatat selesai.`}
      onRestart={onNext}
      restartLabel="Pola berikutnya"
    />
  );
}
