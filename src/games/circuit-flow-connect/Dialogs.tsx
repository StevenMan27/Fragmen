// Panduan, konfirmasi mulai ulang, panel hasil, dan sampul Sirkuit.
import { GameOver } from '../../components/game/GameOver';
import { Button } from '../../components/ui/Button';
import { formatNumber } from '../../engine/format';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import { useGameAsset } from '../../lib/useGameAsset';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';
import { LEVEL_COUNT } from './logic';

const FALLBACK_META: GameMeta = {
  slug: 'circuit-flow-connect',
  name: 'Sirkuit',
  tagline: 'Putar pipa, sambung semua ujung.',
  description: 'Putar setiap pipa di papan sampai semua ujung tersambung dan daya mengalir ke seluruh jaringan.',
  category: 'pikiran',
  shell: 'studio',
  priority: 'B',
  batch: 4,
  cover: 'images/covers/circuit-flow-connect.webp',
  duration: 'quick',
  controls: [{ action: 'Putar', keys: ['Klik'] }],
  addedAt: '2026-12-27',
  version: '2.0.0',
  hasAudio: true,
  supportsKeyboard: true,
  supportsTouch: true,
};

// Entri registry bisa belum membawa loader; META hanya dipakai untuk mencari sampul.
const META: GameMeta = GAMES.find((game) => game.meta.slug === 'circuit-flow-connect')?.meta ?? FALLBACK_META;

export function CoverFigure() {
  const cover = useGameAsset(META, 'cover');
  if (!cover) return null;
  const href = creditHref(cover);
  const label = creditLabel(cover);
  return (
    <figure className="sirkuit-figure">
      <img
        className="sirkuit-figure-img"
        src={assetSrc(cover, 'cover')}
        alt="Pipa logam"
        width={1200}
        height={675}
        loading="lazy"
        decoding="async"
      />
      {label ? (
        <figcaption className="sirkuit-credit">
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
    <div className="sirkuit-guide">
      <p className="sirkuit-guide-lead">
        Setiap petak papan berisi satu potong pipa dengan ujung yang terbuka ke satu, dua, tiga, atau empat arah. Sumber daya
        di tengah papan mengirim listrik lewat pipa yang tersambung. Tugasmu memutar pipa sampai tidak ada lagi ujung yang
        menggantung.
      </p>
      <CoverFigure />
      <ol className="sirkuit-guide-rules">
        <li>
          <strong>Setiap pipa punya ujung terbuka.</strong> Pipa lurus membuka dua sisi yang berseberangan, belokan membuka
          dua sisi bersebelahan, cabang tiga membuka tiga sisi, dan ujung hanya membuka satu sisi.
        </li>
        <li>
          <strong>Klik atau ketuk untuk memutar.</strong> Setiap ketukan memutar pipa 90 derajat searah jarum jam. Pipa yang
          sudah menyala ditandai hijau, pipa yang belum mendapat daya tetap abu-abu.
        </li>
        <li>
          <strong>Sumber daya menyalakan jaringan.</strong> Sel sumber tidak bisa diputar. Daya menjalar melalui bukaan yang
          saling berhadapan di kedua sisi pipa, jadi dua pipa baru tersambung bila keduanya sama-sama membuka ke arah
          pertemuan mereka.
        </li>
        <li>
          <strong>Semua ujung harus tersambung.</strong> Ujung yang menghadap dinding papan, petak kosong, atau sisi pipa
          tetangga yang tertutup membuat sirkuit putus. Tidak boleh ada ujung menggantung di mana pun.
        </li>
        <li>
          <strong>Semua pipa harus menyala.</strong> Level selesai saat setiap ujung cocok dengan tetangganya, tidak ada ujung
          yang terbuka ke tepi, dan seluruh pipa menyala dari sumber daya dalam satu jaringan yang utuh.
        </li>
      </ol>
      <p className="sirkuit-guide-note">
        Ada {LEVEL_COUNT} level, dari papan 3 kali 3 sampai 7 kali 7. Setiap level sudah diperiksa dengan pencari solusi, jadi
        selalu ada susunan yang menyambungkan semuanya.
      </p>
      <ul className="sirkuit-guide-keys">
        <li><span className="sirkuit-kbd">Klik</span> atau <span className="sirkuit-kbd">Ketuk</span> putar pipa 90 derajat</li>
        <li><span className="sirkuit-kbd">Panah</span> pindahkan kursor ke pipa sebelah</li>
        <li><span className="sirkuit-kbd">Enter</span> atau <span className="sirkuit-kbd">Spasi</span> putar pipa kursor</li>
        <li><span className="sirkuit-kbd">R</span> ulangi level dari awal</li>
        <li><span className="sirkuit-kbd">?</span> buka panduan ini</li>
      </ul>
      <p className="sirkuit-guide-foot">
        Posisi pipa, jumlah langkah, dan daftar level yang selesai tersimpan di peramban ini. Muat ulang halaman kapan saja
        untuk melanjutkan sirkuit yang sedang berjalan.
      </p>
      <Button variant="primary" className="sirkuit-guide-start" onClick={onClose}>Mulai menyambung</Button>
    </div>
  );
}

interface ConfirmProps {
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmBody({ onCancel, onConfirm }: ConfirmProps) {
  return (
    <div className="sirkuit-confirm">
      <p>Semua pipa kembali ke posisi awal dan jumlah langkah direset.</p>
      <div className="sirkuit-confirm-actions">
        <Button variant="secondary" onClick={onCancel}>Batal</Button>
        <Button variant="primary" onClick={onConfirm}>Mulai ulang</Button>
      </div>
    </div>
  );
}

interface ResultProps {
  moves: number;
  rotatable: number;
  onRestart: () => void;
}

export function ResultPanel({ moves, rotatable, onRestart }: ResultProps) {
  return (
    <GameOver
      title="Sirkuit menyala"
      score={`${formatNumber(moves)} langkah`}
      message={`${formatNumber(rotatable)} pipa diputar sampai semua tersambung.`}
      onRestart={onRestart}
      restartLabel="Level berikutnya"
    />
  );
}
