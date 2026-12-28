// Panduan, konfirmasi reset statistik, dan sampul Milidetik.
import { Button } from '../../components/ui/Button';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import { useGameAsset } from '../../lib/useGameAsset';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';

const FALLBACK_META: GameMeta = {
  slug: 'millisecond-reflex',
  name: 'Milidetik',
  tagline: 'Secepat apa kamu bereaksi?',
  description: 'Tunggu lampu berubah hijau lalu klik secepat mungkin, tanpa mendahului, dan catat waktu reaksi terbaikmu.',
  category: 'refleks',
  shell: 'studio',
  priority: 'B',
  batch: 5,
  cover: 'images/covers/millisecond-reflex.webp',
  duration: 'quick',
  controls: [{ action: 'Reaksi', keys: ['Spasi', 'Ketuk'] }],
  addedAt: '2026-12-27',
  version: '2.0.0',
  hasAudio: true,
  supportsKeyboard: true,
  supportsTouch: true,
};

// Entri registry bisa belum membawa loader; META hanya dipakai untuk mencari sampul.
const META: GameMeta = GAMES.find((game) => game.meta.slug === 'millisecond-reflex')?.meta ?? FALLBACK_META;

export function CoverFigure() {
  const cover = useGameAsset(META, 'cover');
  if (!cover) return null;
  const href = creditHref(cover);
  const label = creditLabel(cover);
  return (
    <figure className="milidetik-figure">
      <img
        className="milidetik-figure-img"
        src={assetSrc(cover, 'cover')}
        alt="Stopwatch makro"
        width={1200}
        height={675}
        loading="lazy"
        decoding="async"
      />
      {label ? (
        <figcaption className="milidetik-credit">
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
    <div className="milidetik-guide">
      <p className="milidetik-guide-lead">
        Milidetik mengukur seberapa cepat kamu bereaksi setelah lampu berubah hijau. Satu percobaan hanya butuh satu klik,
        jadi yang menentukan adalah ketenangan menunggu, bukan tergesa-gesa.
      </p>
      <CoverFigure />
      <ol className="milidetik-guide-rules">
        <li>
          <strong>Mulai percobaan.</strong> Klik panggung atau tekan Spasi. Panggung akan berubah merah dan bertuliskan
          &quot;Tunggu...&quot;.
        </li>
        <li>
          <strong>Tunggu selama merah.</strong> Jangan klik apa pun sebelum layar berubah hijau. Jeda hijau datang acak
          antara 1,8 hingga 4,2 detik.
        </li>
        <li>
          <strong>Klik saat hijau.</strong> Begitu panggung berubah hijau dan menampilkan &quot;KLIK!&quot;, klik atau
          tekan Spasi secepat mungkin. Waktu reaksimu muncul dalam milidetik.
        </li>
        <li>
          <strong>Terlalu cepat tidak dihitung.</strong> Klik saat panggung masih merah dicatat sebagai terlalu cepat,
          tidak masuk riwayat, dan panggung menampilkan pesan &quot;Terlalu cepat&quot;.
        </li>
        <li>
          <strong>Riwayat dan rekor.</strong> Setiap percobaan yang sah disimpan hingga 20 riwayat. Rekor terbaik dihitung
          dari waktu terkecil, dan rata-rata 5 percobaan terakhir menunjukkan kestabilanmu.
        </li>
        <li>
          <strong>Reset dan mulai ulang.</strong> Tekan R untuk mereset seluruh statistik setelah konfirmasi. Klik panggung
          saat hasil atau terlalu cepat untuk mencoba lagi.
        </li>
      </ol>
      <ul className="milidetik-guide-keys">
        <li><span className="milidetik-kbd">Spasi</span> mulai dan bereaksi</li>
        <li><span className="milidetik-kbd">Enter</span> sama dengan Spasi</li>
        <li><span className="milidetik-kbd">R</span> reset seluruh statistik</li>
        <li><span className="milidetik-kbd">?</span> buka panduan ini</li>
      </ul>
      <p className="milidetik-guide-foot">
        Statistik dan riwayat tersimpan di peramban ini. Jika tab disembunyikan saat percobaan berjalan, percobaan diulang
        tanpa menghapus riwayat.
      </p>
      <Button variant="primary" className="milidetik-guide-start" onClick={onClose}>Mulai bereaksi</Button>
    </div>
  );
}

interface ConfirmProps {
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmBody({ onCancel, onConfirm }: ConfirmProps) {
  return (
    <div className="milidetik-confirm">
      <p>Semua riwayat percobaan dan rekor terbaik akan dihapus.</p>
      <div className="milidetik-confirm-actions">
        <Button variant="secondary" onClick={onCancel}>Batal</Button>
        <Button variant="primary" onClick={onConfirm}>Reset statistik</Button>
      </div>
    </div>
  );
}
