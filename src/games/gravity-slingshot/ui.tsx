// Ketapel Gravitasi: META, teks kegagalan, HUD, dan panel overlay. Data level dan progres tinggal di levels.ts.
import type { ReactNode } from 'react';
import { RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { formatNumber, formatPercent } from '../../engine/format';
import { LOSE_TEXT, LOSE_TITLE } from './levels';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import type { AssetRef } from '../../lib/assets';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';
import type { Level, LoseReason } from './types';

const FALLBACK_META: GameMeta = {
  slug: 'gravity-slingshot', name: 'Ketapel Gravitasi', tagline: 'Manfaatkan planet, jangan tabrak.',
  description: 'Rencanakan lintasan roket yang memanfaatkan gravitasi planet untuk mencapai target.',
  category: 'ruang', shell: 'immersive', priority: 'B', batch: 3, cover: 'images/covers/gravity-slingshot.webp',
  controls: [{ action: 'Arahkan', keys: ['Seret', 'Panah'] }], duration: 'medium', hasAudio: true,
  supportsKeyboard: true, supportsTouch: true, addedAt: '2026-12-27', version: '1.0.0',
};
export const META: GameMeta = GAMES.find((game) => game.meta.slug === 'gravity-slingshot')?.meta ?? FALLBACK_META;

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
