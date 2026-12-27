// Panduan, konfirmasi kode baru, panel hasil, dan sampul Kode.
import { GameOver } from '../../components/game/GameOver';
import { Button } from '../../components/ui/Button';
import { formatNumber } from '../../engine/format';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import { useGameAsset } from '../../lib/useGameAsset';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';
import { Pin, Peg } from './Board';
import { MAX_GUESSES, PEG_COUNT, colorName, guessText } from './logic';
import type { GameState } from './logic';

const FALLBACK_META: GameMeta = {
  slug: 'mastermind-codebreaker',
  name: 'Kode',
  tagline: 'Empat warna, sepuluh tebakan.',
  description: 'Tebak kombinasi empat warna dengan petunjuk pin hitam dan putih yang jujur.',
  category: 'pikiran',
  shell: 'studio',
  priority: 'B',
  batch: 4,
  cover: 'images/covers/mastermind-codebreaker.webp',
  controls: [
    { action: 'Isi warna', keys: ['1-6'] },
    { action: 'Kirim', keys: ['Enter'] },
  ],
  duration: 'quick',
  hasAudio: true,
  supportsKeyboard: true,
  supportsTouch: true,
  addedAt: '2026-12-27',
  version: '1.0.0',
};

// Entri registry bisa belum membawa loader; META hanya dipakai untuk mencari sampul.
const META: GameMeta = GAMES.find((game) => game.meta.slug === 'mastermind-codebreaker')?.meta ?? FALLBACK_META;

export function CoverFigure() {
  const cover = useGameAsset(META, 'cover');
  if (!cover) return null;
  const href = creditHref(cover);
  const label = creditLabel(cover);
  return (
    <figure className="kode-figure">
      <img
        className="kode-figure-img"
        src={assetSrc(cover, 'cover')}
        alt={cover.alt}
        width={1200}
        height={675}
        loading="lazy"
        decoding="async"
      />
      {label ? (
        <figcaption className="kode-credit">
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
    <div className="kode-guide">
      <p className="kode-guide-lead">
        Komputer menyimpan satu kode rahasia berisi empat pin warna. Warna boleh berulang. Kamu punya {MAX_GUESSES} tebakan
        untuk menebak urutannya persis.
      </p>
      <CoverFigure />
      <ol className="kode-guide-rules">
        <li>
          <strong>Susun tebakan.</strong> Pilih warna dari palet atau tekan tombol <strong>1</strong> sampai <strong>6</strong>. Warna
          mengisi slot paling kiri yang masih kosong.
        </li>
        <li>
          <strong>Ganti atau hapus.</strong> Klik slot terisi untuk memilihnya, lalu pilih warna lain sebagai pengganti. Tombol Hapus
          atau Backspace mencabut pin terakhir.
        </li>
        <li>
          <strong>Cek tebakan.</strong> Saat keempat slot terisi, tekan Cek tebakan atau Enter. Setiap baris dijawab dengan pin hitam
          dan putih yang jujur.
        </li>
        <li>
          <strong>Menang atau kalah.</strong> Empat pin hitam berarti kode terbobol. Jika sepuluh baris habis, kode rahasia dibuka dan
          putaran selesai.
        </li>
      </ol>
      <ul className="kode-guide-legend">
        <li className="kode-legend-item">
          <Pin kind="black" />
          <span><strong>Hitam, tanda cek:</strong> warnanya benar dan posisinya juga benar.</span>
        </li>
        <li className="kode-legend-item">
          <Pin kind="white" />
          <span><strong>Putih, tanda setrip:</strong> warnanya ada di kode, tetapi di posisi lain.</span>
        </li>
        <li className="kode-legend-item">
          <Pin kind="empty" />
          <span><strong>Kosong:</strong> tidak ada petunjuk untuk pin itu.</span>
        </li>
      </ul>
      <p className="kode-guide-note">
        Pin dihitung jujur per warna: pin hitam dicabut lebih dulu, lalu sisa warna yang sama di posisi salah dihitung sebagai pin
        putih. Dua pin merah di tebakan tidak dihitung dua kali bila kode hanya punya satu merah.
      </p>
      <p>
        Enam warnanya Merah (M), Biru (B), Kuning (K), Hijau (H), Ungu (U), dan Oranye (O). Setiap pin membawa huruf awal
        warnanya, jadi rona bukan satu-satunya petunjuk.
      </p>
      <ul className="kode-guide-keys">
        <li><span className="kode-kbd">1</span> sampai <span className="kode-kbd">6</span> pilih warna</li>
        <li><span className="kode-kbd">Enter</span> cek tebakan</li>
        <li><span className="kode-kbd">Backspace</span> hapus pin</li>
        <li><span className="kode-kbd">R</span> kode baru</li>
        <li><span className="kode-kbd">?</span> buka panduan</li>
        <li><span className="kode-kbd">Klik</span> pilih atau ganti slot</li>
      </ul>
      <p className="kode-guide-foot">
        Papan, statistik, dan rekor tebakan tersimpan di peramban ini. Muat ulang halaman kapan saja untuk melanjutkan kode yang
        sedang berjalan.
      </p>
      <Button variant="primary" className="kode-guide-start" onClick={onClose}>Siap, mulai</Button>
    </div>
  );
}

interface ConfirmProps {
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmBody({ onCancel, onConfirm }: ConfirmProps) {
  return (
    <div className="kode-confirm">
      <p>
        Tebakan di papan ini akan dibuang dan diganti kode rahasia baru. Statistik menang, kalah, dan rekor tetap tersimpan.
      </p>
      <div className="kode-confirm-actions">
        <Button variant="secondary" onClick={onCancel}>Batal</Button>
        <Button variant="primary" onClick={onConfirm}>Kode baru</Button>
      </div>
    </div>
  );
}

interface ResultProps {
  state: GameState;
  onRestart: () => void;
}

export function ResultPanel({ state, onRestart }: ResultProps) {
  const won = state.status === 'won';
  const used = state.guesses.length;
  const best = state.stats.best;
  return (
    <GameOver
      title={won ? 'Kode terbobol' : 'Kesempatan habis'}
      score={won ? `${formatNumber(used)} tebakan` : `${formatNumber(used)} tebakan terpakai`}
      best={best > 0 ? `${formatNumber(best)} tebakan` : 'Belum ada'}
      message={won ? 'Tepat semua. Kode rahasianya:' : `Dari ${formatNumber(PEG_COUNT)} pin, tidak ada yang cocok semua. Kode rahasianya:`}
      onRestart={onRestart}
      restartLabel="Main lagi"
    >
      <div className="kode-reveal" role="group" aria-label={`Kode rahasia: ${guessText(state.secret)}`}>
        {state.secret.map((color, index) => (
          <span key={index} className="kode-reveal-peg">
            <Peg color={color} />
            <span className="kode-reveal-name" aria-hidden="true">{colorName(color)}</span>
          </span>
        ))}
      </div>
    </GameOver>
  );
}
