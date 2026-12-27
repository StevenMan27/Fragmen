import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronsUp, RotateCcw, Undo2, Volume2, VolumeX } from 'lucide-react';
import { useApp } from '../../app/providers/AppProvider';
import { formatNumber } from '../../engine/format';
import { useSound } from '../../engine/sound';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import type { AssetRef } from '../../lib/assets';
import { useGameAsset } from '../../lib/useGameAsset';
import { GAMES } from '../../registry/gamesRegistry';
import type { GameMeta } from '../../registry/types';
import { LANDMARKS, MAX_FOLDS, announceFor, describeFolds, loadFolds, logPosition, saveFolds, thicknessAt } from './fold';
import type { FoldView, MoveKind } from './types';
import { FoldScene, useShellPaused } from './Stage';
import './styles.css';

const FALLBACK_META: GameMeta = {
  slug: 'paper-fold-to-moon', name: 'Lipat ke Bulan', tagline: '42 kali lipat, sampai menyentuh Bulan.',
  description: '', category: 'ruang', shell: 'immersive', priority: 'B', batch: 3,
  cover: 'images/covers/paper-fold-to-moon.webp', controls: [{ action: 'Lipat', keys: ['Spasi', 'Klik'] }],
  duration: 'quick', hasAudio: true, supportsKeyboard: true, supportsTouch: true, addedAt: '2026-12-26', version: '2.0.0',
};

const META: GameMeta = GAMES.find((game) => game.meta.slug === 'paper-fold-to-moon')?.meta ?? FALLBACK_META;
const MARKS = LANDMARKS.map((item) => {
  const spread = (logPosition(item.meters) * 100).toFixed(1);
  return { ...item, left: `${spread}%`, clamp: spread.startsWith('0.0') ? 'first' : 'none' };
});

// Bacaan utama: jumlah lipatan, tebal adaptif (mm, cm, m, km), dan jarak ke landmark berikutnya.
function Readout({ view }: { view: FoldView }) {
  const { folds, complete, size, beyond } = view;
  const sub = complete && beyond ? `Melewati Bulan sejauh ${beyond.value} ${beyond.unit}.` : 'Tebal tumpukan kertas';
  return (
    <>
      <header className="lipat-head">
        <div className="lipat-count">
          <p className="lipat-kicker">{complete ? 'Sampai di Bulan' : 'Tumpukan kertas'}</p>
          <p className="lipat-folds">
            <span className="lipat-folds-num num">{formatNumber(folds)}</span>
            <span className="lipat-folds-of num">/ {MAX_FOLDS} lipat</span>
          </p>
        </div>
        <p className="lipat-size">
          <span key={folds} className="lipat-size-num num">{size.value}</span>
          <span className="lipat-size-unit">{size.unit}</span>
        </p>
      </header>
      <p className="lipat-sub">{sub}</p>
      {view.next && view.gap ? (
        <p className="lipat-next">
          <span className="lipat-next-main">
            <strong className="num">{formatNumber(view.remainingFolds)}</strong> lipat lagi ke {view.next.name}
          </span>
          <span className="lipat-next-gap num">kurang {view.gap.value} {view.gap.unit}</span>
        </p>
      ) : (
        <p className="lipat-next">
          <span className="lipat-next-main">Bulan sudah tersentuh. Tidak ada yang lebih jauh.</span>
        </p>
      )}
    </>
  );
}

// Tangga landmark pada penggaris log 0,1 mm sampai 384.400 km, ditambah daftar lipatan tiap anak tangga.
function Ladder({ view }: { view: FoldView }) {
  const marker = `${(logPosition(thicknessAt(view.folds)) * 100).toFixed(1)}%`;
  return (
    <section className="lipat-ladder" aria-label="Tangga ukuran dari kertas sampai Bulan">
      <div className="lipat-ruler" aria-hidden="true">
        <span className="lipat-ruler-line" />
        <span className="lipat-ruler-fill" style={{ width: marker }} />
        {MARKS.map((item, index) => (
          <span key={item.id} className="lipat-tick" data-done={view.folds >= item.folds ? 'true' : 'false'} data-edge={item.clamp} style={{ left: item.left }}>
            <span className="lipat-tick-dot" />
            <span className="lipat-tick-num num">{index + 1}</span>
          </span>
        ))}
        <span className="lipat-marker" style={{ left: marker }} />
      </div>
      <ol className="lipat-list">
        {MARKS.map((item, index) => {
          const reached = view.folds >= item.folds;
          const state = reached ? 'done' : view.next?.id === item.id ? 'next' : 'todo';
          const status = reached
            ? item.id === 'bulan' ? 'tersentuh' : 'tercapai'
            : `${formatNumber(item.folds - view.folds)} lipat lagi`;
          return (
            <li key={item.id} className="lipat-row" data-state={state}>
              <span className="lipat-row-num num" aria-hidden="true">{index + 1}</span>
              <span className="lipat-row-name">
                {item.name}
                <span className="lipat-row-sub num">{item.sub}</span>
              </span>
              <span className="lipat-row-status num">{status}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

interface ActionsProps {
  view: FoldView;
  muted: boolean;
  paused: boolean;
  onFold: () => void;
  onUndo: () => void;
  onReset: () => void;
  onMute: () => void;
}

// Tombol utama berganti peran saat selesai: "Mulai lagi" menggantikan "Lipat".
function Actions({ view, muted, paused, onFold, onUndo, onReset, onMute }: ActionsProps) {
  const done = view.complete;
  return (
    <div className="lipat-actions" role="group" aria-label="Kontrol lipatan">
      <div className="lipat-actions-main">
        {done ? (
          <button key="again" type="button" className="lipat-btn lipat-btn-main" onClick={onReset} disabled={paused}>
            <RotateCcw size={18} aria-hidden="true" />
            Mulai lagi
          </button>
        ) : (
          <button key="fold" type="button" className="lipat-btn lipat-btn-main" onClick={onFold} disabled={paused} aria-keyshortcuts="Space Enter">
            <ChevronsUp size={18} aria-hidden="true" />
            Lipat
            <kbd className="lipat-kbd">Spasi</kbd>
          </button>
        )}
        <button
          type="button"
          className="lipat-btn lipat-btn-icon"
          onClick={onMute}
          aria-pressed={muted}
          aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'}
        >
          {muted ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}
        </button>
      </div>
      <div className="lipat-actions-sub">
        <button type="button" className="lipat-btn" onClick={onUndo} disabled={paused || view.folds === 0} aria-keyshortcuts="U" aria-label="Buka satu lipatan">
          <Undo2 size={18} aria-hidden="true" />
          Buka
          <kbd className="lipat-kbd">U</kbd>
        </button>
        <button type="button" className="lipat-btn" onClick={onReset} disabled={paused || view.folds === 0} aria-label="Ulangi dari 0 lipatan">
          <RotateCcw size={18} aria-hidden="true" />
          Ulangi
        </button>
      </div>
    </div>
  );
}

// Foto sampul Unsplash selalu tampil bersama kredit fotografernya.
function CoverPhoto({ cover }: { cover: AssetRef }) {
  const href = creditHref(cover);
  const label = creditLabel(cover);
  return (
    <figure className="lipat-photo">
      <img className="lipat-photo-img" src={assetSrc(cover, 'thumb')} alt={cover.alt} width={600} height={338} loading="lazy" decoding="async" />
      {label ? (
        <figcaption className="lipat-photo-credit">
          {href ? <a href={href} target="_blank" rel="noreferrer noopener">{label}</a> : label}
          <span className="lipat-photo-note">Kertas origami, foto suasana.</span>
        </figcaption>
      ) : null}
    </figure>
  );
}

// Lipat ke Bulan: 42 lipatan, tumpukan kertas menyaingi gedung, Everest, atmosfer, lalu Bulan.
export default function PaperFoldToMoon() {
  const { reducedMotion } = useApp();
  const sound = useSound();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const paused = useShellPaused(rootRef);
  const cover = useGameAsset(META, 'cover');
  const [folds, setFolds] = useState(loadFolds);
  const [announce, setAnnounce] = useState('');
  const foldsRef = useRef(folds);
  const pausedRef = useRef(paused);
  const toneRef = useRef(sound.tone);
  pausedRef.current = paused;
  toneRef.current = sound.tone;
  const view = describeFolds(folds);

  // Satu pintu untuk semua perubahan: status, simpanan, suara lipat, dan pengumuman.
  const commit = useCallback((kind: MoveKind) => {
    if (pausedRef.current) return;
    const cur = foldsRef.current;
    const next = kind === 'fold' ? Math.min(MAX_FOLDS, cur + 1) : kind === 'undo' ? Math.max(0, cur - 1) : 0;
    if (next === cur && kind !== 'reset') return;
    foldsRef.current = next;
    setFolds(next);
    saveFolds(next);
    setAnnounce(announceFor(describeFolds(next), kind));
    if (kind === 'fold' && next > cur && next < MAX_FOLDS) {
      toneRef.current({ freq: 800, slideTo: 620, duration: 0.085, type: 'triangle', gain: 0.07, attack: 0.004 });
    }
  }, []);

  const fold = useCallback(() => commit('fold'), [commit]);
  const undo = useCallback(() => commit('undo'), [commit]);
  const reset = useCallback(() => commit('reset'), [commit]);

  // Spasi dan Enter milik tombol yang sedang fokus; di luar tombol, keduanya melipat di sini.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      const target = event.target;
      if (target instanceof HTMLElement) {
        if (target.closest('dialog')) return;
        const tag = target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) return;
      }
      if (event.key === 'u' || event.key === 'U') {
        event.preventDefault();
        commit('undo');
        return;
      }
      if (event.key === ' ' || event.key === 'Spacebar' || event.key === 'Enter') {
        if (target instanceof HTMLElement && target.closest('button, a, summary, [role="button"]')) return;
        event.preventDefault();
        commit('fold');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commit]);

  return (
    <div
      ref={rootRef}
      className="lipat-root"
      role="region"
      aria-label="Lipat ke Bulan"
      data-cat="ruang"
      data-complete={view.complete ? 'true' : 'false'}
      data-reduced={reducedMotion ? 'true' : 'false'}
    >
      <div className="lipat-layout">
        <section className="lipat-visual" aria-label="Panggung lipatan">
          <FoldScene folds={folds} complete={view.complete} paused={paused} reduced={reducedMotion} onFold={fold} />
          {paused ? <p className="lipat-paused" role="status">Dijeda</p> : null}
        </section>

        <aside className="lipat-panel" aria-label="Panel lipatan">
          <Readout view={view} />
          <Actions view={view} muted={sound.muted} paused={paused} onFold={fold} onUndo={undo} onReset={reset} onMute={sound.toggleMute} />
          <Ladder view={view} />
          <p className="lipat-hint">
            <kbd className="lipat-kbd">Spasi</kbd> atau <kbd className="lipat-kbd">Enter</kbd> lipat,{' '}
            <kbd className="lipat-kbd">U</kbd> buka satu lipatan. Panggung juga bisa diklik.
          </p>
          {cover ? <CoverPhoto cover={cover} /> : null}
        </aside>
      </div>

      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announce}
      </p>
    </div>
  );
}
