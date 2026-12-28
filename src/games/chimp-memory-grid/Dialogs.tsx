// Panduan, konfirmasi reset statistik, panel hasil, dan sampul Ingat.
import { GameOver } from '../../components/game/GameOver';
import { Button } from '../../components/ui/Button';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import { useGameAsset } from '../../lib/useGameAsset';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';

const FALLBACK_META: GameMeta = {
  slug: 'chimp-memory-grid',
  name: 'Ingat',
  tagline: 'Ingat posisi, ulangi urutan.',
  description: 'Angka di kotak tampil sebentar lalu hilang; klik ulang dari angka terkecil ke terbesar untuk naik level.',
  category: 'refleks',
  shell: 'studio',
  priority: 'B',
  batch: 5,
  cover: 'images/covers/chimp-memory-grid.webp',
  duration: 'quick',
  controls: [{ action: 'Pilih kotak', keys: ['Klik', 'Panah', 'Enter'] }],
  addedAt: '2026-12-27',
  version: '2.0.0',
  hasAudio: true,
  supportsKeyboard: true,
  supportsTouch: true,
};

// Entri registry bisa belum membawa loader; META hanya dipakai untuk mencari sampul.
const META: GameMeta = GAMES.find((game) => game.meta.slug === 'chimp-memory-grid')?.meta ?? FALLBACK_META;

export function CoverFigure() {
  const cover = useGameAsset(META, 'cover');
  if (!cover) return null;
  const href = creditHref(cover);
  const label = creditLabel(cover);
  return (
    <figure className="ingat-figure">
      <img
        className="ingat-figure-img"
        src={assetSrc(cover, 'cover')}
        alt="Kartu memori"
        width={1200}
        height={675}
        loading="lazy"
        decoding="async"
      />
      {label ? (
        <figcaption className="ingat-credit">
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
    <div className="ingat-guide">
      <p className="ingat-guide-lead">
        Ingat melatih memori kerja: beberapa angka muncul di grid 4 kali 4 selama satu detik, lalu semua kotak ditutup.
        Tugasmu menekan kotak tempat angka itu tadi, urut dari 1 sampai angka terakhir.
      </p>
      <CoverFigure />
      <ol className="ingat-guide-rules">
        <li>
          <strong>Mulai mengingat.</strong> Tekan tombol mulai. Angka 1 sampai 4 tampil sebentar, lalu tersembunyi.
        </li>
        <li>
          <strong>Klik berurutan.</strong> Tekan kotak yang tadi berisi angka 1, lalu 2, lalu 3, dan seterusnya sampai
          angka terakhir di level itu.
        </li>
        <li>
          <strong>Satu salah berarti kalah.</strong> Bila kotak yang ditekan bukan angka berikutnya, putaran selesai dan
          level tercapaimu dicatat.
        </li>
        <li>
          <strong>Naik level.</strong> Semua angka benar dan level bertambah satu angka. Level 1 memakai 4 angka, level 13
          memakai seluruh 16 kotak.
        </li>
        <li>
          <strong>Menang total.</strong> Benar semua pada level 13, saat seluruh kotak terpakai, berarti semua level selesai.
        </li>
        <li>
          <strong>Jeda dan reset.</strong> Bila tab disembunyikan atau permainan dijeda, hitungan tampil ditunda dan angka
          tidak hilang. Tekan R untuk mereset statistik setelah konfirmasi.
        </li>
      </ol>
      <ul className="ingat-guide-keys">
        <li><span className="ingat-kbd">Panah</span> pindahkan kursor kotak</li>
        <li><span className="ingat-kbd">Enter</span> atau <span className="ingat-kbd">Spasi</span> pilih kotak kursor</li>
        <li><span className="ingat-kbd">Klik</span> pilih kotak langsung</li>
        <li><span className="ingat-kbd">R</span> reset statistik</li>
        <li><span className="ingat-kbd">?</span> buka panduan ini</li>
      </ul>
      <p className="ingat-guide-foot">
        Rekor level dan level yang sedang berjalan tersimpan di peramban ini. Jika halaman dimuat ulang di tengah level,
        level itu diulang dari awal.
      </p>
      <Button variant="primary" className="ingat-guide-start" onClick={onClose}>Mulai mengingat</Button>
    </div>
  );
}

interface ConfirmProps {
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmBody({ onCancel, onConfirm }: ConfirmProps) {
  return (
    <div className="ingat-confirm">
      <p>Rekor level tertinggi dan level yang sedang berjalan akan dihapus.</p>
      <div className="ingat-confirm-actions">
        <Button variant="secondary" onClick={onCancel}>Batal</Button>
        <Button variant="primary" onClick={onConfirm}>Reset statistik</Button>
      </div>
    </div>
  );
}

interface ResultProps {
  won: boolean;
  level: number;
  best: number;
  newRecord: boolean;
  onRestart: () => void;
}

export function ResultPanel({ won, level, best, newRecord, onRestart }: ResultProps) {
  const title = won ? 'Semua level selesai' : newRecord ? 'Level tertinggi' : 'Kalah';
  const score = won ? 'Level 13' : `Level ${level}`;
  const message = won
    ? 'Seluruh 16 kotak berhasil kamu ingat dalam urutan yang benar.'
    : newRecord
      ? `Level ${best} berhasil kamu lewati. Tekan Main lagi untuk mencoba mengalahkan rekor ini.`
      : 'Angka berikutnya meleset. Tekan Main lagi untuk mulai dari level 1.';
  return (
    <GameOver
      title={title}
      score={score}
      best={`level ${best}`}
      message={message}
      onRestart={onRestart}
      restartLabel="Main lagi"
    />
  );
}
