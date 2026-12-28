// Panduan, konfirmasi reset statistik, panel hasil, dan sampul Sepuluh Detik.
import { GameOver } from '../../components/game/GameOver';
import { Button } from '../../components/ui/Button';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import { useGameAsset } from '../../lib/useGameAsset';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';
import { TARGET_SEC } from './logic';

const FALLBACK_META: GameMeta = {
  slug: 'blind-ten-seconds',
  name: 'Sepuluh Detik',
  tagline: 'Hitung tanpa melihat.',
  description: 'Mulai hitungan, pejamkan mata, dan tekan berhenti saat kamu yakin sepuluh detik telah lewat.',
  category: 'refleks',
  shell: 'studio',
  priority: 'C',
  batch: 7,
  cover: 'images/covers/blind-ten-seconds.webp',
  duration: 'quick',
  controls: [{ action: 'Mulai dan berhenti', keys: ['Spasi', 'Klik'] }],
  addedAt: '2026-12-28',
  version: '2.0.0',
  hasAudio: true,
  supportsKeyboard: true,
  supportsTouch: true,
};

// Entri registry bisa belum membawa loader; META hanya dipakai untuk mencari sampul.
const META: GameMeta = GAMES.find((game) => game.meta.slug === 'blind-ten-seconds')?.meta ?? FALLBACK_META;

export function CoverFigure() {
  const cover = useGameAsset(META, 'cover');
  if (!cover) return null;
  const href = creditHref(cover);
  const label = creditLabel(cover);
  return (
    <figure className="sepuluh-figure">
      <img
        className="sepuluh-figure-img"
        src={assetSrc(cover, 'cover')}
        alt="Jam pasir"
        width={1200}
        height={675}
        loading="lazy"
        decoding="async"
      />
      {label ? (
        <figcaption className="sepuluh-credit">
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
    <div className="sepuluh-guide">
      <p className="sepuluh-guide-lead">
        Sepuluh Detik melatih rasa waktu: tanpa jam, tanpa angka di layar, kamu menebak kapan sepuluh detik telah lewat.
        Makin dekat tebakanmu ke sepuluh detik, makin kecil selisihnya.
      </p>
      <CoverFigure />
      <ol className="sepuluh-guide-rules">
        <li>
          <strong>Mulai.</strong> Tekan tombol mulai. Layar langsung menghitam dan hitungan berjalan tanpa jam yang terlihat.
        </li>
        <li>
          <strong>Hitung dalam kepala.</strong> Pejamkan mata atau tatap layar hitam, lalu hitung sendiri sampai kamu yakin
          sepuluh detik telah lewat.
        </li>
        <li>
          <strong>Selesai.</strong> Tekan tombol selesai kapan pun. Layar kembali dan waktu yang telah lewat ditampilkan
          dalam detik.
        </li>
        <li>
          <strong>Selisih dan rekor.</strong> Selisih adalah jarak waktumu dari sepuluh detik. Selisih terkecil menjadi
          rekor yang tersimpan di peramban ini.
        </li>
        <li>
          <strong>Tik terdengar.</strong> Ada bunyi tik tiap detik sebagai penanda waktu. Kamu boleh mematikannya lewat
          tombol suara.
        </li>
        <li>
          <strong>Jeda dan reset.</strong> Bila tab disembunyikan saat menghitung, hitungan direset ke awal. Tekan R untuk
          mereset statistik setelah konfirmasi.
        </li>
      </ol>
      <ul className="sepuluh-guide-keys">
        <li><span className="sepuluh-kbd">Spasi</span> mulai dan selesai</li>
        <li><span className="sepuluh-kbd">Klik</span> tekan tombol langsung</li>
        <li><span className="sepuluh-kbd">R</span> reset statistik</li>
        <li><span className="sepuluh-kbd">?</span> buka panduan ini</li>
      </ul>
      <p className="sepuluh-guide-foot">
        Rekor selisih tersimpan di peramban ini. Putaran yang belum selesai tidak disimpan saat halaman dimuat ulang.
      </p>
      <Button variant="primary" className="sepuluh-guide-start" onClick={onClose}>Mulai menghitung</Button>
    </div>
  );
}

interface ConfirmProps {
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmBody({ onCancel, onConfirm }: ConfirmProps) {
  return (
    <div className="sepuluh-confirm">
      <p>Rekor selisih terkecil dan putaran yang sedang berjalan akan dihapus.</p>
      <div className="sepuluh-confirm-actions">
        <Button variant="secondary" onClick={onCancel}>Batal</Button>
        <Button variant="primary" onClick={onConfirm}>Reset statistik</Button>
      </div>
    </div>
  );
}

interface ResultProps {
  result: number;
  best: number;
  newRecord: boolean;
  onRestart: () => void;
}

export function ResultPanel({ result, best, newRecord, onRestart }: ResultProps) {
  const title = newRecord ? 'Rekor baru' : result === TARGET_SEC ? 'Tepat sepuluh' : 'Selesai';
  const score = `${result.toFixed(2)} detik`;
  const message = newRecord
    ? `Selisih ${best.toFixed(2)} detik dari sepuluh. Tekan Main lagi untuk mendekati lagi.`
    : `Selisih ${best.toFixed(2)} detik dari sepuluh. Tekan Main lagi untuk mencoba lagi.`;
  return (
    <GameOver
      title={title}
      score={score}
      best={`selisih ${best.toFixed(2)} detik`}
      message={message}
      onRestart={onRestart}
      restartLabel="Main lagi"
    />
  );
}
