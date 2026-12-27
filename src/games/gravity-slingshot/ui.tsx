// Ketapel Gravitasi: data level, simpan progres, teks status, serta HUD dan panel overlay.
import type { ReactNode } from 'react';
import { RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { formatNumber, formatPercent } from '../../engine/format';
import { clampInt, isRecord, packSave, unpackSave } from '../../engine/save';
import { readStorageRaw, writeStorageRaw } from '../../engine/storage';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import type { AssetRef } from '../../lib/assets';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';
import type { Level, LoseReason, Status } from './types';

const FALLBACK_META: GameMeta = {
  slug: 'gravity-slingshot', name: 'Ketapel Gravitasi', tagline: 'Manfaatkan planet, jangan tabrak.',
  description: 'Rencanakan lintasan roket yang memanfaatkan gravitasi planet untuk mencapai target.',
  category: 'ruang', shell: 'immersive', priority: 'B', batch: 3, cover: 'images/covers/gravity-slingshot.webp',
  controls: [{ action: 'Arahkan', keys: ['Seret', 'Panah'] }], duration: 'medium', hasAudio: true,
  supportsKeyboard: true, supportsTouch: true, addedAt: '2026-12-27', version: '1.0.0',
};
export const META: GameMeta = GAMES.find((game) => game.meta.slug === 'gravity-slingshot')?.meta ?? FALLBACK_META;

// Lima level tangan: roket selalu di kiri, cincin target di kanan, planet jadi pembelok.
export const LEVELS: readonly [Level, Level, Level, Level, Level] = [
  {
    name: 'Ayunan Pertama',
    hint: 'Sudut landai membuat planet oranye membelokkan roket ke cincin. Sudut tengah menabraknya.',
    ship: { x: 112, y: 566 },
    target: { x: 1076, y: 182, r: 58 },
    planets: [
      { x: 643, y: 356, r: 68, mu: 2_300_000, color: 0 },
      { x: 940, y: 544, r: 44, mu: 1_300_000, color: 1 },
    ],
  },
  {
    name: 'Gerbang Ganda',
    hint: 'Planet ungu menarik ke atas, planet merah menjaga bawah. Tembakan landai atau tinggi, hindari sudut tengah.',
    ship: { x: 146, y: 600 },
    target: { x: 1108, y: 148, r: 56 },
    planets: [
      { x: 620, y: 358, r: 62, mu: 4_800_000, color: 2 },
      { x: 1042, y: 500, r: 66, mu: 5_000_000, color: 3 },
    ],
  },
  {
    name: 'Tiga Bulan',
    hint: 'Planet kecil di kiri atas menahan laju. Coba sudut curam ke celah atas.',
    ship: { x: 126, y: 570 },
    target: { x: 1114, y: 190, r: 54 },
    planets: [
      { x: 582, y: 370, r: 74, mu: 7_000_000, color: 1 },
      { x: 402, y: 326, r: 42, mu: 1_500_000, color: 0 },
      { x: 616, y: 206, r: 52, mu: 2_900_000, color: 2 },
    ],
  },
  {
    name: 'Empat Penjaga',
    hint: 'Empat planet mengapit jalur. Tembakan rendah atau curam lebih aman daripada sudut tengah.',
    ship: { x: 114, y: 582 },
    target: { x: 1054, y: 126, r: 54 },
    planets: [
      { x: 696, y: 326, r: 74, mu: 5_000_000, color: 0 },
      { x: 506, y: 384, r: 50, mu: 3_100_000, color: 1 },
      { x: 942, y: 276, r: 40, mu: 1_000_000, color: 2 },
      { x: 340, y: 610, r: 40, mu: 1_100_000, color: 3 },
    ],
  },
  {
    name: 'Kunci Terakhir',
    hint: 'Planet raksasa menghadang di tengah. Sudut tinggi atau tembakan nyaris datar bisa melewatinya.',
    ship: { x: 108, y: 608 },
    target: { x: 1040, y: 78, r: 52 },
    planets: [
      { x: 620, y: 322, r: 82, mu: 11_500_000, color: 0 },
      { x: 786, y: 284, r: 36, mu: 1_900_000, color: 1 },
      { x: 1064, y: 372, r: 66, mu: 9_000_000, color: 2 },
      { x: 886, y: 204, r: 68, mu: 7_200_000, color: 3 },
    ],
  },
];

// Simpan progres: hanya nomor level (1 sampai 5). Data rusak kembali ke level 1.
const SAVE_KEY = 'gravity-slingshot';
const SAVE_VERSION = 1;
interface Progress { level: number }
function isProgress(value: unknown): value is Progress {
  return isRecord(value) && typeof value.level === 'number' && Number.isFinite(value.level);
}
export function loadProgress(): number {
  const saved = unpackSave<Progress>(readStorageRaw(SAVE_KEY), SAVE_VERSION, isProgress);
  return clampInt(saved?.level, 1, LEVELS.length, 1) - 1;
}
export function saveProgress(index: number): void {
  writeStorageRaw(SAVE_KEY, packSave({ level: clampInt(index + 1, 1, LEVELS.length, 1) }, SAVE_VERSION));
}

export const WIN_NOTES: readonly number[] = [523.25, 659.25, 783.99, 1046.5];
export const LOSE_TITLE: Readonly<Record<LoseReason, string>> = {
  crash: 'Roket menabrak planet.',
  bounds: 'Roket keluar medan.',
  timeout: 'Roket melayang terlalu lama.',
};
export const LOSE_TEXT: Readonly<Record<LoseReason, string>> = {
  crash: 'Manfaatkan belokan gravitasi planet dari jarak aman, jangan sampai bersentuhan.',
  bounds: 'Jaga lintasan tetap di dalam bingkai bintang. Roket yang keluar dianggap hilang.',
  timeout: 'Batas terbang 16 detik habis. Coba daya lebih besar atau sudut lain.',
};

export function statusText(status: Status, held: boolean, reason: LoseReason | null): string {
  if (held && (status === 'aim' || status === 'fly')) return 'Dijeda';
  if (status === 'intro') return 'Siap mulai';
  if (status === 'aim') return 'Siap diluncurkan';
  if (status === 'fly') return 'Meluncur';
  if (status === 'won') return 'Target tercapai';
  if (reason === 'bounds') return 'Keluar medan';
  if (reason === 'timeout') return 'Waktu habis';
  return 'Menabrak planet';
}

function Cover({ cover }: { cover: AssetRef | undefined }) {
  if (!cover) return null;
  const href = creditHref(cover);
  const label = creditLabel(cover);
  return (
    <figure className="ketapel-photo">
      <img src={assetSrc(cover, 'cover')} alt={cover.alt} width={1200} height={675} loading="lazy" decoding="async" />
      {label ? (
        <figcaption className="ketapel-credit">
          {href ? <a href={href} target="_blank" rel="noreferrer noopener">{label}</a> : <span>{label}</span>}
        </figcaption>
      ) : null}
    </figure>
  );
}

interface PanelProps {
  top?: ReactNode; kicker: string; title: string; text: string; actions: ReactNode;
  tag?: { win: boolean; text: string }; note?: string; children?: ReactNode;
}
function Panel({ top, kicker, title, text, actions, tag, note, children }: PanelProps) {
  return (
    <div className="ketapel-overlay">
      <div className="ketapel-card">
        {top}
        <div className="ketapel-body">
          <p className="ketapel-kicker">{kicker}</p>
          {tag ? <span className={tag.win ? 'ketapel-tag ketapel-tag-win' : 'ketapel-tag ketapel-tag-lose'}>{tag.text}</span> : null}
          <h2>{title}</h2>
          <p>{text}</p>
          {children}
          {note ? <p className="ketapel-meta">{note}</p> : null}
        </div>
        <div className="ketapel-actions">{actions}</div>
      </div>
    </div>
  );
}

interface HudProps { levelNo: string; total: string; name: string; status: string; power: number; attempts: number }
export function Hud({ levelNo, total, name, status, power, attempts }: HudProps) {
  return (
    <div className="ketapel-hud" role="group" aria-label="Status permainan">
      <p className="ketapel-kicker">Level {levelNo} dari {total}</p>
      <p className="ketapel-name">{name}</p>
      <p className="ketapel-status">{status}</p>
      <div className="ketapel-power">
        <span>Daya luncur {formatPercent(power, 0)}</span>
        <div className="ketapel-bar" aria-hidden="true"><span style={{ width: formatPercent(power, 0) }} /></div>
      </div>
      <p className="ketapel-meta">Percobaan {formatNumber(attempts)}</p>
    </div>
  );
}

interface ToolsProps { muted: boolean; onRestart: () => void; onMute: () => void }
export function Tools({ muted, onRestart, onMute }: ToolsProps) {
  return (
    <div className="ketapel-tools">
      <Button variant="icon" className="ketapel-tool" onClick={onRestart} aria-label="Ulangi level" title="Ulangi level (R)">
        <RotateCcw size={18} aria-hidden="true" />
      </Button>
      <Button variant="icon" className="ketapel-tool" onClick={onMute} aria-pressed={muted} aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'}>
        {muted ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}
      </Button>
    </div>
  );
}

export function Hint() {
  return (
    <p className="ketapel-hint">
      Seret mundur dari roket lalu lepas. <kbd className="kbd">Panah</kbd> sudut dan daya,{' '}
      <kbd className="kbd">Spasi</kbd> luncur, <kbd className="kbd">R</kbd> ulangi.
    </p>
  );
}

interface IntroProps { cover: AssetRef | undefined; levelNo: string; total: string; level: Level; onStart: () => void }
export function IntroPanel({ cover, levelNo, total, level, onStart }: IntroProps) {
  return (
    <Panel
      top={<Cover cover={cover} />} kicker={`Level ${levelNo} dari ${total}`} title={level.name} text={level.hint}
      actions={<Button variant="primary" onClick={onStart} autoFocus>Mulai</Button>}
    >
      <ul className="ketapel-list">
        <li>Seret dari roket ke arah mundur, lalu lepaskan untuk meluncur.</li>
        <li><kbd className="kbd">Panah</kbd> atur sudut dan daya, <kbd className="kbd">Spasi</kbd> meluncurkan.</li>
        <li>Masuk cincin target tanpa menyentuh planet. <kbd className="kbd">R</kbd> ulangi, <kbd className="kbd">P</kbd> jeda.</li>
      </ul>
    </Panel>
  );
}

interface WonProps { levelNo: string; attempts: number; last: boolean; onNext: () => void; onAgain: () => void }
export function WonPanel({ levelNo, attempts, last, onNext, onAgain }: WonProps) {
  const count = formatNumber(attempts);
  return (
    <Panel
      kicker={`Level ${levelNo} selesai`} tag={{ win: true, text: 'Target tercapai' }}
      title={last ? 'Semua level tuntas.' : 'Roket masuk cincin.'}
      text={last ? `Lima lintasan gravitasi selesai, level terakhir dalam ${count} percobaan.` : `Target dicapai dalam ${count} percobaan. Level berikutnya lebih rapat.`}
      actions={
        <>
          <Button variant="primary" onClick={onNext} autoFocus>{last ? 'Main dari awal' : 'Level berikutnya'}</Button>
          <Button variant="secondary" onClick={onAgain}>Ulangi level</Button>
        </>
      }
    />
  );
}

interface LostProps { levelNo: string; reason: LoseReason | null; attempts: number; onRetry: () => void }
export function LostPanel({ levelNo, reason, attempts, onRetry }: LostProps) {
  return (
    <Panel
      kicker={`Level ${levelNo}`} tag={{ win: false, text: 'Gagal' }}
      title={reason ? LOSE_TITLE[reason] : 'Roket berhenti.'} text={reason ? LOSE_TEXT[reason] : 'Coba sudut dan daya lain.'}
      note={`Percobaan ${formatNumber(attempts)}`}
      actions={<Button variant="primary" onClick={onRetry} autoFocus>Coba lagi</Button>}
    />
  );
}
