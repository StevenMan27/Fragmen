// Panduan, konfirmasi reset statistik, panel hasil, dan sampul Drift.
import { GameOver } from '../../components/game/GameOver';
import { Button } from '../../components/ui/Button';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import { useGameAsset } from '../../lib/useGameAsset';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';
import { formatTime, LAPS } from './logic';

const FALLBACK_META: GameMeta = {
  slug: 'micro-drift-circuit',
  name: 'Drift',
  tagline: 'Belok sempit, jangan melintir.',
  description: 'Balap mobil kecil dari atas di sirkuit sempit; jaga kecepatan tanpa menabrak.',
  category: 'refleks',
  shell: 'immersive',
  priority: 'B',
  batch: 5,
  cover: 'images/covers/micro-drift-circuit.webp',
  controls: [
    { action: 'Kemudi', keys: ['Panah', 'A D'] },
    { action: 'Gas', keys: ['Spasi'] },
  ],
  addedAt: '2026-12-28',
  version: '2.0.0',
  hasAudio: true,
  supportsKeyboard: true,
  supportsTouch: true,
  duration: 'medium',
};

// Entri registry bisa belum membawa loader; META hanya dipakai untuk mencari sampul.
const META: GameMeta = GAMES.find((game) => game.meta.slug === 'micro-drift-circuit')?.meta ?? FALLBACK_META;

export function CoverFigure() {
  const cover = useGameAsset(META, 'cover');
  if (!cover) return null;
  const href = creditHref(cover);
  const label = creditLabel(cover);
  return (
    <figure className="drift-figure">
      <img
        className="drift-figure-img"
        src={assetSrc(cover, 'cover')}
        alt="Sirkuit gokart"
        width={1200}
        height={675}
        loading="lazy"
        decoding="async"
      />
      {label ? (
        <figcaption className="drift-credit">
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

export function GuideBody({ onClose, calm }: { onClose: () => void; calm: boolean }) {
  return (
    <div className="drift-guide">
      <p className="drift-guide-lead">
        Drift adalah balap mobil kecil dari atas di sirkuit sempit. Tiga lap, tiga sirkuit, dan satu aturan: jaga mobil
        tetap di aspal dan jangan sampai melintir di tikungan.
      </p>
      <CoverFigure />
      <ol className="drift-guide-rules">
        <li>
          <strong>Gas dan rem.</strong> Tahan <span className="drift-kbd">Spasi</span>, <span className="drift-kbd">Atas</span>,
          atau <span className="drift-kbd">W</span> untuk melaju. Tahan <span className="drift-kbd">Bawah</span> atau{' '}
          <span className="drift-kbd">S</span> untuk mengerem dan mundur pelan.
        </li>
        <li>
          <strong>Kemudi.</strong> Tahan <span className="drift-kbd">Kiri</span> <span className="drift-kbd">Kanan</span> atau{' '}
          <span className="drift-kbd">A</span> <span className="drift-kbd">D</span>. Mobil hanya bisa berbelok saat
          bergerak, jadi lepas gas sedikit sebelum tikungan rapat.
        </li>
        <li>
          <strong>Layar sentuh.</strong> Tahan dan seret di kanan untuk berbelok kanan, di kiri untuk berbelok kiri. Mobil
          otomatis melaju selama jari menempel.
        </li>
        <li>
          <strong>Tiga lap.</strong> Lewati setiap checkpoint berurutan lalu garis finis untuk menambah satu lap. Balik arah
          tidak dihitung. Tiga lap menuntaskan balapan dan waktumu dicatat.
        </li>
        <li>
          <strong>Keluar aspal.</strong> Mobil melambat di rumput dan dinding tepi memantulkannya pelan ke trek. Tidak ada
          hukuman langsung, asal tetap melaju.
        </li>
        <li>
          <strong>Rekor per sirkuit.</strong> Waktu tercepat tiap sirkuit tersimpan di peramban ini. Pilih sirkuit sebelum
          mulai; pilihan terkunci selama balapan berjalan.
        </li>
      </ol>
      <ul className="drift-guide-keys">
        <li>
          <span className="drift-kbd">Esc</span> jeda atau lanjut
        </li>
        <li>
          <span className="drift-kbd">R</span> reset statistik
        </li>
        <li>
          <span className="drift-kbd">?</span> buka panduan ini
        </li>
      </ul>
      <p className="drift-guide-foot">
        {LAPS} lap per balapan. Jejak ban dimatikan saat gerak dikurangi. Tab tersembunyi dan tombol jeda bilah atas
        menghentikan waktu.
      </p>
      <p className="drift-guide-foot" data-calm={calm ? 'true' : 'false'}>
        Mode tenang {calm ? 'aktif: jejak ban disembunyikan.' : 'tidak aktif.'}
      </p>
      <Button variant="primary" className="drift-guide-start" onClick={onClose}>
        Tutup panduan
      </Button>
    </div>
  );
}

interface ConfirmProps {
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmBody({ onCancel, onConfirm }: ConfirmProps) {
  return (
    <div className="drift-confirm">
      <p>Semua rekor waktu dan balapan yang sedang berjalan akan dihapus.</p>
      <div className="drift-confirm-actions">
        <Button variant="secondary" onClick={onCancel}>
          Batal
        </Button>
        <Button variant="primary" onClick={onConfirm}>
          Reset statistik
        </Button>
      </div>
    </div>
  );
}

interface ResultProps {
  timeMs: number;
  bestMs: number;
  newRecord: boolean;
  trackName: string;
  onRestart: () => void;
}

export function ResultPanel({ timeMs, bestMs, newRecord, trackName, onRestart }: ResultProps) {
  const title = newRecord ? 'Rekor baru' : 'Finis';
  const message = newRecord
    ? `Waktu ${formatTime(timeMs)} menjadi rekor baru sirkuit ${trackName}. Tekan Main lagi untuk mencoba mengalahkannya.`
    : `Ketiga lap sirkuit ${trackName} selesai. Rekor sirkuit ini ${formatTime(bestMs)}. Tekan Main lagi untuk mengulang.`;
  return (
    <GameOver
      title={title}
      score={formatTime(timeMs)}
      best={formatTime(bestMs)}
      message={message}
      onRestart={onRestart}
      restartLabel="Main lagi"
    />
  );
}
