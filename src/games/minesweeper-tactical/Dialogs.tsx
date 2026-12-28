// Panduan, konfirmasi mulai ulang, panel hasil, dan sampul Ranah.
import { GameOver } from '../../components/game/GameOver';
import { Button } from '../../components/ui/Button';
import { formatNumber } from '../../engine/format';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import { useGameAsset } from '../../lib/useGameAsset';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';
import { formatTime } from './logic';

const FALLBACK_META: GameMeta = {
  slug: 'minesweeper-tactical',
  name: 'Ranah',
  tagline: 'Bersihkan ladang ranjau tanpa meledak.',
  description: 'Sapu ranjau dengan klik pertama yang dijamin aman dan area tiga kali tiga kosong, lalu tandai ranjau dengan bendera.',
  category: 'pikiran',
  shell: 'studio',
  priority: 'B',
  batch: 4,
  cover: 'images/covers/minesweeper-tactical.webp',
  duration: 'medium',
  controls: [{ action: 'Buka', keys: ['Klik', 'Ketuk'] }, { action: 'Tandai', keys: ['Klik kanan', 'F'] }],
  addedAt: '2026-12-27',
  version: '2.0.0',
  hasAudio: true,
  supportsKeyboard: true,
  supportsTouch: true,
};

// Entri registry bisa belum membawa loader; META hanya dipakai untuk mencari sampul.
const META: GameMeta = GAMES.find((game) => game.meta.slug === 'minesweeper-tactical')?.meta ?? FALLBACK_META;

export function CoverFigure() {
  const cover = useGameAsset(META, 'cover');
  if (!cover) return null;
  const href = creditHref(cover);
  const label = creditLabel(cover);
  return (
    <figure className="ranah-figure">
      <img
        className="ranah-figure-img"
        src={assetSrc(cover, 'cover')}
        alt="Kisi logam"
        width={1200}
        height={675}
        loading="lazy"
        decoding="async"
      />
      {label ? (
        <figcaption className="ranah-credit">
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
    <div className="ranah-guide">
      <p className="ranah-guide-lead">
        Papan tertutup berisi ranjau tersembunyi. Angka di petak yang terbuka menunjukkan berapa ranjau di delapan
        tetangganya. Tugasmu membuka semua petak aman tanpa menyentuh ranjau.
      </p>
      <CoverFigure />
      <ol className="ranah-guide-rules">
        <li>
          <strong>Angka menunjukkan jumlah ranjau.</strong> Petak angka menghitung ranjau di delapan petak sekelilingnya,
          termasuk yang menempel di tepi papan.
        </li>
        <li>
          <strong>Petak kosong membuka area sekitar.</strong> Petak tanpa angka otomatis membuka seluruh area kosong yang
          tersambung beserta tepi angka di sekelilingnya.
        </li>
        <li>
          <strong>Tandai ranjau dengan bendera.</strong> Klik kanan, tekan F, atau tahan petak sebentar di layar sentuh.
          Mode bendera membuat satu ketukan memasang bendera.
        </li>
        <li>
          <strong>Rantai membuka sisanya.</strong> Klik ganda atau tekan C pada angka yang bendera tetangganya sudah
          lengkap untuk membuka semua petak tertutup di sekitarnya.
        </li>
        <li>
          <strong>Klik pertama selalu aman.</strong> Ranjau baru disebar setelah petak pertama dibuka, tanpa ranjau di
          area tiga kali tiga di sekitarnya.
        </li>
        <li>
          <strong>Buka semua petak aman untuk menang.</strong> Ranjau yang meledak berarti kalah. Waktu tercepat tiap
          tingkat tersimpan sebagai rekor.
        </li>
      </ol>
      <p className="ranah-guide-note">
        Ada tiga tingkat: Pemula 9 kali 9 dengan 10 ranjau, Tangguh 12 kali 12 dengan 24 ranjau, dan Ahli 16 kali 16
        dengan 45 ranjau. Papan dan rekor tersimpan di peramban ini.
      </p>
      <ul className="ranah-guide-keys">
        <li><span className="ranah-kbd">Panah</span> pindahkan kursor ke petak sebelah</li>
        <li><span className="ranah-kbd">Enter</span> atau <span className="ranah-kbd">Spasi</span> buka petak kursor</li>
        <li><span className="ranah-kbd">F</span> pasang atau lepas bendera</li>
        <li><span className="ranah-kbd">C</span> rantai angka yang benderanya lengkap</li>
        <li><span className="ranah-kbd">R</span> mulai ulang ladang</li>
        <li><span className="ranah-kbd">?</span> buka panduan ini</li>
      </ul>
      <Button variant="primary" className="ranah-guide-start" onClick={onClose}>Mulai menyapu</Button>
    </div>
  );
}

interface ConfirmProps {
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmBody({ onCancel, onConfirm }: ConfirmProps) {
  return (
    <div className="ranah-confirm">
      <p>Ladang dikosongkan dan waktu kembali ke nol. Rekor terbaik tiap tingkat tetap tersimpan.</p>
      <div className="ranah-confirm-actions">
        <Button variant="secondary" onClick={onCancel}>Batal</Button>
        <Button variant="primary" onClick={onConfirm}>Mulai ulang</Button>
      </div>
    </div>
  );
}

interface ResultProps {
  seconds: number;
  opened: number;
  onRestart: () => void;
}

export function WonPanel({ seconds, opened, onRestart }: ResultProps) {
  return (
    <GameOver
      title="Ladang bersih"
      score={formatTime(seconds)}
      message={`Semua petak aman terbuka dalam ${formatTime(seconds)}. ${formatNumber(opened)} petak bersih.`}
      onRestart={onRestart}
      restartLabel="Main lagi"
    />
  );
}

export function LostPanel({ seconds, opened, onRestart }: ResultProps) {
  return (
    <GameOver
      title="Ranjau meledak"
      score={formatTime(seconds)}
      message={`${formatNumber(opened)} petak terbuka. Coba lagi tanpa menyentuh ranjau.`}
      onRestart={onRestart}
      restartLabel="Main lagi"
    />
  );
}
