// Panduan, konfirmasi reset statistik, panel hasil, dan sampul Pinggir.
import { GameOver } from '../../components/game/GameOver';
import { Button } from '../../components/ui/Button';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import { useGameAsset } from '../../lib/useGameAsset';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';
import { ROUNDS } from './logic';

const FALLBACK_META: GameMeta = {
  slug: 'peripheral-vision-radar',
  name: 'Pinggir',
  tagline: 'Lihat tanpa menoleh.',
  description: 'Jaga pandangan di tengah sambil menangkap target yang muncul di sudut pandang.',
  category: 'refleks',
  shell: 'immersive',
  priority: 'B',
  batch: 5,
  cover: 'images/covers/peripheral-vision-radar.webp',
  controls: [{ action: 'Tangkap', keys: ['Klik', 'Ketuk'] }],
  addedAt: '2026-12-28',
  version: '2.0.0',
  hasAudio: true,
  supportsKeyboard: true,
  supportsTouch: true,
  duration: 'quick',
};

// Entri registry bisa belum membawa loader; META hanya dipakai untuk mencari sampul.
const META: GameMeta = GAMES.find((game) => game.meta.slug === 'peripheral-vision-radar')?.meta ?? FALLBACK_META;

export function CoverFigure() {
  const cover = useGameAsset(META, 'cover');
  if (!cover) return null;
  const href = creditHref(cover);
  const label = creditLabel(cover);
  return (
    <figure className="pinggir-figure">
      <img
        className="pinggir-figure-img"
        src={assetSrc(cover, 'cover')}
        alt="Mata manusia makro"
        width={1200}
        height={675}
        loading="lazy"
        decoding="async"
      />
      {label ? (
        <figcaption className="pinggir-credit">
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
    <div className="pinggir-guide">
      <p className="pinggir-guide-lead">
        Pinggir melatih penglihatan tepi: mata tetap di titik tengah, sementara satu titik oranye muncul di pinggir layar.
        Tugasmu menangkapnya sebelum satu klik meleset.
      </p>
      <CoverFigure />
      <ol className="pinggir-guide-rules">
        <li>
          <strong>Fokus di tengah.</strong> Jangan menoleh atau menggerakkan mata. Titik fokus di tengah layar menjaga
          pandanganmu tetap di sana.
        </li>
        <li>
          <strong>Tangkap titik di pinggir.</strong> Klik atau ketuk titik oranye yang muncul di sudut dan tepi bidang.
        </li>
        <li>
          <strong>Klik meleset mengakhiri ronde.</strong> Klik di luar titik, termasuk di area tengah, langsung menutup
          ronde dan skormu dicatat sebagai hasil.
        </li>
        <li>
          <strong>Dua puluh ronde.</strong> Setiap titik yang kena menambah satu skor dan memunculkan titik baru. Skor
          20 dari 20 berarti ronde tuntas.
        </li>
        <li>
          <strong>Jeda dan reset.</strong> Saat tab disembunyikan atau permainan dijeda, titik ditahan. Tekan R untuk
          mereset statistik setelah konfirmasi.
        </li>
      </ol>
      <ul className="pinggir-guide-keys">
        <li><span className="pinggir-kbd">Klik</span> atau <span className="pinggir-kbd">Ketuk</span> tangkap titik</li>
        <li><span className="pinggir-kbd">Tab</span> lalu <span className="pinggir-kbd">Enter</span> tangkap lewat papan ketik</li>
        <li><span className="pinggir-kbd">R</span> reset statistik</li>
        <li><span className="pinggir-kbd">?</span> buka panduan ini</li>
      </ul>
      <p className="pinggir-guide-foot">
        Rekor skor tersimpan di peramban ini. Ronde yang terputus saat halaman dimuat ulang dimulai lagi dari awal.
      </p>
      <Button variant="primary" className="pinggir-guide-start" onClick={onClose}>Mulai menangkap</Button>
    </div>
  );
}

interface ConfirmProps {
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmBody({ onCancel, onConfirm }: ConfirmProps) {
  return (
    <div className="pinggir-confirm">
      <p>Rekor skor dan ronde yang sedang berjalan akan dihapus.</p>
      <div className="pinggir-confirm-actions">
        <Button variant="secondary" onClick={onCancel}>Batal</Button>
        <Button variant="primary" onClick={onConfirm}>Reset statistik</Button>
      </div>
    </div>
  );
}

interface ResultProps {
  score: number;
  best: number;
  newRecord: boolean;
  complete: boolean;
  onRestart: () => void;
}

export function ResultPanel({ score, best, newRecord, complete, onRestart }: ResultProps) {
  const title = complete ? 'Ronde tuntas' : newRecord ? 'Rekor baru' : 'Meleset';
  const message = complete
    ? `Semua ${ROUNDS} titik di pinggir berhasil kamu tangkap. Tekan Main lagi untuk mengulang.`
    : newRecord
      ? `Skor ${best} menjadi rekor baru. Tekan Main lagi untuk mencoba mengalahkannya.`
      : `Satu klik meleset. Tekan Main lagi untuk mulai dari ronde 1.`;
  return (
    <GameOver
      title={title}
      score={`${score} / ${ROUNDS}`}
      best={`${best} / ${ROUNDS}`}
      message={message}
      onRestart={onRestart}
      restartLabel="Main lagi"
    />
  );
}
