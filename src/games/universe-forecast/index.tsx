// Prakiraan Semesta: mesin waktu kosmik 12 era, dari hari ini sampai 1 kuadriliun tahun.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useApp } from '../../app/providers/AppProvider';
import { assetSrc, creditHref, creditLabel } from '../../lib/assets';
import { useGameAsset } from '../../lib/useGameAsset';
import type { GameMeta } from '../../registry/types';
import { ERAS, eraAt, eraIndexAt, loadForecast, saveForecast, tFromYear, yearFromT, yearSpeech } from './eras';
import type { Era, State } from './types';
import { EraStrip, Feature, TimeControls } from './Timeline';
import { UniverseCanvas } from './UniverseCanvas';
import './semesta.css';

const META: GameMeta = {
  slug: 'universe-forecast',
  name: 'Prakiraan Semesta',
  tagline: 'Cuaca besok, diukur dalam miliar tahun.',
  description: 'Ramalan cuaca kosmik yang serius secara fisika dan konyol secara tampilan.',
  category: 'ruang',
  shell: 'reader',
  priority: 'B',
  batch: 3,
  cover: 'images/covers/universe-forecast.webp',
  controls: [{ action: 'Ganti hari', keys: ['Klik', 'Panah'] }],
  duration: 'quick',
  hasAudio: false,
  supportsKeyboard: true,
  supportsTouch: true,
  addedAt: '2026-12-27',
  version: '1.0.0',
};

// Bilah atas shell menandai jeda lewat data-paused pada induk; tab tersembunyi ikut menghentikan animasi.
function useShellPaused(rootRef: RefObject<HTMLDivElement | null>): boolean {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const host = rootRef.current?.closest('.game-canvas-host');
    if (!host) return;
    const sync = () => setPaused(host.getAttribute('data-paused') === 'true' || document.hidden);
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(host, { attributes: true, attributeFilter: ['data-paused'] });
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, [rootRef]);
  return paused;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.closest('dialog, textarea, select')) return true;
  if (target.isContentEditable) return true;
  return target instanceof HTMLInputElement && target.type !== 'range';
}

export default function UniverseForecast() {
  const { reducedMotion } = useApp();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const paused = useShellPaused(rootRef);
  const cover = useGameAsset(META, 'cover');
  const [state, setState] = useState<State>(loadForecast);
  const [t, setT] = useState<number>(() => tFromYear(state.year));
  const [coverFailed, setCoverFailed] = useState(false);

  const era = eraAt(state.year);
  const index = eraIndexAt(state.year);
  const creditText = cover ? creditLabel(cover) : null;
  const creditLink = cover ? creditHref(cover) : null;

  useEffect(() => {
    saveForecast(state);
  }, [state]);

  const pickEra = useCallback((next: Era) => {
    setT(tFromYear(next.year));
    setState({ year: next.year, era: next.id });
  }, []);

  const slide = useCallback((raw: number) => {
    const nextT = Math.min(1, Math.max(0, raw));
    const year = yearFromT(nextT);
    setT(nextT);
    setState({ year, era: eraAt(year).id });
  }, []);

  const step = useCallback((dir: number) => {
    const target = ERAS[eraIndexAt(state.year) + dir];
    if (!target) return;
    setT(tFromYear(target.year));
    setState({ year: target.year, era: target.id });
  }, [state.year]);

  const reset = useCallback(() => {
    setT(0);
    setState({ year: 0, era: 'today' });
  }, []);

  const goPrev = useCallback(() => step(-1), [step]);
  const goNext = useCallback(() => step(1), [step]);
  const onCoverError = useCallback(() => setCoverFailed(true), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      const host = rootRef.current?.closest('.game-canvas-host');
      if (host?.getAttribute('data-paused') === 'true') return;
      const key = event.key.toLowerCase();
      if (key >= '1' && key <= '9') {
        const picked = ERAS[Number(key) - 1];
        if (picked) {
          event.preventDefault();
          pickEra(picked);
        }
        return;
      }
      if (key === 'r') {
        event.preventDefault();
        reset();
        return;
      }
      if (event.target instanceof HTMLInputElement && event.target.type === 'range') return;
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        step(-1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        step(1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pickEra, reset, step]);

  const showSource = cover !== undefined && !coverFailed;

  return (
    <div ref={rootRef} className="semesta-root" data-cat="ruang" data-calm={reducedMotion ? 'true' : 'false'}>
      <header className="semesta-masthead">
        <p className="semesta-kicker">Prakiraan Semesta · Edisi hari ini sampai 1 kuadriliun tahun</p>
        <h2 className="semesta-masthead-title">Cuaca besok, diukur dalam miliar tahun.</h2>
        <p className="semesta-lede">
          Geser mesin waktu dari hari ini sampai satu kuadriliun tahun ke depan. Ramalannya konyol, angkanya serius.
        </p>
      </header>

      <figure className="semesta-stage">
        <UniverseCanvas era={era} calm={reducedMotion} paused={paused} />
        <figcaption className="semesta-stage-caption">
          <span className="semesta-stage-dot" aria-hidden="true" />
          <span>{era.title}</span>
          <span className="semesta-stage-sep" aria-hidden="true">/</span>
          <span>{paused ? 'Dijeda' : 'Langit prosedural'}</span>
        </figcaption>
      </figure>

      <TimeControls t={t} year={state.year} onSlide={slide} onStep={step} onReset={reset} />

      <Feature
        key={era.id}
        era={era}
        index={index}
        onPrev={goPrev}
        onNext={goNext}
      />

      <EraStrip currentId={era.id} onPick={pickEra} />

      {showSource && cover ? (
        <aside className="semesta-source" aria-label="Sumber gambar sampul">
          <img
            className="semesta-source-img"
            src={assetSrc(cover, 'cover')}
            alt={cover.alt}
            width={1200}
            height={675}
            loading="lazy"
            decoding="async"
            onError={onCoverError}
          />
          <div className="semesta-source-body">
            <p className="semesta-source-title">Gambar sampul: {cover.alt}</p>
            <p className="semesta-source-note">Foto antariksa asli dari arsip NASA. Dipakai sebagai pembuka, bukan ramalan.</p>
            {creditText ? (
              <p className="semesta-source-credit">
                {creditLink ? (
                  <a href={creditLink} target="_blank" rel="noreferrer noopener">{creditText}</a>
                ) : (
                  creditText
                )}
              </p>
            ) : null}
          </div>
        </aside>
      ) : null}

      <footer className="semesta-colophon">
        <p>
          Panah pada slider menggeser tahun. Panah kiri dan kanan berpindah era. Tombol 1 sampai 9 melompat ke
          sembilan era pertama. R mengembalikan ke hari ini. Pilihanmu tersimpan di peramban ini.
        </p>
        <p className="semesta-colophon-small">
          Tahun dihitung dalam kalender Bumi hingga 1 kuadriliun tahun. Semua angka adalah perkiraan ilmiah yang
          dibulatkan, bukan tanggal pasti.
        </p>
      </footer>

      <p className="sr-only" aria-live="polite" aria-atomic="true">{`${yearSpeech(state.year)}. ${era.title}.`}</p>
    </div>
  );
}
