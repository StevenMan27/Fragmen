// Hantaman: laboratorium tumbukan asteroid untuk 12 kota dunia.
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { CircleHelp, Crosshair, Volume2, VolumeX } from 'lucide-react';
import { useApp } from '../../app/providers/AppProvider';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Slider } from '../../components/ui/Slider';
import { formatNumber } from '../../engine/format';
import { useSound } from '../../engine/sound';
import { assetSrc, creditHref, creditLabel, srcSet } from '../../lib/assets';
import { CITIES, cityPhoto, findCity, formatCoords, loadCityPhotos, loadSavedCity, photoKey, saveCity } from './cities';
import type { CityPhotoMap } from './cities';
import { Guide, PendingCard, ResultCard, useShellPaused } from './Panels';
import { ImpactCanvas } from './ImpactCanvas';
import {
  ANGLE_MAX, ANGLE_MIN, DEFAULT_ANGLE, DEFAULT_DIAMETER, DEFAULT_VELOCITY, DIAMETER_MAX, DIAMETER_MIN,
  VELOCITY_MAX, VELOCITY_MIN, announceImpact, computeImpact, formatYield, heftOf,
} from './impact';
import type { Shot } from './impact';
import './hantam.css';

interface SliderSpec {
  key: 'diameterM' | 'velocityKms' | 'angleDeg';
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
}

const SLIDERS: readonly SliderSpec[] = [
  { key: 'diameterM', label: 'Diameter', min: DIAMETER_MIN, max: DIAMETER_MAX, step: 5, unit: 'm' },
  { key: 'velocityKms', label: 'Kecepatan', min: VELOCITY_MIN, max: VELOCITY_MAX, step: 1, unit: 'km/detik' },
  { key: 'angleDeg', label: 'Sudut', min: ANGLE_MIN, max: ANGLE_MAX, step: 5, unit: 'derajat' },
];

// Tombol, tautan, dan pilihan punya Spasi sendiri; range tetap fokus dengan panah.
const FOCUSABLE = 'button, a, select, textarea, input:not([type="range"])';

export default function AsteroidImpactLab() {
  const { reducedMotion } = useApp();
  const { tone, noise, muted, toggleMute } = useSound();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const paused = useShellPaused(rootRef);
  const selectId = useId();

  const [cityId, setCityId] = useState<string>(loadSavedCity);
  const [diameterM, setDiameterM] = useState(DEFAULT_DIAMETER);
  const [velocityKms, setVelocityKms] = useState(DEFAULT_VELOCITY);
  const [angleDeg, setAngleDeg] = useState(DEFAULT_ANGLE);
  const [shot, setShot] = useState<Shot | null>(null);
  const [photos, setPhotos] = useState<CityPhotoMap>(() => new Map());
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [announce, setAnnounce] = useState('');
  const [helpOpen, setHelpOpen] = useState(false);

  const shotRef = useRef<Shot | null>(null);
  const seqRef = useRef(0);
  const values = { diameterM, velocityKms, angleDeg };
  const city = findCity(cityId);
  const phase = shot ? shot.status : 'idle';
  const key = photoKey(city);
  const photo = cityPhoto(photos, city);
  const showPhoto = photo !== undefined && failedKey !== key;
  const creditText = showPhoto && photo ? creditLabel(photo) : null;
  const creditLink = showPhoto && photo ? creditHref(photo) : null;

  useEffect(() => {
    let alive = true;
    void loadCityPhotos().then((map) => {
      if (alive) setPhotos(map);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Mengubah parameter membatalkan tembakan lama supaya kawah tidak tertinggal di kota yang salah.
  const retune = useCallback((next: { diameterM?: number; velocityKms?: number; angleDeg?: number }) => {
    shotRef.current = null;
    setShot(null);
    setAnnounce('');
    if (next.diameterM !== undefined) setDiameterM(next.diameterM);
    if (next.velocityKms !== undefined) setVelocityKms(next.velocityKms);
    if (next.angleDeg !== undefined) setAngleDeg(next.angleDeg);
  }, []);

  const changeCity = useCallback((id: string) => {
    const picked = findCity(id);
    shotRef.current = null;
    setShot(null);
    setCityId(picked.id);
    saveCity(picked.id);
    setFailedKey(null);
    setAnnounce(`Kota tujuan: ${picked.name}, ${picked.country}. ${formatCoords(picked)}.`);
  }, []);

  const launch = useCallback(() => {
    if (paused || shotRef.current?.status === 'falling') return;
    const result = computeImpact({ diameterM, velocityKms, angleDeg });
    const next: Shot = {
      id: seqRef.current + 1,
      cityId: city.id,
      angleDeg,
      result,
      status: 'falling',
      calm: reducedMotion,
    };
    seqRef.current = next.id;
    shotRef.current = next;
    setShot(next);
    setAnnounce(`Batuan ${formatYield(result.megatons)} TNT meluncur menuju ${city.name}.`);
    tone({ freq: 130, slideTo: 640, duration: 0.58, type: 'triangle', gain: 0.1, attack: 0.08 });
    noise({ duration: 0.55, gain: 0.14, filterFreq: 1800 });
  }, [paused, diameterM, velocityKms, angleDeg, city, reducedMotion, tone, noise]);

  const handleImpact = useCallback((shotId: number) => {
    const current = shotRef.current;
    if (!current || current.id !== shotId || current.status === 'impacted') return;
    const hit: Shot = { ...current, status: 'impacted' };
    shotRef.current = hit;
    setShot(hit);
    const heft = heftOf(current.result.megatons);
    tone({ freq: 96, slideTo: 26, duration: 1.1, type: 'sine', gain: 0.3 + 0.28 * heft, attack: 0.01 });
    tone({ freq: 160, slideTo: 44, duration: 0.7, type: 'triangle', gain: 0.12 + 0.1 * heft, attack: 0.005 });
    noise({ duration: 1, gain: 0.18 + 0.2 * heft, filterFreq: 260 + 600 * heft });
    setAnnounce(announceImpact(city.name, current.result));
  }, [tone, noise, city.name]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && target.closest('dialog')) return;
      if (event.key === '?') {
        event.preventDefault();
        setHelpOpen(true);
        return;
      }
      if (helpOpen || paused || event.repeat) return;
      if (event.key === ' ' || event.key === 'Spacebar') {
        // Tombol, tautan, dan pilihan punya Spasi sendiri; slider tetap memakai panah, sisanya menjatuhkan.
        if (target instanceof HTMLElement && target.closest(FOCUSABLE)) return;
        event.preventDefault();
        launch();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [helpOpen, paused, launch]);

  const closeHelp = useCallback(() => setHelpOpen(false), []);
  const openHelp = useCallback(() => setHelpOpen(true), []);
  const hit = shot && shot.status === 'impacted' && shot.cityId === city.id ? shot : null;

  return (
    <div
      ref={rootRef}
      className="hantam-root"
      data-cat="ruang"
      data-phase={phase}
      data-calm={reducedMotion ? 'true' : 'false'}
      role="region"
      aria-label="Hantaman, laboratorium tumbukan asteroid"
    >
      <header className="hantam-head">
        <p className="hantam-kicker">Lab hantaman asteroid</p>
        <h2 className="hantam-title">Jatuhkan batu, lihat kotanya.</h2>
        <p className="hantam-sub">
          Atur ukuran, sudut, dan kecepatan asteroid lalu saksikan energi tumbukan terhadap kota kecil pilihanmu.
        </p>
      </header>

      <div className="hantam-grid">
        <div className="hantam-main">
          <section className="hantam-stage" aria-label={`Pemandangan ${city.name}, ${city.country}`}>
            <div className="hantam-world" ref={worldRef}>
              {showPhoto && photo && (
                <img
                  key={key}
                  className="hantam-photo"
                  src={assetSrc(photo, 'cover')}
                  srcSet={srcSet(photo)}
                  sizes="(min-width: 960px) 760px, 100vw"
                  alt={photo.alt}
                  width={1200}
                  height={675}
                  loading="lazy"
                  decoding="async"
                  onError={() => setFailedKey(key)}
                />
              )}
            </div>
            <ImpactCanvas
              shot={shot}
              city={city}
              calm={reducedMotion}
              paused={paused}
              hasPhoto={showPhoto}
              worldRef={worldRef}
              onImpact={handleImpact}
            />
            <p className="hantam-scene" aria-hidden="true">
              <span className="hantam-scene-name">{city.name}</span>
              <span className="hantam-scene-meta"> · {formatCoords(city)} · {formatNumber(city.population)} jiwa</span>
            </p>
            {phase === 'falling' ? <p className="hantam-state">Batuan mendekat</p> : null}
            {phase === 'impacted' ? <p className="hantam-state">Dampak tercatat</p> : null}
            {creditText ? (
              <p className="hantam-credit">
                {creditLink
                  ? <a href={creditLink} target="_blank" rel="noopener noreferrer">{creditText}</a>
                  : creditText}
              </p>
            ) : null}
            {paused ? <p className="hantam-paused">Dijeda</p> : null}
          </section>

          {hit ? (
            <ResultCard result={hit.result} cityName={city.name} calm={reducedMotion} />
          ) : (
            <PendingCard falling={phase === 'falling'} cityName={city.name} />
          )}
        </div>

        <aside className="hantam-panel" aria-label="Panel kendali">
          <div className="hantam-field">
            <label className="field-label" htmlFor={selectId}>Kota tujuan</label>
            <select
              id={selectId}
              className="field hantam-select"
              value={city.id}
              onChange={(event) => changeCity(event.currentTarget.value)}
            >
              {CITIES.map((item) => (
                <option key={item.id} value={item.id}>{item.name}, {item.country}</option>
              ))}
            </select>
            <p className="hantam-blurb">{city.blurb}</p>
          </div>

          <div className="hantam-sliders">
            {SLIDERS.map((s) => (
              <Slider
                key={s.key}
                label={s.label}
                min={s.min}
                max={s.max}
                step={s.step}
                value={values[s.key]}
                onChange={(value) => retune({ [s.key]: value })}
                formatValue={(value) => `${formatNumber(value)} ${s.unit}`}
              />
            ))}
          </div>

          <div className="hantam-actions">
            <Button
              variant="primary"
              className="hantam-launch"
              onClick={launch}
              disabled={phase === 'falling' || paused}
              aria-keyshortcuts="Space"
            >
              <Crosshair size={18} aria-hidden="true" />
              {phase === 'falling' ? 'Batuan meluncur' : hit ? 'Jatuhkan lagi' : 'Jatuhkan asteroid'}
            </Button>
            <button type="button" className="hantam-icon" onClick={toggleMute} aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'} aria-pressed={muted}>
              {muted ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}
            </button>
            <button type="button" className="hantam-icon" onClick={openHelp} aria-label="Buka panduan" aria-keyshortcuts="?">
              <CircleHelp size={18} aria-hidden="true" />
            </button>
          </div>

          <p className="hantam-keys">
            <kbd className="kbd">Spasi</kbd> jatuhkan · <kbd className="kbd">panah</kbd> ubah slider · <kbd className="kbd">?</kbd> panduan
          </p>
        </aside>
      </div>

      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announce}
      </p>
      <Modal open={helpOpen} title="Cara memakai lab hantaman" onClose={closeHelp}>
        <Guide />
      </Modal>
    </div>
  );
}
