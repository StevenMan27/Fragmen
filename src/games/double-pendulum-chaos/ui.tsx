// Ayun: META, hook shell, HUD, bilah tombol, layar pembuka dengan sampul dan kredit, dan modal panduan.
import { useEffect, useState } from 'react';
import type { MouseEvent as ReactMouseEvent, RefObject } from 'react';
import { CircleHelp, GitCompare, Pause, Play, RotateCcw, Spline } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { formatDecimal, formatNumber } from '../../engine/format';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import type { AssetRef } from '../../lib/assets';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';
import type { HudReadout, StatusKey } from './physics';

const FALLBACK_META: GameMeta = {
  slug: 'double-pendulum-chaos', name: 'Ayun', tagline: 'Dua bandul, satu kekacauan.',
  description: 'Dua bandul, satu kekacauan: ubah sudut sedikit, hasilnya jauh berbeda.',
  category: 'alam', shell: 'immersive', priority: 'B', batch: 3, cover: 'images/covers/double-pendulum-chaos.webp',
  controls: [{ action: 'Seret bandul', keys: ['Seret', 'Panah'] }], duration: 'quick', hasAudio: false,
  supportsKeyboard: true, supportsTouch: true, addedAt: '2026-12-27', version: '1.0.0',
};
export const META: GameMeta = GAMES.find((game) => game.meta.slug === 'double-pendulum-chaos')?.meta ?? FALLBACK_META;

const STATUS_TEXT: Record<StatusKey, string> = { ready: 'Siap', swing: 'Berayun', dijeda: 'Dijeda' };

// Bilah atas shell menandai jeda lewat data-paused pada induk; tab tersembunyi ikut menghentikan loop.
export function useShellPaused(rootRef: RefObject<HTMLDivElement | null>): boolean {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const host = rootRef.current?.closest('.game-canvas-host');
    if (!host) return;
    const sync = () => setPaused(host.getAttribute('data-paused') === 'true' || document.hidden);
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(host, { attributes: true, attributeFilter: ['data-paused'] });
    document.addEventListener('visibilitychange', sync);
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', sync); };
  }, [rootRef]);
  return paused;
}

// Tema gelap dibaca dari data-theme di elemen html supaya kanvas ikut palet yang sama dengan token.
export function useDark(): boolean {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark');
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setDark(root.dataset.theme === 'dark');
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);
  return dark;
}

// Tombol dan tautan memakai Spasi dan Enter sendiri; game tidak boleh merebutnya.
export function isControl(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest('button, a, dialog, input, select, textarea') !== null;
}

function Cover({ cover }: { cover: AssetRef | undefined }) {
  if (!cover) return null;
  const href = creditHref(cover);
  const label = creditLabel(cover);
  return (
    <figure className="ayun-photo">
      <img src={assetSrc(cover, 'cover')} alt={cover.alt} width={1200} height={675} loading="lazy" decoding="async" />
      {label ? (
        <figcaption className="ayun-credit">
          {href ? <a href={href} target="_blank" rel="noreferrer noopener">{label}</a> : <span>{label}</span>}
        </figcaption>
      ) : null}
    </figure>
  );
}

export function Intro({ cover, onStart }: { cover: AssetRef | undefined; onStart: () => void }) {
  return (
    <div className="ayun-overlay">
      <div className="ayun-card">
        <Cover cover={cover} />
        <div className="ayun-body">
          <p className="ayun-kicker">Ayun · Alam</p>
          <h2>Dua bandul, satu kekacauan.</h2>
          <p>
            Seret salah satu bandul ke sudut mana pun, lalu lepas. Ubah sudutnya sedikit saja, dan lintasan
            berikutnya bisa jauh berbeda.
          </p>
          <ul className="ayun-list">
            <li>Seret bandul lalu lepas untuk mengayun, atau <kbd className="kbd">Panah</kbd> atur sudut dan <kbd className="kbd">Spasi</kbd> lepas.</li>
            <li><kbd className="kbd">T</kbd> jejak, <kbd className="kbd">C</kbd> bandingkan dengan kembaran berselisih 0,5 derajat.</li>
            <li><kbd className="kbd">R</kbd> reset, <kbd className="kbd">P</kbd> jeda, <kbd className="kbd">?</kbd> panduan.</li>
          </ul>
        </div>
        <div className="ayun-actions">
          <Button variant="primary" className="ayun-btn ayun-btn-primary" onClick={onStart} autoFocus>Mulai mengayun</Button>
        </div>
      </div>
    </div>
  );
}

interface HudProps {
  readout: HudReadout;
  status: StatusKey;
  trailOn: boolean;
  ghostOn: boolean;
  canRelease: boolean;
  canPause: boolean;
  paused: boolean;
  onRelease: () => void;
  onPause: () => void;
  onTrail: () => void;
  onGhost: () => void;
  onReset: () => void;
  onHelp: () => void;
}

// Setelah diklik, tombol melepas fokus agar Spasi tetap milik bandul, bukan mengulang tombol.
function blurThen(action: () => void) {
  return (event: ReactMouseEvent<HTMLButtonElement>) => {
    event.currentTarget.blur();
    action();
  };
}

export function Hud({
  readout, status, trailOn, ghostOn, canRelease, canPause, paused,
  onRelease, onPause, onTrail, onGhost, onReset, onHelp,
}: HudProps) {
  return (
    <>
      <div className="ayun-hud" role="group" aria-label="Status bandul">
        <div className="ayun-hud-head">
          <p className="ayun-kicker">Ayun</p>
          <p className="ayun-status">{STATUS_TEXT[status]}</p>
        </div>
        <dl className="ayun-stats">
          <div className="ayun-stat">
            <dt>Sudut 1</dt>
            <dd>{formatNumber(readout.a1)}°</dd>
          </div>
          <div className="ayun-stat">
            <dt>Sudut 2</dt>
            <dd>{formatNumber(readout.a2)}°</dd>
          </div>
          <div className="ayun-stat">
            <dt>Energi</dt>
            <dd>{formatDecimal(readout.energy, 1)} J</dd>
          </div>
          {readout.sep !== null ? (
            <div className="ayun-stat">
              <dt>Beda posisi</dt>
              <dd>{formatDecimal(readout.sep, 2)} m</dd>
            </div>
          ) : null}
        </dl>
      </div>

      <p className="ayun-hint" aria-hidden="true">
        Seret bandul, lepas. <kbd className="kbd">Spasi</kbd> lepas, <kbd className="kbd">R</kbd> reset,{' '}
        <kbd className="kbd">T</kbd> jejak, <kbd className="kbd">C</kbd> bandingkan.
      </p>

      <div className="ayun-bar" role="toolbar" aria-label="Alat bandul">
        <div className="ayun-bar-main">
          <Button
            variant="primary"
            className="ayun-btn ayun-btn-primary"
            onClick={blurThen(onRelease)}
            disabled={!canRelease}
            aria-label="Lepas bandul"
            title="Lepas bandul (Spasi)"
          >
            <Play size={16} aria-hidden="true" />
            <span className="ayun-btn-label">Lepas</span>
          </Button>
          <Button
            variant="secondary"
            className="ayun-btn"
            onClick={blurThen(onPause)}
            disabled={!canPause}
            aria-label={paused ? 'Lanjutkan ayunan' : 'Jeda ayunan'}
            title="Jeda (P)"
          >
            {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
            <span className="ayun-btn-label">{paused ? 'Lanjut' : 'Jeda'}</span>
          </Button>
          <Button
            variant="secondary"
            className="ayun-btn"
            onClick={blurThen(onTrail)}
            aria-pressed={trailOn}
            aria-label="Jejak bandul 2"
            title="Jejak bandul 2 (T)"
          >
            <Spline size={16} aria-hidden="true" />
            <span className="ayun-btn-label">Jejak</span>
          </Button>
          <Button
            variant="secondary"
            className="ayun-btn"
            onClick={blurThen(onGhost)}
            aria-pressed={ghostOn}
            aria-label="Bandingkan dengan kembaran"
            title="Bandingkan dengan kembaran (C)"
          >
            <GitCompare size={16} aria-hidden="true" />
            <span className="ayun-btn-label">Bandingkan</span>
          </Button>
          <Button variant="secondary" className="ayun-btn" onClick={blurThen(onReset)} aria-label="Reset bandul" title="Reset (R)">
            <RotateCcw size={16} aria-hidden="true" />
            <span className="ayun-btn-label">Reset</span>
          </Button>
          <Button variant="secondary" className="ayun-btn" onClick={blurThen(onHelp)} aria-label="Buka panduan" title="Panduan (?)">
            <CircleHelp size={16} aria-hidden="true" />
            <span className="ayun-btn-label">Panduan</span>
          </Button>
        </div>
      </div>
    </>
  );
}

export function HelpModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} title="Cara bermain Ayun" onClose={onClose}>
      <div className="ayun-guide">
        <p>
          Ayun adalah bandul ganda: dua bandul yang dihubungkan ujung ke ujung. Gerakannya mengikuti hukum
          Newton, tetapi sangat peka terhadap sudut awal. Inilah kekacauan.
        </p>
        <ul>
          <li>Seret salah satu bandul dengan penunjuk atau jari, lalu lepas untuk mengayun dari keadaan diam.</li>
          <li>Tanpa penunjuk: <kbd className="kbd">Panah kiri</kbd> dan <kbd className="kbd">Panah kanan</kbd> memutar bandul 1, <kbd className="kbd">Shift</kbd> + panah memutar bandul 2, <kbd className="kbd">Spasi</kbd> atau <kbd className="kbd">Enter</kbd> melepas.</li>
          <li><kbd className="kbd">R</kbd> mengembalikan kedua sudut ke 120 derajat dan membersihkan jejak.</li>
          <li><kbd className="kbd">T</kbd> menyalakan atau mematikan jejak bandul 2.</li>
          <li><kbd className="kbd">C</kbd> menampilkan kembaran yang dilepas dengan sudut 1 berselisih 0,5 derajat. Makin lama, posisinya makin berjauhan.</li>
          <li><kbd className="kbd">P</kbd> atau <kbd className="kbd">Esc</kbd> menjeda, <kbd className="kbd">?</kbd> membuka panduan ini.</li>
        </ul>
        <p>
          Simulasi memakai RK4 dengan langkah tetap 240 kali per detik. Massa dan panjang tiap lengan 1, gravitasi
          9,81 m/s².
        </p>
      </div>
    </Modal>
  );
}
