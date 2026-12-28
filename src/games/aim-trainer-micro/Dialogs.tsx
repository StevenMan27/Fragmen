// Panduan, konfirmasi reset statistik, dan sampul Bidik (pola FALLBACK_META + useGameAsset).
import { Button } from '../../components/ui/Button';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import { useGameAsset } from '../../lib/useGameAsset';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';

const FALLBACK_META: GameMeta = {
  slug: 'aim-trainer-micro',
  name: 'Bidik',
  tagline: '30 detik, seberapa akurat klikmu?',
  description: 'Latihan membidik target yang muncul cepat, dengan skor akurasi dan reaksi per sesi.',
  category: 'refleks',
  shell: 'immersive',
  priority: 'B',
  batch: 5,
  cover: 'images/covers/aim-trainer-micro.webp',
  controls: [{ action: 'Bidik', keys: ['Klik', 'Ketuk'] }],
  addedAt: '2026-12-26',
  version: '2.0.0',
  duration: 'quick',
  hasAudio: true,
  supportsKeyboard: true,
  supportsTouch: true,
};

// Entri registry bisa belum membawa loader; META hanya dipakai untuk mencari sampul.
const META: GameMeta = GAMES.find((game) => game.meta.slug === 'aim-trainer-micro')?.meta ?? FALLBACK_META;

export function CoverFigure() {
  const cover = useGameAsset(META, 'cover');
  if (!cover) return null;
  const href = creditHref(cover);
  const label = creditLabel(cover);
  return (
    <figure className="bidik-figure">
      <img
        className="bidik-figure-img"
        src={assetSrc(cover, 'cover')}
        alt="Papan sasaran tembak"
        width={1200}
        height={675}
        loading="lazy"
        decoding="async"
      />
      {label ? (
        <figcaption className="bidik-credit">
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
    <div className="bidik-guide">
      <p className="bidik-guide-lead">
        Bidik adalah latihan membidik selama 30 detik. Target muncul di bidang gelap dan mengecil seiring skormu. Makin
        cepat dan tepat klikmu, makin tinggi skor dan akurasimu.
      </p>
      <CoverFigure />
      <ol className="bidik-guide-rules">
        <li>
          <strong>Mulai membidik.</strong> Tekan tombol Mulai atau Spasi. Timer 30 detik langsung berjalan saat fase
          pertama dimulai.
        </li>
        <li>
          <strong>Klik target.</strong> Setiap target yang kena menambah skor. Klik di bidang kosong dihitung meleset dan
          menurunkan akurasi.
        </li>
        <li>
          <strong>Mode grid.</strong> Target muncul di satu sel kisi tetap. Setelah kena, target pindah ke sel lain.
        </li>
        <li>
          <strong>Mode flick.</strong> Target muncul di posisi acak dan berpindah jauh setiap kali kena.
        </li>
        <li>
          <strong>Mode tracking.</strong> Target bergerak pelan mengelilingi bidang. Klik saat berada di dalam target,
          atau seret penunjuk di atasnya untuk mengumpulkan poin.
        </li>
        <li>
          <strong>Jeda, reset, dan keyboard.</strong> Esc menjeda atau melanjutkan, R mereset statistik setelah
          konfirmasi. Tab memindahkan fokus ke target dan Enter atau Spasi mengaktifkannya.
        </li>
      </ol>
      <ul className="bidik-guide-keys">
        <li><span className="bidik-kbd">Spasi</span> mulai dan lanjut</li>
        <li><span className="bidik-kbd">Tab</span> fokus ke target</li>
        <li><span className="bidik-kbd">Enter</span> aktifkan target</li>
        <li><span className="bidik-kbd">Esc</span> jeda atau lanjut</li>
        <li><span className="bidik-kbd">R</span> reset statistik</li>
        <li><span className="bidik-kbd">?</span> buka panduan</li>
      </ul>
      <p className="bidik-guide-foot">
        Skor terbaik tiap mode tersimpan di peramban ini. Jika tab disembunyikan atau bilah atas menjeda, ronde berhenti
        dan sisa waktu ditahan sampai kamu melanjutkan.
      </p>
      <Button variant="primary" className="bidik-guide-start" onClick={onClose}>Mulai membidik</Button>
    </div>
  );
}

interface ConfirmProps {
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmBody({ onCancel, onConfirm }: ConfirmProps) {
  return (
    <div className="bidik-confirm">
      <p>Semua rekor terbaik di ketiga mode dan progres ronde saat ini akan dihapus.</p>
      <div className="bidik-confirm-actions">
        <Button variant="secondary" onClick={onCancel}>Batal</Button>
        <Button variant="primary" onClick={onConfirm}>Reset statistik</Button>
      </div>
    </div>
  );
}
