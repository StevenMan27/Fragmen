// Panduan, konfirmasi mulai ulang, panel hasil, dan sampul Wilayah.
import { GameOver } from '../../components/game/GameOver';
import { Button } from '../../components/ui/Button';
import { formatNumber } from '../../engine/format';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import { useGameAsset } from '../../lib/useGameAsset';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';
import type { Winner } from './logic';

const FALLBACK_META: GameMeta = {
  slug: 'hex-territory-capture',
  name: 'Wilayah',
  tagline: 'Rebut wilayah lawan di papan heksagon.',
  description: 'Taruh batu di papan heksagon, sambungkan sisi milikmu, dan halangi komputer merebut wilayah lebih dulu.',
  category: 'pikiran',
  shell: 'studio',
  priority: 'B',
  batch: 4,
  cover: 'images/covers/hex-territory-capture.webp',
  duration: 'medium',
  controls: [{ action: 'Taruh', keys: ['Klik'] }, { action: 'Undo', keys: ['Z'] }],
  addedAt: '2026-12-27',
  version: '2.0.0',
  hasAudio: true,
  supportsKeyboard: true,
  supportsTouch: true,
};

// Entri registry bisa belum membawa loader; META hanya dipakai untuk mencari sampul.
const META: GameMeta = GAMES.find((game) => game.meta.slug === 'hex-territory-capture')?.meta ?? FALLBACK_META;

export function CoverFigure() {
  const cover = useGameAsset(META, 'cover');
  if (!cover) return null;
  const href = creditHref(cover);
  const label = creditLabel(cover);
  return (
    <figure className="wilayah-figure">
      <img
        className="wilayah-figure-img"
        src={assetSrc(cover, 'cover')}
        alt="Ubin heksagon"
        width={1200}
        height={675}
        loading="lazy"
        decoding="async"
      />
      {label ? (
        <figcaption className="wilayah-credit">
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
    <div className="wilayah-guide">
      <p className="wilayah-guide-lead">
        Papan Wilayah berisi 49 heksagon. Setiap pemain menaruh satu batu per giliran, dan yang lebih dulu menyambungkan kedua
        sisinya merebut wilayah.
      </p>
      <CoverFigure />
      <ol className="wilayah-guide-rules">
        <li>
          <strong>Kamu pemain 1 bertanda aksen.</strong> Kamu menang bila batu-batumu membentuk rantai bersambung dari sisi kiri
          papan sampai sisi kanan.
        </li>
        <li>
          <strong>Komputer pemain 2 bertanda biru.</strong> Komputer menang bila rantainya menyambung dari sisi atas sampai sisi
          bawah papan.
        </li>
        <li>
          <strong>Batu hanya diletakkan di sel kosong.</strong> Klik atau ketuk satu heksagon untuk menaruhnya. Setelah itu
          komputer membalas dengan satu batu di sel kosong lain.
        </li>
        <li>
          <strong>Papan penuh tanpa sambungan berarti seri.</strong> Kalau tidak ada lagi sel kosong dan kedua pemain belum
          tersambung, pertandingan berakhir imbang.
        </li>
        <li>
          <strong>Tiga tingkat kesulitan.</strong> Pemula sering bermain acak, Tangguh memblokir sambunganmu, dan Ahli mencoba
          banyak kemungkinan sebelum memilih langkah.
        </li>
        <li>
          <strong>Z membatalkan.</strong> Tekan Z atau tombol Batalkan untuk menarik batu terakhirmu beserta balasan komputer.
        </li>
      </ol>
      <ul className="wilayah-guide-keys">
        <li><span className="wilayah-kbd">Klik</span> atau <span className="wilayah-kbd">Ketuk</span> taruh batu di sel kosong</li>
        <li><span className="wilayah-kbd">Panah</span> pindahkan kursor ke sel sebelah</li>
        <li><span className="wilayah-kbd">Enter</span> atau <span className="wilayah-kbd">Spasi</span> taruh batu di sel kursor</li>
        <li><span className="wilayah-kbd">Z</span> batalkan langkah terakhir</li>
        <li><span className="wilayah-kbd">R</span> mulai ulang pertandingan</li>
        <li><span className="wilayah-kbd">?</span> buka panduan ini</li>
      </ul>
      <p className="wilayah-guide-foot">
        Papan, jumlah langkah, skor kemenangan, dan tingkat kesulitan tersimpan di peramban ini. Muat ulang halaman kapan saja
        untuk melanjutkan pertandingan yang sedang berjalan.
      </p>
      <Button variant="primary" className="wilayah-guide-start" onClick={onClose}>Mulai menyerang</Button>
    </div>
  );
}

interface ConfirmProps {
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmBody({ onCancel, onConfirm }: ConfirmProps) {
  return (
    <div className="wilayah-confirm">
      <p>Papan dikosongkan dan pertandingan dimulai dari awal. Skor kemenangan tetap tersimpan.</p>
      <div className="wilayah-confirm-actions">
        <Button variant="secondary" onClick={onCancel}>Batal</Button>
        <Button variant="primary" onClick={onConfirm}>Mulai ulang</Button>
      </div>
    </div>
  );
}

interface ResultProps {
  winner: Winner;
  moves: number;
  onRestart: () => void;
}

function resultCopy(winner: Winner, moves: string): { title: string; message: string } {
  if (winner === 1) {
    return { title: 'Wilayah dikuasai', message: `Kamu menyambungkan sisi kiri ke kanan dalam ${moves} langkah.` };
  }
  if (winner === 2) {
    return { title: 'Wilayah lepas', message: `Komputer menyambungkan sisi atas ke bawah dalam ${moves} langkah.` };
  }
  return { title: 'Wilayah imbang', message: `Papan penuh setelah ${moves} langkah tanpa sambungan.` };
}

export function ResultPanel({ winner, moves, onRestart }: ResultProps) {
  const copy = resultCopy(winner, formatNumber(moves));
  return (
    <GameOver
      title={copy.title}
      score={`${formatNumber(moves)} langkah`}
      message={copy.message}
      onRestart={onRestart}
      restartLabel="Main lagi"
    />
  );
}
