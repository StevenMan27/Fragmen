import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Minus, Plus, RotateCcw } from 'lucide-react';
import { useApp } from '../../app/providers/AppProvider';
import { formatNumber } from '../../engine/format';
import { clamp } from '../../engine/math';
import { assetSrc, creditHref, creditLabel, type AssetRef } from '../../lib/assets';
import { useGameAsset } from '../../lib/useGameAsset';
import { Diagram } from './Diagram';
import { META, TRACKS, UNITS, announceText, formatValue, loadSave, otherUnits, trackById, writeSave } from './tracks';
import { DEFAULT_STATE, SCALE_MAX, SCALE_MIN, SCALE_STEP, UNIT_IDS } from './types';
import type { TrackId, Unit } from './types';
import './earth-speed.css';

function clampScale(value: number): number {
  return Math.round(clamp(value, SCALE_MIN, SCALE_MAX) * 10) / 10;
}

function nextUnit(unit: Unit): Unit {
  return UNIT_IDS[(UNIT_IDS.indexOf(unit) + 1) % UNIT_IDS.length] ?? 'kmh';
}

function skipTarget(target: EventTarget | null): { skipAll: boolean; isRange: boolean } {
  if (!(target instanceof HTMLElement)) return { skipAll: false, isRange: false };
  if (target.closest('dialog') || target.isContentEditable) return { skipAll: true, isRange: false };
  const tag = target.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return { skipAll: true, isRange: false };
  const isRange = target instanceof HTMLInputElement && target.type === 'range';
  if (tag === 'INPUT' && !isRange) return { skipAll: true, isRange: false };
  return { skipAll: false, isRange };
}

function NasaPhoto({ asset }: { asset: AssetRef }) {
  const credit = creditLabel(asset);
  const href = creditHref(asset);
  return (
    <figure className="cepat-photo">
      <img className="cepat-photo-img" src={assetSrc(asset, 'cover')} alt={asset.alt} width={1200} height={675} loading="lazy" decoding="async" />
      {credit ? (
        <figcaption className="cepat-photo-cap">
          {href ? (
            <a className="cepat-photo-link" href={href} target="_blank" rel="noopener noreferrer">
              {credit}
            </a>
          ) : (
            credit
          )}
        </figcaption>
      ) : null}
    </figure>
  );
}

export default function EarthSpeed() {
  const { reducedMotion } = useApp();
  const saved = useMemo(loadSave, []);
  const [track, setTrack] = useState<TrackId>(saved.track);
  const [unit, setUnit] = useState<Unit>(saved.unit);
  const [scale, setScale] = useState<number>(DEFAULT_STATE.scale);
  const [paused, setPaused] = useState(false);
  const [announce, setAnnounce] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const cover = useGameAsset(META, 'cover');
  const hero = useGameAsset(META, 'hero');
  const active = trackById(track);

  useEffect(() => {
    writeSave({ track, unit });
  }, [track, unit]);

  // Tombol jeda di bilah atas shell menulis data-paused pada pembungkus kanvas.
  useEffect(() => {
    const host = rootRef.current?.closest('.game-canvas-host');
    if (!host) return;
    const sync = () => setPaused(host.getAttribute('data-paused') === 'true');
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(host, { attributes: true, attributeFilter: ['data-paused'] });
    return () => observer.disconnect();
  }, []);

  const pick = useCallback((id: TrackId) => {
    setTrack(id);
    setAnnounce(announceText(id, unit));
  }, [unit]);

  const cycleUnit = useCallback(() => {
    const next = nextUnit(unit);
    setUnit(next);
    setAnnounce(announceText(track, next));
  }, [track, unit]);

  const nudgeScale = useCallback((delta: number) => {
    setScale((value) => clampScale(value + delta));
  }, []);

  const reset = useCallback(() => {
    setTrack(DEFAULT_STATE.track);
    setUnit(DEFAULT_STATE.unit);
    setScale(DEFAULT_STATE.scale);
    setAnnounce(`Dikembalikan ke bawaan. ${announceText(DEFAULT_STATE.track, DEFAULT_STATE.unit)}`);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
      const { skipAll, isRange } = skipTarget(event.target);
      if (skipAll) return;
      const key = event.key;
      if (key === 'u' || key === 'U') {
        event.preventDefault();
        cycleUnit();
        return;
      }
      if (key === 'r' || key === 'R') {
        event.preventDefault();
        reset();
        return;
      }
      if (isRange) return;
      const index = TRACKS.findIndex((item) => item.id === track);
      if (key === 'ArrowRight' || key === 'ArrowDown') {
        event.preventDefault();
        const next = TRACKS[(index + 1) % TRACKS.length];
        if (next) pick(next.id);
      } else if (key === 'ArrowLeft' || key === 'ArrowUp') {
        event.preventDefault();
        const next = TRACKS[(index - 1 + TRACKS.length) % TRACKS.length];
        if (next) pick(next.id);
      } else if (key === '+' || key === '=') {
        event.preventDefault();
        nudgeScale(SCALE_STEP);
      } else if (key === '-' || key === '_') {
        event.preventDefault();
        nudgeScale(-SCALE_STEP);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [track, cycleUnit, reset, pick, nudgeScale]);

  const motionText = paused ? 'Dijeda' : reducedMotion ? 'Gerak diam' : 'Gerak aktif';
  const zoomPercent = formatNumber(Math.round(scale * 100));
  const diagramLabel = `Diagram empat lintasan konsentris. Lintasan aktif: ${active.name}, ${announceText(active.id, unit)}`;

  return (
    <div
      ref={rootRef}
      className="cepat-root"
      data-cat="ruang"
      data-paused={paused ? 'true' : 'false'}
      data-calm={reducedMotion ? 'true' : 'false'}
      role="region"
      aria-label="Seberapa Cepat Kita"
    >
      <header className="cepat-head">
        <p className="cepat-kicker">Ruang · Tata Surya</p>
        <h2 className="cepat-title">Bumi bergerak. Kamu juga, diam-diam.</h2>
        <p className="cepat-sub">
          Berdiri diam pun, kamu sedang melaju ke beberapa arah sekaligus. Pilih lintasan untuk melihat angkanya.
        </p>
      </header>

      <div className="cepat-layout">
        <section className="cepat-stage" aria-label="Diagram lintasan">
          <Diagram
            track={track}
            scale={scale}
            reduced={reducedMotion}
            paused={paused}
            label={active.short}
            description={diagramLabel}
          />
          <div className="cepat-stage-top">
            <span className="cepat-stage-kicker">Diagram lintasan</span>
            <span className="cepat-stage-state">{motionText}</span>
          </div>
          <div className="cepat-zoom" role="group" aria-label="Zoom diagram">
            <button
              type="button"
              className="cepat-zoom-btn"
              onClick={() => nudgeScale(-SCALE_STEP)}
              disabled={scale <= SCALE_MIN}
              aria-label="Perkecil diagram"
            >
              <Minus size={16} aria-hidden="true" />
            </button>
            <input
              type="range"
              className="slider cepat-range"
              min={SCALE_MIN}
              max={SCALE_MAX}
              step={SCALE_STEP}
              value={scale}
              onChange={(event) => setScale(clampScale(Number(event.currentTarget.value)))}
              aria-label="Zoom diagram"
              aria-valuetext={`Zoom ${zoomPercent} persen`}
            />
            <button
              type="button"
              className="cepat-zoom-btn"
              onClick={() => nudgeScale(SCALE_STEP)}
              disabled={scale >= SCALE_MAX}
              aria-label="Perbesar diagram"
            >
              <Plus size={16} aria-hidden="true" />
            </button>
            <output className="cepat-zoom-out num" aria-hidden="true">
              {zoomPercent}%
            </output>
          </div>
        </section>

        <div className="cepat-side">
          <section className="cepat-readout" aria-label="Kecepatan terpilih">
            <p className="cepat-frame">{active.frame}</p>
            <h3 className="cepat-name">{active.name}</h3>
            <p className="cepat-number-row">
              <span className="cepat-number num">{formatValue(active, unit)}</span>
              <span className="cepat-unit">{UNITS[unit].short}</span>
              <span className="cepat-unit-full">{UNITS[unit].long}</span>
            </p>
            <p className="cepat-other num">{otherUnits(active, unit)}</p>
            <p className="cepat-desc">{active.desc}</p>
            <p className="cepat-compare">
              <span className="cepat-compare-label">Bandingkan</span>
              {active.compare}
            </p>
            <p className="cepat-basis">{active.basis}</p>
          </section>

          <div className="cepat-controls">
            <div className="cepat-tracks" role="group" aria-label="Pilih lintasan">
              {TRACKS.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  className="cepat-track"
                  aria-pressed={track === item.id}
                  onClick={() => pick(item.id)}
                >
                  <span className="cepat-track-num num">{index + 1}</span>
                  <span className="cepat-track-name">{item.short}</span>
                </button>
              ))}
            </div>
            <div className="cepat-actions">
              <button
                type="button"
                className="cepat-unit-btn"
                onClick={cycleUnit}
                aria-keyshortcuts="U"
                aria-label={`Ganti satuan. Sekarang ${UNITS[unit].long}.`}
              >
                <ArrowLeftRight size={16} aria-hidden="true" />
                <span className="cepat-action-label">Satuan</span>
                <span className="cepat-action-value num">{UNITS[unit].short}</span>
              </button>
              <button
                type="button"
                className="cepat-reset"
                onClick={reset}
                aria-keyshortcuts="R"
                aria-label="Kembalikan lintasan, satuan, dan zoom ke bawaan"
              >
                <RotateCcw size={16} aria-hidden="true" />
                <span>Atur ulang</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <p className="cepat-keys">
        <kbd className="kbd">Panah</kbd> pindah lintasan
        <span aria-hidden="true"> · </span>
        <kbd className="kbd">U</kbd> ganti satuan
        <span aria-hidden="true"> · </span>
        <kbd className="kbd">+</kbd> <kbd className="kbd">-</kbd> zoom
        <span aria-hidden="true"> · </span>
        <kbd className="kbd">R</kbd> atur ulang
      </p>

      {cover || hero ? (
        <div className="cepat-photos" aria-label="Arsip gambar NASA">
          {cover ? <NasaPhoto asset={cover} /> : null}
          {hero ? <NasaPhoto asset={hero} /> : null}
        </div>
      ) : null}

      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announce}
      </p>
    </div>
  );
}
