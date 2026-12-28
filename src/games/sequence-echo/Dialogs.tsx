// Panduan, konfirmasi reset statistik, panel hasil, dan sampul Gema.
import { GameOver } from '../../components/game/GameOver';
import { Button } from '../../components/ui/Button';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import { useGameAsset } from '../../lib/useGameAsset';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';

const FALLBACK_META: GameMeta = {
  slug: 'sequence-echo',
  name: 'Gema',
  tagline: 'Ulangi pola cahaya.',
  description: 'Simon says dengan empat warna: ikuti urutan cahaya yang semakin panjang.',
  category: 'refleks',
  shell: 'studio',
  priority: 'B',
  batch: 5,
  cover: 'images/covers/sequence-echo.webp',
  duration: 'quick',
  controls: [{ action: 'Pilih warna', keys: ['1-4', 'Klik'] }],
  addedAt: '2026-12-26',
  version: '2.0.0',
  hasAudio: true,
  supportsKeyboard: true,
  supportsTouch: true,
};

// Entri registry bisa belum membawa loader; META hanya dipakai untuk mencari sampul.
const META: GameMeta = GAMES.find((game) => game.meta.slug === 'sequence-echo')?.meta ?? FALLBACK_META;

export function CoverFigure() {
  const cover = useGameAsset(META, 'cover');
  if (!cover) return null;
  const href = creditHref(cover);
  const label = creditLabel(cover);
  return (
    <figure className="gema-figure">
      <img
        className="gema-figure-img"
        src={assetSrc(cover, 'cover')}
        alt="Tombol warna-warni"
        width={1200}
        height={675}
        loading="lazy"
        decoding="async"
      />
      {label ? (
        <figcaption className="gema-credit">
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
    <div className="gema-guide">
      <p className="gema-guide-lead">
        Gema punya empat tombol warna. Pola cahaya menyala berurutan sebentar, lalu kamu mengulanginya dengan urutan yang
        sama. Setiap ronde pola bertambah satu langkah, dan satu tekanan yang salah mengakhiri permainan.
      </p>
      <CoverFigure />
      <ol className="gema-guide-rules">
        <li>
          <strong>Mulai mendengar.</strong> Tekan tombol mulai. Ronde 1 menyalakan satu tombol, lalu giliranmu.
        </li>
        <li>
          <strong>Perhatikan pola.</strong> Tiap tombol menyala sekitar setengah detik dengan jeda pendek. Tiap tombol punya
          nada sendiri, jadi mata dan telinga bisa saling membantu.
        </li>
        <li>
          <strong>Ulangi dengan urutan yang sama.</strong> Klik tombolnya atau tekan angka 1 sampai 4 di papan ketik.
        </li>
        <li>
          <strong>Satu salah berarti kalah.</strong> Bila tombol yang ditekan bukan langkah berikutnya, ronde berakhir.
          Rekor adalah ronde tertinggi yang berhasil kamu selesaikan.
        </li>
        <li>
          <strong>Ronde makin panjang.</strong> Setiap ronde yang benar mengulang pola lama lalu menambah satu langkah baru
          di ujungnya.
        </li>
        <li>
          <strong>Jeda dan reset.</strong> Bila tab disembunyikan atau permainan dijeda, pola ditunda dan diulang dari
          langkah pertama saat lanjut. Tekan R untuk mereset statistik setelah konfirmasi.
        </li>
      </ol>
      <ul className="gema-guide-keys">
        <li><span className="gema-kbd">1</span> sampai <span className="gema-kbd">4</span> tekan tombol warna</li>
        <li><span className="gema-kbd">Klik</span> atau <span className="gema-kbd">Ketuk</span> tekan tombol langsung</li>
        <li><span className="gema-kbd">Enter</span> atau <span className="gema-kbd">Spasi</span> tekan tombol yang fokus</li>
        <li><span className="gema-kbd">R</span> reset statistik</li>
        <li><span className="gema-kbd">?</span> buka panduan ini</li>
      </ul>
      <p className="gema-guide-foot">
        Rekor dan ronde yang sedang berjalan tersimpan di peramban ini. Jika halaman dimuat ulang di tengah ronde, ronde itu
        diulang dari pola awal.
      </p>
      <Button variant="primary" className="gema-guide-start" onClick={onClose}>Mulai mendengar</Button>
    </div>
  );
}

interface ConfirmProps {
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmBody({ onCancel, onConfirm }: ConfirmProps) {
  return (
    <div className="gema-confirm">
      <p>Rekor ronde tertinggi dan ronde yang sedang berjalan akan dihapus.</p>
      <div className="gema-confirm-actions">
        <Button variant="secondary" onClick={onCancel}>Batal</Button>
        <Button variant="primary" onClick={onConfirm}>Reset statistik</Button>
      </div>
    </div>
  );
}

interface ResultProps {
  round: number;
  best: number;
  newRecord: boolean;
  wrongPad: number | null;
  onRestart: () => void;
}

export function ResultPanel({ round, best, newRecord, wrongPad, onRestart }: ResultProps) {
  const title = newRecord ? 'Rekor baru' : 'Kalah';
  const score = newRecord ? `Ronde ${best}` : `Ronde ${round}`;
  const missed = wrongPad !== null ? `Tombol ${wrongPad + 1} bukan langkah berikutnya. ` : '';
  // Rekor baru diumumkan live region; pesan panel menjaga konteks ronde yang baru diselesaikan.
  const message = newRecord
    ? `Pola ronde ${round} selesai tanpa salah. Tekan Main lagi untuk mengejar rekor berikutnya.`
    : `${missed}Tekan Main lagi untuk mulai dari ronde 1.`;
  return (
    <GameOver
      title={title}
      score={score}
      best={`ronde ${best}`}
      message={message}
      onRestart={onRestart}
      restartLabel="Main lagi"
    />
  );
}
