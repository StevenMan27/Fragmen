// Tiga bagian editorial Prakiraan Semesta: mesin waktu, strip 12 era, dan sorotan era.
import { useId } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { formatNumber } from '../../engine/format';
import { ERAS, eraIndexAt, tFromYear, yearReadout } from './eras';
import type { Era } from './types';

// Tiga penanda di rel waktu. Penanda tengah disembunyikan di layar sempit lewat CSS (anak ke-2).
const TICKS: readonly { t: number; label: string }[] = [
  { t: 0, label: 'kini' },
  { t: tFromYear(1e9), label: '1 miliar' },
  { t: 1, label: '1 kuadriliun' },
];

interface TimeControlsProps {
  t: number;
  year: number;
  onSlide: (t: number) => void;
  onStep: (step: number) => void;
  onReset: () => void;
}

export function TimeControls({ t, year, onSlide, onStep, onReset }: TimeControlsProps) {
  const sliderId = useId();
  const index = eraIndexAt(year);
  const atStart = index <= 0;
  const atEnd = index >= ERAS.length - 1;
  return (
    <section className="semesta-clock" aria-label="Mesin waktu kosmik">
      <p className="semesta-clock-kicker">
        <span className="semesta-kicker">Prakiraan cuaca kosmik</span>
        <span className="semesta-clock-count num">{formatNumber(index + 1)} / {formatNumber(ERAS.length)} era</span>
      </p>
      <p className="semesta-clock-year" aria-hidden="true">
        <span className="num">{yearReadout(year)}</span>
      </p>
      <div className="semesta-clock-row">
        <button
          type="button"
          className="semesta-step"
          onClick={() => onStep(-1)}
          disabled={atStart}
          aria-label="Era sebelumnya"
          aria-keyshortcuts="ArrowLeft"
        >
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
        <div className="semesta-track">
          <div className="semesta-rail" aria-hidden="true">
            <span className="semesta-fill" style={{ width: `${(t * 100).toFixed(2)}%` }} />
          </div>
          <label className="sr-only" htmlFor={sliderId}>
            Tahun dari sekarang, skala logaritmik dari hari ini sampai 1 kuadriliun tahun
          </label>
          <input
            id={sliderId}
            className="semesta-slider"
            type="range"
            min={0}
            max={1}
            step={0.0002}
            value={t}
            onChange={(event) => onSlide(Number(event.currentTarget.value))}
            aria-valuetext={yearReadout(year)}
          />
          <div className="semesta-ticks" aria-hidden="true">
            {TICKS.map((tick) => (
              <span key={tick.label} className="semesta-tick" style={{ left: `${(tick.t * 100).toFixed(2)}%` }}>
                {tick.label}
              </span>
            ))}
          </div>
        </div>
        <button
          type="button"
          className="semesta-step"
          onClick={() => onStep(1)}
          disabled={atEnd}
          aria-label="Era berikutnya"
          aria-keyshortcuts="ArrowRight"
        >
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </div>
      <div className="semesta-clock-foot">
        <p className="semesta-clock-note">
          Skala logaritmik: 12 era dalam satu tarikan. Kiri dan kanan berpindah era, panah menggeser tahun sedikit.
        </p>
        <button type="button" className="semesta-reset" onClick={onReset} aria-keyshortcuts="R">
          <RotateCcw size={16} aria-hidden="true" />
          Kembali ke hari ini
        </button>
      </div>
    </section>
  );
}

interface EraStripProps {
  currentId: string;
  onPick: (era: Era) => void;
}

export function EraStrip({ currentId, onPick }: EraStripProps) {
  return (
    <nav className="semesta-strip" aria-label="12 era kosmik">
      <div className="semesta-strip-head">
        <h3 className="semesta-strip-title">Ramalan per era</h3>
        <p className="semesta-strip-hint">Tekan angka 1 sampai 9 untuk lompat ke era pertama.</p>
      </div>
      <div className="semesta-chips">
        {ERAS.map((era, index) => (
          <button
            key={era.id}
            type="button"
            className="semesta-chip"
            aria-pressed={era.id === currentId}
            onClick={() => onPick(era)}
          >
            {index < 9 ? (
              <span className="semesta-chip-key num" aria-hidden="true">{index + 1}</span>
            ) : null}
            <span className="semesta-chip-year num">{era.chip}</span>
            <span className="semesta-chip-title">{era.title}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}

interface FeatureProps {
  era: Era;
  index: number;
  onPrev: () => void;
  onNext: () => void;
}

export function Feature({ era, index, onPrev, onNext }: FeatureProps) {
  const hasPrev = index > 0;
  const hasNext = index < ERAS.length - 1;
  return (
    <article className="semesta-feature" aria-labelledby="semesta-era-title">
      <div className="semesta-feature-head">
        <p className="semesta-feature-index num">Era {formatNumber(index + 1)} dari {formatNumber(ERAS.length)}</p>
        <p className="semesta-feature-date num">{era.year === 0 ? 'Hari ini' : `${era.chip} tahun lagi`}</p>
      </div>
      <h3 className="semesta-feature-title" id="semesta-era-title">{era.title}</h3>
      <p className="semesta-forecast">
        <span className="semesta-forecast-tag">Prakiraan</span>
        <span className="semesta-forecast-text">{era.forecast}</span>
      </p>
      <p className="semesta-body">{era.body}</p>
      <dl className="semesta-figures">
        {era.figures.map((figure) => (
          <div key={figure.label} className="semesta-figure">
            <dt className="semesta-figure-label">{figure.label}</dt>
            <dd className="semesta-figure-value num">{figure.value}</dd>
          </div>
        ))}
      </dl>
      <p className="semesta-uncertainty"><strong>Catatan jujur:</strong> {era.uncertainty}</p>
      <div className="semesta-feature-nav">
        <button type="button" className="semesta-nav-btn" onClick={onPrev} disabled={!hasPrev}>
          <ChevronLeft size={18} aria-hidden="true" />
          Era sebelumnya
        </button>
        <button type="button" className="semesta-nav-btn" onClick={onNext} disabled={!hasNext}>
          Era berikutnya
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}
